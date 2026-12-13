import assert from 'node:assert/strict';

type TestOptions = {
  failOpen?: boolean;
  abortAfterSuccessfulPut?: boolean;
};

function createIndexedDbHarness(options: TestOptions = {}) {
  const store = new Map<string, unknown>();
  let transactionTail: Promise<void> = Promise.resolve();

  const indexedDB = {
    open(_name: string, _version: number) {
      const request: any = {
        result: null,
        error: null,
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
      };
      queueMicrotask(() => {
        if (options.failOpen) {
          request.error = new Error('Synthetic IndexedDB open failure');
          request.onerror?.({ target: request });
          return;
        }
        request.result = {
          objectStoreNames: { contains: () => true },
          transaction(_storeName: string, _mode: string) {
            const requests: Array<{ request: any; run: () => unknown; operation: string }> = [];
            let scheduled = false;
            let aborted = false;
            let txError: Error | null = null;
            const tx: any = {
              error: null,
              oncomplete: null,
              onerror: null,
              onabort: null,
              abort() {
                aborted = true;
              },
              objectStore() {
                const enqueue = (operation: string, run: () => unknown) => {
                  const req: any = {
                    result: undefined,
                    error: null,
                    onsuccess: null,
                    onerror: null,
                  };
                  requests.push({ request: req, run, operation });
                  if (!scheduled) {
                    scheduled = true;
                    const previous = transactionTail;
                    let release!: () => void;
                    transactionTail = new Promise<void>((resolve) => {
                      release = resolve;
                    });
                    void previous.then(async () => {
                      const snapshot = new Map(store);
                      try {
                        while (requests.length > 0 && !aborted) {
                          const item = requests.shift()!;
                          try {
                            item.request.result = item.run();
                            item.request.onsuccess?.({ target: item.request });
                            if (item.operation === 'put' && options.abortAfterSuccessfulPut) {
                              aborted = true;
                            }
                          } catch (error) {
                            txError = error instanceof Error ? error : new Error(String(error));
                            tx.error = txError;
                            item.request.error = txError;
                            item.request.onerror?.({ target: item.request });
                            aborted = true;
                          }
                          await Promise.resolve();
                        }
                        if (aborted) {
                          store.clear();
                          for (const [key, value] of snapshot) store.set(key, value);
                          if (txError) tx.onerror?.({ target: tx });
                          tx.onabort?.({ target: tx });
                        } else {
                          tx.oncomplete?.({ target: tx });
                        }
                      } finally {
                        release();
                      }
                    });
                  }
                  return req;
                };
                return {
                  get(key: string) {
                    return enqueue('get', () => store.get(key));
                  },
                  put(value: unknown, key: string) {
                    return enqueue('put', () => {
                      store.set(key, value);
                      return key;
                    });
                  },
                  delete(key: string) {
                    return enqueue('delete', () => {
                      store.delete(key);
                      return undefined;
                    });
                  },
                };
              },
            };
            return tx;
          },
        };
        request.onsuccess?.({ target: request });
      });
      return request;
    },
  };

  return { indexedDB, store };
}

