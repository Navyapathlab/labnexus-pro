/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes, webcrypto } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import {
  beginLogoutWorkspacePreservation,
  completeLogoutWorkspacePreservation,
  createLogoutWorkspaceProtectionContext,
  gateLogoutOnPersistence,
  getLogoutWorkspaceProtectionOwners,
  isLogoutWorkspaceProtected,
  isLogoutWorkspaceProtectedDurably,
  purgeWorkspaceCachesAfterRecovery,
  releaseLogoutWorkspaceProtection,
  retainLogoutWorkspace,
  runWorkspaceCleanupUnlessLogoutProtected,
  withWorkspaceProtectionLock,
} from './src/utils/logoutSafety.ts';
import type { CloudSyncQueueIdentity } from './src/utils/cloudSyncQueue.ts';

type TestFailures = {
  failIndexedDbPut: boolean;
  failIndexedDbGet: boolean;
  failQueueMetadataWrite: boolean;
  failLockRequest: boolean;
  failProtectionStorageWrite: boolean;
  failQuotaWrite: boolean;
};

function installBrowserStorageShims() {
  const localValues = new Map<string, string>();
  const indexedDbValues = new Map<string, unknown>();
  const failures: TestFailures = {
    failIndexedDbPut: false,
    failIndexedDbGet: false,
    failQueueMetadataWrite: false,
    failLockRequest: false,
    failProtectionStorageWrite: false,
    failQuotaWrite: false,
  };
  const activeLockNames = new Set<string>();
  const indexedDbLockObservations: Array<{ operation: string; key: string; lockNames: string[] }> = [];
  let delayedGet:
    | { started: () => void; wait: Promise<void>; release: () => void }
    | null = null;
  const createLocalStorageShim = () => ({
    get length() {
      return localValues.size;
    },
    key(index: number) {
      return Array.from(localValues.keys())[index] ?? null;
    },
    getItem(key: string) {
      return localValues.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      if (failures.failQueueMetadataWrite && key.startsWith('pathoxpert_cloud_sync_queue_v2_')) {
        throw new Error('Synthetic queue metadata write failure');
      }
      if (
        failures.failProtectionStorageWrite &&
        (key.startsWith('pathoxpert_logout_workspace_protection_v1:') ||
          key === 'pathoxpert_logout_workspace_health_v1')
      ) {
        throw new Error('Synthetic logout protection storage write failure');
      }
      if (failures.failQuotaWrite && key === 'quota-trigger') {
        const error = new Error('Synthetic storage quota failure');
        error.name = 'QuotaExceededError';
        throw error;
      }
      localValues.set(key, String(value));
    },
    removeItem(key: string) {
      localValues.delete(key);
    },
    clear() {
      localValues.clear();
    },
  });
  const localStorageShim = createLocalStorageShim();

  const makeRequest = (
    tx: { error: Error | null; oncomplete: (() => void) | null; onerror: (() => void) | null; onabort: (() => void) | null },
    operation: 'put' | 'get' | 'delete',
    action: () => unknown,
    storageKey = ''
  ) => {
    const request: {
      result?: unknown;
      error: Error | null;
      onsuccess: (() => void) | null;
      onerror: (() => void) | null;
    } = { error: null, onsuccess: null, onerror: null };
    queueMicrotask(() => {
      void (async () => {
        if (operation === 'get') {
          indexedDbLockObservations.push({
            operation,
            key: storageKey,
            lockNames: Array.from(activeLockNames),
          });
          if (delayedGet) {
            const gate = delayedGet;
            delayedGet = null;
            gate.started();
            await gate.wait;
          }
        }
        if (
          (operation === 'put' && failures.failIndexedDbPut) ||
          (operation === 'get' && failures.failIndexedDbGet)
        ) {
          const error = new Error(`Synthetic IndexedDB ${operation} failure`);
          request.error = error;
          tx.error = error;
          request.onerror?.();
          tx.onerror?.();
          tx.onabort?.();
          return;
        }
        request.result = action();
        request.onsuccess?.();
        tx.oncomplete?.();
      })();
    });
    return request;
  };

  const indexedDBShim = {
    open() {
      const request: {
        result?: unknown;
        error: Error | null;
        onupgradeneeded: (() => void) | null;
        onsuccess: (() => void) | null;
        onerror: (() => void) | null;
      } = { error: null, onupgradeneeded: null, onsuccess: null, onerror: null };
      const db = {
        objectStoreNames: { contains: () => true },
        createObjectStore: () => ({}),
        transaction: () => {
          const tx: {
            error: Error | null;
            oncomplete: (() => void) | null;
            onerror: (() => void) | null;
            onabort: (() => void) | null;
            objectStore: () => {
              put: (value: unknown, key: string) => unknown;
              get: (key: string) => unknown;
              delete: (key: string) => unknown;
            };
          } = {
            error: null,
            oncomplete: null,
            onerror: null,
            onabort: null,
            objectStore: () => ({
              put: (value, key) => makeRequest(tx, 'put', () => {
                indexedDbValues.set(key, value);
                return key;
              }),
              get: (key) => makeRequest(tx, 'get', () => indexedDbValues.get(key), key),
              delete: (key) => makeRequest(tx, 'delete', () => indexedDbValues.delete(key), key),
            }),
          };
          return tx;
        },
      };
      queueMicrotask(() => {
        request.result = db;
        request.onsuccess?.();
      });
      return request;
    },
  };
  const createIndexedDbContextShim = () => ({
    open: (...args: Parameters<typeof indexedDBShim.open>) => indexedDBShim.open(...args),
  });
  const windowShim = {
    localStorage: localStorageShim,
    indexedDB: createIndexedDbContextShim(),
    location: { origin: 'https://labnexus.example.test' },
  };
  const lockTails = new Map<string, Promise<void>>();
  const createLockManager = () => ({
    async request(name: string, _options: unknown, callback: () => Promise<unknown>) {
      if (failures.failLockRequest) throw new Error('Synthetic Web Lock failure');
      const previous = lockTails.get(name) || Promise.resolve();
      let release!: () => void;
      const current = new Promise<void>((resolve) => {
        release = resolve;
      });
      const tail = previous.then(() => current);
      lockTails.set(name, tail);
      await previous;
      activeLockNames.add(name);
      try {
        return await callback();
      } finally {
        activeLockNames.delete(name);
        release();
        if (lockTails.get(name) === tail) lockTails.delete(name);
      }
    },
  });
  const lockManager = createLockManager();
  const tabs = [
    {
      navigator: { onLine: true, locks: createLockManager() },
      localStorage: createLocalStorageShim(),
      window: { localStorage: createLocalStorageShim(), indexedDB: createIndexedDbContextShim(), location: { origin: 'https://labnexus.example.test' } },
    },
    {
      navigator: { onLine: true, locks: createLockManager() },
      localStorage: createLocalStorageShim(),
      window: { localStorage: createLocalStorageShim(), indexedDB: createIndexedDbContextShim(), location: { origin: 'https://labnexus.example.test' } },
    },
  ];
  tabs.forEach((tab) => {
    tab.window.localStorage = tab.localStorage;
  });
  const protectionContexts = tabs.map((tab) =>
    createLogoutWorkspaceProtectionContext({
      getStorage: () => tab.localStorage as unknown as Storage,
      requestLock: (name, operation) =>
        tab.navigator.locks.request(name, { mode: 'exclusive' }, operation),
      getIndexedDbItem: async <T>(key: string) => {
        if (failures.failIndexedDbGet) throw new Error('Synthetic IndexedDB get failure');
        return (indexedDbValues.get(key) as T | undefined) ?? null;
      },
      setIndexedDbItem: async (key, value) => {
        if (failures.failIndexedDbPut) throw new Error('Synthetic IndexedDB put failure');
        indexedDbValues.set(key, value);
      },
    })
  );

  const priorWindow = Reflect.get(globalThis, 'window');
  const priorLocalStorage = Reflect.get(globalThis, 'localStorage');
  const priorCrypto = Reflect.get(globalThis, 'crypto');
  const priorNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Reflect.set(globalThis, 'window', windowShim);
  Reflect.set(globalThis, 'localStorage', localStorageShim);
  Reflect.set(globalThis, 'crypto', webcrypto);
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { onLine: true, locks: lockManager },
  });

  return {
    localValues,
    indexedDbValues,
    indexedDbLockObservations,
    failures,
    tabs,
    protectionContexts,
    delayNextIndexedDbGet() {
      let markStarted!: () => void;
      let unblock!: () => void;
      const started = new Promise<void>((resolve) => {
        markStarted = resolve;
      });
      const wait = new Promise<void>((resolve) => {
        unblock = resolve;
      });
      delayedGet = { started: markStarted, wait, release: unblock };
      return { started, release: unblock };
    },
    restore() {
      if (priorWindow === undefined) Reflect.deleteProperty(globalThis, 'window');
      else Reflect.set(globalThis, 'window', priorWindow);
      if (priorLocalStorage === undefined) Reflect.deleteProperty(globalThis, 'localStorage');
      else Reflect.set(globalThis, 'localStorage', priorLocalStorage);
      if (priorCrypto === undefined) Reflect.deleteProperty(globalThis, 'crypto');
      else Reflect.set(globalThis, 'crypto', priorCrypto);
      if (priorNavigator) Object.defineProperty(globalThis, 'navigator', priorNavigator);
      else Reflect.deleteProperty(globalThis, 'navigator');
    },
  };
}

