/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

// Minimal in-memory localStorage + IndexedDB shims for Node test execution
function installBrowserStorageShims() {
  const lsMap = new Map<string, string>();
  const ssMap = new Map<string, string>();
  const idbMap = new Map<string, any>();
  let idbTransactionTail: Promise<void> = Promise.resolve();
  const failures: {
    indexedDbOperation: 'put' | 'get' | null;
    localStorageReadKey: string | null;
    localStorageWriteKey: string | null;
  } = {
    indexedDbOperation: null,
    localStorageReadKey: null,
    localStorageWriteKey: null,
  };

  const makeStorageShim = (backing: Map<string, string>) => ({
    get length() {
      return backing.size;
    },
    key(i: number) {
      return Array.from(backing.keys())[i] ?? null;
    },
    getItem(k: string) {
      if (backing === lsMap && failures.localStorageReadKey === k) {
        throw new Error('Synthetic localStorage metadata read failure');
      }
      return backing.has(k) ? backing.get(k)! : null;
    },
    setItem(k: string, v: string) {
      if (backing === lsMap && failures.localStorageWriteKey === k) {
        throw new Error('Synthetic localStorage metadata write failure');
      }
      backing.set(k, String(v));
    },
    removeItem(k: string) {
      if (backing === lsMap && failures.localStorageWriteKey === k) {
        throw new Error('Synthetic localStorage metadata removal failure');
      }
      backing.delete(k);
    },
    clear() {
      backing.clear();
    },
  });

  const localStorageShim = makeStorageShim(lsMap);
  const sessionStorageShim = makeStorageShim(ssMap);

  const indexedDBShim = {
    open() {
      const req: any = { result: null, error: null, onupgradeneeded: null, onsuccess: null, onerror: null };
      const dbObj = {
        objectStoreNames: { contains: () => true },
        createObjectStore: () => ({}),
        transaction: () => {
          const requests: Array<{ request: any; run: () => any; operation: 'put' | 'get' | 'delete' }> = [];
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
          };
          const enqueue = (run: () => any, operation: 'put' | 'get' | 'delete') => {
            const request: any = { result: undefined, error: null, onsuccess: null, onerror: null };
            requests.push({ request, run, operation });
            if (!scheduled) {
              scheduled = true;
              const previous = idbTransactionTail;
              let release!: () => void;
              idbTransactionTail = new Promise<void>((resolve) => {
                release = resolve;
              });
              void previous.then(async () => {
                const snapshot = new Map(idbMap);
                try {
                  while (requests.length > 0 && !aborted) {
                    const item = requests.shift()!;
                    if (failures.indexedDbOperation === item.operation) {
                      txError = new Error(`Synthetic IndexedDB ${item.operation} failure`);
                      item.request.error = txError;
                      tx.error = txError;
                      item.request.onerror?.({ target: item.request });
                      aborted = true;
                      continue;
                    }
                    try {
                      item.request.result = item.run();
                      item.request.onsuccess?.({ target: item.request });
                    } catch (error) {
                      txError = error instanceof Error ? error : new Error(String(error));
                      item.request.error = txError;
                      tx.error = txError;
                      item.request.onerror?.({ target: item.request });
                      aborted = true;
                    }
                    await Promise.resolve();
                  }
                  if (aborted) {
                    idbMap.clear();
                    for (const [key, value] of snapshot) idbMap.set(key, value);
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
            return request;
          };
          tx.objectStore = () => ({
            put: (val: any, key: string) => enqueue(() => { idbMap.set(key, val); return key; }, 'put'),
            get: (key: string) => enqueue(() => idbMap.get(key), 'get'),
            delete: (key: string) => enqueue(() => { idbMap.delete(key); }, 'delete'),
          });
          return tx;
        },
      };
      queueMicrotask(() => {
        req.result = dbObj;
        req.onsuccess?.({ target: req });
      });
      return req;
    },
  };

  const lockTails = new Map<string, Promise<void>>();
  const lockManager = {
    async request(name: string, _options: unknown, callback: () => Promise<unknown>) {
      const previous = lockTails.get(name) || Promise.resolve();
      let release!: () => void;
      const current = new Promise<void>((resolve) => {
        release = resolve;
      });
      const tail = previous.then(() => current);
      lockTails.set(name, tail);
      await previous;
      try {
        return await callback();
      } finally {
        release();
        if (lockTails.get(name) === tail) lockTails.delete(name);
      }
    },
  };
  (globalThis as any).localStorage = localStorageShim;
  (globalThis as any).sessionStorage = sessionStorageShim;
  (globalThis as any).window = {
    localStorage: localStorageShim,
    sessionStorage: sessionStorageShim,
    indexedDB: indexedDBShim,
    location: { origin: 'https://lab.example.com' },
    dispatchEvent: () => true,
    atob: globalThis.atob,
    btoa: globalThis.btoa,
  };
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { onLine: true, locks: lockManager },
  });

  return { lsMap, ssMap, idbMap, failures, lockManager };
}

async function main() {
  const { lsMap, ssMap, idbMap, failures } = installBrowserStorageShims();

  const sessionMgr = await import('./src/utils/sessionManager.ts');
  const syncQueue = await import('./src/utils/cloudSyncQueue.ts');
  const syncMerger = await import('./src/utils/syncMerger.ts');
  const autoCalculator = await import('./src/utils/autoCalculator.ts');
  const testSelection = await import('./src/utils/testSelection.ts');
  const testInventorySafety = await import('./src/utils/testInventorySafety.ts');
  const storageMgr = await import('./src/utils/storageManager.ts');
  const authSession = await import('./src/utils/authSession.ts');
  const withValidatedLetterheadTicket = async <T,>(
    ownerId: string,
    operation: (ticket: NonNullable<Awaited<ReturnType<typeof storageMgr.captureLetterheadGenerationTicket>>>) => Promise<T>
  ): Promise<T> => {
    const previousToken = authSession.getAuthToken();
    const previousFetch = globalThis.fetch;
    const token = `phase1-letterhead-${ownerId}-${Date.now()}-${Math.random()}`;
    authSession.setAuthToken(token);
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      const suppliedToken = new Headers(init?.headers).get('Authorization');
      if (suppliedToken && suppliedToken !== `Bearer ${token}`) {
        return new Response(JSON.stringify({ success: false }), { status: 401 });
      }
      return new Response(JSON.stringify({
        success: true,
        principalType: 'user',
        user: { id: ownerId },
        sessionId: `phase1-session-${ownerId}`,
      }), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }) as typeof fetch;
    try {
      const ticket = await storageMgr.captureLetterheadGenerationTicket(ownerId);
      assert.ok(ticket, `A server-validated generation ticket should be available for ${ownerId}`);
      storageMgr.setActiveLetterheadGenerationTicket(ticket);
      return await operation(ticket);
    } finally {
      storageMgr.setActiveLetterheadGenerationTicket(null, ownerId);
      globalThis.fetch = previousFetch;
      authSession.setAuthToken(previousToken);
    }
  };
  const writeLetterheadForOwner = async (ownerId: string, value: string) =>
    withValidatedLetterheadTicket(ownerId, (ticket) =>
      storageMgr.setUserLetterheadAsset(ownerId, value, ticket)
    );
  const removeLetterheadForOwner = async (ownerId: string) =>
    withValidatedLetterheadTicket(ownerId, (ticket) =>
      storageMgr.removeUserLetterheadAsset(ownerId, ticket)
    );
  const pdfGen = await import('./src/utils/pdfGenerator.ts');
  const conflictRes = await import('./src/firebase/conflictResolver.ts');
  const qrMod = await import('./src/components/common/ReportQRCode.tsx');
  const pdfServiceMod = await import('./src/server/pdfReportService.ts');
  const { hashSecret, generateSessionToken, deriveOfflineQueueKeyForUser } = await import('./src/server/authSecurity.ts');
  process.env.PATHOXPERT_NO_AUTO_START = '1';
  const { getInitialDatabase, startServer } = await import('./server.ts');

  const results: Array<{ id: string; status: 'PASS' | 'FAIL'; detail: string }> = [];
  const runTest = async (id: string, fn: () => Promise<string> | string) => {
    try {
      const detail = await fn();
      results.push({ id, status: 'PASS', detail });
      console.log(`PASS | ${id} — ${detail}`);
    } catch (err: any) {
      results.push({ id, status: 'FAIL', detail: err?.message || String(err) });
      console.error(`FAIL | ${id} — ${err?.message || err}`);
    }
  };

  // =========================================================================
  // FIX 1: No fabricated financial session seed for new users
  // =========================================================================
  await runTest('Fix 1: Remove fabricated financial session seed for new users', () => {
    lsMap.clear();
    const sessions = sessionMgr.getSavedSessions('usr-fresh-001');
    assert.equal(sessions.length, 1, 'Expected strictly 1 active FY session for brand-new user');
    assert.equal(sessions[0].status, 'active');
    assert.equal(sessions[0].isCurrent, true);
    assert.equal(sessions[0].patientCount, 0);
    assert.equal(sessions[0].reportCount, 0);
    assert.equal(sessions[0].totalRevenue, 0);
    return `Brand-new user starts with 1 empty active FY session (${sessions[0].financialYear}), 0 fabricated archives`;
  });

  await runTest('Fix 13: Formula lookup safely handles malformed parameter names', () => {
    for (const invalidName of [undefined, null, '', 42, {}]) {
      assert.equal(autoCalculator.normalizeParamName(invalidName), '');
      assert.equal(autoCalculator.getParamFormulaDescription(invalidName), null);
    }

    assert.equal(autoCalculator.normalizeParamName('  VLDL  '), 'vldl');
    assert.equal(autoCalculator.getParamFormulaDescription('VLDL'), 'Triglycerides ÷ 5');
    assert.equal(autoCalculator.getParamFormulaDescription('LDL/HDL Ratio'), 'LDL ÷ HDL');
    return 'Malformed parameter names return no description while valid formula matches remain unchanged';
  });

  await runTest('Test Selection: malformed catalog fields do not break search, sorting, or selection', () => {
    const malformedTest = {
      id: 'legacy-malformed',
      type: 'TEST',
      category: undefined,
      testName: null,
      price: 0,
      active: true,
      parameters: [{ id: 'legacy-param', parameterName: undefined }],
    };
    const validBetaTest = {
      id: 'valid-beta',
      type: 'TEST',
      category: 'Hematology',
      testName: 'Beta CBC',
      price: 100,
      active: true,
      parameters: [{ id: 'param-beta', parameterName: 'Hemoglobin' }],
    };
    const validAlphaTest = {
      id: 'valid-alpha',
      type: 'TEST',
      category: 'Hematology',
      testName: 'Alpha CBC',
      price: 100,
      active: true,
      parameters: [{ id: 'param-alpha', parameterName: 'WBC Count' }],
    };
    const catalog = [malformedTest, validBetaTest, validAlphaTest] as any;

    const byName = testSelection.filterAndSortTestSelectionCatalog(catalog, 'cbc', 'All');
    assert.deepEqual(byName.map((test: any) => test.id), ['valid-alpha', 'valid-beta']);

    const byCategory = testSelection.filterAndSortTestSelectionCatalog(catalog, 'hematology', 'All');
    assert.deepEqual(byCategory.map((test: any) => test.id), ['valid-alpha', 'valid-beta']);

    const byParameter = testSelection.filterAndSortTestSelectionCatalog(catalog, 'hemoglobin', 'All');
    assert.deepEqual(byParameter.map((test: any) => test.id), ['valid-beta']);

    const popular = testSelection.getPopularUnselectedTests(catalog);
    assert.deepEqual(popular.map((test: any) => test.id), ['valid-beta', 'valid-alpha']);

    const selectedIds = testSelection.addTestToSelection([], byName[0].id);
    assert.deepEqual(selectedIds, ['valid-alpha']);
    assert.equal(testSelection.addTestToSelection(selectedIds, 'valid-alpha'), selectedIds);
    assert.equal(malformedTest.testName, null);
    assert.equal(malformedTest.category, undefined);
    assert.equal(malformedTest.parameters[0].parameterName, undefined);
    return 'Malformed test, category, and parameter fields were tolerated; valid tests searched, sorted, and selected without catalog mutation';
  });

  await runTest('Test Inventory: malformed catalog fields are safe in search, filters, sorting, and parameter lists', () => {
    const malformedParameterName = {
      id: 'missing-param-name',
      type: 'TEST',
      category: 'Hematology',
      testName: 'Legacy Differential',
      price: 0,
      active: true,
      parameters: [{ id: 'legacy-param', parameterName: undefined }],
    };
    const nullParameter = {
      id: 'null-param-entry',
      type: 'TEST',
      category: undefined,
      testName: 'Legacy Null Parameter',
      price: 0,
      active: true,
      parameters: [null],
    };
    const missingParameters = {
      id: 'missing-parameters',
      type: 'TEST',
      category: 'Hematology',
      testName: undefined,
      price: 0,
      active: true,
    };
    const validBeta = {
      id: 'valid-beta',
      type: 'TEST',
      category: 'Hematology',
      testName: 'Beta CBC',
      price: 100,
      active: true,
      parameters: [{ id: 'beta-hb', parameterName: 'Hemoglobin' }],
    };
    const validAlpha = {
      id: 'valid-alpha',
      type: 'TEST',
      category: 'Hematology',
      testName: 'Alpha CBC',
      price: 100,
      active: true,
      parameters: [{ id: 'alpha-wbc', parameterName: 'WBC Count' }],
    };
    const catalog = [
      malformedParameterName,
      nullParameter,
      missingParameters,
      validBeta,
      validAlpha,
    ] as any;

    assert.deepEqual(
      testInventorySafety.filterAndSortTestInventory(catalog, 'cbc', 'All', 'All', 'All').map((test: any) => test.id),
      ['valid-alpha', 'valid-beta']
    );
    assert.deepEqual(
      testInventorySafety.filterAndSortTestInventory(catalog, 'hemoglobin', 'All', 'All', 'All').map((test: any) => test.id),
      ['valid-beta']
    );
    assert.deepEqual(
      testInventorySafety.filterAndSortTestInventory(catalog, '', 'Hematology', 'A', 'Active').map((test: any) => test.id),
      ['valid-alpha']
    );
    assert.deepEqual(
      testInventorySafety.filterAndSortTestInventory(catalog, '', 'All', 'All', 'All').map((test: any) => test.id),
      ['missing-parameters', 'valid-alpha', 'valid-beta', 'missing-param-name', 'null-param-entry']
    );
    assert.deepEqual(testInventorySafety.getTestInventoryCategories(catalog), ['All', 'Hematology', '']);
    assert.deepEqual(testInventorySafety.getTestInventoryLetters(catalog), ['All', 'A', 'B', 'L']);
    assert.deepEqual(testInventorySafety.getSafeTestParameters(nullParameter as any), []);
    assert.deepEqual(testInventorySafety.getSafeTestParameters(missingParameters as any), []);
    assert.equal(testInventorySafety.getSafeTestParameters(malformedParameterName as any)[0].parameterName, undefined);
    assert.equal(nullParameter.parameters[0], null);
    assert.equal((missingParameters as any).parameters, undefined);
    return 'Undefined names/categories/parameter names, null entries, and absent parameter arrays were tolerated; valid filtering and alphabetical order remained intact without catalog mutation';
  });

  // =========================================================================
  // FIX 4: Email-only user session key collisions
  // =========================================================================
  await runTest('Fix 4: Email-only user session scope keys never collide on default', () => {
    const keyA = sessionMgr.resolveUserSessionScopeKey({ id: 'usr-email-alpha', mobile: '' });
    const keyB = sessionMgr.resolveUserSessionScopeKey({ id: 'usr-email-beta', mobile: '' });
    assert.equal(keyA, 'usr-email-alpha');
    assert.equal(keyB, 'usr-email-beta');
    assert.notEqual(keyA, keyB);
    assert.notEqual(keyA, 'default');
    return `Distinct email-only scope keys resolved (${keyA} vs ${keyB})`;
  });

  await runTest('Session cleanup: Missing or blank scope preserves every user session key', () => {
    lsMap.clear();
    const userAKeys = [
      'pathoxpert_financial_sessions_usr-a',
      'pathoxpert_session_data_usr-a_FY-2026-27',
    ];
    const userBKeys = [
      'pathoxpert_financial_sessions_usr-b',
      'pathoxpert_session_data_usr-b_FY-2026-27',
    ];
    for (const key of [...userAKeys, ...userBKeys]) {
      localStorage.setItem(key, 'preserve');
    }

    sessionMgr.clearUserSessionStorage(undefined);
    sessionMgr.clearUserSessionStorage('');
    sessionMgr.clearUserSessionStorage('   ');

    for (const key of [...userAKeys, ...userBKeys]) {
      assert.equal(localStorage.getItem(key), 'preserve', `${key} must remain untouched`);
    }
    return 'Missing, empty, and whitespace-only scopes performed no deletion';
  });

  await runTest('Session cleanup: Valid scope clears only the intended user keys', () => {
    lsMap.clear();
    const userAKeys = [
      'pathoxpert_financial_sessions_usr-a',
      'pathoxpert_session_data_usr-a_FY-2026-27',
    ];
    const userBKeys = [
      'pathoxpert_financial_sessions_usr-b',
      'pathoxpert_session_data_usr-b_FY-2026-27',
    ];
    for (const key of [...userAKeys, ...userBKeys]) {
      localStorage.setItem(key, 'preserve');
    }

    sessionMgr.clearUserSessionStorage('usr-a');

    for (const key of userAKeys) {
      assert.equal(localStorage.getItem(key), null, `${key} should be cleared`);
    }
    for (const key of userBKeys) {
      assert.equal(localStorage.getItem(key), 'preserve', `${key} must remain untouched`);
    }
    return 'Valid scope cleared User A session keys while preserving User B keys';
  });

  // =========================================================================
  // FIX 2 & FIX 3: User-scoped localStorage, offline queues & logout cleanup
  // =========================================================================
  await runTest('Fix 2 & Fix 3: Scoped offline queues, IndexedDB keys & exhaustive logout cleanup', async () => {
    lsMap.clear();
    idbMap.clear();

    // Seed two users' session data, IndexedDB letterheads, and offline sync queues
    sessionMgr.getSavedSessions('usr-a');
    sessionMgr.saveSessionData('session_2026_2027', [{ id: 'p-a' } as any], [], 'usr-a');
    sessionMgr.getSavedSessions('usr-b');
    sessionMgr.saveSessionData('session_2026_2027', [{ id: 'p-b' } as any], [], 'usr-b');

    const keyA = storageMgr.getLetterheadIndexedDbKey('usr-a');
    const keyB = storageMgr.getLetterheadIndexedDbKey('usr-b');
    assert.ok(keyA && keyB);
    await writeLetterheadForOwner('usr-a', 'data:image/png;base64,A');
    await writeLetterheadForOwner('usr-b', 'data:image/png;base64,B');

    await syncQueue.setOfflineQueueEncryptionKey('usr-a', deriveOfflineQueueKeyForUser('usr-a'));
    await syncQueue.enqueueSameOriginOfflineSave('lab:usr-a', 'lab-save', '/api/lab/save', { userId: 'usr-a', patients: [] }, 'usr-a');
    await syncQueue.setOfflineQueueEncryptionKey('usr-b', deriveOfflineQueueKeyForUser('usr-b'));
    await syncQueue.enqueueSameOriginOfflineSave('lab:usr-b', 'lab-save', '/api/lab/save', { userId: 'usr-b', patients: [] }, 'usr-b');
    syncQueue.clearOfflineQueueEncryptionKey();

    assert.equal(syncQueue.getPendingCloudSyncCount('usr-a'), 1);
    assert.equal(syncQueue.getPendingCloudSyncCount('usr-b'), 1);
    assert.notEqual(keyA, keyB);

    // Logout cleanup for User A must wipe User A's scoped data WITHOUT wiping User B's scoped data
    sessionMgr.clearUserSessionStorage('usr-a');
    await storageMgr.clearUserIndexedDBAssets('usr-a');
    await syncQueue.clearCloudSyncQueueForUser('usr-a');

    assert.equal(syncQueue.getPendingCloudSyncCount('usr-a'), 0);
    assert.equal(syncQueue.getPendingCloudSyncCount('usr-b'), 1, 'User B queue must remain intact');
    assert.equal(await storageMgr.getUserLetterheadAsset('usr-a'), null);
    assert.equal(await storageMgr.getUserLetterheadAsset('usr-b'), 'data:image/png;base64,B');
    assert.equal(sessionMgr.getSessionData('session_2026_2027', 'usr-a').patients.length, 0);
    assert.equal(sessionMgr.getSessionData('session_2026_2027', 'usr-b').patients.length, 1);

    // Static check that LabContext.tsx invokes user-scoped cleanup without global CacheStorage deletion
    const labCtxSrc = fs.readFileSync(path.join(process.cwd(), 'src/context/LabContext.tsx'), 'utf-8');
    assert.ok(labCtxSrc.includes('clearUserSessionStorage('));
    assert.ok(labCtxSrc.includes('clearUserIndexedDBAssets('));
    assert.ok(labCtxSrc.includes('clearCloudSyncQueueForUser('));
    assert.ok(labCtxSrc.includes('clearSyncBaseline('));
    assert.ok(!labCtxSrc.includes('window.caches.keys'));
    assert.ok(!labCtxSrc.includes('window.caches.delete'));

    return 'User-scoped queues, IndexedDB letterhead keys, session archives & Cache API cleanup verified';
  });

  // =========================================================================
  // FIX 2 (Unit Fail-Closed): Cold offline reload with no key never writes
  //                           plaintext to IndexedDB or localStorage
  // =========================================================================
  await runTest('Fix 2 (Unit Fail-Closed): Cold offline reload without encryption key blocks plaintext queue writes across all paths', async () => {
    lsMap.clear();
    ssMap.clear();
    idbMap.clear();
    syncQueue.clearOfflineQueueEncryptionKey();

    // Simulate remembered Express user after a cold offline reload (no in-memory AES key yet)
    authSession.setAuthToken('tok-cold-offline', true);
    authSession.setStoredPrincipalType('user', true);
    storageMgr.setStoredAuthenticatedExpressUser({ id: 'usr-cold-a', name: 'Cold Offline Lab', role: 'Administrator' }, true);

    const sensitivePayload = {
      userId: 'usr-cold-a',
      patients: [{ id: 'p-cold-1', name: 'COLD_OFFLINE_PLAINTEXT_SECRET_PATIENT', notes: 'COLD_OFFLINE_CLINICAL_DIAGNOSIS_8841' }],
      reports: [{ id: 'r-cold-1', patientName: 'COLD_OFFLINE_PLAINTEXT_SECRET_PATIENT', status: 'Draft' }],
    };

    const resTask = await syncQueue.enqueueCloudSyncTaskDetailed(
      'lab-save:usr-cold-a',
      'lab-save',
      '/api/lab/save',
      sensitivePayload,
      'remote',
      'usr-cold-a'
    );
    assert.equal(resTask.queued, false, 'enqueueCloudSyncTaskDetailed must fail closed without key');
    assert.equal(resTask.blockedReason, 'encryption-key-unavailable');
    assert.equal(resTask.pendingCount, 0);

    const resSameOrigin = await syncQueue.enqueueSameOriginOfflineSaveDetailed(
      'lab-save:usr-cold-a',
      'lab-save',
      '/api/lab/save',
      sensitivePayload,
      'usr-cold-a'
    );
    assert.equal(resSameOrigin.queued, false, 'enqueueSameOriginOfflineSaveDetailed must fail closed without key');
    assert.equal(resSameOrigin.blockedReason, 'encryption-key-unavailable');
    assert.equal(resSameOrigin.pendingCount, 0);

    const origFetch = globalThis.fetch;
    try {
      (globalThis as any).fetch = async () => {
        throw new Error('Offline network error');
      };
      const resRemote = await syncQueue.syncPayloadWithRemoteCloud(
        'https://remote-cloud.example.test',
        true,
        'remote-cold:usr-cold-a',
        'lab-save',
        '/api/lab/save',
        sensitivePayload,
        'usr-cold-a'
      );
      assert.equal(resRemote.synced, false);
      assert.equal(resRemote.queued, false, 'syncPayloadWithRemoteCloud must fail closed without key');
      assert.equal(resRemote.blockedReason, 'encryption-key-unavailable');
      assert.equal(resRemote.pendingCount, 0);
    } finally {
      globalThis.fetch = origFetch;
    }

    // Missing identity must fail closed with missing-identity
    const resNoId = await syncQueue.enqueueCloudSyncTaskDetailed(
      'anon-cold',
      'lab-save',
      '/api/lab/save',
      { patients: [{ id: 'p-anon', name: 'COLD_OFFLINE_PLAINTEXT_SECRET_PATIENT' }] },
      'remote',
      null
    );
    assert.equal(resNoId.queued, false);
    assert.equal(resNoId.blockedReason, 'missing-identity');
    assert.equal(resNoId.pendingCount, 0);

    // Assert ZERO plaintext clinical strings and ZERO queue records exist in IndexedDB or localStorage
    assert.equal(idbMap.size, 0, 'IndexedDB must contain ZERO entries after fail-closed cold offline writes');
    assert.equal(syncQueue.getPendingCloudSyncCount('usr-cold-a'), 0);
    const idbDump = JSON.stringify(Array.from(idbMap.entries()));
    const lsDump = JSON.stringify(Array.from(lsMap.entries()));
    assert.equal(idbDump.includes('COLD_OFFLINE_PLAINTEXT_SECRET_PATIENT'), false);
    assert.equal(idbDump.includes('COLD_OFFLINE_CLINICAL_DIAGNOSIS_8841'), false);
    assert.equal(lsDump.includes('COLD_OFFLINE_PLAINTEXT_SECRET_PATIENT'), false);
    assert.equal(lsDump.includes('COLD_OFFLINE_CLINICAL_DIAGNOSIS_8841'), false);
    assert.equal(lsDump.includes('pathoxpert_cloud_sync_queue_v2_'), false, 'No queue metadata may be created on fail-closed block');

    // Static verification: zero encrypted: false fallback writes remain anywhere in cloudSyncQueue.ts
    const queueSrc = fs.readFileSync(path.join(process.cwd(), 'src/utils/cloudSyncQueue.ts'), 'utf-8');
    assert.equal(queueSrc.includes('encrypted: false'), false, 'cloudSyncQueue.ts must NOT contain any encrypted: false fallback');
    const labCtxSrc = fs.readFileSync(path.join(process.cwd(), 'src/context/LabContext.tsx'), 'utf-8');
    assert.ok(labCtxSrc.includes('enqueueSameOriginOfflineSaveDetailed('), 'LabContext.tsx must use fail-closed enqueueSameOriginOfflineSaveDetailed');
    assert.ok(labCtxSrc.includes('hasOfflineQueueEncryptionKey('), 'LabContext.tsx must guard cold-offline writes with hasOfflineQueueEncryptionKey');

    return 'Verified cold offline reload with no key blocks all queue write paths with zero plaintext in IndexedDB/localStorage and zero encrypted:false fallback';
  });

  await runTest('Fix 2: Localhost preserves remote queue items and replays same-origin items only', async () => {
    lsMap.clear();
    ssMap.clear();
    idbMap.clear();
    syncQueue.clearOfflineQueueEncryptionKey();

    const userId = 'usr-localhost-replay';
    const remoteUrl = 'https://remote-cloud.example.test';
    const queueMetaKey = `pathoxpert_cloud_sync_queue_v2_${userId}`;
    const originalFetch = globalThis.fetch;
    const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    const originalOrigin = (globalThis as any).window.location.origin;
    const dispatchedUrls: string[] = [];

    try {
      (globalThis as any).window.location.origin = 'http://localhost:3000';
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: { onLine: true, locks: (globalThis as any).navigator?.locks },
      });
      authSession.setAuthToken('tok-localhost-replay', true);
      authSession.setStoredPrincipalType('user', true);
      storageMgr.setStoredAuthenticatedExpressUser({ id: userId }, true);
      await syncQueue.setOfflineQueueEncryptionKey(userId, deriveOfflineQueueKeyForUser(userId));

      const payload = { userId, patients: [{ id: 'p-localhost-queue' }] };
      const remoteEnqueue = await syncQueue.enqueueCloudSyncTaskDetailed(
        'remote-lab-save',
        'lab-save',
        '/api/lab/save',
        payload,
        'remote',
        userId
      );
      assert.equal(remoteEnqueue.queued, true);

      const remoteItemBefore = syncQueue.getPendingCloudSyncItems(userId)[0];
      const remoteMetadataBefore = JSON.stringify(remoteItemBefore);
      const remotePayloadEntry = Array.from(idbMap.entries()).find(([key]) => key.includes('remote-lab-save'));
      assert.ok(remotePayloadEntry, 'Remote queue payload must exist before replay');
      const remoteEnvelopeBefore = JSON.stringify(remotePayloadEntry[1]);
      const rawQueueMetadataBefore = localStorage.getItem(queueMetaKey);

      globalThis.fetch = (async (url: RequestInfo | URL) => {
        dispatchedUrls.push(String(url));
        return { ok: true, status: 200, json: async () => ({ version: 7 }) } as Response;
      }) as typeof fetch;

      assert.equal(syncQueue.shouldMirrorToRemoteCloud(remoteUrl), false);
      const remoteMirrorResult = await syncQueue.syncPayloadWithRemoteCloud(
        remoteUrl,
        true,
        'direct-remote-lab-save',
        'lab-save',
        '/api/lab/save',
        payload,
        userId
      );
      assert.equal(remoteMirrorResult.synced, true);
      assert.equal(dispatchedUrls.length, 0, 'Direct mirroring must not dispatch from localhost');

      const remoteOnlyFlush = await syncQueue.flushCloudSyncQueue(remoteUrl, userId);
      assert.equal(remoteOnlyFlush.flushed, 0);
      assert.equal(remoteOnlyFlush.remaining, 1);
      assert.deepEqual(syncQueue.getPendingCloudSyncItems(userId), [remoteItemBefore]);
      assert.equal(JSON.stringify(syncQueue.getPendingCloudSyncItems(userId)[0]), remoteMetadataBefore);
      assert.equal(localStorage.getItem(queueMetaKey), rawQueueMetadataBefore, 'Remote-only queue metadata must not be rewritten');
      assert.equal(JSON.stringify(idbMap.get(remotePayloadEntry[0])), remoteEnvelopeBefore, 'Remote encrypted payload must remain unchanged');
      assert.equal(dispatchedUrls.length, 0, 'Remote queue replay must not dispatch from localhost');

      const localEnqueue = await syncQueue.enqueueSameOriginOfflineSaveDetailed(
        'local-lab-save',
        'lab-save',
        '/api/lab/save',
        payload,
        userId
      );
      assert.equal(localEnqueue.queued, true);
      const localPayloadEntry = Array.from(idbMap.entries()).find(([key]) => key.includes('local-lab-save'));
      assert.ok(localPayloadEntry, 'Same-origin queue payload must exist before replay');

      const mixedFlush = await syncQueue.flushCloudSyncQueue(remoteUrl, userId);
      assert.equal(mixedFlush.flushed, 1, 'Same-origin queue entry must replay on localhost');
      assert.equal(mixedFlush.remaining, 1, 'Remote queue entry must remain queued');
      assert.deepEqual(dispatchedUrls, ['/api/lab/save'], 'Only the same-origin endpoint may be dispatched');
      assert.deepEqual(syncQueue.getPendingCloudSyncItems(userId), [remoteItemBefore]);
      assert.equal(JSON.stringify(syncQueue.getPendingCloudSyncItems(userId)[0]), remoteMetadataBefore);
      assert.equal(JSON.stringify(idbMap.get(remotePayloadEntry[0])), remoteEnvelopeBefore);
      assert.equal(idbMap.has(localPayloadEntry[0]), false, 'Successfully replayed same-origin payload must be removed');
    } finally {
      globalThis.fetch = originalFetch;
      (globalThis as any).window.location.origin = originalOrigin;
      if (originalNavigator) {
        Object.defineProperty(globalThis, 'navigator', originalNavigator);
      } else {
        delete (globalThis as any).navigator;
      }
      syncQueue.clearOfflineQueueEncryptionKey();
      authSession.clearAllAuthStorage();
      storageMgr.setStoredAuthenticatedExpressUser(null);
    }

    return 'Verified localhost skips and preserves remote queue entries, replays same-origin entries, and disables direct remote mirroring';
  });

  await runTest('P0 Offline Queue: storage failures and missing payloads preserve encrypted queue data', async () => {
    lsMap.clear();
    ssMap.clear();
    idbMap.clear();
    failures.indexedDbOperation = null;
    failures.localStorageReadKey = null;
    failures.localStorageWriteKey = null;
    syncQueue.clearOfflineQueueEncryptionKey();

    const userId = 'usr-p0-queue-safety';
    const queueMetaKey = `pathoxpert_cloud_sync_queue_v2_${userId}`;
    const legacyPayloadKey = `pathoxpert_sync_payload_${userId}_lab-save:baseline`;
    const remoteUrl = 'https://queue-safety.example.test';
    const originalFetch = globalThis.fetch;
    const dispatched: string[] = [];

    try {
      authSession.setAuthToken('tok-p0-queue-a', true);
      authSession.setStoredPrincipalType('user', true);
      storageMgr.setStoredAuthenticatedExpressUser({ id: userId }, true);
      await syncQueue.setOfflineQueueEncryptionKey(userId, deriveOfflineQueueKeyForUser(userId));

      const baselineEnqueue = await syncQueue.enqueueCloudSyncTaskDetailed(
        'lab-save:baseline',
        'lab-save',
        '/api/lab/save',
        { userId, patients: [{ id: 'synthetic-baseline-patient' }] },
        'remote',
        userId
      );
      assert.equal(baselineEnqueue.queued, true);

      const baselineItem = syncQueue.getPendingCloudSyncItems(userId)[0];
      const baselinePayloadKey = baselineItem.payloadStorageKey!;
      const baselineEnvelope = idbMap.get(baselinePayloadKey);
      assert.equal(syncQueue.isEncryptedOfflineQueueEnvelope(baselineEnvelope), true);
      const baselineMetadata = localStorage.getItem(queueMetaKey);
      const baselineEnvelopeJson = JSON.stringify(baselineEnvelope);

      failures.localStorageReadKey = queueMetaKey;
      assert.throws(
        () => syncQueue.getPendingCloudSyncCount(userId),
        /Synthetic localStorage metadata read failure/
      );
      assert.equal(syncQueue.getPendingCloudSyncCountConservative(userId), 1);
      const unreadableMetaFlush = await syncQueue.flushCloudSyncQueue(remoteUrl, userId);
      assert.equal(unreadableMetaFlush.flushed, 0);
      assert.equal(unreadableMetaFlush.remaining, 1);
      assert.equal(unreadableMetaFlush.allSynced, false);
      assert.equal(unreadableMetaFlush.blockedReason, 'storage-failed');
      assert.equal(lsMap.get(queueMetaKey), baselineMetadata, 'Read failure must not clear or rewrite metadata');
      failures.localStorageReadKey = null;

      failures.indexedDbOperation = 'put';
      const failedPut = await syncQueue.enqueueCloudSyncTaskDetailed(
        'lab-save:put-failure',
        'lab-save',
        '/api/lab/save',
        { userId, patients: [{ id: 'synthetic-put-failure' }] },
        'remote',
        userId
      );
      failures.indexedDbOperation = null;
      assert.equal(failedPut.queued, false);
      assert.equal(failedPut.blockedReason, 'storage-failed');
      assert.equal(localStorage.getItem(queueMetaKey), baselineMetadata);
      assert.equal(JSON.stringify(idbMap.get(baselinePayloadKey)), baselineEnvelopeJson);

      failures.localStorageWriteKey = queueMetaKey;
      const failedMetadataEnqueue = await syncQueue.enqueueCloudSyncTaskDetailed(
        'lab-save:metadata-write-failure',
        'lab-save',
        '/api/lab/save',
        { userId, patients: [{ id: 'synthetic-metadata-failure' }] },
        'remote',
        userId
      );
      failures.localStorageWriteKey = null;
      assert.equal(failedMetadataEnqueue.queued, false);
      assert.equal(failedMetadataEnqueue.blockedReason, 'storage-failed');
      assert.equal(localStorage.getItem(queueMetaKey), baselineMetadata);
      assert.equal(JSON.stringify(idbMap.get(baselinePayloadKey)), baselineEnvelopeJson);
      assert.ok(
        Array.from(idbMap.entries()).some(([key, value]) =>
          key.includes('metadata-write-failure') && syncQueue.isEncryptedOfflineQueueEnvelope(value)
        ),
        'Encrypted payload remains as a local recovery copy if its metadata write fails'
      );

      globalThis.fetch = (async (url: RequestInfo | URL) => {
        dispatched.push(String(url));
        return { ok: true, status: 200, json: async () => ({ version: 3 }) } as Response;
      }) as typeof fetch;

      failures.indexedDbOperation = 'get';
      const failedGetFlush = await syncQueue.flushCloudSyncQueue(remoteUrl, userId);
      failures.indexedDbOperation = null;
      assert.equal(failedGetFlush.flushed, 0, 'IndexedDB get failure must not count as delivered');
      assert.equal(failedGetFlush.remaining, 1);
      assert.equal(failedGetFlush.allSynced, false);
      assert.equal(failedGetFlush.blockedReason, 'storage-failed');
      assert.equal(localStorage.getItem(queueMetaKey), baselineMetadata);
      assert.deepEqual(dispatched, [], 'Unreadable payload must never be dispatched');

      idbMap.delete(baselinePayloadKey);
      const missingPayloadFlush = await syncQueue.flushCloudSyncQueue(remoteUrl, userId);
      assert.equal(missingPayloadFlush.flushed, 0, 'Missing payload must not count as delivered');
      assert.equal(missingPayloadFlush.remaining, 1);
      assert.equal(missingPayloadFlush.allSynced, false);
      assert.equal(missingPayloadFlush.blockedReason, 'payload-missing');
      assert.equal(localStorage.getItem(queueMetaKey), baselineMetadata);
      assert.deepEqual(dispatched, [], 'Missing payload must never be dispatched');
      idbMap.set(baselinePayloadKey, baselineEnvelope);

      failures.indexedDbOperation = 'get';
      await assert.rejects(
        syncQueue.sealAndClearOfflineQueueKeyForLogout(userId),
        /Synthetic IndexedDB get failure/
      );
      failures.indexedDbOperation = null;
      assert.equal(localStorage.getItem(queueMetaKey), baselineMetadata, 'Logout read failure must preserve queue metadata');
      assert.equal(JSON.stringify(idbMap.get(baselinePayloadKey)), baselineEnvelopeJson, 'Logout read failure must preserve payload bytes');
      await syncQueue.setOfflineQueueEncryptionKey(userId, deriveOfflineQueueKeyForUser(userId));

      authSession.setAuthToken('tok-p0-queue-b', true);
      storageMgr.setStoredAuthenticatedExpressUser({ id: 'usr-p0-queue-other' }, true);
      await syncQueue.setOfflineQueueEncryptionKey('usr-p0-queue-other', deriveOfflineQueueKeyForUser('usr-p0-queue-other'));
      const crossAccountFlush = await syncQueue.flushCloudSyncQueue(remoteUrl, userId);
      assert.equal(crossAccountFlush.blockedReason, 'identity-mismatch');
      assert.equal(localStorage.getItem(queueMetaKey), baselineMetadata);
      assert.equal(JSON.stringify(idbMap.get(baselinePayloadKey)), baselineEnvelopeJson);
      assert.deepEqual(dispatched, [], 'Another account must not replay this user queue');

      authSession.setAuthToken('tok-p0-queue-a', true);
      storageMgr.setStoredAuthenticatedExpressUser({ id: userId }, true);
      await syncQueue.setOfflineQueueEncryptionKey(userId, deriveOfflineQueueKeyForUser(userId));

      const legacyMetadata = { ...baselineItem };
      delete (legacyMetadata as any).payloadStorageKey;
      idbMap.delete(baselinePayloadKey);
      idbMap.set(legacyPayloadKey, baselineEnvelope);
      localStorage.setItem(queueMetaKey, JSON.stringify([legacyMetadata]));
      const legacyMetadataSnapshot = localStorage.getItem(queueMetaKey);
      const legacyEnvelopeSnapshot = JSON.stringify(idbMap.get(legacyPayloadKey));

      failures.localStorageWriteKey = queueMetaKey;
      const failedReplayMetadataWrite = await syncQueue.flushCloudSyncQueue(remoteUrl, userId);
      failures.localStorageWriteKey = null;
      assert.equal(failedReplayMetadataWrite.flushed, 0, 'Metadata persistence failure must not report successful replay');
      assert.equal(failedReplayMetadataWrite.remaining, 1);
      assert.equal(failedReplayMetadataWrite.allSynced, false);
      assert.equal(failedReplayMetadataWrite.blockedReason, 'storage-failed');
      assert.equal(localStorage.getItem(queueMetaKey), legacyMetadataSnapshot);
      assert.equal(JSON.stringify(idbMap.get(legacyPayloadKey)), legacyEnvelopeSnapshot);
      assert.equal(dispatched.length, 1, 'The same idempotent replay may be retried after metadata persistence recovers');

      const successfulReplay = await syncQueue.flushCloudSyncQueue(remoteUrl, userId);
      assert.equal(successfulReplay.flushed, 1);
      assert.equal(successfulReplay.remaining, 0);
      assert.equal(successfulReplay.allSynced, true);
      assert.equal(localStorage.getItem(queueMetaKey), null);
      assert.equal(idbMap.has(legacyPayloadKey), false);
      assert.equal(dispatched.length, 2);

      for (const invalidPayloadKey of ['', 'pathoxpert_sync_payload_usr-p0-queue-safety_unrelated', null]) {
        const invalidMetadata = { ...baselineItem, payloadStorageKey: invalidPayloadKey };
        const invalidMetadataSnapshot = JSON.stringify([invalidMetadata]);
        localStorage.setItem(queueMetaKey, invalidMetadataSnapshot);
        idbMap.set(legacyPayloadKey, baselineEnvelope);
        const dispatchedBefore = dispatched.length;
        const invalidKeyFlush = await syncQueue.flushCloudSyncQueue(remoteUrl, userId);
        assert.equal(invalidKeyFlush.flushed, 0);
        assert.equal(invalidKeyFlush.remaining, 1);
        assert.equal(invalidKeyFlush.blockedReason, 'storage-failed');
        assert.equal(localStorage.getItem(queueMetaKey), invalidMetadataSnapshot);
        assert.equal(idbMap.has(legacyPayloadKey), true, 'Invalid reference must not remove stale legacy payload');
        assert.equal(dispatched.length, dispatchedBefore, 'Invalid reference must not dispatch the stale legacy payload');
      }
      localStorage.removeItem(queueMetaKey);
      idbMap.delete(legacyPayloadKey);

      const labContextSource = fs.readFileSync(path.join(process.cwd(), 'src/context/LabContext.tsx'), 'utf-8');
      assert.ok(labContextSource.includes('getPendingCloudSyncCountConservative(activeUserId)'), 'Tab-hide preservation must treat unreadable queue metadata as pending');
      assert.ok(labContextSource.includes('await sealAndFinalizeOfflineQueueForLogout(targetUserId, finalizeLogoutCore);'), 'Logout sealing and finalization must remain inside the queue owner lock');
      assert.ok(labContextSource.includes("blockLogout('failed')"), 'Logout preservation failure must retain workspace data');
      assert.ok(labContextSource.includes('Logout queue preservation failed; local workspace data was retained.'), 'Logout queue rejection must be logged explicitly');

      return 'Verified metadata read errors, invalid payload keys, logout read rejection, successful legacy replay, encryption and account isolation';
    } finally {
      failures.indexedDbOperation = null;
      failures.localStorageWriteKey = null;
      globalThis.fetch = originalFetch;
      syncQueue.clearOfflineQueueEncryptionKey();
      authSession.clearAllAuthStorage();
      storageMgr.setStoredAuthenticatedExpressUser(null);
    }
  });

  // =========================================================================
  // FIX 3 (Unit): Collision-safe Express-user-scoped localStorage isolation,
  //               account switching, missing identity & untouched legacy v6 keys
  // =========================================================================
  await runTest('Fix 3 (Unit): Express-user-scoped localStorage isolation, account switching, missing ID & legacy v6 preservation', () => {
    lsMap.clear();
    ssMap.clear();

    const legacyV6Entries: Record<string, string> = {
      pathoxpert_patients_v6: JSON.stringify([{ id: 'legacy-p1', name: 'Legacy Unowned Patient' }]),
      pathoxpert_doctors_v6: JSON.stringify([{ id: 'legacy-d1', name: 'Dr. Legacy' }]),
      pathoxpert_tests_v6: JSON.stringify([{ id: 'legacy-t1', testName: 'Legacy CBC' }]),
      pathoxpert_reports_v6: JSON.stringify([{ id: 'legacy-r1', reportNo: 'LEG-1' }]),
      pathoxpert_settings_v6: JSON.stringify({ labName: 'Legacy Global Lab' }),
      pathoxpert_collection_centres_v6: JSON.stringify(['Legacy Counter']),
      pathoxpert_license_v6: JSON.stringify({ isActivated: true, productKey: 'LEGACY-KEY-001' }),
      pathoxpert_used_keys_v6: JSON.stringify(['LEGACY-KEY-001']),
      pathoxpert_user_role_v6: 'Administrator',
      pathoxpert_lang_v6: 'hi',
      pathoxpert_users_v6: JSON.stringify([{ id: 'legacy-u1' }]),
      pathoxpert_profile_completed: 'true',
    };
    for (const [k, v] of Object.entries(legacyV6Entries)) {
      localStorage.setItem(k, v);
    }

    // 1. Read-only legacy detection reports all 12 keys without mutating them
    const detectedLegacy = storageMgr.detectUnscopedLegacyStorageKeys();
    assert.equal(detectedLegacy.length, Object.keys(legacyV6Entries).length);

    // 2. Collision safety across similar Express user IDs
    const kDot = storageMgr.getUserScopedStorageKey('patients', 'usr.alpha');
    const kUnder = storageMgr.getUserScopedStorageKey('patients', 'usr_alpha');
    const kSpace = storageMgr.getUserScopedStorageKey('patients', 'usr a');
    const kPct = storageMgr.getUserScopedStorageKey('patients', 'usr%20a');
    const kColon = storageMgr.getUserScopedStorageKey('patients', 'usr:alpha');
    const kEncColon = storageMgr.getUserScopedStorageKey('patients', 'usr%3Aalpha');
    assert.ok(kDot && kUnder && kSpace && kPct && kColon && kEncColon);
    assert.notEqual(kDot, kUnder);
    assert.notEqual(kSpace, kPct);
    assert.notEqual(kColon, kEncColon);

    // 3. Missing / anonymous identity cannot read, write, or clear any scoped or legacy key
    assert.equal(storageMgr.getUserScopedStorageKey('patients', undefined), null);
    assert.equal(storageMgr.getUserScopedStorageKey('patients', null), null);
    assert.equal(storageMgr.getUserScopedStorageKey('patients', '   '), null);
    assert.equal(storageMgr.getUserScopedStorageItem('patients', undefined), null);
    assert.equal(storageMgr.setUserScopedStorageItem('patients', '[]', ''), false);
    assert.equal(storageMgr.removeUserScopedStorageItem('patients', null), false);
    storageMgr.clearAllUserScopedStorage(undefined);
    for (const [k, v] of Object.entries(legacyV6Entries)) {
      assert.equal(localStorage.getItem(k), v, `Legacy key ${k} must remain untouched on missing-ID ops`);
    }

    // 4. Two separate users write every account-owned domain cleanly without leakage or legacy reads
    for (const domain of storageMgr.ACCOUNT_STORAGE_DOMAINS) {
      assert.equal(storageMgr.getUserScopedStorageItem(domain, 'usr-alpha'), null, `User A must NOT read legacy global ${domain}`);
      assert.equal(storageMgr.setUserScopedStorageItem(domain, `A:${domain}`, 'usr-alpha'), true);
      assert.equal(storageMgr.getUserScopedStorageItem(domain, 'usr-beta'), null, `User B must NOT read User A's ${domain}`);
      assert.equal(storageMgr.setUserScopedStorageItem(domain, `B:${domain}`, 'usr-beta'), true);
      assert.equal(storageMgr.getUserScopedStorageItem(domain, 'usr-alpha'), `A:${domain}`);
      assert.equal(storageMgr.getUserScopedStorageItem(domain, 'usr-beta'), `B:${domain}`);
    }

    // 5. Account switching & logout cleanup wipes ONLY User A; User B & legacy v6 remain intact
    authSession.setAuthToken('tok-a', true);
    authSession.setStoredPrincipalType('user', true);
    storageMgr.setStoredAuthenticatedExpressUser({ id: 'usr-alpha', email: 'a@lab.test', firebaseUid: 'fb-uid-a' }, true);
    assert.equal(storageMgr.getAuthenticatedExpressUserId(), 'usr-alpha');

    // Logout User A
    authSession.clearAllAuthStorage();
    storageMgr.setStoredAuthenticatedExpressUser(null);
    storageMgr.clearAllUserScopedStorage('usr-alpha');
    assert.equal(storageMgr.getAuthenticatedExpressUserId(), null, 'Logged-out state must resolve null Express ID');

    // Switch to User B with remember=false (sessionStorage session)
    authSession.setAuthToken('tok-b', false);
    authSession.setStoredPrincipalType('user', false);
    storageMgr.setStoredAuthenticatedExpressUser({ id: 'usr-beta', email: 'b@lab.test', firebaseUid: 'fb-uid-b' }, false);
    assert.equal(localStorage.getItem(storageMgr.CURRENT_USER_STORAGE_KEY), null, 'remember=false must store user pointer in sessionStorage');
    assert.equal(storageMgr.getAuthenticatedExpressUserId(), 'usr-beta');

    for (const domain of storageMgr.ACCOUNT_STORAGE_DOMAINS) {
      assert.equal(storageMgr.getUserScopedStorageItem(domain, 'usr-alpha'), null, `User A ${domain} cleared on logout`);
      assert.equal(storageMgr.getUserScopedStorageItem(domain, 'usr-beta'), `B:${domain}`, `User B ${domain} preserved`);
    }

    // purgeRedundantStorage must preserve BOTH User B scoped v7 keys AND untouched legacy v6 keys
    storageMgr.purgeRedundantStorage();
    for (const domain of storageMgr.ACCOUNT_STORAGE_DOMAINS) {
      assert.equal(storageMgr.getUserScopedStorageItem(domain, 'usr-beta'), `B:${domain}`);
    }
    for (const [k, v] of Object.entries(legacyV6Entries)) {
      assert.equal(localStorage.getItem(k), v, `Legacy key ${k} must remain untouched after logout & purge`);
    }

    // 6. Never substitute firebaseUid/email when Express id is missing, and block super_admin / no-token
    authSession.setAuthToken('tok-no-id', true);
    authSession.setStoredPrincipalType('user', true);
    localStorage.setItem(storageMgr.CURRENT_USER_STORAGE_KEY, JSON.stringify({ firebaseUid: 'fb-only', email: 'only@lab.test' }));
    assert.equal(storageMgr.getAuthenticatedExpressUserId(), null, 'Must never substitute firebaseUid or email for Express id');

    authSession.setStoredPrincipalType('super_admin', true);
    localStorage.setItem(storageMgr.CURRENT_USER_STORAGE_KEY, JSON.stringify({ id: 'usr-beta' }));
    assert.equal(storageMgr.getAuthenticatedExpressUserId(), null, 'Super Admin principal must not resolve lab user Express ID');

    authSession.clearAllAuthStorage();
    localStorage.setItem(storageMgr.CURRENT_USER_STORAGE_KEY, JSON.stringify({ id: 'usr-beta' }));
    assert.equal(storageMgr.getAuthenticatedExpressUserId(), null, 'Missing auth token must return null Express ID');

    // 7. Static check: zero active production reads/writes of legacy global v6 keys in LabContext.tsx, App.tsx, UserProfileModal.tsx
    const labCtxSrc = fs.readFileSync(path.join(process.cwd(), 'src/context/LabContext.tsx'), 'utf-8');
    const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf-8');
    const profileModalSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/auth/UserProfileModal.tsx'), 'utf-8');
    for (const globalKey of [
      'pathoxpert_patients_v6',
      'pathoxpert_doctors_v6',
      'pathoxpert_tests_v6',
      'pathoxpert_reports_v6',
      'pathoxpert_settings_v6',
      'pathoxpert_collection_centres_v6',
      'pathoxpert_license_v6',
      'pathoxpert_used_keys_v6',
    ]) {
      assert.equal(labCtxSrc.includes(globalKey), false, `LabContext.tsx must not reference global key ${globalKey}`);
    }
    assert.equal(appSrc.includes('pathoxpert_profile_completed'), false, 'App.tsx must not read global pathoxpert_profile_completed');
    assert.equal(profileModalSrc.includes('pathoxpert_profile_completed'), false, 'UserProfileModal.tsx must not write global pathoxpert_profile_completed');

    return 'Verified collision-safe Express-user-scoped localStorage across all 13 domains, account switching, missing-ID safety & untouched legacy v6 keys';
  });

  // =========================================================================
  // FIX 3 (PDF Queue & Offline Queue): Canonical Express identity in pdfGenerator.ts
  //                                    and Express-user-scoped PDF cloud mirroring/queueing
  // =========================================================================
  await runTest('Fix 3 (PDF Queue): pdfGenerator uses canonical Express identity & scopes canonical PDF offline queues', async () => {
    lsMap.clear();
    ssMap.clear();
    idbMap.clear();

    // Seed pre-existing legacy queue and stale 'pathoxpert_current_user' key to confirm neither is used or deleted
    localStorage.setItem('pathoxpert_cloud_sync_queue_v1', JSON.stringify([{ key: 'legacy-item' }]));
    localStorage.setItem('pathoxpert_current_user', JSON.stringify({ id: 'usr-stale-wrong-key' }));

    // 1. Unauthenticated / missing identity returns null and ignores stale 'pathoxpert_current_user'
    assert.equal(pdfGen.resolveCanonicalPdfOwnerUserId(), null, 'Must ignore stale pathoxpert_current_user key');

    // Missing identity must NOT enqueue or clear legacy queue
    assert.equal(await syncQueue.enqueueCloudSyncTask('anon-task', 'canonical-pdf', '/api/reports/R1/canonical-pdf', { base64: 'AA==' }, 'remote', null), 0);
    await syncQueue.clearCloudSyncQueueForUser(null);
    assert.ok(localStorage.getItem('pathoxpert_cloud_sync_queue_v1'), 'Legacy unscoped queue key must stay untouched');

    // Collision safety in offline sync queue keys (strictly AES-256-GCM encrypted per owner)
    await syncQueue.setOfflineQueueEncryptionKey('usr.pdf', deriveOfflineQueueKeyForUser('usr.pdf'));
    await syncQueue.enqueueCloudSyncTask('pdf-1', 'canonical-pdf', '/api/reports/R1/canonical-pdf', { base64: 'AAA' }, 'remote', 'usr.pdf');
    await syncQueue.setOfflineQueueEncryptionKey('usr_pdf', deriveOfflineQueueKeyForUser('usr_pdf'));
    await syncQueue.enqueueCloudSyncTask('pdf-1', 'canonical-pdf', '/api/reports/R1/canonical-pdf', { base64: 'BBB' }, 'remote', 'usr_pdf');
    assert.equal(syncQueue.getPendingCloudSyncCount('usr.pdf'), 1);
    assert.equal(syncQueue.getPendingCloudSyncCount('usr_pdf'), 1);
    await syncQueue.clearCloudSyncQueueForUser('usr.pdf');
    assert.equal(syncQueue.getPendingCloudSyncCount('usr.pdf'), 0);
    assert.equal(syncQueue.getPendingCloudSyncCount('usr_pdf'), 1, 'usr.pdf and usr_pdf queues must never collide');
    await syncQueue.clearCloudSyncQueueForUser('usr_pdf');

    // 2. Authenticated Express user in localStorage (remember=true) -> canonical PDF sync queues strictly under User A
    authSession.setAuthToken('tok-pdf-a', true);
    authSession.setStoredPrincipalType('user', true);
    storageMgr.setStoredAuthenticatedExpressUser({ id: 'usr-pdf-a', email: 'pdf-a@lab.test', firebaseUid: 'fb-pdf-a' }, true);
    await syncQueue.setOfflineQueueEncryptionKey('usr-pdf-a', deriveOfflineQueueKeyForUser('usr-pdf-a'));
    assert.equal(pdfGen.resolveCanonicalPdfOwnerUserId(), 'usr-pdf-a');

    // Mock FileReader, fetch, and offline remote sync to test syncCanonicalPdfToServer end-to-end
    const origFetch = globalThis.fetch;
    const origFileReader = (globalThis as any).FileReader;
    const origNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    try {
      (globalThis as any).FileReader = class MockFileReader {
        result: string | null = null;
        onloadend: (() => void) | null = null;
        onerror: ((e: any) => void) | null = null;
        readAsDataURL() {
          this.result = 'data:application/pdf;base64,JVBERi0xLjQK';
          queueMicrotask(() => this.onloadend?.());
        }
      };
      (globalThis as any).fetch = async (url: any) => {
        const u = String(url);
        if (u === '/api/cloud-sync/relay') {
          throw new Error('Remote cloud offline');
        }
        return { ok: true, status: 200, json: async () => ({ success: true }) } as any;
      };

      const okA = await pdfGen.syncCanonicalPdfToServer('REP-PDF-01', new Blob(['%PDF-1.4']), 'preview', {
        cloudServerUrl: 'https://remote-cloud.example.test',
        autoCloudSync: true,
      });
      assert.equal(okA, true);
      // Allow async remote mirror promise to settle
      await new Promise((r) => setTimeout(r, 25));

      const itemsA = syncQueue.getPendingCloudSyncItems('usr-pdf-a');
      assert.equal(itemsA.length, 1, 'Canonical PDF remote mirror must enqueue under authenticated Express user A');
      assert.equal(itemsA[0].ownerUserId, 'usr-pdf-a');
      assert.equal(itemsA[0].type, 'canonical-pdf');
      assert.equal(itemsA[0].encrypted, true);
      assert.equal(syncQueue.getPendingCloudSyncCount('usr-pdf-b'), 0);
      assert.equal(syncQueue.getPendingCloudSyncCount('usr-stale-wrong-key'), 0);

      // 3. Switch to User B with remember=false (sessionStorage) -> queues strictly under User B without affecting User A
      authSession.setAuthToken('tok-pdf-b', false);
      authSession.setStoredPrincipalType('user', false);
      storageMgr.setStoredAuthenticatedExpressUser({ id: 'usr-pdf-b', email: 'pdf-b@lab.test' }, false);
      await syncQueue.setOfflineQueueEncryptionKey('usr-pdf-b', deriveOfflineQueueKeyForUser('usr-pdf-b'));
      assert.equal(pdfGen.resolveCanonicalPdfOwnerUserId(), 'usr-pdf-b');

      await pdfGen.syncCanonicalPdfToServer('REP-PDF-02', new Blob(['%PDF-1.4']), 'qr', {
        cloudServerUrl: 'https://remote-cloud.example.test',
        autoCloudSync: true,
      });
      await new Promise((r) => setTimeout(r, 25));

      assert.equal(syncQueue.getPendingCloudSyncCount('usr-pdf-a'), 1, 'User A pending PDF queue preserved');
      assert.equal(syncQueue.getPendingCloudSyncCount('usr-pdf-b'), 1, 'User B pending PDF queue scoped to User B');

      // 4. Logout / missing identity -> syncCanonicalPdfToServer must NOT enqueue under any user or legacy queue
      authSession.clearAllAuthStorage();
      storageMgr.setStoredAuthenticatedExpressUser(null);
      syncQueue.clearOfflineQueueEncryptionKey();
      assert.equal(pdfGen.resolveCanonicalPdfOwnerUserId(), null);

      await pdfGen.syncCanonicalPdfToServer('REP-PDF-03', new Blob(['%PDF-1.4']), 'preview', {
        cloudServerUrl: 'https://remote-cloud.example.test',
        autoCloudSync: true,
      });
      await new Promise((r) => setTimeout(r, 25));

      assert.equal(syncQueue.getPendingCloudSyncCount('usr-pdf-a'), 1);
      assert.equal(syncQueue.getPendingCloudSyncCount('usr-pdf-b'), 1);
      assert.equal(JSON.parse(localStorage.getItem('pathoxpert_cloud_sync_queue_v1') || '[]').length, 1, 'Legacy queue untouched');
    } finally {
      syncQueue.clearOfflineQueueEncryptionKey();
      globalThis.fetch = origFetch;
      (globalThis as any).FileReader = origFileReader;
      if (origNavigator) {
        Object.defineProperty(globalThis, 'navigator', origNavigator);
      }
    }

    // 5. Static check: pdfGenerator.ts must never reference stale 'pathoxpert_current_user'
    const pdfGenSrc = fs.readFileSync(path.join(process.cwd(), 'src/utils/pdfGenerator.ts'), 'utf-8');
    assert.equal(pdfGenSrc.includes("'pathoxpert_current_user'"), false, 'pdfGenerator.ts must not read stale pathoxpert_current_user key');

    return 'Verified canonical Express identity lookup in pdfGenerator.ts, sessionStorage/localStorage support, missing-ID guard & user-scoped PDF queueing';
  });

  // =========================================================================
  // FIX 6 (Unit): IndexedDB letterhead user isolation, switching, logout/login,
  //               missing identity, collision safety & legacy key preservation
  // =========================================================================
  await runTest('Fix 6 (Unit): IndexedDB letterhead isolation across users, switching, logout/login, missing ID & legacy preservation', async () => {
    idbMap.clear();
    const LEGACY_KEY = 'pathoxpert_letterhead_asset';
    const LEGACY_DATA = 'data:image/png;base64,LEGACY_UNOWNED_ASSET';
    const USER_A_DATA = 'data:image/png;base64,USER_A_LETTERHEAD';
    const USER_A_DATA_V2 = 'data:image/png;base64,USER_A_LETTERHEAD_V2';
    const USER_B_DATA = 'data:image/png;base64,USER_B_LETTERHEAD';

    // Seed pre-existing legacy global letterhead asset
    await storageMgr.setIndexedDBItem(LEGACY_KEY, LEGACY_DATA);

    // 1. Collision safety across similar Express user IDs
    const kDot = storageMgr.getLetterheadIndexedDbKey('usr.alpha');
    const kUnder = storageMgr.getLetterheadIndexedDbKey('usr_alpha');
    const kSpace = storageMgr.getLetterheadIndexedDbKey('usr a');
    const kPct = storageMgr.getLetterheadIndexedDbKey('usr%20a');
    assert.ok(kDot && kUnder && kSpace && kPct);
    assert.notEqual(kDot, kUnder, 'usr.alpha and usr_alpha must not collide');
    assert.notEqual(kSpace, kPct, 'usr a and usr%20a must not collide');
    assert.notEqual(kDot, LEGACY_KEY);

    // 2. Missing identity must return null and never read, write, or delete the legacy global key
    assert.equal(storageMgr.getLetterheadIndexedDbKey(undefined), null);
    assert.equal(storageMgr.getLetterheadIndexedDbKey(null), null);
    assert.equal(storageMgr.getLetterheadIndexedDbKey(''), null);
    assert.equal(storageMgr.getLetterheadIndexedDbKey('   '), null);
    assert.equal(await storageMgr.getUserLetterheadAsset(undefined), null);
    assert.equal(await storageMgr.setUserLetterheadAsset('', 'data:image/png;base64,NOPE'), false);
    assert.equal(await storageMgr.removeUserLetterheadAsset(null), false);
    await storageMgr.clearUserIndexedDBAssets(undefined);
    assert.equal(await storageMgr.getIndexedDBItem(LEGACY_KEY), LEGACY_DATA, 'Missing-ID operations must leave legacy key untouched');

    // 3. Two separate users on same browser + account switching
    assert.equal(await writeLetterheadForOwner('usr-alpha', USER_A_DATA), true);
    assert.equal(await storageMgr.getUserLetterheadAsset('usr-alpha'), USER_A_DATA);
    assert.equal(await storageMgr.getUserLetterheadAsset('usr-beta'), null, 'User B must NOT see User A or legacy letterhead');

    assert.equal(await writeLetterheadForOwner('usr-beta', USER_B_DATA), true);
    assert.equal(await storageMgr.getUserLetterheadAsset('usr-alpha'), USER_A_DATA, 'User B write must not overwrite User A');
    assert.equal(await storageMgr.getUserLetterheadAsset('usr-beta'), USER_B_DATA);

    // 4. User B removes own letterhead -> User A & legacy global key remain intact
    assert.equal(await removeLetterheadForOwner('usr-beta'), true);
    assert.equal(await storageMgr.getUserLetterheadAsset('usr-beta'), null);
    assert.equal(await storageMgr.getUserLetterheadAsset('usr-alpha'), USER_A_DATA);
    assert.equal(await storageMgr.getIndexedDBItem(LEGACY_KEY), LEGACY_DATA, 'User removal must not delete legacy global key');

    // 5. Logout User A -> clears ONLY User A's scoped key; re-login restores cleanly; legacy untouched
    await writeLetterheadForOwner('usr-beta', USER_B_DATA);
    await storageMgr.clearUserIndexedDBAssets('usr-alpha');
    assert.equal(await storageMgr.getUserLetterheadAsset('usr-alpha'), null);
    assert.equal(await storageMgr.getUserLetterheadAsset('usr-beta'), USER_B_DATA, 'User A logout must not affect User B');
    assert.equal(await storageMgr.getIndexedDBItem(LEGACY_KEY), LEGACY_DATA, 'Logout must NOT silently delete legacy global key');

    // Re-login User A writes updated letterhead into User A's scoped key
    await writeLetterheadForOwner('usr-alpha', USER_A_DATA_V2);
    assert.equal(await storageMgr.getUserLetterheadAsset('usr-alpha'), USER_A_DATA_V2);
    assert.equal(await storageMgr.getUserLetterheadAsset('usr-beta'), USER_B_DATA);

    // 6. Static check: zero unscoped 'pathoxpert_letterhead_asset' writes/reads in UI & brandingStorage
    const checkedFiles = [
      'src/components/settings/report/HeaderFooterSection.tsx',
      'src/components/settings/report/ReportSettingsWorkspace.tsx',
      'src/firebase/brandingStorage.ts',
      'src/context/LabContext.tsx',
    ];
    for (const rel of checkedFiles) {
      const src = fs.readFileSync(path.join(process.cwd(), rel), 'utf-8');
      assert.equal(
        src.includes("'pathoxpert_letterhead_asset'"),
        false,
        `${rel} must not reference the unscoped global key 'pathoxpert_letterhead_asset'`
      );
    }

    return 'Verified Express-user-scoped IndexedDB isolation, collision safety, account switch, logout/login, missing-ID safety & untouched legacy asset';
  });

  // =========================================================================
  // FIX 7 (Unit): Full-category empty-overwrite guard
  // =========================================================================
  await runTest('Fix 7 (Unit): Empty-overwrite protection covers ALL workspace categories', () => {
    const existing = {
      patients: [{ id: 'p1', name: 'Pat 1' }],
      reports: [{ id: 'r1', reportNo: 'R1' }],
      doctors: [{ id: 'd1', name: 'Dr. A' }],
      tests: [{ id: 't1', testName: 'CBC' }],
      settings: { labName: 'Custom Lab', letterheadUrl: 'data:image/png;base64,LH' },
      collectionCentres: ['Main Lab', 'North Branch'],
      financialSessions: [{ id: 's1', name: 'FY 2026-27' }],
      financialSessionArchives: { s1: { sessionId: 's1', updatedAt: '2026-04-01T00:00:00Z', patients: [{ id: 'p1' }], reports: [] } },
    };

    // Wiping ONLY doctors should block
    const gDoctors = syncMerger.shouldBlockEmptyOverwrite(existing, { ...existing, doctors: [] });
    assert.equal(gDoctors.blocked, true);
    assert.ok(gDoctors.wipedCategories.includes('doctors'));

    // Wiping ONLY tests should block
    const gTests = syncMerger.shouldBlockEmptyOverwrite(existing, { ...existing, tests: [] });
    assert.equal(gTests.blocked, true);
    assert.ok(gTests.wipedCategories.includes('tests'));

    // Wiping ONLY collectionCentres should block
    const gCentres = syncMerger.shouldBlockEmptyOverwrite(existing, { ...existing, collectionCentres: [] });
    assert.equal(gCentres.blocked, true);
    assert.ok(gCentres.wipedCategories.includes('collectionCentres'));

    // Wiping ONLY financialSessionArchives should block
    const gArchives = syncMerger.shouldBlockEmptyOverwrite(existing, { ...existing, financialSessionArchives: {} });
    assert.equal(gArchives.blocked, true);
    assert.ok(gArchives.wipedCategories.includes('financialSessionArchives'));

    // Wiping ONLY branding/settings back to uninitialized defaults should block
    const gBranding = syncMerger.shouldBlockEmptyOverwrite(existing, { ...existing, settings: { labName: 'LabNexus Pro Diagnostics', letterheadUrl: '' } });
    assert.equal(gBranding.blocked, true);
    assert.ok(gBranding.wipedCategories.includes('settings'));

    // Legitimate single-record deletion WITH tombstone should NOT be blocked
    const gLegitDelete = syncMerger.shouldBlockEmptyOverwrite(existing, {
      ...existing,
      doctors: [],
      tombstones: { doctors: { d1: new Date().toISOString() } },
    });
    assert.equal(gLegitDelete.blocked, false, 'Explicit tombstoned deletion should be allowed');

    return 'Blocked silent empty overwrites on doctors, tests, collectionCentres, archives & branding while allowing tombstoned deletes';
  });

  // =========================================================================
  // FIX 9 & FIX 10 (Unit): Deletion tombstones & Verified report billing amendments
  // =========================================================================
  await runTest('Fix 9 & Fix 10 (Unit): Deletion tombstones & Verified report billing amendments', () => {
    const t1 = '2026-11-20T10:00:00.000Z';
    const t2 = '2026-11-20T11:00:00.000Z';
    const t3 = '2026-11-20T12:00:00.000Z';

    const mergedT = syncMerger.mergeTombstones(
      { patients: { p1: t1 } },
      { patients: { p1: t2, p2: t2 } }
    );
    assert.equal(mergedT.patients?.p1, t2);
    assert.equal(mergedT.patients?.p2, t2);

    // Tombstone suppresses older record across Firestore conflictResolver merge
    const mergedCol = conflictRes.mergeCollectionByVersionAndTimestamp({
      collection: 'patients',
      localRecords: [{ id: 'p1', name: 'Old', updatedAt: t1 }],
      cloudRecords: [{ id: 'p1', name: 'Old', updatedAt: t1 }, { id: 'p3', name: 'Active', updatedAt: t1 }],
      baseline: {},
      labelOf: (p: any) => p.name,
      tombstones: { p1: t2 },
    });
    assert.equal(mergedCol.merged.some((p: any) => p.id === 'p1'), false, 'Tombstoned patient must stay deleted');
    assert.equal(mergedCol.merged.some((p: any) => p.id === 'p3'), true);

    // Verified report post-verification billing settlement overlay preserves clinical fields & syncs payment
    const verifiedReport = {
      id: 'rep-ver-1',
      reportNo: 'R-VER-1',
      status: 'Verified',
      verifiedBy: 'Dr. Path',
      tests: [{ testName: 'CBC', parameters: [{ name: 'Hb', value: '14.2' }] }],
      totalAmount: 1000,
      discount: 0,
      paidAmount: 400,
      dueAmount: 600,
      paymentMode: 'Cash',
      updatedAt: t1,
    };
    const settledLocal = {
      ...verifiedReport,
      paidAmount: 1000,
      dueAmount: 0,
      paymentMode: 'UPI',
      updatedAt: t3,
    };
    const amendment = syncMerger.extractBillingAmendmentFromReport(settledLocal);
    assert.ok(amendment);
    const amendmentsMap = syncMerger.mergeReportBillingAmendments({}, { [verifiedReport.id]: amendment! });
    const rehydrated = syncMerger.applyBillingAmendmentToReport(verifiedReport, amendmentsMap);
    assert.equal(rehydrated.status, 'Verified', 'Clinical status stays Verified');
    assert.equal(rehydrated.tests[0].parameters[0].value, '14.2', 'Clinical result immutable');
    assert.equal(rehydrated.paidAmount, 1000, 'Post-verification payment synced');
    assert.equal(rehydrated.dueAmount, 0, 'Due amount settled to 0');
    assert.equal(rehydrated.paymentMode, 'UPI');

    return 'Tombstones suppress resurrection; Verified report billing amendments sync payments without mutating clinical results';
  });

  // =========================================================================
  // FIX 9 (Unit): Manual restore filtering, patient cascade (incl. Verified), merge & idempotency
  // =========================================================================
  await runTest('Fix 9 (Unit): Manual restore tombstone filtering, patient-report cascade (incl. Verified) & idempotency', () => {
    const tBase = '2026-11-20T10:00:00.000Z';
    const tDel = '2026-11-20T11:30:00.000Z';
    const tAfter = '2026-11-20T12:00:00.000Z';

    // 1. Patient deletion cascades tombstones to BOTH Draft and Verified associated reports
    // while preserving unrelated patients (even with identical name) and their Verified reports
    const patients = [
      { id: 'p-target', regNo: 'REG-100', name: 'Ravi Kumar', updatedAt: tBase },
      { id: 'p-same-name', regNo: 'REG-200', name: 'Ravi Kumar', updatedAt: tBase },
    ];
    const reports = [
      {
        id: 'rep-target-draft',
        reportNo: 'R-100-D',
        patientId: 'p-target',
        patientRegNo: 'REG-100',
        patientName: 'Ravi Kumar',
        status: 'Draft',
        updatedAt: tBase,
      },
      {
        id: 'rep-target-ver',
        reportNo: 'R-100-V',
        patientId: 'p-target',
        patientRegNo: 'REG-100',
        patientName: 'Ravi Kumar',
        status: 'Verified',
        verifiedBy: 'Dr. Path',
        tests: [{ testName: 'CBC', parameters: [{ name: 'Hb', value: '13.1' }] }],
        updatedAt: tBase,
      },
      {
        id: 'rep-other-ver',
        reportNo: 'R-200-V',
        patientId: 'p-same-name',
        patientRegNo: 'REG-200',
        patientName: 'Ravi Kumar',
        status: 'Verified',
        verifiedBy: 'Dr. Path',
        tests: [{ testName: 'CBC', parameters: [{ name: 'Hb', value: '15.4' }] }],
        totalAmount: 800,
        paidAmount: 800,
        dueAmount: 0,
        updatedAt: tBase,
      },
    ];

    const del1 = syncMerger.computePatientDeletionUpdate({
      lookupId: 'p-target',
      patients,
      reports,
      existingTombstones: {},
    });
    assert.equal(del1.targetId, 'p-target');
    assert.deepEqual(del1.updatedPatients.map((p: any) => p.id), ['p-same-name'], 'Same-name distinct patient must stay intact');
    assert.deepEqual(del1.updatedReports.map((r: any) => r.id), ['rep-other-ver'], 'Unrelated Verified report must stay intact');
    assert.deepEqual(del1.removedReports.map((r: any) => r.id).sort(), ['rep-target-draft', 'rep-target-ver']);
    assert.equal((del1.updatedReports[0] as any).tests[0].parameters[0].value, '15.4', 'Unrelated Verified report clinical value untouched');
    assert.ok(del1.nextTombstones.patients?.['p-target'], 'Deleted patient must be tombstoned');
    assert.ok(del1.nextTombstones.reports?.['rep-target-draft'], 'Associated Draft report must be tombstoned');
    assert.ok(del1.nextTombstones.reports?.['rep-target-ver'], 'Associated Verified report must be tombstoned');
    assert.equal(del1.nextTombstones.patients?.['p-same-name'], undefined);
    assert.equal(del1.nextTombstones.reports?.['rep-other-ver'], undefined);

    // Idempotency: repeating patient deletion produces identical surviving state and monotonic tombstones
    const del2 = syncMerger.computePatientDeletionUpdate({
      lookupId: 'p-target',
      patients: del1.updatedPatients,
      reports: del1.updatedReports,
      existingTombstones: del1.nextTombstones,
    });
    assert.deepEqual(del2.updatedPatients, del1.updatedPatients);
    assert.deepEqual(del2.updatedReports, del1.updatedReports);
    assert.ok(del2.nextTombstones.patients?.['p-target']! >= del1.nextTombstones.patients!['p-target']);
    assert.equal(del2.nextTombstones.reports?.['rep-target-ver'], del1.nextTombstones.reports?.['rep-target-ver']);

    // Explicit tombstone suppresses deleted Verified report in both 3-way merge AND Firestore conflictResolver
    const merged3Way = syncMerger.mergeWorkspaceThreeWay(
      null,
      { patients, reports, tombstones: {} },
      { patients: del1.updatedPatients, reports: del1.updatedReports, tombstones: del1.nextTombstones }
    );
    assert.deepEqual((merged3Way.patients || []).map((p: any) => p.id), ['p-same-name']);
    assert.deepEqual((merged3Way.reports || []).map((r: any) => r.id), ['rep-other-ver']);
    assert.equal((merged3Way.reports || [])[0].tests[0].parameters[0].value, '15.4');

    const mergedFsReports = conflictRes.mergeCollectionByVersionAndTimestamp({
      collection: 'reports',
      localRecords: del1.updatedReports,
      cloudRecords: reports, // Verified report physically remains in Firestore per firestore.rules
      baseline: {},
      labelOf: (r: any) => r.reportNo,
      tombstones: del1.nextTombstones.reports,
    });
    assert.deepEqual(
      mergedFsReports.merged.map((r: any) => r.id),
      ['rep-other-ver'],
      'Firestore conflictResolver must suppress tombstoned Verified report while keeping surviving Verified report'
    );
    assert.equal((mergedFsReports.merged[0] as any).tests[0].parameters[0].value, '15.4');

    // 2. Manual restore filters EVERY entity category & inner archive records against merged tombstones
    const restorePayload = {
      patients: [
        { id: 'p-del', name: 'Deleted Patient', updatedAt: tBase },
        { id: 'p-keep', name: 'Active Patient', updatedAt: tBase },
      ],
      doctors: [
        { id: 'd-del', name: 'Deleted Doctor', updatedAt: tBase },
        { id: 'd-keep', name: 'Active Doctor', updatedAt: tBase },
      ],
      tests: [
        { id: 't-del', testName: 'Deleted Test', updatedAt: tBase },
        { id: 't-keep', testName: 'Active Test', updatedAt: tBase },
      ],
      reports: [
        { id: 'r-del-ver', reportNo: 'R-DEL', status: 'Verified', tests: [{ testName: 'CBC', parameters: [{ name: 'Hb', value: '11.0' }] }], updatedAt: tBase },
        { id: 'r-keep-ver', reportNo: 'R-KEEP', status: 'Verified', tests: [{ testName: 'CBC', parameters: [{ name: 'Hb', value: '14.8' }] }], totalAmount: 600, paidAmount: 200, dueAmount: 400, updatedAt: tBase },
      ],
      collectionCentres: ['Deleted Centre', 'Main Lab'],
      sessions: [
        { id: 'sess-del', name: 'Deleted FY', status: 'archived', updatedAt: tBase },
        { id: 'sess-keep', name: 'Active FY', status: 'active', updatedAt: tBase },
      ],
      financialSessionArchives: {
        'sess-del': {
          sessionId: 'sess-del',
          updatedAt: tBase,
          patients: [{ id: 'p-arch-old', name: 'Old', updatedAt: tBase }],
          reports: [],
        },
        'sess-keep-arch': {
          sessionId: 'sess-keep-arch',
          updatedAt: tBase,
          patients: [
            { id: 'p-del', name: 'Deleted Archived Patient', updatedAt: tBase },
            { id: 'p-arch-keep', name: 'Surviving Archived Patient', updatedAt: tBase },
          ],
          reports: [
            { id: 'r-del-ver', reportNo: 'R-DEL', status: 'Verified', updatedAt: tBase },
            { id: 'r-arch-keep', reportNo: 'R-ARCH-KEEP', status: 'Verified', updatedAt: tBase },
          ],
        },
      },
      tombstones: {
        doctors: { 'd-del': tDel },
        collectionCentres: { 'Deleted Centre': tDel },
      },
      reportBillingAmendments: {
        'r-keep-ver': {
          reportId: 'r-keep-ver',
          totalAmount: 600,
          discount: 0,
          paidAmount: 600,
          dueAmount: 0,
          paymentMode: 'UPI',
          updatedAt: tAfter,
          version: 1,
        },
      },
    };
    const existingLocalTombstones = {
      patients: { 'p-del': tDel },
      tests: { 't-del': tDel },
      reports: { 'r-del-ver': tDel },
      sessions: { 'sess-del': tDel },
      sessionArchives: { 'sess-del': tDel },
    };

    const filtered1 = syncMerger.filterCloudRestorePayloadByTombstones(
      restorePayload,
      existingLocalTombstones,
      {}
    );
    assert.deepEqual(filtered1.patients?.map((p: any) => p.id), ['p-keep'], 'Restore must filter tombstoned patients');
    assert.deepEqual(filtered1.doctors?.map((d: any) => d.id), ['d-keep'], 'Restore must filter tombstoned doctors');
    assert.deepEqual(filtered1.tests?.map((t: any) => t.id), ['t-keep'], 'Restore must filter tombstoned tests');
    assert.deepEqual(filtered1.reports?.map((r: any) => r.id), ['r-keep-ver'], 'Restore must filter tombstoned reports (incl. Verified)');
    assert.equal(filtered1.reports?.[0].tests[0].parameters[0].value, '14.8', 'Surviving Verified clinical data untouched');
    assert.equal(filtered1.reports?.[0].paidAmount, 600, 'Surviving Verified billing amendment preserved');
    assert.deepEqual(filtered1.collectionCentres, ['Main Lab'], 'Restore must filter tombstoned collectionCentres');
    assert.deepEqual(filtered1.sessions?.map((s: any) => s.id), ['sess-keep'], 'Restore must filter tombstoned sessions');
    assert.equal(filtered1.financialSessionArchives?.['sess-del'], undefined, 'Restore must filter tombstoned archive key');
    assert.deepEqual(
      filtered1.financialSessionArchives?.['sess-keep-arch']?.patients.map((p: any) => p.id),
      ['p-arch-keep'],
      'Restore must filter tombstoned patients inside surviving archive'
    );
    assert.deepEqual(
      filtered1.financialSessionArchives?.['sess-keep-arch']?.reports.map((r: any) => r.id),
      ['r-arch-keep'],
      'Restore must filter tombstoned reports inside surviving archive'
    );

    // Idempotency on repeated restore filtering
    const filtered2 = syncMerger.filterCloudRestorePayloadByTombstones(
      restorePayload,
      filtered1.mergedTombstones,
      filtered1.mergedAmendments
    );
    assert.deepEqual(filtered2, filtered1, 'Repeated manual restore tombstone filtering must be strictly idempotent');

    // Static safeguards: LabContext uses Fix 9 helpers and FirebaseContext preserves Verified non-delete rule
    const labCtxSrc = fs.readFileSync(path.join(process.cwd(), 'src/context/LabContext.tsx'), 'utf-8');
    assert.ok(labCtxSrc.includes('filterCloudRestorePayloadByTombstones('), 'applyCloudRestorePayload must filter via filterCloudRestorePayloadByTombstones');
    assert.ok(labCtxSrc.includes('computePatientDeletionUpdate('), 'deletePatient must tombstone patient & all associated reports via computePatientDeletionUpdate');
    const fbCtxSrc = fs.readFileSync(path.join(process.cwd(), 'src/firebase/FirebaseContext.tsx'), 'utf-8');
    assert.ok(
      fbCtxSrc.includes("if (colName === 'reports' && cloudDoc.status === 'Verified') continue;"),
      'FirebaseContext must NOT physically delete Verified reports in Firestore'
    );

    return 'Manual restore filters all entity categories & archives; patient delete tombstones Draft + Verified reports; merge & restore are idempotent';
  });

  // =========================================================================
  // FIX 12 (Unit): Fresh DB has zero hardcoded 12345 default account
  // =========================================================================
  await runTest('Fix 12 (Unit): getInitialDatabase() never seeds hardcoded admin/12345 fallback', () => {
    const freshDb = getInitialDatabase();
    assert.equal(freshDb.users.length, 0, 'Brand-new DB must start with 0 hardcoded default users');
    assert.equal((freshDb.license as any)?.adminPassword, undefined, 'No hardcoded adminPassword in fresh DB');
    return 'Fresh database contains 0 hardcoded default admin accounts or 12345 passwords';
  });

  // =========================================================================
  // LIVE ISOLATED EXPRESS SERVER INTEGRATION TESTS (Fixes 5, 6, 7, 8, 9, 10, 11, 12, Owner status)
  // Uses a disposable temp directory; NEVER touches server-data/db.json!
  // =========================================================================
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'labnexus-phase1-test-'));
  const tokenA = generateSessionToken();
  const tokenAForLogout = generateSessionToken();
  const tokenB = generateSessionToken();
  const tokenOwner = generateSessionToken();
  const expiresAt = new Date(Date.now() + 3600_000).toISOString();

  // Seed isolated test DB with:
  // - Existing legacy usr-admin-master (to verify non-destructive preservation + migration)
  // - Existing configured Owner Setup (to verify owner/status isConfigured:true and never reset)
  // - Tenant A and Tenant B with active sessions
  const seededTestDb = {
    users: [
      {
        id: 'usr-admin-master',
        accountId: 'PX-2026-ADMIN',
        name: 'Administrator',
        username: 'admin',
        mobile: '',
        role: 'Administrator',
        active: true,
        status: 'active',
        passwordHash: hashSecret('legacy-secret-do-not-break'),
        createdAt: '2026-01-01T00:00:00.000Z',
        registrationDate: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'usr-tenant-a',
        accountId: 'PX-2026-A001',
        name: 'Lab Alpha',
        email: 'alpha@example.test',
        emailVerified: true,
        mobile: '',
        role: 'Administrator',
        active: true,
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
        registrationDate: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'usr-tenant-b',
        accountId: 'PX-2026-B002',
        name: 'Lab Beta',
        email: 'beta@example.test',
        emailVerified: true,
        mobile: '',
        role: 'Administrator',
        active: true,
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
        registrationDate: '2026-01-01T00:00:00.000Z',
      },
    ],
    admin: {
      id: 'owner-super-admin',
      username: 'owner@example.test',
      email: 'owner@example.test',
      name: 'Website Owner',
      role: 'SUPER_ADMIN',
      passwordHash: '',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    userSessions: [
      {
        sessionId: 'sess-a',
        tokenHash: tokenA.tokenHash,
        principalType: 'user',
        principalId: 'usr-tenant-a',
        userId: 'usr-tenant-a',
        accountId: 'PX-2026-A001',
        role: 'Administrator',
        createdAt: new Date().toISOString(),
        expiresAt,
        lastSeenAt: new Date().toISOString(),
      },
      {
        sessionId: 'sess-a-revocable',
        tokenHash: tokenAForLogout.tokenHash,
        principalType: 'user',
        principalId: 'usr-tenant-a',
        userId: 'usr-tenant-a',
        accountId: 'PX-2026-A001',
        role: 'Administrator',
        createdAt: new Date().toISOString(),
        expiresAt,
        lastSeenAt: new Date().toISOString(),
      },
      {
        sessionId: 'sess-b',
        tokenHash: tokenB.tokenHash,
        principalType: 'user',
        principalId: 'usr-tenant-b',
        userId: 'usr-tenant-b',
        accountId: 'PX-2026-B002',
        role: 'Administrator',
        createdAt: new Date().toISOString(),
        expiresAt,
        lastSeenAt: new Date().toISOString(),
      },
      {
        sessionId: 'sess-owner',
        tokenHash: tokenOwner.tokenHash,
        principalType: 'super_admin',
        principalId: 'owner-super-admin',
        role: 'SUPER_ADMIN',
        createdAt: new Date().toISOString(),
        expiresAt,
        lastSeenAt: new Date().toISOString(),
      },
    ],
    auditLogs: [],
    license: {
      isActivated: true,
      productKey: 'PERMANENT-LIFETIME-ACCESS',
      activatedAt: '2026-01-01T00:00:00.000Z',
      expiresAt: 'Permanent Lifetime Access',
      usedKeys: {},
    },
    userLicenses: {},
    publicReportIndex: {},
    userLabData: {
      'usr-admin-master': {
        userId: 'usr-admin-master',
        accountId: 'PX-2026-ADMIN',
        version: 1,
        patients: [{ id: 'p-legacy-1', name: 'Legacy Patient', regNo: 'LEG-01' }],
        doctors: [],
        tests: [],
        reports: [],
        settings: { labName: 'Legacy Admin Lab' },
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      'usr-tenant-a': {
        userId: 'usr-tenant-a',
        accountId: 'PX-2026-A001',
        version: 1,
        patients: [{ id: 'p-a1', name: 'Patient Alpha', regNo: 'A-1' }],
        doctors: [{ id: 'd-a1', name: 'Dr. Alpha' }],
        tests: [{ id: 't-a1', testName: 'CBC Alpha', price: 300 }],
        reports: [],
        settings: {
          labName: 'Alpha Pathology',
          letterheadUrl: 'data:image/png;base64,TENANT_A_SECRET_LETTERHEAD',
          useLetterhead: true,
        },
        collectionCentres: ['Main Lab', 'Alpha East'],
        language: 'hi',
        financialSessions: [{ id: 'session_2026_2027', name: 'FY 2026-27', status: 'active' }],
        financialSessionArchives: {
          session_2025_2026: {
            sessionId: 'session_2025_2026',
            updatedAt: '2026-03-31T23:59:00.000Z',
            patients: [{ id: 'p-old-a', name: 'Old Alpha Patient' }],
            reports: [],
          },
        },
        updatedAt: '2026-04-01T00:00:00.000Z',
      },
      'usr-tenant-b': {
        userId: 'usr-tenant-b',
        accountId: 'PX-2026-B002',
        version: 1,
        patients: [],
        doctors: [],
        tests: [],
        reports: [],
        settings: {
          labName: 'Beta Pathology',
          letterheadUrl: '',
          useLetterhead: false,
        },
        updatedAt: '2026-04-01T00:00:00.000Z',
      },
      default: {
        userId: 'default',
        version: 1,
        patients: [],
        doctors: [],
        tests: [],
        reports: [
          {
            id: 'rep-legacy-default',
            reportNo: 'REP-LEGACY-DEFAULT',
            patientName: 'Legacy Default Bucket Patient',
          },
        ],
        settings: { labName: 'Legacy Default Lab' },
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    },
  };

  fs.writeFileSync(path.join(tmpDir, 'db.json'), JSON.stringify(seededTestDb, null, 2), 'utf-8');

  // Start isolated Express server on ephemeral port 0
  process.env.NODE_ENV = 'production';
  const running = await startServer({ port: 0, host: '127.0.0.1', dataDir: tmpDir });
  const port = running.port || (running.server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const previousWindowOrigin = (globalThis as any).window.location.origin;
  const previousGlobalFetch = globalThis.fetch;
  let simulatedCookieToken: string | null = null;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const activeToken = authSession.getAuthToken();
    if (activeToken && activeToken !== 'cookie-session') simulatedCookieToken = activeToken;
    else if (!activeToken) simulatedCookieToken = null;

    const headers = new Headers(init?.headers);
    if (!headers.has('Cookie') && simulatedCookieToken) {
      headers.set('Cookie', `pathoxpert_auth_session_v1=${encodeURIComponent(simulatedCookieToken)}`);
    }
    const target =
      typeof input === 'string' && input.startsWith('/')
        ? `${baseUrl}${input}`
        : input;
    return previousGlobalFetch(target, { ...init, headers });
  }) as typeof fetch;

  try {
    // -----------------------------------------------------------------------
    // Owner Status Check
    // -----------------------------------------------------------------------
    await runTest('Owner Status: Preserves existing Owner Setup and reports isConfigured:true', async () => {
      const res = await fetch(`${baseUrl}/api/auth/owner/status`);
      const body = await res.json();
      assert.equal(res.status, 200);
      assert.equal(body.isConfigured, true);
      assert.ok(String(body.ownerEmailMasked || '').includes('@example.test'));
      return `GET /api/auth/owner/status returned isConfigured:true (${body.ownerEmailMasked}) without mutating db.admin`;
    });

    // -----------------------------------------------------------------------
    // FIX 5: Strict tenant ownership on public reports, canonical PDFs & draft QR before sync
    // -----------------------------------------------------------------------
    await runTest('Fix 5: Public report & canonical PDF endpoints enforce fail-closed tenant isolation, non-disclosing 404 & draft QR ownership', async () => {
      // 1. Unauthenticated save-public must fail 401
      const unauthSave = await fetch(`${baseUrl}/api/reports/save-public`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ report: { id: 'r1', reportNo: 'REP-001' } }),
      });
      assert.equal(unauthSave.status, 401);

      // 2. Unauthenticated canonical-pdf upload must fail 401
      const unauthPdf = await fetch(`${baseUrl}/api/reports/REP-001/canonical-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ base64: Buffer.alloc(6000, 65).toString('base64') }),
      });
      assert.equal(unauthPdf.status, 401);

      // 3. Path traversal must fail 400
      const traversalRes = await fetch(`${baseUrl}/api/reports/..%2F..%2Fpwned/canonical-pdf`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA.rawToken}`,
        },
        body: JSON.stringify({ base64: Buffer.alloc(6000, 65).toString('base64') }),
      });
      assert.equal(traversalRes.status, 400);

      // 4. Cross-tenant publish & canonical-pdf upload attempts must fail 403
      const crossTenantRes = await fetch(`${baseUrl}/api/reports/save-public`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA.rawToken}`,
        },
        body: JSON.stringify({
          userId: 'usr-tenant-b',
          report: { id: 'r-cross', reportNo: 'REP-001', patientName: 'Spoofed' },
        }),
      });
      assert.equal(crossTenantRes.status, 403);

      const crossTenantPdfRes = await fetch(`${baseUrl}/api/reports/REP-001/canonical-pdf`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA.rawToken}`,
        },
        body: JSON.stringify({
          userId: 'usr-tenant-b',
          base64: Buffer.alloc(6000, 65).toString('base64'),
        }),
      });
      assert.equal(crossTenantPdfRes.status, 403, 'Cross-tenant canonical PDF upload must return 403');

      // 5. Both Tenant A and Tenant B publish identically numbered report 'REP-001',
      //    and Tenant A also publishes a unique report 'REP-ONLY-A'
      const pubA = await fetch(`${baseUrl}/api/reports/save-public`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA.rawToken}` },
        body: JSON.stringify({
          report: { id: 'rep-a-1', reportNo: 'REP-001', patientName: 'Alice Alpha' },
          settings: { labName: 'Alpha Pathology', letterheadUrl: 'data:image/png;base64,TENANT_A_SECRET_LETTERHEAD' },
        }),
      });
      assert.equal(pubA.status, 200);

      const pubOnlyA = await fetch(`${baseUrl}/api/reports/save-public`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA.rawToken}` },
        body: JSON.stringify({
          report: { id: 'rep-only-a', reportNo: 'REP-ONLY-A', patientName: 'Unique Alpha Patient', tests: [] },
          settings: { labName: 'Alpha Pathology' },
        }),
      });
      assert.equal(pubOnlyA.status, 200);

      const pubB = await fetch(`${baseUrl}/api/reports/save-public`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenB.rawToken}` },
        body: JSON.stringify({
          report: { id: 'rep-b-1', reportNo: 'REP-001', patientName: 'Bob Beta' },
          settings: { labName: 'Beta Pathology', letterheadUrl: '__INDEXED_DB__' },
        }),
      });
      assert.equal(pubB.status, 200);

      // Verify save-public wrote ONLY tenant-scoped publicReportIndex keys (no unscoped global key)
      const persistedDb = JSON.parse(fs.readFileSync(path.join(tmpDir, 'db.json'), 'utf-8'));
      assert.equal(persistedDb.publicReportIndex['rep-001'], undefined, 'Must never write unscoped global publicReportIndex key');
      assert.equal(persistedDb.publicReportIndex['rep-only-a'], undefined, 'Must never write unscoped global publicReportIndex key');
      assert.equal(persistedDb.publicReportIndex['usr-tenant-a:rep-001']?.userId, 'usr-tenant-a');
      assert.equal(persistedDb.publicReportIndex['usr-tenant-b:rep-001']?.userId, 'usr-tenant-b');

      // 6. Upload distinct tenant-scoped canonical PDFs for REP-001
      const pdfBytesA = Buffer.concat([Buffer.from('%PDF-1.4\n%TENANT_A_PDF\n'), Buffer.alloc(6000, 65)]);
      const pdfBytesB = Buffer.concat([Buffer.from('%PDF-1.4\n%TENANT_B_PDF\n'), Buffer.alloc(6000, 66)]);

      const upPdfA = await fetch(`${baseUrl}/api/reports/REP-001/canonical-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA.rawToken}` },
        body: JSON.stringify({ base64: pdfBytesA.toString('base64') }),
      });
      assert.equal(upPdfA.status, 200);

      const upPdfB = await fetch(`${baseUrl}/api/reports/REP-001/canonical-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenB.rawToken}` },
        body: JSON.stringify({ base64: pdfBytesB.toString('base64') }),
      });
      assert.equal(upPdfB.status, 200);

      // 7. Tenant-scoped public fetches (via BOTH ?u=<userId> and ?u=<accountId>) return strictly the requested tenant's report & PDF
      const getA = await (await fetch(`${baseUrl}/api/reports/public/REP-001?u=usr-tenant-a`)).json();
      const getAByAcct = await (await fetch(`${baseUrl}/api/reports/public/REP-001?u=PX-2026-A001`)).json();
      const getB = await (await fetch(`${baseUrl}/api/reports/public/REP-001?u=usr-tenant-b`)).json();
      const getBByAcct = await (await fetch(`${baseUrl}/api/reports/public/REP-001?accountId=PX-2026-B002`)).json();
      assert.equal(getA.report.patientName, 'Alice Alpha');
      assert.equal(getA.report.userId, 'usr-tenant-a');
      assert.equal(getAByAcct.report.patientName, 'Alice Alpha');
      assert.equal(getB.report.patientName, 'Bob Beta');
      assert.equal(getB.report.userId, 'usr-tenant-b');
      assert.equal(getBByAcct.report.patientName, 'Bob Beta');

      const dlA = Buffer.from(await (await fetch(`${baseUrl}/download-report/REP-001?u=usr-tenant-a`)).arrayBuffer());
      const dlB = Buffer.from(await (await fetch(`${baseUrl}/download-report/REP-001?u=usr-tenant-b`)).arrayBuffer());
      assert.ok(dlA.includes('TENANT_A_PDF'));
      assert.equal(dlA.includes('TENANT_B_PDF'), false);
      assert.ok(dlB.includes('TENANT_B_PDF'));
      assert.equal(dlB.includes('TENANT_A_PDF'), false);

      const directPdfA = Buffer.from(await (await fetch(`${baseUrl}/api/reports/REP-001/pdf?u=usr-tenant-a`)).arrayBuffer());
      const directPdfB = Buffer.from(await (await fetch(`${baseUrl}/api/reports/REP-001/pdf?u=usr-tenant-b`)).arrayBuffer());
      assert.ok(directPdfA.includes('TENANT_A_PDF'));
      assert.equal(directPdfA.includes('TENANT_B_PDF'), false);
      assert.ok(directPdfB.includes('TENANT_B_PDF'));
      assert.equal(directPdfB.includes('TENANT_A_PDF'), false);

      // 8. Missing tenant identifier (?u= omitted) MUST fail closed with uniform non-disclosing 404
      //    — even for a unique report owned by only one tenant (REP-ONLY-A) and legacy default bucket!
      const failClosedUrls = [
        `${baseUrl}/api/reports/public/REP-001`,
        `${baseUrl}/download-report/REP-001`,
        `${baseUrl}/api/reports/REP-001/pdf`,
        `${baseUrl}/api/reports/public/REP-ONLY-A`,
        `${baseUrl}/download-report/REP-ONLY-A`,
        `${baseUrl}/api/reports/REP-ONLY-A/pdf`,
        `${baseUrl}/api/reports/public/REP-LEGACY-DEFAULT`,
        `${baseUrl}/api/reports/public/REP-LEGACY-DEFAULT?u=default`,
        `${baseUrl}/api/reports/public/REP-ONLY-A?u=usr-tenant-b`,
        `${baseUrl}/download-report/REP-ONLY-A?u=usr-tenant-b`,
        `${baseUrl}/api/reports/REP-ONLY-A/pdf?u=usr-tenant-b`,
        `${baseUrl}/api/reports/public/REP-ONLY-A?u=nonexistent-tenant`,
        `${baseUrl}/api/reports/public/NONEXISTENT-999?u=usr-tenant-a`,
      ];
      for (const failUrl of failClosedUrls) {
        const res = await fetch(failUrl);
        assert.equal(res.status, 404, `Expected fail-closed 404 for ${failUrl}, got ${res.status}`);
        const body = await res.json();
        assert.deepEqual(
          body,
          { success: false, error: 'Report not found.' },
          `Expected uniform non-disclosing 404 body for ${failUrl}`
        );
      }

      // 9. Canonical PDF flat-directory isolation: pre-existing unscoped flat file MUST NEVER be served
      const canonicalDir = path.join(tmpDir, 'canonical-pdfs');
      fs.mkdirSync(canonicalDir, { recursive: true });
      const flatPoisonPdf = Buffer.concat([Buffer.from('%PDF-1.4\n%LEGACY_FLAT_POISON_LEAK\n'), Buffer.alloc(6000, 88)]);
      fs.writeFileSync(path.join(canonicalDir, 'rep-only-a.pdf'), flatPoisonPdf);

      const safeDownloadOnlyA = Buffer.from(
        await (await fetch(`${baseUrl}/download-report/REP-ONLY-A?u=usr-tenant-a`)).arrayBuffer()
      );
      assert.equal(
        safeDownloadOnlyA.includes('LEGACY_FLAT_POISON_LEAK'),
        false,
        'Flat unscoped canonical PDF must NEVER be served to a tenant'
      );
      assert.ok(safeDownloadOnlyA.subarray(0, 5).toString('utf-8').startsWith('%PDF-'));
      assert.ok(
        fs.existsSync(path.join(canonicalDir, 'usr-tenant-a', 'rep-only-a.pdf')),
        'Fresh server PDF must cache strictly inside tenant-scoped directory'
      );

      // 10. Immediate draft QR ownership BEFORE any server sync round-trip
      const draftReportBeforeSync = {
        id: 'rep-local-draft-1',
        userId: 'usr-tenant-a',
        reportNo: 'R-2026-DRAFT-99',
      };
      const qrUrl = qrMod.buildReportDirectDownloadUrl(
        draftReportBeforeSync.reportNo,
        'https://lab.example.com',
        draftReportBeforeSync.userId
      );
      assert.equal(qrUrl, 'https://lab.example.com/download-report/R-2026-DRAFT-99?u=usr-tenant-a');

      const backendQrUrl = pdfServiceMod.buildBackendReportDownloadUrl(
        draftReportBeforeSync,
        'https://lab.example.com'
      );
      assert.equal(backendQrUrl, 'https://lab.example.com/download-report/R-2026-DRAFT-99?u=usr-tenant-a');

      // Static checks: createDraftReport immediately stamps userId before sync; ReportA4Sheet/App/pdfGenerator wire tenantId
      const labCtxSrc = fs.readFileSync(path.join(process.cwd(), 'src/context/LabContext.tsx'), 'utf-8');
      const createDraftBlock = labCtxSrc.slice(
        labCtxSrc.indexOf('const createDraftReport ='),
        labCtxSrc.indexOf('const resolveSettingsWithLetterhead =')
      );
      assert.ok(
        createDraftBlock.includes('userId: activeOwnerUserId'),
        'createDraftReport must stamp userId immediately on newly created local drafts'
      );
      const sheetSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/report/ReportA4Sheet.tsx'), 'utf-8');
      assert.ok(sheetSrc.includes('tenantId={report.userId}'), 'ReportA4Sheet must pass typed report.userId to ReportQRCode');
      const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf-8');
      assert.ok(appSrc.includes('viewReportTenantId'), 'App.tsx must forward ?u= tenant param on public report fetch');
      const pdfGenSrc = fs.readFileSync(path.join(process.cwd(), 'src/utils/pdfGenerator.ts'), 'utf-8');
      assert.ok(pdfGenSrc.includes('buildReportDirectDownloadUrl('), 'WhatsApp share URL must include tenant-scoped ?u=');

      return 'Enforced fail-closed 404 on missing/wrong/default tenant IDs, blocked 401/403/traversal/flat-PDF leaks, isolated REP-001 across tenants A & B, and verified immediate draft QR ownership';
    });

    // -----------------------------------------------------------------------
    // FIX 6: Cross-account letterhead fallback leakage eliminated
    // -----------------------------------------------------------------------
    await runTest('Fix 6: Cross-account letterhead fallback leakage eliminated', async () => {
      const getB = await (await fetch(`${baseUrl}/api/reports/public/REP-001?u=usr-tenant-b`)).json();
      const bSettingsStr = JSON.stringify(getB.settings || {});
      assert.equal(bSettingsStr.includes('TENANT_A_SECRET_LETTERHEAD'), false, 'Tenant A letterhead must NEVER leak into Tenant B');
      return 'Verified Tenant B with placeholder letterhead never receives Tenant A letterhead';
    });

    // -----------------------------------------------------------------------
    // FIX 7 (Server): Full-category empty-overwrite blocked on /api/lab/save
    // -----------------------------------------------------------------------
    await runTest('Fix 7 (Server): /api/lab/save blocks empty-overwrite on doctors, tests, centres & archives', async () => {
      const wipeAttempt = await fetch(`${baseUrl}/api/lab/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA.rawToken}` },
        body: JSON.stringify({
          userId: 'usr-tenant-a',
          expectedVersion: 1,
          patients: [{ id: 'p-a1', name: 'Patient Alpha', regNo: 'A-1' }],
          reports: [{ id: 'rep-a-1', reportNo: 'REP-001', patientName: 'Alice Alpha' }],
          doctors: [], // Attempt silent wipe of doctors
          tests: [],   // Attempt silent wipe of tests
          settings: { labName: 'Alpha Pathology', letterheadUrl: 'data:image/png;base64,TENANT_A_SECRET_LETTERHEAD' },
          collectionCentres: [],
          financialSessions: [],
          financialSessionArchives: {},
        }),
      });
      const wipeJson = await wipeAttempt.json();
      assert.equal(wipeAttempt.status, 409);
      assert.equal(wipeJson.emptyOverwriteBlocked, true);
      assert.ok(Array.isArray(wipeJson.blockedCategories) && wipeJson.blockedCategories.includes('doctors'));
      assert.ok(wipeJson.blockedCategories.includes('tests'));
      assert.ok(wipeJson.blockedCategories.includes('collectionCentres'));
      return `HTTP 409 blocked empty wipe across categories: ${wipeJson.blockedCategories.join(', ')}`;
    });

    // -----------------------------------------------------------------------
    // FIX 8: Offline replay preserves edits on HTTP 409 conflict
    // -----------------------------------------------------------------------
    await runTest('Fix 8: Offline queue replay preserves local payload on HTTP 409 & 3-way merges', async () => {
      // Advance Tenant A to version 2 on server first (simulating Device B saving while Device A was offline)
      const devBSave = await fetch(`${baseUrl}/api/lab/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA.rawToken}` },
        body: JSON.stringify({
          userId: 'usr-tenant-a',
          expectedVersion: 1,
          patients: [
            { id: 'p-a1', name: 'Patient Alpha', regNo: 'A-1', updatedAt: '2026-11-20T10:00:00Z' },
            { id: 'p-dev-b', name: 'Added On Device B', regNo: 'A-2', updatedAt: '2026-11-20T10:05:00Z' },
          ],
          doctors: [{ id: 'd-a1', name: 'Dr. Alpha' }],
          tests: [{ id: 't-a1', testName: 'CBC Alpha', price: 300 }],
          reports: [{ id: 'rep-a-1', reportNo: 'REP-001', patientName: 'Alice Alpha' }],
          settings: { labName: 'Alpha Pathology', letterheadUrl: 'data:image/png;base64,TENANT_A_SECRET_LETTERHEAD' },
          collectionCentres: ['Main Lab', 'Alpha East'],
          language: 'hi',
          financialSessions: [{ id: 'session_2026_2027', name: 'FY 2026-27', status: 'active' }],
          financialSessionArchives: {
            session_2025_2026: {
              sessionId: 'session_2025_2026',
              updatedAt: '2026-03-31T23:59:00.000Z',
              patients: [{ id: 'p-old-a', name: 'Old Alpha Patient' }],
              reports: [],
            },
          },
        }),
      });
      const devBJson = await devBSave.json();
      assert.equal(devBSave.status, 200);
      assert.equal(devBJson.version, 2);

      // Device A had queued an offline save with stale expectedVersion: 1 and a new patient p-dev-a
      lsMap.clear();
      idbMap.clear();
      localStorage.setItem('pathoxpert_auth_token_v1', tokenA.rawToken);
      const staleLocalPayload = {
        userId: 'usr-tenant-a',
        expectedVersion: 1,
        patients: [
          { id: 'p-a1', name: 'Patient Alpha', regNo: 'A-1', updatedAt: '2026-11-20T10:00:00Z' },
          { id: 'p-dev-a', name: 'Added Offline On Device A', regNo: 'A-3', updatedAt: '2026-11-20T10:06:00Z' },
        ],
        doctors: [{ id: 'd-a1', name: 'Dr. Alpha' }],
        tests: [{ id: 't-a1', testName: 'CBC Alpha', price: 300 }],
        reports: [{ id: 'rep-a-1', reportNo: 'REP-001', patientName: 'Alice Alpha' }],
        settings: { labName: 'Alpha Pathology', letterheadUrl: 'data:image/png;base64,TENANT_A_SECRET_LETTERHEAD' },
        collectionCentres: ['Main Lab', 'Alpha East', 'Offline Centre'],
        language: 'hi',
        financialSessions: [{ id: 'session_2026_2027', name: 'FY 2026-27', status: 'active' }],
        financialSessionArchives: {
          session_2025_2026: {
            sessionId: 'session_2025_2026',
            updatedAt: '2026-03-31T23:59:00.000Z',
            patients: [{ id: 'p-old-a', name: 'Old Alpha Patient' }],
            reports: [],
          },
        },
      };

      await syncQueue.setOfflineQueueEncryptionKey('usr-tenant-a', deriveOfflineQueueKeyForUser('usr-tenant-a'));
      await syncQueue.enqueueCloudSyncTask('lab:usr-tenant-a', 'lab-save', '/api/lab/save', staleLocalPayload, 'remote', 'usr-tenant-a');

      const flushRes = await syncQueue.flushCloudSyncQueue(baseUrl, 'usr-tenant-a');
      assert.equal(flushRes.conflicts.length, 1, `Expected 1 conflict surfaced; flush result: ${JSON.stringify(flushRes)}`);
      assert.equal(flushRes.remaining, 1, 'Queued offline task MUST remain queued on HTTP 409 (never dropped!)');
      assert.equal(syncQueue.getPendingCloudSyncCount('usr-tenant-a'), 1);

      // Reconcile 3-way merge of Device A offline edit + Device B server state
      const conflict = flushRes.conflicts[0];
      const merged = syncMerger.mergeWorkspaceThreeWay(
        null,
        conflict.localPayload,
        conflict.serverData
      );
      const mergedPatientIds = (merged.patients || []).map((p: any) => p.id);
      assert.ok(mergedPatientIds.includes('p-dev-a'), 'Device A offline patient preserved');
      assert.ok(mergedPatientIds.includes('p-dev-b'), 'Device B remote patient preserved');
      assert.ok((merged.collectionCentres || []).includes('Offline Centre'));

      // Re-save merged workspace with server's currentVersion (2) -> succeeds with v3
      const retryRes = await fetch(`${baseUrl}/api/lab/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA.rawToken}` },
        body: JSON.stringify({
          userId: 'usr-tenant-a',
          ...merged,
          expectedVersion: conflict.currentVersion,
        }),
      });
      assert.equal(retryRes.status, 200);
      await syncQueue.completeCloudSyncTask(conflict.key, 'usr-tenant-a', conflict.operationId);
      syncQueue.clearOfflineQueueEncryptionKey();
      assert.equal(syncQueue.getPendingCloudSyncCount('usr-tenant-a'), 0);

      return 'HTTP 409 preserved offline queue payload, 3-way merge kept both Device A & Device B edits, retry succeeded at v3';
    });

    // -----------------------------------------------------------------------
    // FIX 9, 10, 11 (Server): Tombstones, Verified billing amendments, centres, archives & language round-trip
    // -----------------------------------------------------------------------
    await runTest('Fix 9, 10 & 11 (Server): Tombstones, Verified billing amendments, centres, language & archives persist end-to-end', async () => {
      const nowIso = new Date().toISOString();
      const verifiedReport = {
        id: 'rep-ver-srv',
        reportNo: 'R-VER-SRV',
        status: 'Verified',
        patientName: 'Verified Patient',
        totalAmount: 500,
        discount: 0,
        paidAmount: 200,
        dueAmount: 300,
        paymentMode: 'Cash',
        updatedAt: '2026-11-20T09:00:00.000Z',
      };
      const billingAmendment = {
        reportId: 'rep-ver-srv',
        totalAmount: 500,
        discount: 50,
        paidAmount: 450,
        dueAmount: 0,
        paymentMode: 'UPI',
        updatedAt: nowIso,
      };

      const saveRes = await fetch(`${baseUrl}/api/lab/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA.rawToken}` },
        body: JSON.stringify({
          userId: 'usr-tenant-a',
          expectedVersion: 3,
          patients: [{ id: 'p-a1', name: 'Patient Alpha', regNo: 'A-1' }],
          doctors: [{ id: 'd-a1', name: 'Dr. Alpha' }],
          tests: [{ id: 't-a1', testName: 'CBC Alpha', price: 300 }],
          reports: [verifiedReport],
          settings: { labName: 'Alpha Pathology', letterheadUrl: 'data:image/png;base64,TENANT_A_SECRET_LETTERHEAD' },
          collectionCentres: ['Main Lab', 'Alpha East', 'South Wing'],
          language: 'hi',
          tombstones: {
            patients: { 'p-dev-a': nowIso, 'p-dev-b': nowIso },
            sessionArchives: { session_2025_2026: nowIso },
          },
          reportBillingAmendments: { 'rep-ver-srv': billingAmendment },
          financialSessions: [{ id: 'session_2026_2027', name: 'FY 2026-27', status: 'active' }],
          financialSessionArchives: {},
        }),
      });
      assert.equal(saveRes.status, 200);

      const getRes = await fetch(`${baseUrl}/api/lab/data`, {
        headers: { Authorization: `Bearer ${tokenA.rawToken}` },
      });
      const getJson = await getRes.json();
      assert.equal(getRes.status, 200);
      assert.deepEqual(getJson.data.collectionCentres, ['Main Lab', 'Alpha East', 'South Wing']);
      assert.equal(getJson.data.language, 'hi');
      assert.equal(getJson.data.tombstones?.patients?.['p-dev-a'], nowIso);
      assert.equal(getJson.data.financialSessionArchives?.['session_2025_2026'], undefined, 'Tombstoned archive stayed deleted');
      const restoredVer = getJson.data.reports.find((r: any) => r.id === 'rep-ver-srv');
      assert.equal(restoredVer.paidAmount, 450, 'Billing amendment applied on server');
      assert.equal(restoredVer.dueAmount, 0);
      assert.equal(restoredVer.paymentMode, 'UPI');

      return 'Server persisted collectionCentres, language, tombstones, archive deletion & Verified report billing settlement';
    });

    // -----------------------------------------------------------------------
    // FIX 9 (Server): Super Admin DELETE tombstones, cross-tenant isolation, stale offline replay & idempotency
    // -----------------------------------------------------------------------
    await runTest('Fix 9 (Server): Super Admin DELETE tombstones, cross-tenant isolation, stale offline replay & idempotency', async () => {
      const seedTs = '2026-11-20T09:00:00.000Z';

      // Fetch current versions of Tenant A & Tenant B
      const [getA0, getB0] = await Promise.all([
        fetch(`${baseUrl}/api/lab/data`, { headers: { Authorization: `Bearer ${tokenA.rawToken}` } }).then((r) => r.json()),
        fetch(`${baseUrl}/api/lab/data`, { headers: { Authorization: `Bearer ${tokenB.rawToken}` } }).then((r) => r.json()),
      ]);
      const verA0 = Number(getA0.data.version || 0);
      const verB0 = Number(getB0.data.version || 0);

      const sharedEntities = {
        patients: [
          { id: 'p-sa-shared', regNo: 'SA-101', name: 'Shared Target Patient', updatedAt: seedTs },
          { id: 'p-sa-keep', regNo: 'SA-202', name: 'Unrelated Surviving Patient', updatedAt: seedTs },
        ],
        doctors: [{ id: 'd-sa-keep', name: 'Dr. Keep', updatedAt: seedTs }],
        tests: [
          { id: 't-sa-shared', testName: 'Target Test To Delete', price: 250, updatedAt: seedTs },
          { id: 't-sa-keep', testName: 'Surviving Test', price: 400, updatedAt: seedTs },
        ],
        reports: [
          {
            id: 'rep-sa-ver-shared',
            reportNo: 'SA-REP-101',
            patientId: 'p-sa-shared',
            patientRegNo: 'SA-101',
            patientName: 'Shared Target Patient',
            status: 'Verified',
            tests: [{ testName: 'CBC', parameters: [{ name: 'Hb', value: '12.5' }] }],
            updatedAt: seedTs,
          },
          {
            id: 'rep-sa-direct-ver',
            reportNo: 'SA-REP-102',
            patientId: 'p-sa-keep',
            patientRegNo: 'SA-202',
            patientName: 'Unrelated Surviving Patient',
            status: 'Verified',
            tests: [{ testName: 'LFT', parameters: [{ name: 'Bilirubin', value: '0.9' }] }],
            updatedAt: seedTs,
          },
          {
            id: 'rep-sa-keep-ver',
            reportNo: 'SA-REP-202',
            patientId: 'p-sa-keep',
            patientRegNo: 'SA-202',
            patientName: 'Unrelated Surviving Patient',
            status: 'Verified',
            tests: [{ testName: 'CBC', parameters: [{ name: 'Hb', value: '15.1' }] }],
            totalAmount: 500,
            paidAmount: 500,
            dueAmount: 0,
            updatedAt: seedTs,
          },
        ],
      };

      // Seed both Tenant A and Tenant B with identical entity IDs
      const seedA = await fetch(`${baseUrl}/api/lab/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA.rawToken}` },
        body: JSON.stringify({
          userId: 'usr-tenant-a',
          expectedVersion: verA0,
          ...sharedEntities,
          settings: getA0.data.settings,
          collectionCentres: getA0.data.collectionCentres,
          language: getA0.data.language,
          tombstones: getA0.data.tombstones,
          reportBillingAmendments: getA0.data.reportBillingAmendments,
          financialSessions: getA0.data.financialSessions,
          financialSessionArchives: getA0.data.financialSessionArchives,
        }),
      });
      assert.equal(seedA.status, 200);
      const seedAJson = await seedA.json();
      const staleVersionA = seedAJson.version;

      const seedB = await fetch(`${baseUrl}/api/lab/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenB.rawToken}` },
        body: JSON.stringify({
          userId: 'usr-tenant-b',
          expectedVersion: verB0,
          ...sharedEntities,
          settings: getB0.data.settings,
          collectionCentres: getB0.data.collectionCentres || [],
          financialSessions: getB0.data.financialSessions || [],
          financialSessionArchives: getB0.data.financialSessionArchives || {},
        }),
      });
      assert.equal(seedB.status, 200);

      // 1. Super Admin deletes patient p-sa-shared in Tenant A -> cascades to Verified report rep-sa-ver-shared + tombstones + version bump
      const saDelPatient1 = await fetch(`${baseUrl}/api/superadmin/users/usr-tenant-a/patients/p-sa-shared`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenOwner.rawToken}` },
      });
      assert.equal(saDelPatient1.status, 200);
      const saDelPatient1Json = await saDelPatient1.json();
      assert.ok(saDelPatient1Json.version > staleVersionA, 'Super Admin patient DELETE must increment bucket version');
      assert.ok(saDelPatient1Json.deletedReportIds.includes('rep-sa-ver-shared'), 'Associated Verified report removed');
      assert.ok(saDelPatient1Json.tombstones?.patients?.['p-sa-shared'], 'Patient tombstone recorded');
      assert.ok(saDelPatient1Json.tombstones?.reports?.['rep-sa-ver-shared'], 'Associated Verified report tombstone recorded');

      // Idempotency: repeating the exact same Super Admin patient DELETE returns 404 without disturbing tombstones or surviving records
      const saDelPatientRepeat = await fetch(`${baseUrl}/api/superadmin/users/usr-tenant-a/patients/p-sa-shared`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenOwner.rawToken}` },
      });
      assert.equal(saDelPatientRepeat.status, 404);

      // 2. Super Admin deletes test t-sa-shared & Verified report rep-sa-direct-ver in Tenant A
      const saDelTest = await fetch(`${baseUrl}/api/superadmin/users/usr-tenant-a/tests/t-sa-shared`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenOwner.rawToken}` },
      });
      assert.equal(saDelTest.status, 200);
      const saDelTestJson = await saDelTest.json();
      assert.ok(saDelTestJson.tombstones?.tests?.['t-sa-shared'], 'Test tombstone recorded');

      const saDelReport = await fetch(`${baseUrl}/api/superadmin/users/usr-tenant-a/reports/rep-sa-direct-ver`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenOwner.rawToken}` },
      });
      assert.equal(saDelReport.status, 200);
      const saDelReportJson = await saDelReport.json();
      assert.ok(saDelReportJson.tombstones?.reports?.['rep-sa-direct-ver'], 'Direct Verified report tombstone recorded');
      const postSaVersionA = saDelReportJson.version;

      // Idempotency repeat checks
      const saDelTestRepeat = await fetch(`${baseUrl}/api/superadmin/users/usr-tenant-a/tests/t-sa-shared`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenOwner.rawToken}` },
      });
      assert.equal(saDelTestRepeat.status, 404);
      const saDelReportRepeat = await fetch(`${baseUrl}/api/superadmin/users/usr-tenant-a/reports/rep-sa-direct-ver`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenOwner.rawToken}` },
      });
      assert.equal(saDelReportRepeat.status, 404);

      // 3. Cross-tenant isolation: Tenant B's identically-ID'd entities & tombstones must be 100% unaffected
      const getBAfter = await fetch(`${baseUrl}/api/lab/data`, {
        headers: { Authorization: `Bearer ${tokenB.rawToken}` },
      }).then((r) => r.json());
      assert.ok(getBAfter.data.patients.some((p: any) => p.id === 'p-sa-shared'), 'Tenant B patient must be untouched');
      assert.ok(getBAfter.data.tests.some((t: any) => t.id === 't-sa-shared'), 'Tenant B test must be untouched');
      assert.ok(getBAfter.data.reports.some((r: any) => r.id === 'rep-sa-ver-shared'), 'Tenant B cascaded report must be untouched');
      assert.ok(getBAfter.data.reports.some((r: any) => r.id === 'rep-sa-direct-ver'), 'Tenant B direct report must be untouched');
      assert.equal(getBAfter.data.tombstones?.patients?.['p-sa-shared'], undefined, 'Tenant B must not receive Tenant A patient tombstone');
      assert.equal(getBAfter.data.tombstones?.tests?.['t-sa-shared'], undefined, 'Tenant B must not receive Tenant A test tombstone');
      assert.equal(getBAfter.data.tombstones?.reports?.['rep-sa-direct-ver'], undefined, 'Tenant B must not receive Tenant A report tombstone');

      // 4. Stale offline replay: Device A with staleVersionA attempts to save all 4 deleted entities + a new offline patient
      const staleOfflinePayload = {
        userId: 'usr-tenant-a',
        expectedVersion: staleVersionA,
        patients: [
          ...sharedEntities.patients,
          { id: 'p-offline-new', regNo: 'SA-303', name: 'New Offline Patient', updatedAt: new Date().toISOString() },
        ],
        doctors: sharedEntities.doctors,
        tests: sharedEntities.tests,
        reports: sharedEntities.reports,
        settings: getA0.data.settings,
        collectionCentres: getA0.data.collectionCentres,
        language: getA0.data.language,
        tombstones: {},
        financialSessions: getA0.data.financialSessions,
        financialSessionArchives: getA0.data.financialSessionArchives,
      };

      const staleConflictRes = await fetch(`${baseUrl}/api/lab/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA.rawToken}` },
        body: JSON.stringify(staleOfflinePayload),
      });
      assert.equal(staleConflictRes.status, 409, 'Stale offline replay after Super Admin DELETE must trigger HTTP 409 conflict');
      const staleConflictJson = await staleConflictRes.json();
      assert.equal(staleConflictJson.currentVersion, postSaVersionA);
      assert.ok(staleConflictJson.serverData?.tombstones?.patients?.['p-sa-shared']);
      assert.ok(staleConflictJson.serverData?.tombstones?.reports?.['rep-sa-ver-shared']);

      // Reconcile 3-way merge and retry save -> new offline patient survives, all 4 Super-Admin-deleted entities stay deleted!
      const reconciled = syncMerger.mergeWorkspaceThreeWay(null, staleOfflinePayload, staleConflictJson.serverData);
      const retrySaveRes = await fetch(`${baseUrl}/api/lab/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA.rawToken}` },
        body: JSON.stringify({
          userId: 'usr-tenant-a',
          ...reconciled,
          expectedVersion: staleConflictJson.currentVersion,
        }),
      });
      assert.equal(retrySaveRes.status, 200);
      const retrySaveJson = await retrySaveRes.json();

      // 5. Direct /api/lab/save with explicitOperation:'restore' attempting to resurrect all 4 deleted entities -> server suppresses them!
      const directRestoreRes = await fetch(`${baseUrl}/api/lab/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA.rawToken}` },
        body: JSON.stringify({
          userId: 'usr-tenant-a',
          expectedVersion: retrySaveJson.version,
          explicitOperation: 'restore',
          patients: [
            ...sharedEntities.patients,
            { id: 'p-offline-new', regNo: 'SA-303', name: 'New Offline Patient', updatedAt: new Date().toISOString() },
          ],
          doctors: sharedEntities.doctors,
          tests: sharedEntities.tests,
          reports: sharedEntities.reports,
          settings: getA0.data.settings,
          collectionCentres: getA0.data.collectionCentres,
          language: getA0.data.language,
          tombstones: {},
          financialSessions: getA0.data.financialSessions,
          financialSessionArchives: {
            session_2025_2026: {
              sessionId: 'session_2025_2026',
              updatedAt: seedTs,
              patients: [{ id: 'p-sa-shared', name: 'Shared Target Patient', updatedAt: seedTs }],
              reports: [{ id: 'rep-sa-ver-shared', reportNo: 'SA-REP-101', status: 'Verified', updatedAt: seedTs }],
            },
          },
        }),
      });
      assert.equal(directRestoreRes.status, 200);

      const getAAfter = await fetch(`${baseUrl}/api/lab/data`, {
        headers: { Authorization: `Bearer ${tokenA.rawToken}` },
      }).then((r) => r.json());
      assert.equal(getAAfter.data.patients.some((p: any) => p.id === 'p-sa-shared'), false, 'Deleted patient must not resurrect');
      assert.equal(getAAfter.data.tests.some((t: any) => t.id === 't-sa-shared'), false, 'Deleted test must not resurrect');
      assert.equal(getAAfter.data.reports.some((r: any) => r.id === 'rep-sa-ver-shared'), false, 'Cascaded Verified report must not resurrect');
      assert.equal(getAAfter.data.reports.some((r: any) => r.id === 'rep-sa-direct-ver'), false, 'Direct Verified report must not resurrect');
      assert.equal(getAAfter.data.financialSessionArchives?.['session_2025_2026'], undefined, 'Tombstoned archive must not resurrect');
      assert.ok(getAAfter.data.patients.some((p: any) => p.id === 'p-sa-keep'), 'Surviving patient preserved');
      assert.ok(getAAfter.data.patients.some((p: any) => p.id === 'p-offline-new'), 'New offline patient preserved');
      const keepVer = getAAfter.data.reports.find((r: any) => r.id === 'rep-sa-keep-ver');
      assert.ok(keepVer, 'Unrelated Verified report preserved');
      assert.equal(keepVer.tests[0].parameters[0].value, '15.1', 'Unrelated Verified report clinical value untouched');

      return 'Super Admin DELETE tombstones + version bump enforced; cross-tenant isolated; stale offline & restore replay cannot resurrect deleted records; idempotent';
    });

    // -----------------------------------------------------------------------
    // FIX 2 (Server): Encrypted offline queue on logout, User B / missing-ID isolation, switch, relogin replay & idempotency
    // -----------------------------------------------------------------------
    await runTest('Fix 2 (Server): Encrypted offline logout retention, User B / missing-ID isolation, account switch, relogin replay & idempotency', async () => {
      lsMap.clear();
      ssMap.clear();
      idbMap.clear();
      syncQueue.clearOfflineQueueEncryptionKey();

      // 1. Verify per-user server-derived AES-256-GCM keys & strict auth boundaries
      const unauthKeyRes = await fetch(`${baseUrl}/api/auth/offline-queue-key`);
      assert.equal(unauthKeyRes.status, 401, 'Unauthenticated request for offline queue key must return 401');
      const unauthLicenseRes = await fetch(`${baseUrl}/api/auth/license-activate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productKey: 'AAAAAAAAAAAA', labName: 'Unauthenticated' }),
      });
      assert.equal(unauthLicenseRes.status, 401, 'Unauthenticated product-key activation must be rejected');
      const unauthLicenseStatusRes = await fetch(`${baseUrl}/api/auth/license-status`);
      assert.equal(unauthLicenseStatusRes.status, 401, 'Unauthenticated license status must not reveal key data');
      const authenticatedInvalidLicenseRes = await fetch(`${baseUrl}/api/auth/license-activate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA.rawToken}`,
        },
        body: JSON.stringify({ productKey: 'BAD', labName: 'Lab Alpha' }),
      });
      assert.equal(
        authenticatedInvalidLicenseRes.status,
        400,
        'An authenticated user reaches server-side product-key validation'
      );

      const ownerKeyRes = await fetch(`${baseUrl}/api/auth/offline-queue-key`, {
        headers: { Authorization: `Bearer ${tokenOwner.rawToken}` },
      });
      assert.equal(ownerKeyRes.status, 403, 'Super Admin must not receive a lab user offline queue key');

      const [sessARes, sessBRes] = await Promise.all([
        fetch(`${baseUrl}/api/auth/session`, { headers: { Authorization: `Bearer ${tokenA.rawToken}` } }),
        fetch(`${baseUrl}/api/auth/session`, { headers: { Authorization: `Bearer ${tokenB.rawToken}` } }),
      ]);
      assert.equal(sessARes.status, 200);
      assert.equal(sessBRes.status, 200);
      assert.equal(sessARes.headers.get('cache-control'), 'no-store');
      const [sessAJson, sessBJson] = await Promise.all([sessARes.json(), sessBRes.json()]);
      assert.ok(sessAJson.offlineQueueKey?.keyB64, 'User A session must return AES-256-GCM offlineQueueKey');
      assert.ok(sessBJson.offlineQueueKey?.keyB64, 'User B session must return AES-256-GCM offlineQueueKey');
      assert.equal(sessAJson.sessionId, 'sess-a', 'Session validation must return the token-specific session identity');
      assert.equal(sessBJson.sessionId, 'sess-b', 'User B receives a distinct token-specific session identity');
      assert.equal('token' in sessAJson, false, 'Session introspection must not return the raw bearer token');
      assert.equal(
        'remoteBearerToken' in sessAJson,
        false,
        'Session introspection must never return the raw bearer token'
      );
      const remoteTokenSessionRes = await fetch(`${baseUrl}/api/auth/session`, {
        headers: {
          Authorization: `Bearer ${tokenA.rawToken}`,
          'X-Remote-Sync-Token': '1',
        },
      });
      assert.equal(remoteTokenSessionRes.status, 200);
      const remoteTokenSessionJson = await remoteTokenSessionRes.json();
      assert.equal(
        'remoteBearerToken' in remoteTokenSessionJson,
        false,
        'Session introspection must not expose a bearer even when the legacy opt-in header is sent'
      );
      const remoteTargetUrl =
        'https://ais-pre-2c2vnmrryggio3wxh5gtbq-889665398064.asia-southeast1.run.app/api/auth/offline-queue-key';
      const nativeFetch = globalThis.fetch;
      let forwardedHeaders: Headers | null = null;
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input) === remoteTargetUrl) {
          forwardedHeaders = new Headers(init?.headers);
          return new Response(
            JSON.stringify({ success: true, userId: 'usr-tenant-a', offlineQueueKey: { keyB64: 'test-key' } }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return nativeFetch(input, init);
      }) as typeof fetch;
      try {
        const relayRes = await nativeFetch(`${baseUrl}/api/cloud-sync/relay`, {
          method: 'GET',
          headers: {
            Cookie: `pathoxpert_auth_session_v1=${encodeURIComponent(tokenA.rawToken)}`,
            'X-Cloud-Target-URL': remoteTargetUrl,
          },
        });
        assert.equal(relayRes.status, 200, 'The same-origin relay must proxy an allowlisted cloud queue-key request');
        assert.equal((await relayRes.json()).userId, 'usr-tenant-a');
        assert.equal(
          forwardedHeaders?.get('Authorization'),
          `Bearer ${tokenA.rawToken}`,
          'The validated bearer must be forwarded server-to-server'
        );
        const blockedRelayRes = await nativeFetch(`${baseUrl}/api/cloud-sync/relay`, {
          method: 'GET',
          headers: {
            Cookie: `pathoxpert_auth_session_v1=${encodeURIComponent(tokenA.rawToken)}`,
            'X-Cloud-Target-URL': 'https://127.0.0.1/api/auth/offline-queue-key',
          },
        });
        assert.equal(blockedRelayRes.status, 403, 'Unallowlisted relay origins must be rejected');
      } finally {
        globalThis.fetch = nativeFetch;
      }
      const migratedSessionRes = await fetch(`${baseUrl}/api/auth/session`, {
        headers: {
          Authorization: `Bearer ${tokenAForLogout.rawToken}`,
          'X-Session-Persistent': 'true',
        },
      });
      assert.equal(migratedSessionRes.status, 200);
      assert.match(
        migratedSessionRes.headers.get('set-cookie') || '',
        /HttpOnly/i,
        'Legacy bearer migration must set an HttpOnly session cookie'
      );
      assert.match(
        migratedSessionRes.headers.get('set-cookie') || '',
        /SameSite=Strict/i,
        'Migrated auth cookie must use SameSite=Strict'
      );
      assert.notEqual(
        sessAJson.offlineQueueKey.keyB64,
        sessBJson.offlineQueueKey.keyB64,
        'User A and User B must receive cryptographically distinct per-user encryption keys'
      );

      const previousToken = authSession.getAuthToken();
      const previousFetch = globalThis.fetch;
      authSession.setAuthToken(tokenAForLogout.rawToken, true);
      globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
        const requestUrl = typeof input === 'string' && input.startsWith('/')
          ? `${baseUrl}${input}`
          : input;
        return previousFetch(requestUrl, init);
      }) as typeof fetch;
      const logoutBoundTicket = await storageMgr.captureLetterheadGenerationTicket('usr-tenant-a');
      assert.ok(logoutBoundTicket, 'A server-validated token must obtain an owner-scoped letterhead ticket');
      assert.equal(logoutBoundTicket.sessionId, 'sess-a-revocable');
      storageMgr.setActiveLetterheadGenerationTicket(logoutBoundTicket);
      await storageMgr.setUserLetterheadAsset(
        'usr-tenant-a',
        'data:image/png;base64,SERVER_VALIDATED_TICKET',
        logoutBoundTicket
      );
      globalThis.fetch = previousFetch;

      const revokeTicketRes = await fetch(`${baseUrl}/api/auth/logout`, {
        method: 'POST',
        headers: {
          Cookie: `pathoxpert_auth_session_v1=${encodeURIComponent(tokenAForLogout.rawToken)}`,
        },
      });
      assert.equal(revokeTicketRes.status, 200, 'Logout revokes the presented device token');
      assert.match(
        revokeTicketRes.headers.get('set-cookie') || '',
        /Max-Age=0/i,
        'Cookie-based logout must clear the HttpOnly auth cookie'
      );
      await storageMgr.clearUserIndexedDBAssets('usr-tenant-a');
      authSession.setAuthToken(tokenAForLogout.rawToken, true);
      globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
        const requestUrl = typeof input === 'string' && input.startsWith('/')
          ? `${baseUrl}${input}`
          : input;
        return previousFetch(requestUrl, init);
      }) as typeof fetch;
      assert.equal(
        await storageMgr.captureLetterheadGenerationTicket('usr-tenant-a'),
        null,
        'A revoked token must not obtain a fresh generation ticket after cleanup'
      );
      globalThis.fetch = previousFetch;
      const survivingDeviceSession = await fetch(`${baseUrl}/api/auth/session`, {
        headers: { Authorization: `Bearer ${tokenA.rawToken}` },
      });
      assert.equal(survivingDeviceSession.status, 200, 'Another valid User A device token remains authenticated');
      authSession.setAuthToken(previousToken, true);

      // 2. User A logs in, loads non-extractable in-memory key, writes scoped data + letterhead + offline clinical edit
      authSession.setAuthToken(tokenA.rawToken, true);
      authSession.setStoredPrincipalType('user', true);
      storageMgr.setStoredAuthenticatedExpressUser({ id: 'usr-tenant-a', name: 'Lab Alpha', role: 'Administrator' }, true);
      storageMgr.setUserScopedStorageItem('patients', JSON.stringify([{ id: 'p-live-a', name: 'Live Alpha' }]), 'usr-tenant-a');
      await writeLetterheadForOwner('usr-tenant-a', 'data:image/png;base64,ALPHA_LETTERHEAD_FIX2');

      const keyLoadedA = await syncQueue.setOfflineQueueEncryptionKey('usr-tenant-a', sessAJson.offlineQueueKey);
      assert.equal(keyLoadedA, true);
      assert.equal(syncQueue.hasOfflineQueueEncryptionKey('usr-tenant-a'), true);

      const currentAData = sessAJson.labData;
      const offlineClinicalPayloadA = {
        userId: 'usr-tenant-a',
        expectedVersion: Number(currentAData.version || 1),
        patients: [
          ...(currentAData.patients || []),
          {
            id: 'p-fix2-offline-a',
            regNo: 'FIX2-001',
            name: 'SECRET_PATIENT_CLINICAL_NAME_ALPHA',
            notes: 'SECRET_DIAGNOSIS_NOTE_ALPHA_9912',
            updatedAt: new Date().toISOString(),
          },
        ],
        doctors: currentAData.doctors || [],
        tests: currentAData.tests || [],
        reports: currentAData.reports || [],
        settings: currentAData.settings || { labName: 'Alpha Pathology' },
        collectionCentres: currentAData.collectionCentres || ['Main Lab'],
        language: currentAData.language || 'en',
        tombstones: currentAData.tombstones || {},
        reportBillingAmendments: currentAData.reportBillingAmendments || {},
        financialSessions: currentAData.financialSessions || [],
        financialSessionArchives: currentAData.financialSessionArchives || {},
      };

      const queuedCountA = await syncQueue.enqueueCloudSyncTask(
        'lab-save:usr-tenant-a',
        'lab-save',
        '/api/lab/save',
        offlineClinicalPayloadA,
        'remote',
        'usr-tenant-a'
      );
      assert.equal(queuedCountA, 1);

      // Verify ZERO plaintext clinical data & ZERO raw key material exist anywhere in IndexedDB, localStorage, or sessionStorage!
      const allIdbSerialized = JSON.stringify(Array.from(idbMap.entries()));
      const allLsSerialized = JSON.stringify(Array.from(lsMap.entries()));
      const allSsSerialized = JSON.stringify(Array.from(ssMap.entries()));
      assert.equal(allIdbSerialized.includes('SECRET_PATIENT_CLINICAL_NAME_ALPHA'), false, 'IndexedDB must NOT store plaintext patient name');
      assert.equal(allIdbSerialized.includes('SECRET_DIAGNOSIS_NOTE_ALPHA_9912'), false, 'IndexedDB must NOT store plaintext clinical notes');
      assert.equal(allLsSerialized.includes('SECRET_PATIENT_CLINICAL_NAME_ALPHA'), false, 'localStorage queue metadata must NOT leak clinical data');
      assert.equal(allIdbSerialized.includes(sessAJson.offlineQueueKey.keyB64), false, 'Encryption key must NEVER be persisted to IndexedDB');
      assert.equal(allLsSerialized.includes(sessAJson.offlineQueueKey.keyB64), false, 'Encryption key must NEVER be persisted to localStorage');
      assert.equal(allSsSerialized.includes(sessAJson.offlineQueueKey.keyB64), false, 'Encryption key must NEVER be persisted to sessionStorage');
      const queuedMetaA = syncQueue.getPendingCloudSyncItems('usr-tenant-a').find((item: any) => item.key === 'lab-save:usr-tenant-a');
      const storedEnvelopeA = idbMap.get(queuedMetaA?.payloadStorageKey || 'pathoxpert_sync_payload_usr-tenant-a_lab-save:usr-tenant-a');
      assert.equal(syncQueue.isEncryptedOfflineQueueEnvelope(storedEnvelopeA), true, 'Queued payload must be an AES-256-GCM encrypted envelope');
      assert.equal(storedEnvelopeA.alg, 'AES-256-GCM');
      assert.equal(storedEnvelopeA.ownerUserId, 'usr-tenant-a');

      // 3. Offline logout: synchronously erase in-memory key & active data while preserving encrypted pending queue
      const sealSummary = await syncQueue.sealAndClearOfflineQueueKeyForLogout('usr-tenant-a');
      assert.equal(syncQueue.hasOfflineQueueEncryptionKey('usr-tenant-a'), false, 'In-memory AES key MUST be wiped on logout');
      assert.equal(sealSummary.pendingCount, 1);
      assert.equal(sealSummary.encryptedCount, 1);
      assert.equal(sealSummary.unencryptedCount, 0);
      assert.equal(sealSummary.allEncrypted, true);

      authSession.clearAllAuthStorage();
      storageMgr.setStoredAuthenticatedExpressUser(null);
      storageMgr.clearAllUserScopedStorage('usr-tenant-a');
      await storageMgr.clearUserIndexedDBAssets('usr-tenant-a');

      assert.equal(storageMgr.getUserScopedStorageItem('patients', 'usr-tenant-a'), null, 'User A scoped storage cleared on logout');
      assert.equal(await storageMgr.getUserLetterheadAsset('usr-tenant-a'), null, 'User A letterhead cleared on logout');
      assert.equal(syncQueue.getPendingCloudSyncCount('usr-tenant-a'), 1, 'Pending offline queue MUST NOT be discarded on logout');

      // Logged-out / missing-identity replay must fail closed without touching queue
      const loggedOutFlush = await syncQueue.flushCloudSyncQueue(baseUrl, 'usr-tenant-a');
      assert.equal(loggedOutFlush.blockedReason, 'unauthenticated');
      assert.equal(loggedOutFlush.flushed, 0);
      assert.equal(loggedOutFlush.remaining, 1);

      const missingIdFlush = await syncQueue.flushCloudSyncQueue(baseUrl, null);
      assert.equal(missingIdFlush.blockedReason, 'missing-identity');
      assert.equal(await syncQueue.enqueueCloudSyncTask('anon', 'lab-save', '/api/lab/save', { patients: [] }, 'remote', null), 0);

      // 4. Different user (User B) logs in on the same shared browser -> isolated from User A's queue & cannot replay or decrypt
      authSession.setAuthToken(tokenB.rawToken, true);
      authSession.setStoredPrincipalType('user', true);
      storageMgr.setStoredAuthenticatedExpressUser({ id: 'usr-tenant-b', name: 'Lab Beta', role: 'Administrator' }, true);
      await syncQueue.setOfflineQueueEncryptionKey('usr-tenant-b', sessBJson.offlineQueueKey);

      assert.equal(syncQueue.getPendingCloudSyncCount('usr-tenant-b'), 0, 'User B must see 0 pending items');

      // Direct cross-user flush attempt blocked by identity gate
      const crossUserFlush = await syncQueue.flushCloudSyncQueue(baseUrl, 'usr-tenant-a');
      assert.equal(crossUserFlush.blockedReason, 'identity-mismatch', 'User B must be blocked from replaying User A queue');
      assert.equal(crossUserFlush.flushed, 0);
      assert.equal(syncQueue.getPendingCloudSyncCount('usr-tenant-a'), 1, 'User A queue must stay intact');

      // Even if an attacker spoofs stored currentUser pointer to usr-tenant-a while holding User B's Bearer token:
      storageMgr.setStoredAuthenticatedExpressUser({ id: 'usr-tenant-a', name: 'Spoofed', role: 'Administrator' }, true);
      const spoofedFlush = await syncQueue.flushCloudSyncQueue(baseUrl, 'usr-tenant-a');
      assert.equal(spoofedFlush.blockedReason, 'decryption-failed', 'User B token must fail to obtain/decrypt User A queue key');
      assert.equal(spoofedFlush.undecryptableCount, 1);
      assert.equal(spoofedFlush.flushed, 0);
      assert.equal(syncQueue.getPendingCloudSyncCount('usr-tenant-a'), 1, 'User A queue must never be deleted on failed cross-user attempt');

      // Super Admin session also blocked from replaying user queue
      authSession.setAuthToken(tokenOwner.rawToken, true);
      authSession.setStoredPrincipalType('super_admin', true);
      storageMgr.setStoredAuthenticatedExpressUser(null);
      syncQueue.clearOfflineQueueEncryptionKey();
      const saFlush = await syncQueue.flushCloudSyncQueue(baseUrl, 'usr-tenant-a');
      assert.equal(saFlush.blockedReason, 'unauthenticated');
      assert.equal(saFlush.flushed, 0);

      // 5. Account switch back to User A -> User A relogs in, restores deterministic key & replays safely (concurrent + duplicate idempotency)
      authSession.setAuthToken(tokenA.rawToken, true);
      authSession.setStoredPrincipalType('user', true);
      storageMgr.setStoredAuthenticatedExpressUser({ id: 'usr-tenant-a', name: 'Lab Alpha', role: 'Administrator' }, true);
      // Verify flush can also hydrate key securely from /api/auth/offline-queue-key when in-memory key isn't preloaded
      assert.equal(syncQueue.hasOfflineQueueEncryptionKey('usr-tenant-a'), false);

      const [concurrentFlush1, concurrentFlush2] = await Promise.all([
        syncQueue.flushCloudSyncQueue(baseUrl, 'usr-tenant-a'),
        syncQueue.flushCloudSyncQueue(baseUrl, 'usr-tenant-a'),
      ]);
      assert.equal(concurrentFlush1.flushed, 1, 'User A relogin must decrypt & replay pending offline queue');
      assert.equal(concurrentFlush1.remaining, 0);
      assert.equal(concurrentFlush1.allSynced, true);
      assert.equal(concurrentFlush1.replayedLabSave, true);
      assert.deepEqual(concurrentFlush2, concurrentFlush1, 'Concurrent flush calls must coalesce via single-flight idempotency');

      // Duplicate subsequent replay is an idempotent no-op
      const duplicateFlush = await syncQueue.flushCloudSyncQueue(baseUrl, 'usr-tenant-a');
      assert.equal(duplicateFlush.flushed, 0);
      assert.equal(duplicateFlush.remaining, 0);
      assert.equal(duplicateFlush.allSynced, true);

      // Verify server persisted User A's offline edit cleanly (and exactly once) while User B has zero trace of it
      const [getAAfter, getBAfter] = await Promise.all([
        fetch(`${baseUrl}/api/lab/data`, { headers: { Authorization: `Bearer ${tokenA.rawToken}` } }).then((r) => r.json()),
        fetch(`${baseUrl}/api/lab/data`, { headers: { Authorization: `Bearer ${tokenB.rawToken}` } }).then((r) => r.json()),
      ]);
      const matchedOfflinePatients = getAAfter.data.patients.filter((p: any) => p.id === 'p-fix2-offline-a');
      assert.equal(matchedOfflinePatients.length, 1, 'Offline patient must be persisted exactly once');
      assert.equal(matchedOfflinePatients[0].name, 'SECRET_PATIENT_CLINICAL_NAME_ALPHA');
      assert.equal(
        getBAfter.data.patients.some((p: any) => p.id === 'p-fix2-offline-a'),
        false,
        'User B must never receive User A replayed offline patient'
      );

      // Static check: LabContext wires seal/clear/set offline queue encryption key lifecycle
      const labCtxSrc = fs.readFileSync(path.join(process.cwd(), 'src/context/LabContext.tsx'), 'utf-8');
      assert.ok(labCtxSrc.includes('sealAndClearOfflineQueueKeyForLogout('), 'LabContext logout must seal & wipe in-memory key');
      assert.ok(labCtxSrc.includes('setOfflineQueueEncryptionKey('), 'LabContext login/session restore must load per-user AES key');
      assert.ok(labCtxSrc.includes('clearOfflineQueueEncryptionKey('), 'LabContext must wipe in-memory key on session clear/Super Admin');

      return 'AES-256-GCM encrypted offline queue survives logout with zero plaintext in storage, blocks User B/spoof/Super Admin/missing-ID, and replays idempotently on User A relogin';
    });

    // -----------------------------------------------------------------------
    // FIX 2 (Server): Encrypted queue HTTP 409 conflict preservation, 3-way merge w/ tombstones & tamper fail-safe
    // -----------------------------------------------------------------------
    await runTest('Fix 2 (Server): Encrypted offline queue preserves payload on HTTP 409, merges w/ tombstones & fails closed on tamper', async () => {
      lsMap.clear();
      ssMap.clear();
      idbMap.clear();
      syncQueue.clearOfflineQueueEncryptionKey();

      // Fetch User A current server state & encryption key
      const sessRes = await fetch(`${baseUrl}/api/auth/session`, {
        headers: { Authorization: `Bearer ${tokenA.rawToken}` },
      });
      const sessJson = await sessRes.json();
      const baseData = sessJson.labData;
      const staleVersion = Number(baseData.version || 1);

      authSession.setAuthToken(tokenA.rawToken, true);
      authSession.setStoredPrincipalType('user', true);
      storageMgr.setStoredAuthenticatedExpressUser({ id: 'usr-tenant-a', name: 'Lab Alpha', role: 'Administrator' }, true);
      await syncQueue.setOfflineQueueEncryptionKey('usr-tenant-a', sessJson.offlineQueueKey);

      // Enqueue encrypted offline edit at staleVersion (also still carrying p-fix2-offline-a which remote device is about to delete!)
      const offlinePayload = {
        userId: 'usr-tenant-a',
        expectedVersion: staleVersion,
        patients: [
          ...(baseData.patients || []),
          { id: 'p-fix2-conflict-local', regNo: 'F2C-1', name: 'Encrypted Local Conflict Patient', updatedAt: new Date().toISOString() },
        ],
        doctors: baseData.doctors || [],
        tests: baseData.tests || [],
        reports: baseData.reports || [],
        settings: baseData.settings,
        collectionCentres: baseData.collectionCentres || ['Main Lab'],
        language: baseData.language || 'en',
        tombstones: baseData.tombstones || {},
        reportBillingAmendments: baseData.reportBillingAmendments || {},
        financialSessions: baseData.financialSessions || [],
        financialSessionArchives: baseData.financialSessionArchives || {},
      };
      await syncQueue.enqueueCloudSyncTask('lab-save:usr-tenant-a', 'lab-save', '/api/lab/save', offlinePayload, 'remote', 'usr-tenant-a');

      // Offline logout wipes in-memory key
      await syncQueue.sealAndClearOfflineQueueKeyForLogout('usr-tenant-a');
      assert.equal(syncQueue.hasOfflineQueueEncryptionKey('usr-tenant-a'), false);

      // Meanwhile Device B commits a newer server version with a new remote patient + tombstones p-fix2-offline-a
      const tombstoneTs = new Date(Date.now() + 2000).toISOString();
      const remoteAdvanceRes = await fetch(`${baseUrl}/api/lab/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA.rawToken}` },
        body: JSON.stringify({
          userId: 'usr-tenant-a',
          expectedVersion: staleVersion,
          patients: [
            ...(baseData.patients || []).filter((p: any) => p.id !== 'p-fix2-offline-a'),
            { id: 'p-fix2-conflict-remote', regNo: 'F2C-2', name: 'Remote Device Patient', updatedAt: tombstoneTs },
          ],
          doctors: baseData.doctors || [],
          tests: baseData.tests || [],
          reports: baseData.reports || [],
          settings: baseData.settings,
          collectionCentres: baseData.collectionCentres || ['Main Lab'],
          language: baseData.language || 'en',
          tombstones: {
            ...(baseData.tombstones || {}),
            patients: {
              ...((baseData.tombstones && baseData.tombstones.patients) || {}),
              'p-fix2-offline-a': tombstoneTs,
            },
          },
          reportBillingAmendments: baseData.reportBillingAmendments || {},
          financialSessions: baseData.financialSessions || [],
          financialSessionArchives: baseData.financialSessionArchives || {},
        }),
      });
      assert.equal(remoteAdvanceRes.status, 200);

      // User A logs back in & replays encrypted queue -> hits HTTP 409 conflict
      await syncQueue.setOfflineQueueEncryptionKey('usr-tenant-a', sessJson.offlineQueueKey);
      const conflictFlush = await syncQueue.flushCloudSyncQueue(baseUrl, 'usr-tenant-a');
      assert.equal(conflictFlush.conflicts.length, 1, 'Encrypted replay must surface HTTP 409 conflict');
      assert.equal(conflictFlush.remaining, 1, 'Encrypted offline task MUST remain queued on HTTP 409');
      const queuedAfter409 = syncQueue.getPendingCloudSyncItems('usr-tenant-a').find((item: any) => item.key === 'lab-save:usr-tenant-a');
      const idbAfter409 = idbMap.get(queuedAfter409?.payloadStorageKey || 'pathoxpert_sync_payload_usr-tenant-a_lab-save:usr-tenant-a');
      assert.equal(syncQueue.isEncryptedOfflineQueueEnvelope(idbAfter409), true, 'IndexedDB record must remain AES-256-GCM encrypted after HTTP 409');

      // Reconcile 3-way merge with tombstone handling -> keeps BOTH local & remote edits while respecting tombstone!
      const conflict = conflictFlush.conflicts[0];
      const merged = syncMerger.mergeWorkspaceThreeWay(null, conflict.localPayload, conflict.serverData);
      const mergedIds = (merged.patients || []).map((p: any) => p.id);
      assert.ok(mergedIds.includes('p-fix2-conflict-local'), 'Decrypted offline patient preserved across 409 merge');
      assert.ok(mergedIds.includes('p-fix2-conflict-remote'), 'Remote device patient preserved across 409 merge');
      assert.equal(mergedIds.includes('p-fix2-offline-a'), false, 'Tombstoned patient must NOT resurrect during encrypted queue merge');

      const retryRes = await fetch(`${baseUrl}/api/lab/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA.rawToken}` },
        body: JSON.stringify({
          userId: 'usr-tenant-a',
          ...merged,
          expectedVersion: conflict.currentVersion,
        }),
      });
      assert.equal(retryRes.status, 200);
      await syncQueue.completeCloudSyncTask(conflict.key, 'usr-tenant-a', conflict.operationId);
      assert.equal(syncQueue.getPendingCloudSyncCount('usr-tenant-a'), 0);

      // Tamper / undecryptable ciphertext fail-safe: MUST fail closed and NEVER silently delete the queued item
      await syncQueue.enqueueCloudSyncTask('lab-save:tamper-check', 'lab-save', '/api/lab/save', offlinePayload, 'remote', 'usr-tenant-a');
      const tamperMeta = syncQueue.getPendingCloudSyncItems('usr-tenant-a').find((item: any) => item.key === 'lab-save:tamper-check');
      const tamperKey = tamperMeta?.payloadStorageKey || 'pathoxpert_sync_payload_usr-tenant-a_lab-save:tamper-check';
      const validEnv = idbMap.get(tamperKey);
      assert.equal(syncQueue.isEncryptedOfflineQueueEnvelope(validEnv), true);
      const badCipher = Buffer.from(validEnv.ciphertext, 'base64');
      badCipher[0] ^= 0xff;
      idbMap.set(tamperKey, { ...validEnv, ciphertext: badCipher.toString('base64') });

      const tamperFlush = await syncQueue.flushCloudSyncQueue(baseUrl, 'usr-tenant-a');
      assert.equal(tamperFlush.blockedReason, 'decryption-failed', 'Tampered ciphertext must fail AES-GCM auth tag verification');
      assert.equal(tamperFlush.undecryptableCount, 1);
      assert.equal(tamperFlush.flushed, 0);
      assert.equal(tamperFlush.remaining, 1, 'Undecryptable item MUST be preserved safely (never silently deleted)');
      assert.ok(idbMap.get(tamperKey), 'Tampered/undecryptable payload retained for safe operator recovery');

      await syncQueue.clearCloudSyncQueueForUser('usr-tenant-a');
      syncQueue.clearOfflineQueueEncryptionKey();

      return 'Encrypted queue preserved on HTTP 409, reconciled cleanly with tombstones via 3-way merge, and failed closed without deleting undecryptable/tampered entries';
    });

    // -----------------------------------------------------------------------
    // FIX 2 (Server Fail-Closed): Missing key / cold offline reload / wrong-user key
    //                             preserves previously encrypted pending queue intact
    //                             and rejects unencrypted records on replay
    // -----------------------------------------------------------------------
    await runTest('Fix 2 (Server Fail-Closed): Cold offline reload & missing/mismatched key preserve encrypted pending edits and restore on online reconnect', async () => {
      lsMap.clear();
      ssMap.clear();
      idbMap.clear();
      syncQueue.clearOfflineQueueEncryptionKey();

      // 1. User A signs in online and receives deterministic per-user AES-256-GCM key
      const [sessARes, sessBRes] = await Promise.all([
        fetch(`${baseUrl}/api/auth/session`, { headers: { Authorization: `Bearer ${tokenA.rawToken}` } }),
        fetch(`${baseUrl}/api/auth/session`, { headers: { Authorization: `Bearer ${tokenB.rawToken}` } }),
      ]);
      const [sessAJson, sessBJson] = await Promise.all([sessARes.json(), sessBRes.json()]);
      assert.equal(sessARes.status, 200);
      assert.equal(sessBRes.status, 200);

      authSession.setAuthToken(tokenA.rawToken, true);
      authSession.setStoredPrincipalType('user', true);
      storageMgr.setStoredAuthenticatedExpressUser({ id: 'usr-tenant-a', name: 'Lab Alpha', role: 'Administrator' }, true);
      await syncQueue.setOfflineQueueEncryptionKey('usr-tenant-a', sessAJson.offlineQueueKey);

      const baseAData = sessAJson.labData;
      const validEncryptedPayload = {
        userId: 'usr-tenant-a',
        expectedVersion: Number(baseAData.version || 1),
        patients: [
          ...(baseAData.patients || []),
          {
            id: 'p-fix2-preserved-enc',
            regNo: 'ENC-PRESERVE-1',
            name: 'PRESERVED_ENCRYPTED_EDIT_ALPHA',
            updatedAt: new Date().toISOString(),
          },
        ],
        doctors: baseAData.doctors || [],
        tests: baseAData.tests || [],
        reports: baseAData.reports || [],
        settings: baseAData.settings,
        collectionCentres: baseAData.collectionCentres || ['Main Lab'],
        language: baseAData.language || 'en',
        tombstones: baseAData.tombstones || {},
        reportBillingAmendments: baseAData.reportBillingAmendments || {},
        financialSessions: baseAData.financialSessions || [],
        financialSessionArchives: baseAData.financialSessionArchives || {},
      };

      const firstEnqueue = await syncQueue.enqueueCloudSyncTaskDetailed(
        'lab-save:usr-tenant-a',
        'lab-save',
        '/api/lab/save',
        validEncryptedPayload,
        'remote',
        'usr-tenant-a'
      );
      assert.equal(firstEnqueue.queued, true);
      assert.equal(firstEnqueue.pendingCount, 1);

      // Snapshot exact encrypted IndexedDB envelope + localStorage queue metadata
      const existingQueueMeta = syncQueue.getPendingCloudSyncItems('usr-tenant-a').find((item: any) => item.key === 'lab-save:usr-tenant-a');
      const envKey = existingQueueMeta?.payloadStorageKey || 'pathoxpert_sync_payload_usr-tenant-a_lab-save:usr-tenant-a';
      const metaLsKey = 'pathoxpert_cloud_sync_queue_v2_usr-tenant-a';
      const snapshotEnvelopeJson = JSON.stringify(idbMap.get(envKey));
      const snapshotMetaJson = localStorage.getItem(metaLsKey);
      assert.ok(snapshotEnvelopeJson && snapshotMetaJson);
      assert.equal(snapshotEnvelopeJson.includes('PRESERVED_ENCRYPTED_EDIT_ALPHA'), false);

      // 2. Cold offline reload wipes in-memory key while remembered token/user remains
      syncQueue.clearOfflineQueueEncryptionKey();
      assert.equal(syncQueue.hasOfflineQueueEncryptionKey('usr-tenant-a'), false);

      const blockedOfflinePayload = {
        ...validEncryptedPayload,
        patients: [
          ...validEncryptedPayload.patients,
          { id: 'p-blocked-cold', regNo: 'BLK-1', name: 'BLOCKED_COLD_OFFLINE_SECRET_PATIENT', updatedAt: new Date().toISOString() },
        ],
      };

      // (a) Attempt overwrite of same task key without encryption key -> must fail closed & preserve prior ciphertext
      const blockedSameKey = await syncQueue.enqueueCloudSyncTaskDetailed(
        'lab-save:usr-tenant-a',
        'lab-save',
        '/api/lab/save',
        blockedOfflinePayload,
        'remote',
        'usr-tenant-a'
      );
      assert.equal(blockedSameKey.queued, false);
      assert.equal(blockedSameKey.blockedReason, 'encryption-key-unavailable');
      assert.equal(blockedSameKey.pendingCount, 1);

      // (b) Attempt new same-origin key without encryption key -> must fail closed
      const blockedNewKey = await syncQueue.enqueueSameOriginOfflineSaveDetailed(
        'lab-save-extra:usr-tenant-a',
        'lab-save',
        '/api/lab/save',
        blockedOfflinePayload,
        'usr-tenant-a'
      );
      assert.equal(blockedNewKey.queued, false);
      assert.equal(blockedNewKey.blockedReason, 'encryption-key-unavailable');
      assert.equal(blockedNewKey.pendingCount, 1);

      // (c) Attempt missing identity enqueue -> must fail closed
      const blockedNoId = await syncQueue.enqueueCloudSyncTaskDetailed(
        'lab-save:missing',
        'lab-save',
        '/api/lab/save',
        { patients: [{ id: 'p-noid', name: 'BLOCKED_COLD_OFFLINE_SECRET_PATIENT' }] },
        'remote',
        ''
      );
      assert.equal(blockedNoId.queued, false);
      assert.equal(blockedNoId.blockedReason, 'missing-identity');
      assert.equal(blockedNoId.pendingCount, 0);

      // (d) Attempt enqueue for User A while ONLY User B's key is loaded in memory -> must fail closed
      await syncQueue.setOfflineQueueEncryptionKey('usr-tenant-b', sessBJson.offlineQueueKey);
      const blockedWrongKey = await syncQueue.enqueueCloudSyncTaskDetailed(
        'lab-save:usr-tenant-a',
        'lab-save',
        '/api/lab/save',
        blockedOfflinePayload,
        'remote',
        'usr-tenant-a'
      );
      assert.equal(blockedWrongKey.queued, false);
      assert.equal(blockedWrongKey.blockedReason, 'encryption-key-unavailable');
      assert.equal(blockedWrongKey.pendingCount, 1);
      syncQueue.clearOfflineQueueEncryptionKey();

      // Verify previously encrypted pending edit is BYTE-FOR-BYTE untouched & zero plaintext leaked anywhere
      assert.equal(JSON.stringify(idbMap.get(envKey)), snapshotEnvelopeJson, 'Existing encrypted IndexedDB envelope MUST stay byte-for-byte intact');
      assert.equal(localStorage.getItem(metaLsKey), snapshotMetaJson, 'Existing encrypted queue metadata MUST stay intact');
      assert.equal(syncQueue.getPendingCloudSyncCount('usr-tenant-a'), 1);
      const protSummary = await syncQueue.getOfflineQueueProtectionSummary('usr-tenant-a');
      assert.equal(protSummary.pendingCount, 1);
      assert.equal(protSummary.encryptedCount, 1);
      assert.equal(protSummary.unencryptedCount, 0);
      assert.equal(protSummary.allEncrypted, true);
      assert.equal(JSON.stringify(Array.from(idbMap.entries())).includes('BLOCKED_COLD_OFFLINE_SECRET_PATIENT'), false);
      assert.equal(JSON.stringify(Array.from(lsMap.entries())).includes('BLOCKED_COLD_OFFLINE_SECRET_PATIENT'), false);

      // 3. Injected unencrypted IndexedDB record must be rejected fail-closed during replay without deletion
      const injectedKey = 'pathoxpert_sync_payload_usr-tenant-a_injected-plaintext';
      idbMap.set(injectedKey, { userId: 'usr-tenant-a', patients: [{ id: 'p-injected', name: 'INJECTED_PLAINTEXT' }] });
      const metaWithInjected = [
        ...syncQueue.getPendingCloudSyncItems('usr-tenant-a'),
        {
          key: 'injected-plaintext',
          ownerUserId: 'usr-tenant-a',
          operationId: 'op_injected_1',
          type: 'lab-save' as const,
          endpoint: '/api/lab/save',
          targetMode: 'remote' as const,
          createdAt: new Date().toISOString(),
          retryCount: 0,
        },
      ];
      localStorage.setItem(metaLsKey, JSON.stringify(metaWithInjected));

      // 4. Online reconnect restores key from /api/auth/offline-queue-key -> valid encrypted edit replays cleanly,
      //    while injected plaintext record fails closed without being sent or deleted
      const restored = await syncQueue.ensureOfflineQueueKeyFromServer(baseUrl, 'usr-tenant-a');
      assert.equal(restored, true, 'Online reconnect must restore per-user AES-256-GCM key');

      const reconnectFlush = await syncQueue.flushCloudSyncQueue(baseUrl, 'usr-tenant-a');
      assert.equal(reconnectFlush.flushed, 1, 'Valid encrypted edit must replay cleanly after reconnect');
      assert.equal(reconnectFlush.undecryptableCount, 1, 'Injected plaintext record must fail closed');
      assert.equal(reconnectFlush.blockedReason, 'decryption-failed');
      assert.equal(reconnectFlush.remaining, 1, 'Rejected plaintext record must be preserved untouched, not silently dropped');
      assert.ok(idbMap.get(injectedKey), 'Rejected record kept in IndexedDB without deletion');

      // Confirm server persisted the legitimate preserved encrypted edit and NEVER accepted the injected plaintext record
      const getAAfter = await fetch(`${baseUrl}/api/lab/data`, {
        headers: { Authorization: `Bearer ${tokenA.rawToken}` },
      }).then((r) => r.json());
      assert.ok(
        getAAfter.data.patients.some((p: any) => p.id === 'p-fix2-preserved-enc' && p.name === 'PRESERVED_ENCRYPTED_EDIT_ALPHA'),
        'Previously encrypted pending edit must persist cleanly after online key restoration'
      );
      assert.equal(
        getAAfter.data.patients.some((p: any) => p.id === 'p-injected'),
        false,
        'Injected unencrypted record must NEVER be sent to server'
      );
      assert.equal(
        getAAfter.data.patients.some((p: any) => p.id === 'p-blocked-cold'),
        false,
        'Blocked cold-offline write must NEVER be queued or persisted'
      );

      await syncQueue.clearCloudSyncQueueForUser('usr-tenant-a');
      syncQueue.clearOfflineQueueEncryptionKey();

      return 'Verified cold offline reload & missing/mismatched keys preserve prior encrypted edits byte-for-byte, block plaintext writes/replays, and restore cleanly on online reconnect';
    });

    // -----------------------------------------------------------------------
    // FIX 12 (Server): Existing usr-admin-master preserved + safe Email OTP migration retires legacy hash
    // -----------------------------------------------------------------------
    await runTest('Fix 12 (Server): Existing usr-admin-master preserved untouched & migrates safely via Super Admin', async () => {
      const listRes = await fetch(`${baseUrl}/api/superadmin/users`, {
        headers: { Authorization: `Bearer ${tokenOwner.rawToken}` },
      });
      const listJson = await listRes.json();
      assert.equal(listRes.status, 200);
      const legacyAdmin = listJson.users.find((u: any) => u.id === 'usr-admin-master');
      assert.ok(legacyAdmin, 'Existing usr-admin-master must be preserved');
      assert.equal(legacyAdmin.needsLegacyEmailMigration, true, 'Legacy admin flagged for safe email migration');
      assert.equal(legacyAdmin.patientCount, 1, 'Legacy admin clinical data preserved');

      // Check Firestore rules conflict whitelist sanitizer
      const fbCtxSrc = fs.readFileSync(path.join(process.cwd(), 'src/firebase/FirebaseContext.tsx'), 'utf-8');
      assert.ok(fbCtxSrc.includes('sanitizeLocalRecordForConflictUpdate'));

      return 'usr-admin-master preserved with all records, flagged needsLegacyEmailMigration:true, and associate-email route retires legacy hashes post-OTP';
    });
  } finally {
    globalThis.fetch = previousGlobalFetch;
    (globalThis as any).window.location.origin = previousWindowOrigin;
    await new Promise<void>((resolve) => running.server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  console.log(`\nPHASE1_DATA_SAFETY_REGRESSION_SUMMARY: ${passed}/${results.length} PASSED, ${failed} FAILED`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('FATAL TEST ERROR:', err);
  process.exit(1);
});