async function main() {
  const harness = createIndexedDbHarness();
  (globalThis as any).window = { indexedDB: harness.indexedDB };
  const browserStorage = new Map<string, string>();
  const storageShim = {
    getItem: (key: string) => browserStorage.get(key) ?? null,
    setItem: (key: string, value: string) => browserStorage.set(key, String(value)),
    removeItem: (key: string) => browserStorage.delete(key),
  };
  (globalThis as any).localStorage = storageShim;
  (globalThis as any).sessionStorage = storageShim;
  (globalThis as any).window.localStorage = storageShim;
  (globalThis as any).window.sessionStorage = storageShim;

  const authenticatedSessions = new Map<string, { ownerId: string; sessionId: string }>();
  const authSession = await import('./src/utils/authSession');
  let simulatedCookieToken: string | null = null;
  const setToken = (token: string | null) => {
    authSession.setAuthToken(token);
    simulatedCookieToken = token;
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    const token =
      new Headers(init?.headers).get('Authorization')?.replace(/^Bearer\s+/i, '') ||
      simulatedCookieToken ||
      '';
    const session = authenticatedSessions.get(token);
    if (!session) {
      return new Response(JSON.stringify({ success: false, error: 'Session revoked or invalid.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({
      success: true,
      principalType: 'user',
      user: { id: session.ownerId },
      sessionId: session.sessionId,
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }) as typeof fetch;
  const loadStorageManager = (client: string) =>
    import(new URL(`./src/utils/storageManager.ts?client=${client}`, import.meta.url).href);

  const storageA = await loadStorageManager('letterhead-a');
  const storageB = await loadStorageManager('letterhead-b');
  assert.notEqual(storageA.captureLetterheadGenerationTicket, storageB.captureLetterheadGenerationTicket);

  const ownerA = 'usr-letterhead-a';
  const ownerB = 'usr-letterhead-b';
  const assetA = 'data:image/png;base64,LETTERHEAD_A';
  const assetB = 'data:image/png;base64,LETTERHEAD_B';
  const tokenA = 'token-for-owner-a-device-a';
  const tokenB = 'token-for-owner-a-device-b';
  const tokenUserB = 'token-for-owner-b';
  authenticatedSessions.set(tokenA, { ownerId: ownerA, sessionId: 'server-session-a' });
  authenticatedSessions.set(tokenB, { ownerId: ownerA, sessionId: 'server-session-b' });
  authenticatedSessions.set(tokenUserB, { ownerId: ownerB, sessionId: 'server-session-user-b' });
  setToken(tokenA);

  const validTicket = await storageA.captureLetterheadGenerationTicket(ownerA);
  assert.ok(validTicket);
  assert.equal(validTicket.sessionId, 'server-session-a');
  storageA.setActiveLetterheadGenerationTicket(validTicket);
  await storageA.persistUserLetterheadAssetWithTicket(
    ownerA,
    storageA.getLetterheadIndexedDbKey(ownerA)!,
    assetA,
    validTicket
  );
  assert.equal(await storageB.getUserLetterheadAsset(ownerA), assetA);
  assert.equal(
    browserStorage.has('pathoxpert_auth_token_v1'),
    false,
    'Validated bearer tokens must not be persisted in browser storage'
  );
  await assert.rejects(
    storageA.persistUserLetterheadAssetWithTicket(
      ownerA,
      storageA.getLetterheadIndexedDbKey(ownerA)!,
      'data:image/png;base64,STALE_SESSION',
      validTicket,
      () => false
    ),
    /session is no longer current/i
  );
  assert.equal(await storageB.getUserLetterheadAsset(ownerA), assetA);

  const normalFetch = globalThis.fetch;
  let releaseStaleValidation: ((response: Response) => void) | null = null;
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    const token = new Headers(init?.headers).get('Authorization')?.replace(/^Bearer\s+/i, '') || '';
    if (token === tokenA) {
      return new Promise<Response>((resolve) => {
        releaseStaleValidation = resolve;
      });
    }
    return normalFetch(_input, init);
  }) as typeof fetch;
  setToken(tokenA);
  const staleValidation = storageA.captureLetterheadGenerationTicket(ownerA);
  for (let attempt = 0; attempt < 20 && !releaseStaleValidation; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  assert.ok(releaseStaleValidation, 'The stale-session validation request should be pending');
  setToken(tokenUserB);
  const userBTicket = await storageB.captureLetterheadGenerationTicket(ownerB);
  assert.ok(userBTicket);
  assert.equal(
    authSession.getAuthHeaders().has('Authorization'),
    false,
    'Validated session credentials must not be exposed as bearer headers to browser code'
  );
  assert.equal(
    authSession.getAuthHeaders(undefined, false).has('Authorization'),
    false,
    'Same-origin API requests must rely on the HttpOnly cookie rather than the bearer header'
  );
  const cloudSyncQueue = await import('./src/utils/cloudSyncQueue');
  const windowObject = (globalThis as any).window;
  const previousLocation = windowObject.location;
  const previousRemoteFetch = globalThis.fetch;
  let remoteRequestHeaders: Headers | null = null;
  windowObject.location = { origin: 'https://lab.example' };
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    assert.equal(input, '/api/cloud-sync/relay', 'Cross-origin cloud requests must use the same-origin relay');
    remoteRequestHeaders = new Headers(init?.headers);
    return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  try {
    await cloudSyncQueue.syncPayloadWithRemoteCloud(
      'https://cloud.example',
      true,
      'remote-auth-test',
      'lab-save',
      '/api/lab/save',
      { userId: ownerB },
      ownerB
    );
    assert.equal(
      remoteRequestHeaders?.get('Authorization'),
      null,
      'The browser must never send a raw bearer token to remote cloud sync'
    );
    assert.equal(
      remoteRequestHeaders?.get('X-Cloud-Target-URL'),
      'https://cloud.example/api/lab/save',
      'The relay request must identify its destination for server-side allowlist validation'
    );
  } finally {
    globalThis.fetch = previousRemoteFetch;
    windowObject.location = previousLocation;
  }
  releaseStaleValidation(
    new Response(JSON.stringify({
      success: true,
      principalType: 'user',
      user: { id: ownerA },
      sessionId: 'server-session-a',
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  );
  assert.equal(await staleValidation, null, 'A delayed User A validation must not overwrite User B session state');
  assert.equal(
    authSession.getValidatedAuthSession()?.principalId,
    ownerB,
    'The active validated session must remain bound to User B'
  );
  globalThis.fetch = normalFetch;

  const staleTicket = validTicket;
  setToken(tokenA);
  const validSessionBeforeRevocation = await authSession.validateAuthSession();
  assert.equal(validSessionBeforeRevocation.response.ok, true);
  authenticatedSessions.delete(tokenA);
  await assert.rejects(
    storageA.persistUserLetterheadAssetWithTicket(
      ownerA,
      storageA.getLetterheadIndexedDbKey(ownerA)!,
      'data:image/png;base64,REVOKED_TOKEN_WRITE',
      staleTicket
    ),
    /authenticated session is no longer valid/i,
    'A previously issued ticket must fail after the server revokes its token'
  );
  await storageB.clearUserIndexedDBAssets(ownerA);
  await assert.rejects(
    storageA.persistUserLetterheadAssetWithTicket(
      ownerA,
      storageA.getLetterheadIndexedDbKey(ownerA)!,
      assetA,
      staleTicket
    ),
    /stale|current authenticated session/i
  );
  assert.equal(await storageB.getUserLetterheadAsset(ownerA), null);

  setToken(tokenA);
  assert.equal(
    await storageA.captureLetterheadGenerationTicket(ownerA),
    null,
    'Reading the latest IndexedDB generation cannot issue a ticket for a revoked token'
  );
  assert.throws(
    () => storageA.setActiveLetterheadGenerationTicket({
      ownerId: ownerA,
      generation: 1,
      sessionId: 'forged-session',
    }),
    /currently validated Express session/i,
    'A structurally valid but unissued ticket must not be activated'
  );

  setToken(tokenB);
  const ticketBDevice = await storageB.captureLetterheadGenerationTicket(ownerA);
  assert.ok(ticketBDevice, 'A separate valid device token for the same owner remains usable');
  storageB.setActiveLetterheadGenerationTicket(ticketBDevice);
  await storageB.persistUserLetterheadAssetWithTicket(
    ownerA,
    storageB.getLetterheadIndexedDbKey(ownerA)!,
    assetA,
    ticketBDevice
  );

  setToken(tokenUserB);
  const ticketB = await storageB.captureLetterheadGenerationTicket(ownerB);
  assert.equal(
    await storageA.captureLetterheadGenerationTicket(ownerA),
    null,
    'User A ticket cannot be issued while User B is authenticated'
  );
  assert.ok(ticketB);
  storageB.setActiveLetterheadGenerationTicket(ticketB);
  await storageB.persistUserLetterheadAssetWithTicket(
    ownerB,
    storageB.getLetterheadIndexedDbKey(ownerB)!,
    assetB,
    ticketB
  );
  const beforeBLogout = await storageA.captureLetterheadGenerationTicket(ownerB);
  await storageB.clearUserIndexedDBAssets(ownerA);
  assert.equal(await storageA.getUserLetterheadAsset(ownerA), null);
  assert.equal(await storageA.getUserLetterheadAsset(ownerB), assetB);
  assert.deepEqual(await storageA.captureLetterheadGenerationTicket(ownerB), beforeBLogout);

  setToken(tokenB);
  const raceTicket = await storageA.captureLetterheadGenerationTicket(ownerA);
  assert.ok(raceTicket);
  storageA.setActiveLetterheadGenerationTicket(raceTicket);
  const [raceWrite] = await Promise.allSettled([
    storageA.persistUserLetterheadAssetWithTicket(
      ownerA,
      storageA.getLetterheadIndexedDbKey(ownerA)!,
      assetA,
      raceTicket
    ),
    storageB.clearUserIndexedDBAssets(ownerA),
  ]);
  if (raceWrite.status === 'rejected') {
    assert.match(
      String(raceWrite.reason?.message || raceWrite.reason),
      /stale|current authenticated session/i,
      'A raced cleanup must cause the earlier letterhead ticket to fail closed'
    );
  }
  assert.equal(await storageA.getUserLetterheadAsset(ownerA), null);

  const missingTicket = await storageA.captureLetterheadGenerationTicket(undefined);
  assert.equal(missingTicket, null);
  assert.equal(await storageA.setUserLetterheadAsset('', assetA), false);
  await storageA.clearUserIndexedDBAssets(undefined);
  await assert.rejects(
    storageA.persistUserLetterheadAssetWithTicket(
      undefined,
      'pathoxpert_letterhead_asset',
      assetA,
      { ownerId: ownerA, generation: 0, sessionId: 'invalid-session' }
    ),
    /valid Express user ID/i
  );

  const genericValue = { value: 'generic-key-value-still-works' };
  await storageA.setIndexedDBItem('generic-storage-regression-key', genericValue);
  assert.deepEqual(await storageB.getIndexedDBItem('generic-storage-regression-key'), genericValue);

  const abortHarness = createIndexedDbHarness({ abortAfterSuccessfulPut: true });
  (globalThis as any).window = { indexedDB: abortHarness.indexedDB };
  const storageAbort = await loadStorageManager('letterhead-abort');
  authenticatedSessions.set('token-abort', { ownerId: ownerA, sessionId: 'server-session-abort' });
  setToken('token-abort');
  const abortTicket = await storageAbort.captureLetterheadGenerationTicket(ownerA);
  assert.ok(abortTicket);
  storageAbort.setActiveLetterheadGenerationTicket(abortTicket);
  await assert.rejects(
    storageAbort.persistUserLetterheadAssetWithTicket(
      ownerA,
      storageAbort.getLetterheadIndexedDbKey(ownerA)!,
      assetA,
      abortTicket
    ),
    /abort|failed/i
  );
  assert.equal(abortHarness.store.has(storageAbort.getLetterheadIndexedDbKey(ownerA)!), false);

  const failedOpenHarness = createIndexedDbHarness({ failOpen: true });
  (globalThis as any).window = { indexedDB: failedOpenHarness.indexedDB };
  const storageOpenFailure = await loadStorageManager('letterhead-open-failure');
  setToken('token-abort');
  await assert.rejects(
    storageOpenFailure.captureLetterheadGenerationTicket(ownerA),
    /open failure/i
  );
  assert.equal(failedOpenHarness.store.size, 0);

  globalThis.fetch = originalFetch;
  console.log('LETTERHEAD_GENERATION_REGRESSION_SUMMARY: 11/11 PASSED');
}

main().catch((error) => {
  console.error('LETTERHEAD_GENERATION_REGRESSION_SUMMARY: FAILED');
  console.error(error);
  process.exitCode = 1;
});