async function runLogoutPreservationTests() {
  const queue = await import('./src/utils/cloudSyncQueue.ts');
  const storage = await import('./src/utils/storageManager.ts');
  const conflictResolver = await import('./src/firebase/conflictResolver.ts');
  const browser = installBrowserStorageShims();
  const userId = 'usr-logout-safety-test';
  const workspaceCache = new Map([['clinical-workspace', 'preserve-me']]);
  const queueKey = `same-origin:lab-save:${userId}`;
  const queueVerify = (
    identity: CloudSyncQueueIdentity,
    finalizeIfActive: (queueSealed: boolean) => Promise<boolean>,
    isActive: () => boolean
  ) => queue.verifyQueuedCloudSyncOperationAndFinalize(identity, finalizeIfActive, isActive);
  const purgeWithLogoutProtection = async (activeUserId: string | null = null) =>
    storage.purgeInactiveUserWorkspaceCaches(activeUserId, {
      preserveUserIds: await getLogoutWorkspaceProtectionOwners(),
    });

  const runGate = async (
    save: () => Promise<{
      synced: boolean;
      status: 'synced' | 'offline' | 'error';
      durablyQueued?: boolean;
      queueIdentity?: CloudSyncQueueIdentity;
    }>,
    verifyQueue: (
      identity: CloudSyncQueueIdentity,
      finalizeIfActive: (queueSealed: boolean) => Promise<boolean>,
      isActive: () => boolean
    ) => Promise<boolean>,
    timeoutMs = 100
  ) => {
    let finalized = false;
    let blockedReason: string | null = null;
    const lockResult = await withWorkspaceProtectionLock(async () => {
      await beginLogoutWorkspacePreservation(userId);
      await gateLogoutOnPersistence(
        save,
        verifyQueue,
        timeoutMs,
        async () => {
          await completeLogoutWorkspacePreservation(userId);
          finalized = true;
          workspaceCache.clear();
        },
        async (reason) => {
          await retainLogoutWorkspace(userId);
          blockedReason = reason;
        }
      );
    });
    assert.equal(lockResult.acquired, true);
    return { finalized, blockedReason };
  };

  try {
    const userCacheKey = storage.getUserScopedStorageKey('patients', userId)!;
    const otherUserCacheKey = storage.getUserScopedStorageKey('patients', 'usr-other-cleanup-test')!;

    for (const [cleanupPath, status] of [
      ['session-validation-401', 401],
      ['session-validation-403', 403],
      ['cloud-restore-401', 401],
      ['cloud-restore-403', 403],
    ] as const) {
      browser.localValues.set(userCacheKey, `${cleanupPath}-preserve`);
      browser.localValues.set(otherUserCacheKey, `${cleanupPath}-purge`);
      const protectedResult = await withWorkspaceProtectionLock(async () => {
        await beginLogoutWorkspacePreservation(userId);
      });
      assert.equal(protectedResult.acquired, true);
      await purgeWorkspaceCachesAfterRecovery({
        status: 'authentication-failure',
        ownerId: userId,
        httpStatus: status,
      });
      assert.equal(browser.localValues.get(userCacheKey), `${cleanupPath}-preserve`);
      assert.equal(browser.localValues.get(otherUserCacheKey), `${cleanupPath}-purge`);
      assert.equal(
        await runWorkspaceCleanupUnlessLogoutProtected(userId, () => {
          browser.localValues.delete(userCacheKey);
        }),
        false
      );
      assert.equal(browser.localValues.get(userCacheKey), `${cleanupPath}-preserve`);
      const completed = await withWorkspaceProtectionLock(() =>
        completeLogoutWorkspacePreservation(userId)
      );
      assert.equal(completed.acquired, true);
      console.log(`PASS | ${cleanupPath} cleanup preserves the protected user's workspace`);
    }

    let startTabAPreservation!: () => void;
    let releaseTabAPreservation!: () => void;
    const tabAPreservationStarted = new Promise<void>((resolve) => {
      startTabAPreservation = resolve;
    });
    const holdTabAPreservation = new Promise<void>((resolve) => {
      releaseTabAPreservation = resolve;
    });
    browser.localValues.set(userCacheKey, 'preserve-across-tabs');
    const [tabAContext, tabBContext] = browser.protectionContexts;
    const tabAPreservation = tabAContext.withWorkspaceProtectionLock(async () => {
        await tabAContext.beginLogoutWorkspacePreservation(userId);
        startTabAPreservation();
        await holdTabAPreservation;
        await tabAContext.retainLogoutWorkspace(userId);
      });
    await tabAPreservationStarted;
    const tabB401Cleanup = tabBContext.runWorkspaceCleanupUnlessLogoutProtected(userId, () => {
        browser.localValues.delete(userCacheKey);
      });
    releaseTabAPreservation();
    assert.equal((await tabAPreservation).acquired, true);
    assert.equal(await tabB401Cleanup, false);
    assert.equal(browser.localValues.get(userCacheKey), 'preserve-across-tabs');
    assert.equal(await tabBContext.isLogoutWorkspaceProtectedDurably(userId), true);
    console.log('PASS | tab B session 401 cannot purge while tab A preservation is pending or retained');

    browser.localValues.set(userCacheKey, 'preserve-pagehide-cache');
    await tabAContext.withWorkspaceProtectionLock(() =>
      tabAContext.beginLogoutWorkspacePreservation(userId)
    );
    assert.equal(
      await tabBContext.runWorkspaceCleanupUnlessLogoutProtected(userId, () => {
        storage.handleTabClosureWorkspaceProtection({
          expressUserId: userId,
          isOnline: true,
          isRememberedSession: false,
          persistenceConfirmed: true,
          cloudVersion: 1,
          pendingQueueCount: 0,
        });
      }),
      false
    );
    assert.equal(browser.localValues.get(userCacheKey), 'preserve-pagehide-cache');
    await tabBContext.releaseLogoutWorkspaceProtection(userId);
    console.log('PASS | pagehide cache scrubbing is guarded by the same cross-tab protection');

    assert.equal(
      await tabBContext.releaseLogoutWorkspaceProtection(userId),
      true,
      'a legitimate future authenticated session can release a stale retained marker'
    );
    assert.equal(await tabBContext.isLogoutWorkspaceProtectedDurably(userId), false);
    console.log('PASS | stale protection can be released under the shared lock after a later login');

    browser.localValues.set(userCacheKey, 'retain-after-storage-write-failure');
    browser.failures.failProtectionStorageWrite = true;
    const markerWriteResult = await tabAContext.withWorkspaceProtectionLock(async () => {
      await tabAContext.beginLogoutWorkspacePreservation(userId);
      await tabAContext.retainLogoutWorkspace(userId);
    });
    assert.equal(markerWriteResult.acquired, true);
    assert.equal(
      await tabBContext.runWorkspaceCleanupUnlessLogoutProtected(userId, () => {
        browser.localValues.delete(userCacheKey);
      }),
      false
    );
    assert.equal(browser.localValues.get(userCacheKey), 'retain-after-storage-write-failure');
    browser.failures.failProtectionStorageWrite = false;
    assert.equal(await tabBContext.releaseLogoutWorkspaceProtection(userId), true);
    console.log('PASS | localStorage marker and retained-marker write failures fall back to shared IndexedDB');

    browser.localValues.set(userCacheKey, 'retain-when-all-markers-fail');
    browser.failures.failProtectionStorageWrite = true;
    browser.failures.failIndexedDbPut = true;
    await assert.rejects(tabAContext.beginLogoutWorkspacePreservation(userId));
    assert.equal(
      await tabBContext.runWorkspaceCleanupUnlessLogoutProtected(userId, () => {
        browser.localValues.delete(userCacheKey);
      }),
      false
    );
    assert.equal(browser.localValues.get(userCacheKey), 'retain-when-all-markers-fail');
    browser.failures.failProtectionStorageWrite = false;
    browser.failures.failIndexedDbPut = false;
    console.log('PASS | unavailable marker stores fail closed and retain the workspace');

    let releaseSuccessfulPreservation!: () => void;
    let signalSuccessfulPreservation!: () => void;
    const successfulPreservationStarted = new Promise<void>((resolve) => {
      signalSuccessfulPreservation = resolve;
    });
    const holdSuccessfulPreservation = new Promise<void>((resolve) => {
      releaseSuccessfulPreservation = resolve;
    });
    const successfulTabA = tabAContext.withWorkspaceProtectionLock(async () => {
        await tabAContext.beginLogoutWorkspacePreservation(userId);
        signalSuccessfulPreservation();
        await holdSuccessfulPreservation;
        await tabAContext.completeLogoutWorkspacePreservation(userId);
      });
    await successfulPreservationStarted;
    const tabBCleanupAfterSuccess = tabBContext.runWorkspaceCleanupUnlessLogoutProtected(userId, () => {
        browser.localValues.delete(userCacheKey);
      });
    releaseSuccessfulPreservation();
    assert.equal((await successfulTabA).acquired, true);
    assert.equal(await tabBCleanupAfterSuccess, true);
    assert.equal(browser.localValues.has(userCacheKey), false);
    console.log('PASS | successful preservation releases protection for normal cross-tab cleanup');

    const baselineA = { patient_a: { updatedAtMs: 1, version: 1, fingerprint: 'user-a' } };
    const baselineB = { patient_b: { updatedAtMs: 2, version: 2, fingerprint: 'user-b' } };
    conflictResolver.saveSyncBaseline('sync-baseline-user-a', baselineA);
    conflictResolver.saveSyncBaseline('sync-baseline-user-b', baselineB);
    conflictResolver.clearSyncBaseline(undefined);
    conflictResolver.clearSyncBaseline('');
    conflictResolver.clearSyncBaseline('guest_local');
    conflictResolver.clearSyncBaseline('anon_unscoped');
    assert.deepEqual(conflictResolver.loadSyncBaseline('sync-baseline-user-a'), baselineA);
    assert.deepEqual(conflictResolver.loadSyncBaseline('sync-baseline-user-b'), baselineB);
    conflictResolver.clearSyncBaseline('sync-baseline-user-a');
    assert.deepEqual(conflictResolver.loadSyncBaseline('sync-baseline-user-a'), {});
    assert.deepEqual(conflictResolver.loadSyncBaseline('sync-baseline-user-b'), baselineB);
    console.log('PASS | missing or invalid baseline owner is a no-op; clearing user A preserves user B');

    const legacyPatientsKey = 'pathoxpert_patients_v5';
    const legacyReportsKey = 'pathoxpert_reports_v4';
    browser.localValues.set(legacyPatientsKey, '[{\"id\":\"legacy-patient\"}]');
    browser.localValues.set(legacyReportsKey, '[{\"id\":\"legacy-report\"}]');
    storage.purgeRedundantStorage();
    assert.ok(browser.localValues.has(legacyPatientsKey), 'unauthenticated startup retains legacy patient cache');
    assert.ok(browser.localValues.has(legacyReportsKey), 'failed restore retains legacy report cache');
    browser.failures.failQuotaWrite = true;
    assert.equal(storage.safeSetStorageItem('quota-trigger', 'fixture'), false);
    assert.ok(browser.localValues.has(legacyPatientsKey), 'quota recovery must not delete legacy clinical data');
    assert.ok(browser.localValues.has(legacyReportsKey), 'quota recovery must retain report cache');
    browser.failures.failQuotaWrite = false;

    const ownerPatientKey = storage.getUserScopedStorageKey('patients', userId)!;
    const otherOwnerReportKey = storage.getUserScopedStorageKey('reports', 'usr-inactive-cleanup-test')!;
    const ownerBaselineKey = 'pathoxpert_sync_baseline_v1_usr-logout-safety-test';
    const otherBaselineKey = 'pathoxpert_sync_baseline_v1_usr-inactive-cleanup-test';
    browser.localValues.set(ownerPatientKey, 'owner-clinical-cache');
    browser.localValues.set(otherOwnerReportKey, 'other-owner-report-cache');
    browser.localValues.set(ownerBaselineKey, 'owner-baseline');
    browser.localValues.set(otherBaselineKey, 'other-owner-baseline');

    const unverifiedCleanupOutcomes = [
      { status: 'unknown-owner' },
      { status: 'restore-pending', ownerId: userId },
      { status: 'restore-failure', ownerId: userId },
      { status: 'authentication-failure', ownerId: userId, httpStatus: 401 },
      { status: 'authentication-failure', ownerId: userId, httpStatus: 403 },
    ] as const;
    for (const outcome of unverifiedCleanupOutcomes) {
      await purgeWorkspaceCachesAfterRecovery(outcome);
      assert.equal(browser.localValues.get(ownerPatientKey), 'owner-clinical-cache');
      assert.equal(browser.localValues.get(otherOwnerReportKey), 'other-owner-report-cache');
      assert.equal(browser.localValues.get(ownerBaselineKey), 'owner-baseline');
      assert.equal(browser.localValues.get(otherBaselineKey), 'other-owner-baseline');
    }
    assert.deepEqual(
      storage.purgeInactiveUserWorkspaceCaches(null),
      { purgedUserIds: [], purgedKeyCount: 0 },
      'unknown/null owner must never trigger a broad cleanup'
    );
    assert.deepEqual(
      storage.purgeInactiveUserWorkspaceCaches(userId),
      { purgedUserIds: [], purgedKeyCount: 0 },
      'cleanup without explicit verified-restore identity must fail closed'
    );
    console.log('PASS | unknown owner, pending/failed restore, and session 401/403 retain all workspace caches');

    const activeScopedKey = storage.getUserScopedStorageKey('patients', userId)!;
    const inactiveScopedKey = storage.getUserScopedStorageKey('reports', 'usr-inactive-cleanup-test')!;
    browser.localValues.set(activeScopedKey, 'verified-current-owner-copy');
    browser.localValues.set(inactiveScopedKey, 'verified-inactive-owner-copy');
    await purgeWorkspaceCachesAfterRecovery({ status: 'verified-restore', ownerId: userId });
    assert.equal(browser.localValues.get(activeScopedKey), 'verified-current-owner-copy');
    assert.equal(
      browser.localValues.has(inactiveScopedKey),
      true,
      'verified restore of user A must preserve inactive user B workspace'
    );
    assert.equal(browser.localValues.get(ownerBaselineKey), 'owner-baseline');
    assert.equal(browser.localValues.get(otherBaselineKey), 'other-owner-baseline');
    assert.ok(browser.localValues.has(legacyPatientsKey), 'verified scoped cleanup still retains unowned legacy data');
    console.log('PASS | verified restore preserves inactive user caches and per-user baselines');

    const logoutUserCacheKey = storage.getUserScopedStorageKey('patients', userId)!;
    const retainedUserCacheKey = storage.getUserScopedStorageKey('patients', 'sync-baseline-user-b')!;
    const retainedUserBaselineKey = 'pathoxpert_sync_baseline_v1_sync-baseline-user-b';
    browser.localValues.set(logoutUserCacheKey, 'logout-user-a-cache');
    browser.localValues.set(retainedUserCacheKey, 'logout-user-b-cache');
    browser.localValues.set(retainedUserBaselineKey, JSON.stringify(baselineB));
    storage.clearAllUserScopedStorage(userId);
    conflictResolver.clearSyncBaseline(userId);
    storage.purgeInactiveUserWorkspaceCaches(null);
    assert.equal(browser.localValues.has(logoutUserCacheKey), false);
    assert.equal(browser.localValues.get(retainedUserCacheKey), 'logout-user-b-cache');
    assert.equal(browser.localValues.get(retainedUserBaselineKey), JSON.stringify(baselineB));
    console.log('PASS | production logout cleanup for User A leaves User B workspace and baseline intact');

    const logoutEncryptionKey = randomBytes(32).toString('base64');
    assert.equal(
      await queue.setOfflineQueueEncryptionKey(userId, {
        keyB64: logoutEncryptionKey,
        keyId: 'logout-safety-test',
      }),
      true
    );

    let decision = await runGate(
      async () => ({ synced: true, status: 'synced' }),
      async () => {
        throw new Error('queue verification should not be needed after a successful save');
      }
    );
    assert.equal(decision.finalized, true, 'successful final persistence should allow logout cleanup');
    assert.equal(workspaceCache.size, 0);
    console.log('PASS | logout after successful final persistence');

    workspaceCache.set('clinical-workspace', 'preserve-me');
    decision = await runGate(async () => ({ synced: false, status: 'error' }), async () => true);
    assert.equal(decision.finalized, false);
    assert.equal(workspaceCache.get('clinical-workspace'), 'preserve-me');
    assert.equal(await isLogoutWorkspaceProtected(userId), true);
    browser.localValues.set(userCacheKey, 'preserve-after-failed-save');
    await purgeWithLogoutProtection();
    assert.equal(browser.localValues.get(userCacheKey), 'preserve-after-failed-save');
    console.log('PASS | failed final persistence retains workspace cache');

    decision = await runGate(() => new Promise(() => {}), async () => true, 20);
    assert.equal(decision.finalized, false);
    assert.equal(decision.blockedReason, 'timeout');
    assert.equal(workspaceCache.get('clinical-workspace'), 'preserve-me');
    console.log('PASS | timed-out final persistence retains workspace cache');

    let unhandledRejection = false;
    const onUnhandledRejection = () => {
      unhandledRejection = true;
    };
    process.on('unhandledRejection', onUnhandledRejection);
    decision = await runGate(async () => Promise.reject(new Error('Synthetic final save rejection')), async () => true);
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    process.off('unhandledRejection', onUnhandledRejection);
    assert.equal(decision.finalized, false);
    assert.equal(unhandledRejection, false, 'save rejection must be observed by the logout gate');
    console.log('PASS | rejected final persistence has no unhandled promise rejection');

    const payload = {
      userId,
      patients: [{ id: 'patient-logout-safety', name: 'Isolated fixture' }],
      reports: [],
    };
    browser.localValues.clear();
    browser.indexedDbValues.clear();
    browser.failures.failQueueMetadataWrite = true;
    const metadataFailure = await queue.enqueueSameOriginOfflineSaveDetailed(
      `lab-save:${userId}`,
      'lab-save',
      '/api/lab/save',
      payload,
      userId
    );
    assert.equal(metadataFailure.queued, false);
    decision = await runGate(
      async () => ({
        synced: false,
        status: 'offline',
        durablyQueued: metadataFailure.queued,
      }),
      async () => true
    );
    assert.equal(decision.finalized, false);
    assert.equal(workspaceCache.get('clinical-workspace'), 'preserve-me');
    console.log('PASS | queue metadata write failure retains workspace cache');

    browser.localValues.clear();
    browser.indexedDbValues.clear();
    browser.failures.failQueueMetadataWrite = false;
    browser.failures.failIndexedDbPut = true;
    const payloadFailure = await queue.enqueueSameOriginOfflineSaveDetailed(
      `lab-save:${userId}`,
      'lab-save',
      '/api/lab/save',
      payload,
      userId
    );
    assert.equal(payloadFailure.queued, false);
    decision = await runGate(
      async () => ({
        synced: false,
        status: 'offline',
        durablyQueued: payloadFailure.queued,
      }),
      async () => true
    );
    assert.equal(decision.finalized, false);
    assert.equal(workspaceCache.get('clinical-workspace'), 'preserve-me');
    console.log('PASS | unconfirmed encrypted payload durability retains workspace cache');

    browser.failures.failIndexedDbPut = false;
    const successfulQueue = await queue.enqueueSameOriginOfflineSaveDetailed(
      `lab-save:${userId}`,
      'lab-save',
      '/api/lab/save',
      payload,
      userId
    );
    assert.equal(successfulQueue.queued, true);
    assert.ok(successfulQueue.queueIdentity);
    const identity = successfulQueue.queueIdentity!;
    assert.equal(identity.ownerUserId, userId);
    assert.equal(identity.key, queueKey);
    assert.equal(await queue.verifyQueuedCloudSyncOperation(identity), true);
    assert.equal(
      await queue.verifyQueuedCloudSyncOperation({ ...identity, ownerUserId: 'usr-wrong-owner' }),
      false
    );
    assert.equal(
      await queue.verifyQueuedCloudSyncOperation({ ...identity, operationId: `${identity.operationId}-other` }),
      false,
      'same-owner queue items with another operation ID must not satisfy logout'
    );
    assert.equal(
      await queue.verifyQueuedCloudSyncOperation({
        ...identity,
        snapshotFingerprint: `${identity.snapshotFingerprint}-different`,
      }),
      false,
      'the same operation ID with another snapshot fingerprint must not satisfy logout'
    );

    const queueMeta = queue.getPendingCloudSyncItems(userId).find((item) => item.key === queueKey)!;
    const encryptedPayload = browser.indexedDbValues.get(queueMeta.payloadStorageKey!) as {
      ciphertext: string;
    };
    browser.indexedDbValues.set(queueMeta.payloadStorageKey!, {
      ...encryptedPayload,
      ciphertext: `${encryptedPayload.ciphertext.slice(0, -2)}AA`,
    });
    assert.equal(await queue.verifyQueuedCloudSyncOperation(identity), false);
    browser.indexedDbValues.set(queueMeta.payloadStorageKey!, encryptedPayload);
    console.log('PASS | queue verification binds owner, operation, snapshot and AES-GCM integrity');

    browser.localValues.clear();
    browser.indexedDbValues.clear();
    const [olderSnapshot, newerSnapshot] = await Promise.all([
      queue.enqueueSameOriginOfflineSaveDetailed(
        `lab-save:${userId}`,
        'lab-save',
        '/api/lab/save',
        { userId, patients: [{ id: 'older-snapshot' }], reports: [] },
        userId
      ),
      queue.enqueueSameOriginOfflineSaveDetailed(
        `lab-save:${userId}`,
        'lab-save',
        '/api/lab/save',
        { userId, patients: [{ id: 'newer-snapshot' }], reports: [] },
        userId
      ),
    ]);
    assert.ok(olderSnapshot.queueIdentity && newerSnapshot.queueIdentity);
    const currentItem = queue.getPendingCloudSyncItems(userId).find((item) => item.key === queueKey);
    assert.equal(currentItem?.operationId, newerSnapshot.queueIdentity!.operationId);
    assert.equal(await queue.verifyQueuedCloudSyncOperation(newerSnapshot.queueIdentity!), true);
    assert.equal(await queue.verifyQueuedCloudSyncOperation(olderSnapshot.queueIdentity!), false);
    await queue.completeCloudSyncTask(queueKey, userId, olderSnapshot.queueIdentity!.operationId);
    assert.equal(
      queue.getPendingCloudSyncItems(userId).find((item) => item.key === queueKey)?.operationId,
      newerSnapshot.queueIdentity!.operationId,
      'stale completion cannot remove a newer same-key queue replacement'
    );
    console.log('PASS | serialized same-owner replacement cannot verify an obsolete snapshot');

    const navigatorBeforeNoLockTest = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { onLine: true },
    });
    try {
      const noLockQueueAPath: string = './src/utils/cloudSyncQueue.ts?no-lock-tab-a';
      const noLockQueueBPath: string = './src/utils/cloudSyncQueue.ts?no-lock-tab-b';
      const noLockQueueA = await import(noLockQueueAPath);
      const noLockQueueB = await import(noLockQueueBPath);
      const queueBeforeNoLockRace = queue.getPendingCloudSyncItems(userId);
      const payloadCountBeforeNoLockRace = browser.indexedDbValues.size;
      const [enqueueWithoutLock, staleCompletionWithoutLock] = await Promise.all([
        noLockQueueA.enqueueSameOriginOfflineSaveDetailed(
          `lab-save:${userId}`,
          'lab-save',
          '/api/lab/save',
          { userId, patients: [{ id: 'no-lock-new-snapshot' }], reports: [] },
          userId
        ),
        noLockQueueB.completeCloudSyncTask(
          queueKey,
          userId,
          newerSnapshot.queueIdentity!.operationId
        ).then(
          () => null,
          (error: unknown) => error
        ),
      ]);
      assert.equal(enqueueWithoutLock.queued, false);
      assert.equal(enqueueWithoutLock.blockedReason, 'lock-unavailable');
      assert.ok(staleCompletionWithoutLock instanceof Error);
      assert.deepEqual(queue.getPendingCloudSyncItems(userId), queueBeforeNoLockRace);
      assert.equal(browser.indexedDbValues.size, payloadCountBeforeNoLockRace);
      const flushWithoutLock = await noLockQueueB.flushCloudSyncQueue(undefined, userId);
      assert.equal(flushWithoutLock.blockedReason, 'lock-unavailable');
      console.log('PASS | separate queue module contexts fail closed without Web Locks and retain newer work');
    } finally {
      if (navigatorBeforeNoLockTest) {
        Object.defineProperty(globalThis, 'navigator', navigatorBeforeNoLockTest);
      } else {
        Reflect.deleteProperty(globalThis, 'navigator');
      }
    }

    browser.indexedDbLockObservations.length = 0;
    const indexedDbReadGate = browser.delayNextIndexedDbGet();
    const sealing = queue.sealAndClearOfflineQueueKeyForLogout(userId);
    await indexedDbReadGate.started;
    let concurrentEnqueueFinished = false;
    const concurrentEnqueue = queue.enqueueSameOriginOfflineSaveDetailed(
      `lab-save:${userId}`,
      'lab-save',
      '/api/lab/save',
      { userId, patients: [{ id: 'concurrent-during-seal' }], reports: [] },
      userId
    ).then((result) => {
      concurrentEnqueueFinished = true;
      return result;
    });
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    assert.equal(concurrentEnqueueFinished, false, 'enqueue must wait for the queue owner lock');
    indexedDbReadGate.release();
    const sealSummary = await sealing;
    const concurrentEnqueueResult = await concurrentEnqueue;
    assert.equal(sealSummary.allEncrypted, true);
    assert.equal(concurrentEnqueueResult.queued, false, 'enqueue after key detachment must fail closed');
    const queueOwnerLockName = `labnexus-offline-queue:${encodeURIComponent(userId)}`;
    assert.ok(browser.indexedDbLockObservations.length >= 2, 'sealing must read and finally verify encrypted payloads');
    assert.equal(
      browser.indexedDbLockObservations.every((observation) =>
        observation.lockNames.includes(queueOwnerLockName)
      ),
      true,
      'queue sealing must hold the owner lock from initial read through final verification'
    );
    assert.equal(
      queue.getPendingCloudSyncItems(userId).find((item) => item.key === queueKey)?.operationId,
      newerSnapshot.queueIdentity!.operationId,
      'concurrent enqueue cannot replace the verified item during sealing'
    );
    assert.equal(
      await queue.setOfflineQueueEncryptionKey(userId, {
        keyB64: logoutEncryptionKey,
        keyId: 'logout-safety-test',
      }),
      true
    );
    console.log('PASS | queue sealing holds owner lock across reads and serializes concurrent enqueue');

    browser.failures.failIndexedDbGet = true;
    decision = await runGate(
      async () => ({
        synced: false,
        status: 'offline',
        durablyQueued: true,
        queueIdentity: newerSnapshot.queueIdentity,
      }),
      queueVerify
    );
    assert.equal(decision.finalized, false);
    assert.equal(decision.blockedReason, 'queue-unconfirmed');
    assert.equal(workspaceCache.get('clinical-workspace'), 'preserve-me');
    console.log('PASS | unreadable encrypted payload is not accepted as a durable logout queue');

    browser.failures.failIndexedDbGet = false;
    decision = await runGate(
      async () => ({
        synced: false,
        status: 'offline',
        durablyQueued: newerSnapshot.queued,
        queueIdentity: newerSnapshot.queueIdentity,
      }),
      queueVerify
    );
    assert.equal(decision.finalized, true, 'durably encrypted queued snapshot should allow cleanup');
    assert.equal(workspaceCache.size, 0);
    assert.equal(await isLogoutWorkspaceProtectedDurably(userId), false);
    console.log('PASS | verified encrypted queue permits normal logout cleanup');

    browser.localValues.set(userCacheKey, 'retain-after-invalid-queue-proof');
    workspaceCache.set('clinical-workspace', 'preserve-me');
    decision = await runGate(
      async () => ({
        synced: false,
        status: 'offline',
        durablyQueued: true,
        queueIdentity: { ...identity, operationId: `${identity.operationId}-stale` },
      }),
      queueVerify
    );
    assert.equal(decision.finalized, false);
    assert.equal(decision.blockedReason, 'queue-unconfirmed');
    assert.equal(browser.localValues.get(userCacheKey), 'retain-after-invalid-queue-proof');
    console.log('PASS | failed exact-identity verification retains the workspace cache');

    browser.localValues.set(userCacheKey, 'retain-after-lock-failure');
    const queuedBeforeLockFailure = queue.getPendingCloudSyncItems(userId).length;
    const payloadsBeforeLockFailure = browser.indexedDbValues.size;
    browser.failures.failLockRequest = true;
    await assert.rejects(queue.sealAndClearOfflineQueueKeyForLogout(userId));
    assert.equal(
      await runWorkspaceCleanupUnlessLogoutProtected(userId, () => {
        browser.localValues.delete(userCacheKey);
      }),
      false
    );
    assert.equal(browser.localValues.get(userCacheKey), 'retain-after-lock-failure');
    assert.equal(queue.getPendingCloudSyncItems(userId).length, queuedBeforeLockFailure);
    assert.equal(browser.indexedDbValues.size, payloadsBeforeLockFailure);
    browser.failures.failLockRequest = false;
    console.log('PASS | lock failure retains workspace data and all queued payloads');
  } finally {
    browser.failures.failLockRequest = false;
    await withWorkspaceProtectionLock(() => completeLogoutWorkspacePreservation(userId));
    queue.clearOfflineQueueEncryptionKey();
    browser.restore();
  }
}

