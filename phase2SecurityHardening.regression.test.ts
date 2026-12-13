/**
 * Phase 2 Final Security Hardening — Comprehensive Regression Test Suite
 *
 * Verifies:
 * - Fix 1: Local Workspace Data Protection (logout, account switch, shared-workstation orphaned cache purge,
 *          browser/tab closure sensitive clinical cache scrubbing, non-PII session recovery marker,
 *          offline working cache preservation, encrypted offline queue & legacy v6 preservation).
 * - Fix 2: Persistent Encryption Secret (zero-exposure secret status, deterministic HKDF derivation,
 *          in-memory continuity canary encryption/decryption across restart, encrypted queue replay).
 * - Fix 3: User Roles and Operators Conflict Resolution (per-record 3-way merge, stable IDs,
 *          updatedAt/roleUpdatedAt timestamps, operator deletion tombstones, stale snapshot protection,
 *          Administrator permission preservation, and retention of both conflicting versions for
 *          controlled reconciliation when safe auto-merge is impossible).
 *
 * Run with: npx tsx phase2SecurityHardening.regression.test.ts
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import {
  createOfflineQueueContinuityCanary,
  deriveOfflineQueueKeyForUser,
  generateSessionToken,
  getOfflineQueueSecretStatus,
  hashToken,
  verifyOfflineQueueContinuityCanary,
} from './src/server/authSecurity.ts';
import {
  ACCOUNT_STORAGE_DOMAINS,
  SENSITIVE_CLINICAL_STORAGE_DOMAINS,
  clearAllUserScopedStorage,
  clearSensitiveWorkspaceDomainsForUser,
  canScrubWorkspaceOnTabClose,
  consumeTabRecoveryMarker,
  detectUnscopedLegacyStorageKeys,
  getTabRecoveryMarkerKey,
  getUserScopedStorageItem,
  getUserScopedStorageKey,
  handleTabClosureWorkspaceProtection,
  listCachedWorkspaceUserIds,
  purgeInactiveUserWorkspaceCaches,
  setUserScopedStorageItem,
} from './src/utils/storageManager.ts';
import {
  clearOfflineQueueEncryptionKey,
  enqueueSameOriginOfflineSaveDetailed,
  flushCloudSyncQueue,
  getPendingCloudSyncCount,
  sealAndClearOfflineQueueKeyForLogout,
  setOfflineQueueEncryptionKey,
} from './src/utils/cloudSyncQueue.ts';
import {
  filterOperatorsByTombstones,
  mergeOperatorsAndRoleThreeWay,
  mergeTombstones,
  mergeWorkspaceThreeWay,
  reconcileOperatorRoleConflict,
} from './src/utils/syncMerger.ts';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
  keys(): string[] {
    return Array.from(this.map.keys());
  }
}

function createFakeIndexedDB() {
  const stores = new Map<string, Map<string, any>>();
  const idbValues = () => {
    const out: Array<{ store: string; key: string; value: any }> = [];
    for (const [storeName, storeMap] of stores.entries()) {
      for (const [k, v] of storeMap.entries()) {
        out.push({ store: storeName, key: k, value: v });
      }
    }
    return out;
  };
  const indexedDB = {
    open: (_dbName: string, _version?: number) => {
      const req: any = {
        result: null,
        error: null,
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
      };
      queueMicrotask(() => {
        const db = {
          objectStoreNames: {
            contains: (name: string) => stores.has(name),
          },
          createObjectStore: (name: string) => {
            if (!stores.has(name)) stores.set(name, new Map());
            return {};
          },
          transaction: (storeName: string, _mode?: string) => {
            if (!stores.has(storeName)) stores.set(storeName, new Map());
            const map = stores.get(storeName)!;
            const tx: any = { error: null, oncomplete: null, onerror: null, onabort: null };
            tx.objectStore = () => ({
              put: (val: any, key: string) => {
                const r: any = { onsuccess: null, onerror: null };
                queueMicrotask(() => {
                  map.set(key, val);
                  if (r.onsuccess) r.onsuccess();
                  if (tx.oncomplete) tx.oncomplete();
                });
                return r;
              },
              get: (key: string) => {
                const r: any = { result: undefined, onsuccess: null, onerror: null };
                queueMicrotask(() => {
                  r.result = map.get(key);
                  if (r.onsuccess) r.onsuccess();
                  if (tx.oncomplete) tx.oncomplete();
                });
                return r;
              },
              delete: (key: string) => {
                const r: any = { onsuccess: null, onerror: null };
                queueMicrotask(() => {
                  map.delete(key);
                  if (r.onsuccess) r.onsuccess();
                  if (tx.oncomplete) tx.oncomplete();
                });
                return r;
              },
            });
            return tx;
          },
        };
        req.result = db;
        if (req.onupgradeneeded) req.onupgradeneeded();
        if (req.onsuccess) req.onsuccess();
      });
      return req;
    },
  };
  return { indexedDB, idbValues, stores };
}

async function runTests() {
  console.log('=== Starting Phase 2 Final Security Hardening Regression Suite ===');

  const localStore = new MemoryStorage();
  const sessionStore = new MemoryStorage();
  const { indexedDB, idbValues } = createFakeIndexedDB();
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

  (globalThis as any).localStorage = localStore;
  (globalThis as any).sessionStorage = sessionStore;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { onLine: true, locks: lockManager },
  });
  (globalThis as any).window = {
    localStorage: localStore,
    sessionStorage: sessionStore,
    indexedDB,
    atob: globalThis.atob.bind(globalThis),
    btoa: globalThis.btoa.bind(globalThis),
    location: { origin: 'http://127.0.0.1:3000' },
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
  };

  // =========================================================================
  // FIX 1: Local Workspace Data Protection
  // =========================================================================
  console.log('[Test 1] Fix 1: Multi-User Workspace Cache Preservation...');
  {
    localStore.clear();
    sessionStore.clear();

    const userA = 'usr-shared-alpha';
    const userB = 'usr-shared-beta';

    for (const domain of ACCOUNT_STORAGE_DOMAINS) {
      setUserScopedStorageItem(
        domain,
        JSON.stringify({ owner: userA, domain, secretPhi: 'Patient-Alpha-HIV-Result' }),
        userA
      );
      setUserScopedStorageItem(
        domain,
        JSON.stringify({ owner: userB, domain, secretPhi: 'Patient-Beta-Biopsy-Result' }),
        userB
      );
    }

    for (const userId of [userA, userB]) {
      localStore.setItem(
        `pathoxpert_financial_sessions_${userId}`,
        JSON.stringify([{ id: 'FY-2026-27' }])
      );
      localStore.setItem(
        `pathoxpert_session_data_${userId}_FY-2026-27`,
        JSON.stringify({ patients: [{ name: userId }] })
      );
      localStore.setItem(
        `pathoxpert_sync_baseline_v1_${userId}`,
        JSON.stringify({ version: userId === userA ? 4 : 7 })
      );
    }

    localStore.setItem(
      `pathoxpert_cloud_sync_queue_v2_${userA}`,
      JSON.stringify([{ key: 'lab-save:usr-shared-alpha', userId: userA, encrypted: true }])
    );
    localStore.setItem(
      'pathoxpert_patients_v6',
      JSON.stringify([{ id: 'legacy-v6-untouched' }])
    );

    const cachedUsersBefore = listCachedWorkspaceUserIds().sort();
    assert.deepEqual(cachedUsersBefore, [userA, userB].sort());

    const purgeForUserB = purgeInactiveUserWorkspaceCaches(userB, {
      verifiedRestoredOwnerId: userB,
    });

    assert.deepEqual(
      purgeForUserB,
      { purgedUserIds: [], purgedKeyCount: 0 },
      'Verified restore of User B must not purge User A'
    );

    for (const domain of ACCOUNT_STORAGE_DOMAINS) {
      assert.notEqual(getUserScopedStorageItem(domain, userA), null);
      assert.notEqual(getUserScopedStorageItem(domain, userB), null);
    }

    for (const userId of [userA, userB]) {
      assert.notEqual(localStore.getItem(`pathoxpert_financial_sessions_${userId}`), null);
      assert.notEqual(localStore.getItem(`pathoxpert_session_data_${userId}_FY-2026-27`), null);
      assert.notEqual(localStore.getItem(`pathoxpert_sync_baseline_v1_${userId}`), null);
    }

    assert.notEqual(localStore.getItem(`pathoxpert_cloud_sync_queue_v2_${userA}`), null);
    assert.deepEqual(detectUnscopedLegacyStorageKeys(), ['pathoxpert_patients_v6']);

    const purgeOnLogout = purgeInactiveUserWorkspaceCaches(null);
    assert.deepEqual(purgeOnLogout, { purgedUserIds: [], purgedKeyCount: 0 });

    for (const domain of ACCOUNT_STORAGE_DOMAINS) {
      assert.notEqual(getUserScopedStorageItem(domain, userB), null);
    }

    assert.notEqual(localStore.getItem(`pathoxpert_financial_sessions_${userB}`), null);
    assert.notEqual(localStore.getItem(`pathoxpert_session_data_${userB}_FY-2026-27`), null);
    assert.notEqual(localStore.getItem(`pathoxpert_sync_baseline_v1_${userB}`), null);
    assert.notEqual(localStore.getItem(`pathoxpert_cloud_sync_queue_v2_${userA}`), null);
    assert.notEqual(localStore.getItem('pathoxpert_patients_v6'), null);
  }
  console.log('  -> Passed!');

  console.log('[Test 2] Fix 1: Browser/Tab Closure Protection & Session Recovery Strategy...');
  {
    localStore.clear();
    sessionStore.clear();

    const userId = 'usr-tab-close-test';

    // Case A: Remembered online session where the current snapshot was confirmed persisted
    for (const domain of ACCOUNT_STORAGE_DOMAINS) {
      setUserScopedStorageItem(domain, JSON.stringify({ domain, phi: 'Confidential-Report-991' }), userId);
    }
    localStore.setItem(`pathoxpert_financial_sessions_${userId}`, JSON.stringify([{ id: 'FY-2026-27' }]));
    localStore.setItem(`pathoxpert_session_data_${userId}_FY-2026-27`, JSON.stringify({ reports: ['REP-1'] }));

    const validPersistenceState = {
      activeUserId: userId,
      restoredUserId: userId,
      persistedUserId: userId,
      isOnline: true,
      initialRecoveryComplete: true,
      latestWorkspaceVersion: 12,
      persistedSnapshotVersion: 12,
      snapshotMatches: true,
      hasPendingSave: false,
      isSaveInFlight: false,
      hasUnsavedChanges: false,
      hasUncertainSave: false,
      pendingQueueCount: 0,
    };
    const confirmedPersistence = canScrubWorkspaceOnTabClose(validPersistenceState);
    assert.equal(confirmedPersistence, true, 'A restored, version-matched, clean snapshot may be scrubbed');
    assert.equal(
      canScrubWorkspaceOnTabClose({ ...validPersistenceState, initialRecoveryComplete: false }),
      false,
      'Incomplete initial cloud recovery cannot authorize scrubbing'
    );
    assert.equal(
      canScrubWorkspaceOnTabClose({ ...validPersistenceState, pendingQueueCount: 1 }),
      false,
      'Pending offline work cannot authorize scrubbing'
    );
    const onlineCloseResult = handleTabClosureWorkspaceProtection({
      expressUserId: userId,
      isOnline: true,
      isRememberedSession: true,
      persistenceConfirmed: confirmedPersistence,
      cloudVersion: 12,
      pendingQueueCount: 0,
    });
    assert.equal(onlineCloseResult.scrubbed, true, 'Confirmed current persistence permits clinical cache scrubbing');
    assert.equal(onlineCloseResult.recoveryMarkerWritten, true, 'Non-PII tab recovery marker must be written');

    // Verify all sensitive clinical domains were scrubbed from localStorage
    for (const sensitiveDomain of SENSITIVE_CLINICAL_STORAGE_DOMAINS) {
      assert.equal(
        getUserScopedStorageItem(sensitiveDomain, userId),
        null,
        `Sensitive domain ${sensitiveDomain} must be scrubbed on online tab close`
      );
    }
    assert.equal(localStore.getItem(`pathoxpert_financial_sessions_${userId}`), null);
    assert.equal(localStore.getItem(`pathoxpert_session_data_${userId}_FY-2026-27`), null);

    // Non-sensitive UI preferences (role, lang, license) and encrypted queue remain intact
    assert.notEqual(getUserScopedStorageItem('role', userId), null);
    assert.notEqual(getUserScopedStorageItem('lang', userId), null);

    // Verify the recovery marker contains zero clinical PHI and is consumed once on tab reopen
    const rawMarker = localStore.getItem(getTabRecoveryMarkerKey(userId)!);
    assert.ok(rawMarker && !rawMarker.includes('Confidential-Report-991'));
    const consumedMarker = consumeTabRecoveryMarker(userId);
    assert.ok(consumedMarker);
    assert.equal(consumedMarker.userId, userId);
    assert.equal(consumedMarker.cloudVersion, 12);
    assert.equal(consumedMarker.hadPendingEncryptedQueue, false);
    assert.equal(consumedMarker.scrubbedSensitiveDomains, true);
    assert.equal(consumeTabRecoveryMarker(userId), null, 'Marker must be single-use');

    // Failed or uncertain saves must retain local recovery data even when online.
    for (const domain of ACCOUNT_STORAGE_DOMAINS) {
      setUserScopedStorageItem(domain, JSON.stringify({ domain, failedSaveRecovery: true }), userId);
    }
    const failedSavePersistence = canScrubWorkspaceOnTabClose({
      activeUserId: userId,
      restoredUserId: userId,
      persistedUserId: null,
      isOnline: true,
      initialRecoveryComplete: true,
      latestWorkspaceVersion: 12,
      persistedSnapshotVersion: null,
      snapshotMatches: false,
      hasPendingSave: false,
      isSaveInFlight: false,
      hasUnsavedChanges: true,
      hasUncertainSave: true,
      pendingQueueCount: 0,
    });
    assert.equal(failedSavePersistence, false, 'A failed save cannot reuse an older successful snapshot');
    const failedSaveCloseResult = handleTabClosureWorkspaceProtection({
      expressUserId: userId,
      isOnline: true,
      isRememberedSession: true,
      persistenceConfirmed: failedSavePersistence,
      cloudVersion: 12,
      pendingQueueCount: 0,
    });
    assert.equal(failedSaveCloseResult.scrubbed, false);
    assert.notEqual(getUserScopedStorageItem('patients', userId), null, 'Failed-save recovery data must remain local');

    const uncertainSavePersistence = canScrubWorkspaceOnTabClose({
      activeUserId: userId,
      restoredUserId: userId,
      persistedUserId: userId,
      isOnline: true,
      initialRecoveryComplete: true,
      latestWorkspaceVersion: 12,
      persistedSnapshotVersion: 12,
      snapshotMatches: true,
      hasPendingSave: true,
      isSaveInFlight: true,
      hasUnsavedChanges: true,
      hasUncertainSave: true,
      pendingQueueCount: 0,
    });
    assert.equal(uncertainSavePersistence, false, 'Pending or in-flight saves cannot authorize scrubbing');
    const uncertainSaveCloseResult = handleTabClosureWorkspaceProtection({
      expressUserId: userId,
      isOnline: true,
      isRememberedSession: true,
      persistenceConfirmed: uncertainSavePersistence,
      cloudVersion: 12,
      pendingQueueCount: 0,
    });
    assert.equal(uncertainSaveCloseResult.scrubbed, false);
    assert.notEqual(getUserScopedStorageItem('patients', userId), null, 'Uncertain-save recovery data must remain local');

    assert.equal(
      canScrubWorkspaceOnTabClose({
        activeUserId: userId,
        restoredUserId: userId,
        persistedUserId: userId,
        isOnline: true,
        initialRecoveryComplete: true,
        latestWorkspaceVersion: 13,
        persistedSnapshotVersion: 12,
        snapshotMatches: true,
        hasPendingSave: false,
        isSaveInFlight: false,
        hasUnsavedChanges: false,
        hasUncertainSave: false,
        pendingQueueCount: 0,
      }),
      false,
      'An older persisted version cannot authorize scrubbing a newer workspace'
    );

    // Case B: Remembered offline session preserves offline working cache so offline reload never loses data
    for (const domain of ACCOUNT_STORAGE_DOMAINS) {
      setUserScopedStorageItem(domain, JSON.stringify({ domain, offlineWorkingData: 'Patient-Offline-1' }), userId);
    }
    const offlineCloseResult = handleTabClosureWorkspaceProtection({
      expressUserId: userId,
      isOnline: false,
      isRememberedSession: true,
      persistenceConfirmed: false,
      cloudVersion: 12,
      pendingQueueCount: 1,
    });
    assert.equal(offlineCloseResult.scrubbed, false, 'Offline remembered session must preserve working cache for offline reload');
    assert.equal(offlineCloseResult.recoveryMarkerWritten, true);
    assert.notEqual(getUserScopedStorageItem('patients', userId), null, 'Offline working patients cache must be preserved');

    // Case C: An ephemeral session also retains local data unless persistence is confirmed.
    const ephemeralCloseResult = handleTabClosureWorkspaceProtection({
      expressUserId: userId,
      isOnline: false,
      isRememberedSession: false,
      persistenceConfirmed: false,
    });
    assert.equal(ephemeralCloseResult.scrubbed, false);
    for (const domain of ACCOUNT_STORAGE_DOMAINS) {
      assert.notEqual(getUserScopedStorageItem(domain, userId), null);
    }
  }
  console.log('  -> Passed!');

  // =========================================================================
  // FIX 2: Persistent Encryption Secret & Server Restart Decryption Continuity
  // =========================================================================
  console.log('[Test 3] Fix 2: Persistent Encryption Secret Status & Restart Continuity Canary...');
  {
    const status = getOfflineQueueSecretStatus();
    assert.equal(typeof status.persistentSecretConfigured, 'boolean');
    assert.equal(typeof status.isEphemeralFallback, 'boolean');
    assert.equal(status.kdf, 'HKDF-SHA256');
    assert.equal(status.algorithm, 'AES-256-GCM');
    assert.equal(status.keyContinuityFingerprint.length, 12);

    // Create an encrypted continuity canary and verify it decrypts with the same secret without exposing any secret
    const canary = createOfflineQueueContinuityCanary();
    assert.equal(canary.envelope.v, 1);
    assert.equal(canary.envelope.alg, 'AES-256-GCM');
    assert.ok(canary.envelope.ciphertext.length > 20);

    const verified = verifyOfflineQueueContinuityCanary(canary.envelope);
    assert.equal(verified.decryptedSuccessfully, true);
    assert.equal(verified.keyIdMatched, true);
  }
  console.log('  -> Passed!');

  // =========================================================================
  // FIX 3: User Roles and Operators Deterministic Conflict Resolution
  // =========================================================================
  console.log('[Test 4] Fix 3: Per-Record User Roles & Operators 3-Way Merge, Tombstones & Stale Snapshot Protection...');
  {
    const ownerId = 'usr-admin-owner';
    const baselineOperators = [
      {
        id: ownerId,
        name: 'Dr. Owner Admin',
        email: 'owner@labnexus.test',
        mobile: '9876543210',
        role: 'Administrator' as const,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-03-01T10:00:00.000Z',
        roleUpdatedAt: '2026-03-01T10:00:00.000Z',
      },
      {
        id: 'usr-op-reception',
        name: 'Receptionist Riya',
        email: 'riya@labnexus.test',
        mobile: '9111111111',
        role: 'Receptionist' as const,
        permissions: ['patients:create', 'billing:view'],
        createdAt: '2026-01-02T00:00:00.000Z',
        updatedAt: '2026-03-01T10:00:00.000Z',
        roleUpdatedAt: '2026-03-01T10:00:00.000Z',
      },
      {
        id: 'usr-op-to-delete',
        name: 'Temporary Intern',
        email: 'intern@labnexus.test',
        mobile: '9222222222',
        role: 'Lab Technician' as const,
        createdAt: '2026-01-03T00:00:00.000Z',
        updatedAt: '2026-03-01T10:00:00.000Z',
      },
    ];

    // Device A:
    // - Promotes Receptionist Riya to Pathologist at 10:05
    // - Adds a brand-new Lab Technician operator 'usr-op-new-tech' at 10:06
    // - Still has stale copy of 'usr-op-to-delete'
    const deviceAOperators = [
      baselineOperators[0],
      {
        ...baselineOperators[1],
        role: 'Pathologist' as const,
        updatedAt: '2026-03-01T10:05:00.000Z',
        roleUpdatedAt: '2026-03-01T10:05:00.000Z',
      },
      baselineOperators[2],
      {
        id: 'usr-op-new-tech',
        name: 'Tech Vikram',
        email: 'vikram@labnexus.test',
        mobile: '9333333333',
        role: 'Lab Technician' as const,
        createdAt: '2026-03-01T10:06:00.000Z',
        updatedAt: '2026-03-01T10:06:00.000Z',
        roleUpdatedAt: '2026-03-01T10:06:00.000Z',
      },
    ];

    // Device B:
    // - Updates Riya's phone & adds permission 'reports:verify' at 10:04 (compatible non-conflicting field + additive permission)
    // - Deletes 'usr-op-to-delete' at 10:07 with a tombstone
    // - Adds another operator 'usr-op-device-b' at 10:08
    const deviceBOperators = [
      baselineOperators[0],
      {
        ...baselineOperators[1],
        mobile: '9999988888',
        permissions: ['patients:create', 'billing:view', 'reports:verify'],
        updatedAt: '2026-03-01T10:04:00.000Z',
        roleUpdatedAt: '2026-03-01T10:00:00.000Z',
      },
      {
        id: 'usr-op-device-b',
        name: 'Dr. Meera',
        email: 'meera@labnexus.test',
        mobile: '9444444444',
        role: 'Pathologist' as const,
        createdAt: '2026-03-01T10:08:00.000Z',
        updatedAt: '2026-03-01T10:08:00.000Z',
        roleUpdatedAt: '2026-03-01T10:08:00.000Z',
      },
    ];

    const operatorTombstones = {
      'usr-op-to-delete': '2026-03-01T10:07:00.000Z',
    };

    const merged = mergeOperatorsAndRoleThreeWay({
      baseline: {
        userRole: 'Administrator',
        userRoleUpdatedAt: '2026-03-01T10:00:00.000Z',
        operators: baselineOperators,
      },
      local: {
        userRole: 'Administrator',
        userRoleUpdatedAt: '2026-03-01T10:00:00.000Z',
        operators: deviceAOperators,
      },
      remote: {
        userRole: 'Administrator',
        userRoleUpdatedAt: '2026-03-01T10:00:00.000Z',
        operators: deviceBOperators,
      },
      operatorTombstones,
      ownerUserId: ownerId,
    });

    const mergedIds = merged.operators.map((op) => op.id);
    assert.ok(mergedIds.includes(ownerId), 'Owner Administrator must be preserved');
    assert.ok(mergedIds.includes('usr-op-reception'), 'Modified operator must be preserved');
    assert.ok(mergedIds.includes('usr-op-new-tech'), 'Operator added on Device A must be preserved');
    assert.ok(mergedIds.includes('usr-op-device-b'), 'Operator added on Device B must be preserved');
    assert.ok(!mergedIds.includes('usr-op-to-delete'), 'Tombstoned operator must never resurrect from Device A stale list');

    const mergedRiya = merged.operators.find((op) => op.id === 'usr-op-reception')!;
    assert.equal(mergedRiya.role, 'Pathologist', 'Device A role promotion must be preserved');
    assert.equal(mergedRiya.mobile, '9999988888', 'Device B profile field update must be merged');
    assert.ok(
      mergedRiya.permissions?.includes('reports:verify') &&
        mergedRiya.permissions?.includes('patients:create'),
      'Permissions from both devices must be preserved'
    );
    assert.equal(merged.roleAndOperatorConflicts.length, 0, 'Non-conflicting per-field changes must merge cleanly');
  }
  console.log('  -> Passed!');

  console.log('[Test 5] Fix 3: Stale Snapshot Protection, Administrator Preservation & Conflict Version Retention...');
  {
    const ownerId = 'usr-admin-master';
    const baseOp = {
      id: 'usr-op-conflict',
      name: 'Operator Karan',
      email: 'karan@labnexus.test',
      mobile: '9555555555',
      role: 'Receptionist' as const,
      permissions: ['patients:view'],
      createdAt: '2026-02-01T00:00:00.000Z',
      updatedAt: '2026-03-01T12:00:00.000Z',
      roleUpdatedAt: '2026-03-01T12:00:00.000Z',
    };
    const adminOp = {
      id: ownerId,
      name: 'Master Admin',
      email: 'admin@labnexus.test',
      mobile: '9000000000',
      role: 'Administrator' as const,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-03-01T12:00:00.000Z',
      roleUpdatedAt: '2026-03-01T12:00:00.000Z',
    };

    // 1. Stale snapshot without timestamp or with older timestamp must NEVER overwrite newer role change
    const staleVsNewer = mergeOperatorsAndRoleThreeWay({
      baseline: {
        userRole: 'Administrator',
        userRoleUpdatedAt: '2026-03-01T12:00:00.000Z',
        operators: [adminOp, baseOp],
      },
      local: {
        // Stale snapshot still has Receptionist at 12:00
        userRole: 'Receptionist',
        userRoleUpdatedAt: '2026-03-01T11:00:00.000Z',
        operators: [adminOp, baseOp],
      },
      remote: {
        // Newer snapshot promoted Karan to Lab Technician at 12:30
        userRole: 'Administrator',
        userRoleUpdatedAt: '2026-03-01T12:30:00.000Z',
        operators: [
          adminOp,
          {
            ...baseOp,
            role: 'Lab Technician' as const,
            updatedAt: '2026-03-01T12:30:00.000Z',
            roleUpdatedAt: '2026-03-01T12:30:00.000Z',
          },
        ],
      },
      ownerUserId: ownerId,
    });
    assert.equal(
      staleVsNewer.operators.find((o) => o.id === 'usr-op-conflict')?.role,
      'Lab Technician',
      'Stale snapshot must never overwrite newer operator role'
    );
    assert.equal(staleVsNewer.userRole, 'Administrator', 'Stale userRole must not overwrite newer userRole');

    // 2. True concurrent incompatible role conflict on the same operator (Device A sets Pathologist, Device B sets Lab Technician,
    //    both newer than baseline): both versions MUST be retained in conflictingVersions & roleAndOperatorConflicts!
    const concurrentRoleConflict = mergeOperatorsAndRoleThreeWay({
      baseline: {
        userRole: 'Administrator',
        userRoleUpdatedAt: '2026-03-01T12:00:00.000Z',
        operators: [adminOp, baseOp],
      },
      local: {
        userRole: 'Pathologist',
        userRoleUpdatedAt: '2026-03-01T12:15:00.000Z',
        operators: [
          // Also test attempt to accidentally demote the only Administrator to Receptionist
          {
            ...adminOp,
            role: 'Receptionist' as const,
            updatedAt: '2026-03-01T12:15:00.000Z',
            roleUpdatedAt: '2026-03-01T12:15:00.000Z',
          },
          {
            ...baseOp,
            role: 'Pathologist' as const,
            permissions: ['reports:verify', 'patients:view'],
            updatedAt: '2026-03-01T12:15:00.000Z',
            roleUpdatedAt: '2026-03-01T12:15:00.000Z',
          },
        ],
      },
      remote: {
        userRole: 'Lab Technician',
        userRoleUpdatedAt: '2026-03-01T12:14:59.500Z',
        operators: [
          adminOp,
          {
            ...baseOp,
            role: 'Lab Technician' as const,
            permissions: ['tests:edit', 'patients:view'],
            updatedAt: '2026-03-01T12:14:00.000Z',
            roleUpdatedAt: '2026-03-01T12:14:00.000Z',
          },
        ],
      },
      ownerUserId: ownerId,
    });

    // Verify Administrator privileges on owner account were preserved and never stripped
    const mergedAdmin = concurrentRoleConflict.operators.find((o) => o.id === ownerId)!;
    assert.equal(mergedAdmin.role, 'Administrator', 'Owner/Master Administrator role must never be stripped');

    // Verify conflicting operator retained both versions for controlled reconciliation
    const conflictedKaran = concurrentRoleConflict.operators.find((o) => o.id === 'usr-op-conflict')!;
    assert.equal(conflictedKaran.conflictReconciliationNeeded, true);
    assert.ok(Array.isArray(conflictedKaran.conflictingVersions));
    assert.equal(conflictedKaran.conflictingVersions!.length, 2);
    const retainedRoles = conflictedKaran.conflictingVersions!.map((v) => v.role).sort();
    assert.deepEqual(retainedRoles, ['Lab Technician', 'Pathologist'].sort());

    // Union of permissions preserved while awaiting reconciliation
    assert.ok(conflictedKaran.permissions?.includes('reports:verify'));
    assert.ok(conflictedKaran.permissions?.includes('tests:edit'));

    // Conflict registry contains both the operator conflict and the close-timestamp userRole conflict
    const opConflictEntry = concurrentRoleConflict.roleAndOperatorConflicts.find(
      (c) => c.recordId === 'usr-op-conflict'
    );
    assert.ok(opConflictEntry, 'Operator conflict entry must be recorded in roleAndOperatorConflicts');
    assert.equal(opConflictEntry!.versions.length, 2);

    // Controlled reconciliation resolves the conflict cleanly when the administrator selects version 1
    const chosenIdx = opConflictEntry!.versions.findIndex((v) => v.role === 'Lab Technician');
    const reconciled = reconcileOperatorRoleConflict({
      operators: concurrentRoleConflict.operators,
      userRole: concurrentRoleConflict.userRole,
      userRoleUpdatedAt: concurrentRoleConflict.userRoleUpdatedAt,
      roleAndOperatorConflicts: concurrentRoleConflict.roleAndOperatorConflicts,
      recordId: 'usr-op-conflict',
      chosenVersionIndex: chosenIdx,
    });
    const resolvedKaran = reconciled.operators.find((o) => o.id === 'usr-op-conflict')!;
    assert.equal(resolvedKaran.role, 'Lab Technician');
    assert.equal(resolvedKaran.conflictReconciliationNeeded, false);
    assert.equal(resolvedKaran.conflictingVersions, undefined);
    assert.ok(!reconciled.roleAndOperatorConflicts.some((c) => c.recordId === 'usr-op-conflict'));
  }
  console.log('  -> Passed!');

  console.log('[Test 6] Fix 2 & Fix 3 End-to-End Server Integration (Isolated Temp DB: Restart Decryption + Role/Operator Merge)...');
  {
    process.env.PATHOXPERT_NO_AUTO_START = '1';
    const { startServer } = await import('./server.ts');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'labnexus-phase2-test-'));
    try {
      const userId = 'usr-phase2-e2e';
      const accountId = 'ACC-PHASE2-E2E';
      const userEmail = 'phase2e2e@labnexus.test';
      const { rawToken, tokenHash } = generateSessionToken();
      const nowIso = new Date().toISOString();

      const seedDb = {
        superAdmin: null,
        users: [
          {
            id: userId,
            accountId,
            name: 'Dr. Phase2 E2E',
            email: userEmail,
            emailVerified: true,
            mobile: '9876500001',
            labName: 'Phase 2 Hardening Lab',
            role: 'Administrator',
            status: 'active',
            createdAt: nowIso,
            updatedAt: nowIso,
          },
        ],
        userSessions: [
          {
            sessionId: 'sess-phase2-1',
            tokenHash,
            principalType: 'user',
            principalId: userId,
            userId,
            accountId,
            role: 'Administrator',
            createdAt: nowIso,
            expiresAt: new Date(Date.now() + 86400000).toISOString(),
            lastSeenAt: nowIso,
          },
        ],
        auditLogs: [],
        loginLocks: {},
        userLabData: {
          [userId]: {
            userId,
            accountId,
            email: userEmail,
            version: 1,
            patients: [],
            doctors: [],
            tests: [],
            reports: [],
            settings: { labName: 'Phase 2 Hardening Lab' },
            collectionCentres: ['Main Lab Counter'],
            language: 'en',
            userRole: 'Administrator',
            userRoleUpdatedAt: '2026-03-01T10:00:00.000Z',
            operators: [
              {
                id: userId,
                name: 'Dr. Phase2 E2E',
                email: userEmail,
                mobile: '9876500001',
                role: 'Administrator',
                createdAt: '2026-03-01T10:00:00.000Z',
                updatedAt: '2026-03-01T10:00:00.000Z',
                roleUpdatedAt: '2026-03-01T10:00:00.000Z',
              },
              {
                id: 'op-shared-1',
                name: 'Operator One',
                email: 'op1@labnexus.test',
                mobile: '9876500002',
                role: 'Receptionist',
                createdAt: '2026-03-01T10:00:00.000Z',
                updatedAt: '2026-03-01T10:00:00.000Z',
                roleUpdatedAt: '2026-03-01T10:00:00.000Z',
              },
            ],
            tombstones: {},
            reportBillingAmendments: {},
            updatedAt: '2026-03-01T10:00:00.000Z',
          },
        },
        publicReports: {},
      };

      fs.writeFileSync(path.join(tmpDir, 'db.json'), JSON.stringify(seedDb, null, 2), 'utf-8');

      // Start Server Instance 1 (Before Restart)
      const { server: srv1 } = await startServer({ port: 0, host: '127.0.0.1', dataDir: tmpDir });
      const addr1 = srv1.address() as AddressInfo;
      const base1 = `http://127.0.0.1:${addr1.port}`;

      // 1. Fetch continuity canary & user offline queue key from Server Instance 1
      const canaryRes1 = await fetch(`${base1}/api/health/offline-queue-continuity`);
      const canaryJson1 = await canaryRes1.json();
      assert.equal(canaryJson1.success, true);
      assert.ok(canaryJson1.envelope?.ciphertext);

      const keyRes1 = await fetch(`${base1}/api/auth/offline-queue-key`, {
        headers: { Authorization: `Bearer ${rawToken}` },
      });
      const keyJson1 = await keyRes1.json();
      assert.equal(keyJson1.success, true);
      assert.ok(keyJson1.offlineQueueKey);

      // 2. Prime client encryption key, enqueue an offline save containing an operator addition & patient
      localStore.clear();
      sessionStore.clear();
      localStore.setItem('pathoxpert_auth_token_v1', rawToken);
      await setOfflineQueueEncryptionKey(userId, keyJson1.offlineQueueKey);

      const offlinePayload = {
        userId,
        expectedVersion: 1,
        patients: [
          {
            id: 'pt-restart-1',
            regNo: 'PX-2026-000001',
            name: 'Restart Continuity Patient',
            age: 42,
            ageUnit: 'Years',
            gender: 'Female',
            mobile: '9876500099',
            createdAt: '2026-03-01T11:00:00.000Z',
            updatedAt: '2026-03-01T11:00:00.000Z',
            active: true,
          },
        ],
        doctors: [],
        tests: [],
        reports: [],
        settings: { labName: 'Phase 2 Hardening Lab' },
        collectionCentres: ['Main Lab Counter'],
        language: 'en',
        userRole: 'Administrator',
        userRoleUpdatedAt: '2026-03-01T11:00:00.000Z',
        operators: [
          seedDb.userLabData[userId].operators[0],
          {
            ...seedDb.userLabData[userId].operators[1],
            role: 'Pathologist',
            updatedAt: '2026-03-01T11:00:00.000Z',
            roleUpdatedAt: '2026-03-01T11:00:00.000Z',
          },
          {
            id: 'op-added-offline',
            name: 'Offline Added Tech',
            email: 'offlinetech@labnexus.test',
            mobile: '9876500003',
            role: 'Lab Technician',
            createdAt: '2026-03-01T11:00:00.000Z',
            updatedAt: '2026-03-01T11:00:00.000Z',
            roleUpdatedAt: '2026-03-01T11:00:00.000Z',
          },
        ],
      };

      const enq = await enqueueSameOriginOfflineSaveDetailed(
        `lab-save:${userId}`,
        'lab-save',
        '/api/lab/save',
        offlinePayload,
        userId
      );
      assert.equal(enq.queued, true);
      assert.equal(getPendingCloudSyncCount(userId), 1);

      // Verify raw IndexedDB payload is AES-256-GCM encrypted and contains no plaintext clinical strings
      const rawIdbDump = JSON.stringify(idbValues());
      assert.ok(!rawIdbDump.includes('Restart Continuity Patient'));
      assert.ok(!rawIdbDump.includes('Offline Added Tech'));

      // Simulate browser logout / restart clearing in-memory key
      await sealAndClearOfflineQueueKeyForLogout(userId);
      clearOfflineQueueEncryptionKey();

      // Stop Server Instance 1 and start Server Instance 2 (Simulating Controlled Server Restart)
      await new Promise<void>((resolve) => srv1.close(() => resolve()));

      const { server: srv2 } = await startServer({ port: 0, host: '127.0.0.1', dataDir: tmpDir });
      const addr2 = srv2.address() as AddressInfo;
      const base2 = `http://127.0.0.1:${addr2.port}`;

      // 3. Verify pre-restart canary envelope decrypts on Server Instance 2
      const verifyCanaryRes = await fetch(`${base2}/api/health/offline-queue-continuity`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ envelope: canaryJson1.envelope }),
      });
      const verifyCanaryJson = await verifyCanaryRes.json();
      assert.equal(verifyCanaryJson.success, true);
      assert.equal(verifyCanaryJson.decryptedSuccessfully, true);
      assert.equal(verifyCanaryJson.keyIdMatched, true);

      // 4. Restore user's session key from Server Instance 2 and flush the pre-restart encrypted offline queue
      const origFetch = globalThis.fetch;
      const originalWindowOrigin = (globalThis as any).window.location.origin;
      (globalThis as any).window.location.origin = base2;
      globalThis.fetch = (async (input: any, init?: any) => {
        const url = typeof input === 'string' && input.startsWith('/') ? `${base2}${input}` : input;
        const headers = new Headers(init?.headers);
        headers.set('Cookie', `pathoxpert_auth_session_v1=${encodeURIComponent(rawToken)}`);
        return origFetch(url, { ...init, headers });
      }) as typeof fetch;

      try {
        const flushRes = await flushCloudSyncQueue(undefined, userId);
        assert.equal(flushRes.flushed, 1, 'Pre-restart encrypted queue item must decrypt and flush after restart');
        assert.equal(flushRes.remaining, 0);
        assert.equal(flushRes.undecryptableCount || 0, 0);
      } finally {
        globalThis.fetch = origFetch;
        (globalThis as any).window.location.origin = originalWindowOrigin;
      }

      // 5. Verify server merged operators and patient accurately
      const pullRes = await fetch(`${base2}/api/lab/data?userId=${encodeURIComponent(userId)}`, {
        headers: { Authorization: `Bearer ${rawToken}` },
      });
      const pullJson = await pullRes.json();
      assert.equal(pullJson.success, true);
      assert.equal(pullJson.data.patients.length, 1);
      assert.equal(pullJson.data.patients[0].name, 'Restart Continuity Patient');
      assert.equal(pullJson.data.operators.length, 3);
      assert.equal(
        pullJson.data.operators.find((o: any) => o.id === 'op-shared-1')?.role,
        'Pathologist'
      );
      assert.ok(pullJson.data.operators.some((o: any) => o.id === 'op-added-offline'));

      await new Promise<void>((resolve) => srv2.close(() => resolve()));
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }
  console.log('  -> Passed!');

  console.log('=== ALL PHASE 2 FINAL SECURITY HARDENING REGRESSION TESTS PASSED ===');
}

runTests().catch((err) => {
  console.error('Phase 2 regression test failed:', err);
  process.exit(1);
});