function makeMigrationFixture() {
  const now = new Date().toISOString();
  return {
    users: [{
      id: 'usr-migration-safety-test',
      accountId: 'PX-MIGRATION-SAFETY',
      name: 'Migration Safety Fixture',
      email: 'migration@example.test',
      role: 'Administrator',
      active: true,
      createdAt: now,
    }],
    admin: null,
    userSessions: [],
    auditLogs: [],
    license: {
      isActivated: true,
      productKey: 'fixture-key',
      activatedAt: now,
      expiresAt: 'Permanent Lifetime Access',
      usedKeys: {},
    },
    userLicenses: {},
    publicReportIndex: {},
    userLabData: {
      'usr-migration-safety-test': {
        userId: 'usr-migration-safety-test',
        accountId: 'PX-MIGRATION-SAFETY',
        version: 7,
        patients: [{ id: 'patient-preserved', name: 'Patient Fixture' }],
        doctors: [],
        tests: [],
        reports: [{ id: 'report-preserved', reportNo: 'R-TEST-1' }],
        settings: { labName: 'Migration Safety Fixture' },
        updatedAt: now,
      },
    },
  };
}

async function runDatabaseMigrationTests() {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'labnexus-p0-data-safety-'));
  process.env.PATHOXPERT_NO_AUTO_START = '1';
  process.env.PATHOXPERT_DATA_DIR = path.join(tempRoot, 'module-data');
  for (const key of [
    'SMTP_HOST',
    'SMTP_USER',
    'SMTP_PASS',
    'SMTP_ALLOW_UNAUTHENTICATED',
    'RESEND_API_KEY',
    'SENDGRID_API_KEY',
    'BREVO_API_KEY',
    'OTP_WEBHOOK_URL',
  ]) {
    process.env[key] = '';
  }

  try {
    const { startServer } = await import('./server.ts');
    const stopServer = async (server: { close: (callback: (error?: Error) => void) => void }) =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });

    const migrationDir = fs.mkdtempSync(path.join(tempRoot, 'migration-success-'));
    const migrationDb = path.join(migrationDir, 'db.json');
    fs.writeFileSync(migrationDb, JSON.stringify(makeMigrationFixture(), null, 2), 'utf-8');
    const successfulStart = await startServer({ port: 0, host: '127.0.0.1', dataDir: migrationDir });
    try {
      const migrated = JSON.parse(fs.readFileSync(migrationDb, 'utf-8'));
      assert.equal(migrated.users[0].registrationDate, migrated.users[0].createdAt);
      assert.equal(migrated.users[0].status, 'active');
      assert.equal(migrated.userLabData['usr-migration-safety-test'].patients[0].id, 'patient-preserved');
      assert.equal(migrated.userLabData['usr-migration-safety-test'].reports[0].id, 'report-preserved');
      assert.equal(fs.existsSync(`${migrationDb}.bak`), true);
    } finally {
      await stopServer(successfulStart.server);
    }
    console.log('PASS | existing database migration persists while preserving clinical records');

    const failedMigrationDir = fs.mkdtempSync(path.join(tempRoot, 'migration-failure-'));
    const failedMigrationDb = path.join(failedMigrationDir, 'db.json');
    const originalDatabaseText = JSON.stringify(makeMigrationFixture(), null, 2);
    fs.writeFileSync(failedMigrationDb, originalDatabaseText, 'utf-8');
    const originalWriteFileSync = fs.writeFileSync;
    const originalRenameSync = fs.renameSync;
    fs.writeFileSync = ((filePath, ...args) => {
      const target = String(filePath);
      if (target === failedMigrationDb || target.startsWith(`${failedMigrationDb}.tmp.`)) {
        throw new Error('Synthetic migration disk-write failure');
      }
      return originalWriteFileSync(filePath, ...args);
    }) as typeof fs.writeFileSync;
    fs.renameSync = ((source, destination) => {
      if (
        String(source).startsWith(`${failedMigrationDb}.tmp.`) &&
        String(destination) === failedMigrationDb
      ) {
        throw new Error('Synthetic migration rename failure');
      }
      return originalRenameSync(source, destination);
    }) as typeof fs.renameSync;
    try {
      await assert.rejects(
        startServer({ port: 0, host: '127.0.0.1', dataDir: failedMigrationDir }),
        /database persistence failed/i
      );
    } finally {
      fs.writeFileSync = originalWriteFileSync;
      fs.renameSync = originalRenameSync;
    }
    assert.equal(fs.readFileSync(failedMigrationDb, 'utf-8'), originalDatabaseText);
    assert.equal(fs.existsSync(`${failedMigrationDb}.bak`), false);
    console.log('PASS | failed migration persistence aborts startup without initializing a fresh database');

    const invalidDir = fs.mkdtempSync(path.join(tempRoot, 'invalid-existing-'));
    const invalidDb = path.join(invalidDir, 'db.json');
    const invalidText = '{"users": "not-an-array"}';
    fs.writeFileSync(invalidDb, invalidText, 'utf-8');
    await assert.rejects(
      startServer({ port: 0, host: '127.0.0.1', dataDir: invalidDir }),
      /invalid/i
    );
    assert.equal(fs.readFileSync(invalidDb, 'utf-8'), invalidText);
    console.log('PASS | invalid existing database aborts startup without fresh initialization');

    const missingDir = fs.mkdtempSync(path.join(tempRoot, 'missing-database-'));
    const missingDb = path.join(missingDir, 'db.json');
    const missingStart = await startServer({ port: 0, host: '127.0.0.1', dataDir: missingDir });
    try {
      const initialized = JSON.parse(fs.readFileSync(missingDb, 'utf-8'));
      assert.deepEqual(initialized.users, []);
      assert.equal(typeof initialized.userLabData, 'object');
    } finally {
      await stopServer(missingStart.server);
    }
    console.log('PASS | genuinely missing database still initializes normally');
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

async function main() {
  await runLogoutPreservationTests();
  await runDatabaseMigrationTests();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
