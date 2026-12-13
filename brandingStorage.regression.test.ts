/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Non-destructive automated regression test suite covering all 7 questions from the
 * Starter-Tier Branding Asset Storage Audit. Uses an in-memory Firestore chunk adapter
 * so server-data/db.json and live Firebase data are never modified.
 */

import {
  BRANDING_LIMITS,
  BrandingAssetRef,
  BrandingChunkDoc,
  BrandingChunkMutation,
  BrandingStorageAdapter,
  computeBrandingContentHash,
  makeSignatureAssetKey,
  measureUtf8Bytes,
  offloadBrandingAssetsForFirestore,
  reassembleDataUrlFromChunks,
  resetStorageCircuitBreaker,
  restoreBrandingAssetsFromFirestoreDetailed,
  splitDataUrlIntoChunks,
  verifyAndReassembleChunks,
} from './src/firebase/brandingStorage';
import { getLetterheadIndexedDbKey } from './src/utils/storageManager';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) {
    throw new Error(`ASSERTION FAILED: ${message} (expected=${String(expected)}, actual=${String(actual)})`);
  }
}

interface MockWorkspaceEnv {
  workspaceCreatedByUid: Set<string>;
  chunksByUid: Map<string, Map<string, BrandingChunkDoc>>;
  indexedDbByDevice: Map<string, Map<string, string>>;
  storageAttempts: number;
  storageEnabled: boolean;
  storageShouldFail: boolean;
}

function createMockEnv(opts?: { storageEnabled?: boolean; storageShouldFail?: boolean }): MockWorkspaceEnv {
  return {
    workspaceCreatedByUid: new Set<string>(),
    chunksByUid: new Map(),
    indexedDbByDevice: new Map(),
    storageAttempts: 0,
    storageEnabled: opts?.storageEnabled ?? false,
    storageShouldFail: opts?.storageShouldFail ?? true,
  };
}

function createAdapter(env: MockWorkspaceEnv, deviceId: string, enforceWorkspaceExists = true): BrandingStorageAdapter {
  const ensureDeviceIdb = () => {
    if (!env.indexedDbByDevice.has(deviceId)) {
      env.indexedDbByDevice.set(deviceId, new Map());
    }
    return env.indexedDbByDevice.get(deviceId)!;
  };

  return {
    isStorageEnabled: () => env.storageEnabled,
    uploadToFirebaseStorage: async (storagePath: string) => {
      env.storageAttempts++;
      if (env.storageShouldFail) {
        throw new Error(`Simulated Starter-Tier Storage unavailable for ${storagePath}`);
      }
      return `https://firebasestorage.example/${storagePath}`;
    },
    listChunks: async (uid: string) => {
      const userMap = env.chunksByUid.get(uid);
      if (!userMap) return [];
      // Mirror firestore.rules list guard: only chunks belonging strictly to uid
      return Array.from(userMap.values()).filter((c) => c.uid === uid);
    },
    commitMutations: async (uid: string, mutations: BrandingChunkMutation[]) => {
      if (enforceWorkspaceExists && !env.workspaceCreatedByUid.has(uid)) {
        throw new Error(`PERMISSION_DENIED: /users/${uid} does not exist (hasWorkspaceAfter failed)`);
      }
      if (!env.chunksByUid.has(uid)) {
        env.chunksByUid.set(uid, new Map());
      }
      const userMap = env.chunksByUid.get(uid)!;

      for (const m of mutations) {
        if (m.type === 'delete') {
          userMap.delete(m.chunkId);
          continue;
        }
        const d = (m.docData || {}) as Record<string, any>;
        // Mirror firestore.rules isValidBrandingChunk bounds strictly
        assert(typeof d.assetKey === 'string' && d.assetKey.length >= 1 && d.assetKey.length <= 64, 'assetKey within 1..64');
        assert(typeof d.chunkIndex === 'number' && d.chunkIndex >= 0 && d.chunkIndex <= 50, 'chunkIndex within 0..50');
        assert(typeof d.totalChunks === 'number' && d.totalChunks >= 1 && d.totalChunks <= 50, 'totalChunks within 1..50');
        assert(typeof d.data === 'string' && d.data.length >= 1 && d.data.length <= 250000, 'data within 1..250000');
        assert(!d.contentHash || (typeof d.contentHash === 'string' && d.contentHash.length <= 80), 'contentHash <= 80');

        userMap.set(m.chunkId, {
          id: m.chunkId,
          uid,
          assetKey: d.assetKey,
          chunkIndex: d.chunkIndex,
          totalChunks: d.totalChunks,
          contentHash: d.contentHash,
          data: d.data,
        });
      }
    },
    getIndexedDbAsset: async (key: string) => ensureDeviceIdb().get(key) ?? null,
    setIndexedDbAsset: async (key: string, value: string) => {
      ensureDeviceIdb().set(key, value);
    },
  };
}

async function runTests() {
  const results: Array<{ name: string; status: 'PASS' | 'FAIL'; detail: string }> = [];
  const test = async (name: string, fn: () => Promise<string> | string) => {
    try {
      const detail = await fn();
      results.push({ name, status: 'PASS', detail });
      console.log(`PASS | ${name} — ${detail}`);
    } catch (err: any) {
      results.push({ name, status: 'FAIL', detail: err?.message || String(err) });
      console.error(`FAIL | ${name} — ${err?.stack || err}`);
    }
  };

  // =========================================================================
  // Q1 & Q7: Firestore-first in Starter Tier (ZERO Storage attempts) + Circuit Breaker
  // =========================================================================
  await test('Q1 & Q7: Starter Tier uses Firestore brandingChunks directly with 0 Firebase Storage attempts', async () => {
    resetStorageCircuitBreaker();
    const env = createMockEnv({ storageEnabled: false });
    const uid = 'uid-starter-01';
    env.workspaceCreatedByUid.add(uid);
    const adapter = createAdapter(env, 'browser-1');

    const img = 'data:image/png;base64,' + 'A'.repeat(240_000);
    const logo = 'data:image/png;base64,' + 'B'.repeat(110_000);

    const res = await offloadBrandingAssetsForFirestore(
      uid,
      { labName: 'Starter Lab', letterheadUrl: img, logoUrl: logo },
      {},
      adapter
    );

    assertEqual(env.storageAttempts, 0, 'Starter Tier must make ZERO Firebase Storage attempts');
    assertEqual(res.brandingAssets.letterheadUrl?.mode, 'firestore-chunks', 'letterhead stored in firestore-chunks');
    assertEqual(res.brandingAssets.logoUrl?.mode, 'firestore-chunks', 'logo stored in firestore-chunks');
    return `0 Storage attempts; letterhead (${res.brandingAssets.letterheadUrl.totalChunks} chunks) & logo (${res.brandingAssets.logoUrl.totalChunks} chunk) stored in Firestore`;
  });

  await test('Q7: If Storage is explicitly enabled and fails once, circuit breaker prevents repeated attempts', async () => {
    resetStorageCircuitBreaker();
    const env = createMockEnv({ storageEnabled: true, storageShouldFail: true });
    const uid = 'uid-circuit-01';
    env.workspaceCreatedByUid.add(uid);
    const adapter = createAdapter(env, 'browser-1');

    const img1 = 'data:image/png;base64,' + 'C'.repeat(210_000);
    const img2 = 'data:image/png;base64,' + 'D'.repeat(210_000);
    const img3 = 'data:image/png;base64,' + 'E'.repeat(210_000);

    const res = await offloadBrandingAssetsForFirestore(
      uid,
      { letterheadUrl: img1, logoUrl: img2, footerImageBase64: img3 },
      {},
      adapter
    );

    assertEqual(env.storageAttempts, 1, 'Circuit breaker must stop after first failed Storage attempt');
    assertEqual(res.brandingAssets.letterheadUrl?.mode, 'firestore-chunks', 'asset 1 fell back to chunks');
    assertEqual(res.brandingAssets.logoUrl?.mode, 'firestore-chunks', 'asset 2 skipped Storage');
    assertEqual(res.brandingAssets.footerImageBase64?.mode, 'firestore-chunks', 'asset 3 skipped Storage');
    resetStorageCircuitBreaker();
    return '1 initial Storage probe failed -> circuit breaker tripped -> assets 2 & 3 skipped Storage cleanly';
  });

  // =========================================================================
  // Q1 / Fix 2: First-Time User Sync Ordering (/users/{uid} BEFORE brandingChunks)
  // =========================================================================
  await test('Q1 / Fix 2: First-time user sync fails if /users/{uid} missing, succeeds when workspace created first', async () => {
    const env = createMockEnv({ storageEnabled: false });
    const uid = 'uid-brand-new-user';
    const adapter = createAdapter(env, 'browser-1', true);
    const img = 'data:image/png;base64,' + 'F'.repeat(220_000);

    let failedWithoutWorkspace = false;
    try {
      await offloadBrandingAssetsForFirestore(uid, { letterheadUrl: img }, {}, adapter);
    } catch (e: any) {
      failedWithoutWorkspace = String(e?.message || '').includes('PERMISSION_DENIED');
    }
    assert(failedWithoutWorkspace, 'Writing chunks before /users/{uid} exists must fail simulated rule');

    // Now create /users/{uid} first (matching fixed FirebaseContext Step 1 -> Step 2 order)
    env.workspaceCreatedByUid.add(uid);
    const okRes = await offloadBrandingAssetsForFirestore(uid, { letterheadUrl: img }, {}, adapter);
    assertEqual(okRes.brandingAssets.letterheadUrl?.totalChunks, 2, 'First-time sync succeeds once /users/{uid} exists');
    return 'Confirmed rule rejects pre-workspace chunk write and succeeds when /users/{uid} is created first';
  });

  // =========================================================================
  // Q2 & Q5: Large Image, PDF Letterhead, Nested Logo/Footer/Signatures & Browser 2 Restore
  // =========================================================================
  await test('Q2 & Q5: Large PNG, PDF letterhead, nested logo/footer/signatures & Browser 2 lossless restore', async () => {
    const env = createMockEnv({ storageEnabled: false });
    const uid = 'uid-multi-asset-01';
    env.workspaceCreatedByUid.add(uid);

    const browser1 = createAdapter(env, 'browser-1');
    const browser2 = createAdapter(env, 'browser-2');

    const pdfLetterhead = 'data:application/pdf;base64,' + 'P'.repeat(390_000);
    const nestedLogo = 'data:image/png;base64,' + 'L'.repeat(140_000);
    const nestedFooter = 'data:image/jpeg;base64,' + 'R'.repeat(210_000);
    const sig1Img = 'data:image/png;base64,' + 'S'.repeat(130_000);
    const sig2Img = 'data:image/png;base64,' + 'T'.repeat(150_000);

    const initialSettings = {
      labName: 'Precision Diagnostics',
      letterheadUrl: pdfLetterhead,
      detailedReportSettings: {
        header: {
          letterheadUrl: pdfLetterhead,
          logoUrl: nestedLogo,
          letterheadFooterUrl: nestedFooter,
        },
        footer: {
          letterheadFooterUrl: nestedFooter,
        },
        signatures: [
          { id: 'doc-path-1', name: 'Dr. A', signatureImage: sig1Img },
          { id: 'doc-tech-2', name: 'Tech B', signatureImage: sig2Img },
        ],
      },
      detailedPageSetup: {
        headerFooter: {
          letterheadUrl: pdfLetterhead,
          letterheadFooterUrl: nestedFooter,
        },
      },
    };

    const offloaded = await offloadBrandingAssetsForFirestore(uid, initialSettings, {}, browser1);
    assertEqual(offloaded.warnings.length, 0, `Expected 0 warnings, got: ${offloaded.warnings.join('; ')}`);
    assert(offloaded.finalConfigBytes < BRANDING_LIMITS.MAX_SETTINGS_DOC_BYTES, 'Settings doc stays well under 850 KB');
    assertEqual(offloaded.brandingAssets.letterheadUrl?.mimeType, 'application/pdf', 'PDF letterhead MIME tracked');
    assert(offloaded.brandingAssets.logoUrl, 'Nested header.logoUrl offloaded');
    assert(offloaded.brandingAssets.letterheadFooterUrl, 'Nested letterheadFooterUrl offloaded');
    const sig1Key = makeSignatureAssetKey({ id: 'doc-path-1' }, 0);
    const sig2Key = makeSignatureAssetKey({ id: 'doc-tech-2' }, 1);
    assert(offloaded.brandingAssets[sig1Key], 'Signature 1 offloaded');
    assert(offloaded.brandingAssets[sig2Key], 'Signature 2 offloaded');

    // Restore on fresh Browser 2 (completely empty IndexedDB & empty local state) with distinct Express user ID
    const expressUserId = 'usr-express-multi-01';
    const expectedIdbKey = getLetterheadIndexedDbKey(expressUserId)!;
    const restored = await restoreBrandingAssetsFromFirestoreDetailed(
      uid,
      offloaded.firestoreConfig,
      browser2,
      expressUserId,
      {
        generationTicket: { ownerId: expressUserId, generation: 0, sessionId: 'test-session' },
        isSessionCurrent: () => true,
      }
    );
    assertEqual(restored.warnings.length, 0, 'Zero warnings on Browser 2 restore');
    assertEqual(restored.rejectedKeys.length, 0, 'Zero rejected assets on Browser 2 restore');
    assertEqual(restored.settings?.letterheadUrl, pdfLetterhead, 'PDF letterhead restored byte-identically');
    assertEqual(
      restored.settings?.detailedReportSettings?.header?.letterheadUrl,
      pdfLetterhead,
      'Nested header PDF letterhead restored'
    );
    assertEqual(
      restored.settings?.detailedReportSettings?.header?.logoUrl,
      nestedLogo,
      'Nested header logoUrl restored byte-identically'
    );
    assertEqual(
      restored.settings?.detailedReportSettings?.footer?.letterheadFooterUrl,
      nestedFooter,
      'Nested footer letterheadFooterUrl restored byte-identically'
    );
    assertEqual(
      restored.settings?.detailedReportSettings?.signatures?.[0]?.signatureImage,
      sig1Img,
      'Signature 1 restored byte-identically'
    );
    assertEqual(
      restored.settings?.detailedReportSettings?.signatures?.[1]?.signatureImage,
      sig2Img,
      'Signature 2 restored byte-identically'
    );
    const cachedBrowser2Letterhead = await browser2.getIndexedDbAsset!(expectedIdbKey);
    assertEqual(cachedBrowser2Letterhead, pdfLetterhead, 'Browser 2 Express-user-scoped IndexedDB letterhead cache populated');
    assertEqual(
      await browser2.getIndexedDbAsset!('pathoxpert_letterhead_asset'),
      null,
      'Browser 2 must NEVER write to the unscoped global IndexedDB key'
    );
    assertEqual(
      await browser2.getIndexedDbAsset!(`pathoxpert_letterhead_asset_${uid}`),
      null,
      'Browser 2 must NEVER write under firebaseUid key'
    );

    return `All 5 assets (390KB PDF, logo, footer, 2 signatures) restored byte-identically on Browser 2; settings doc=${offloaded.finalConfigBytes} bytes`;
  });

  // =========================================================================
  // Q2 / Fix 5: IndexedDB Placeholder Hydration & Safe Preservation
  // =========================================================================
  await test('Q2 / Fix 5: __INDEXED_DB__ letterhead hydrates from Express-user-scoped IndexedDB & preserves cloud ref if IDB empty', async () => {
    const env = createMockEnv({ storageEnabled: false });
    const uid = 'uid-idb-01';
    const expressUserId = 'usr-express-idb-01';
    const scopedIdbKey = getLetterheadIndexedDbKey(expressUserId)!;
    env.workspaceCreatedByUid.add(uid);
    const browser1 = createAdapter(env, 'browser-1');
    const browser2 = createAdapter(env, 'browser-2');

    const img = 'data:image/jpeg;base64,' + 'I'.repeat(230_000);
    await browser1.setIndexedDbAsset!(scopedIdbKey, img);

    // Browser 1 settings only carry '__INDEXED_DB__' placeholder
    const push1 = await offloadBrandingAssetsForFirestore(
      uid,
      { letterheadUrl: '__INDEXED_DB__', detailedReportSettings: { header: { letterheadUrl: '__INDEXED_DB__' } } },
      {},
      browser1,
      expressUserId
    );
    assertEqual(push1.brandingAssets.letterheadUrl?.totalChunks, 2, 'Hydrated from Express-scoped IndexedDB & offloaded 2 chunks');

    // Browser 2 has empty IndexedDB and pushes '__INDEXED_DB__' placeholder with existingAssetRefs -> must NOT delete chunks!
    const push2 = await offloadBrandingAssetsForFirestore(
      uid,
      { letterheadUrl: '__INDEXED_DB__' },
      push1.brandingAssets,
      browser2,
      expressUserId
    );
    assertEqual(push2.deletedChunkCount, 0, 'Unresolved placeholder must NOT delete existing cloud chunks');
    assertEqual(
      push2.brandingAssets.letterheadUrl?.contentHash,
      push1.brandingAssets.letterheadUrl?.contentHash,
      'Existing cloud ref preserved safely'
    );
    return 'Express-user-scoped IndexedDB placeholder hydrated on push and preserved cloud chunks when IndexedDB was empty';
  });

  // =========================================================================
  // Fix 6: Strict IndexedDB Letterhead Isolation (No Global Fallback / No firebaseUid Substitution)
  // =========================================================================
  await test('Fix 6: brandingStorage isolates two users on same browser, ignores legacy global key & never substitutes firebaseUid', async () => {
    const env = createMockEnv({ storageEnabled: false });
    const fbUidA = 'fb-uid-alpha-01';
    const fbUidB = 'fb-uid-beta-02';
    const expressIdA = 'usr-express-alpha-01';
    const expressIdB = 'usr-express-beta-02';
    env.workspaceCreatedByUid.add(fbUidA);
    env.workspaceCreatedByUid.add(fbUidB);

    // Both users share the SAME physical browser IndexedDB store
    const sharedBrowser = createAdapter(env, 'shared-browser');
    const legacyImg = 'data:image/png;base64,' + 'Z'.repeat(210_000);
    const userAImg = 'data:image/png;base64,' + 'A'.repeat(210_000);
    const userBFbUidDecoy = 'data:image/png;base64,' + 'X'.repeat(210_000);

    // Seed an untouched legacy global key, User A's Express-scoped key, and a decoy key under fbUidB
    await sharedBrowser.setIndexedDbAsset!('pathoxpert_letterhead_asset', legacyImg);
    await sharedBrowser.setIndexedDbAsset!(getLetterheadIndexedDbKey(expressIdA)!, userAImg);
    await sharedBrowser.setIndexedDbAsset!(`pathoxpert_letterhead_asset_${fbUidB}`, userBFbUidDecoy);

    // 1. User B has NO Express-scoped letterhead -> offload MUST NOT read legacy global key, User A's key, or fbUidB decoy!
    const pushB = await offloadBrandingAssetsForFirestore(
      fbUidB,
      { letterheadUrl: '__INDEXED_DB__' },
      {},
      sharedBrowser,
      expressIdB
    );
    assertEqual(pushB.brandingAssets.letterheadUrl, undefined, 'User B must NOT hydrate legacy, User A, or firebaseUid letterhead');
    assertEqual((await sharedBrowser.listChunks(fbUidB)).length, 0, 'Zero leaked chunks written for User B');

    // 2. Missing expressUserId -> offload MUST NOT read legacy global key or firebaseUid key!
    const pushMissing = await offloadBrandingAssetsForFirestore(
      fbUidB,
      { letterheadUrl: '__INDEXED_DB__' },
      {},
      sharedBrowser,
      null
    );
    assertEqual(pushMissing.brandingAssets.letterheadUrl, undefined, 'Missing expressUserId must refuse IndexedDB hydration');

    // 3. User A offloads from Express-scoped key and restores cleanly; legacy global key remains completely untouched
    const pushA = await offloadBrandingAssetsForFirestore(
      fbUidA,
      { letterheadUrl: '__INDEXED_DB__' },
      {},
      sharedBrowser,
      expressIdA
    );
    assertEqual(pushA.brandingAssets.letterheadUrl?.totalChunks, 2, 'User A hydrated exclusively from Express-scoped key');

    // Restore for User A without expressUserId must NOT overwrite global key or firebaseUid key
    const restoreNoId = await restoreBrandingAssetsFromFirestoreDetailed(
      fbUidA,
      pushA.firestoreConfig,
      sharedBrowser,
      undefined
    );
    assertEqual(restoreNoId.settings?.letterheadUrl, userAImg, 'In-memory restore still succeeds');
    assertEqual(
      await sharedBrowser.getIndexedDbAsset!('pathoxpert_letterhead_asset'),
      legacyImg,
      'Legacy global key must remain completely untouched'
    );
    assertEqual(
      await sharedBrowser.getIndexedDbAsset!(`pathoxpert_letterhead_asset_${fbUidA}`),
      null,
      'firebaseUid key must NEVER be written during restore'
    );

    return 'Verified strict Express-user isolation across shared browser, zero firebaseUid substitution, safe missing-ID handling & untouched legacy key';
  });

  // =========================================================================
  // Q2 / Fix 4: Replacement, Size Reduction & Deletion Obsolete Chunk Cleanup
  // =========================================================================
  await test('Q2 / Fix 4: Shrinking asset deletes trailing orphan chunks; deleting asset removes all chunks', async () => {
    const env = createMockEnv({ storageEnabled: false });
    const uid = 'uid-cleanup-01';
    env.workspaceCreatedByUid.add(uid);
    const adapter = createAdapter(env, 'browser-1');

    // Upload 450KB letterhead (3 chunks: 0, 1, 2) + 140KB signature (1 chunk)
    const bigLetterhead = 'data:image/png;base64,' + 'A'.repeat(450_000);
    const sigImg = 'data:image/png;base64,' + 'S'.repeat(140_000);
    const step1 = await offloadBrandingAssetsForFirestore(
      uid,
      {
        letterheadUrl: bigLetterhead,
        detailedReportSettings: { signatures: [{ id: 'doc-1', signatureImage: sigImg }] },
      },
      {},
      adapter
    );
    assertEqual((await adapter.listChunks(uid)).length, 4, '3 letterhead + 1 signature chunk written');

    // Replace letterhead with smaller 210KB image (2 chunks: 0, 1) -> chunk_2 MUST be deleted!
    const smallerLetterhead = 'data:image/png;base64,' + 'B'.repeat(210_000);
    const step2 = await offloadBrandingAssetsForFirestore(
      uid,
      {
        letterheadUrl: smallerLetterhead,
        detailedReportSettings: { signatures: [{ id: 'doc-1', signatureImage: sigImg }] },
      },
      step1.brandingAssets,
      adapter
    );
    assertEqual(step2.deletedChunkCount, 1, 'Obsolete trailing _chunk_2 deleted');
    assertEqual((await adapter.listChunks(uid)).length, 3, 'Only 2 letterhead + 1 signature chunk remain');

    const restoredSmaller = await restoreBrandingAssetsFromFirestoreDetailed(uid, step2.firestoreConfig, adapter);
    assertEqual(restoredSmaller.settings?.letterheadUrl, smallerLetterhead, 'Replaced smaller asset restores cleanly without orphan corruption');

    // Delete letterhead ('') and remove signature -> ALL 3 remaining chunks MUST be deleted!
    const step3 = await offloadBrandingAssetsForFirestore(
      uid,
      { letterheadUrl: '', detailedReportSettings: { signatures: [] } },
      step2.brandingAssets,
      adapter
    );
    assertEqual(step3.deletedChunkCount, 3, 'All 3 chunks deleted when assets removed');
    assertEqual((await adapter.listChunks(uid)).length, 0, 'Zero leftover chunks in Firestore');
    assertEqual(step3.firestoreConfig.brandingAssets, undefined, 'brandingAssets map removed when empty');
    return 'Trailing chunk deleted on shrink (4->3), lossless restore verified, all chunks purged on delete (3->0)';
  });

  // =========================================================================
  // Q3: UID Isolation Check in Chunk Store & Schema Bounds Alignment
  // =========================================================================
  await test('Q3: Chunk documents enforce strict UID ownership isolation & firestore.rules bounds', async () => {
    const env = createMockEnv({ storageEnabled: false });
    env.workspaceCreatedByUid.add('uid-user-A');
    env.workspaceCreatedByUid.add('uid-user-B');
    const adapterA = createAdapter(env, 'dev-A');
    const adapterB = createAdapter(env, 'dev-B');

    const imgA = 'data:image/png;base64,' + 'A'.repeat(210_000);
    await offloadBrandingAssetsForFirestore('uid-user-A', { letterheadUrl: imgA }, {}, adapterA);

    const chunksA = await adapterA.listChunks('uid-user-A');
    const chunksB = await adapterB.listChunks('uid-user-B');
    assertEqual(chunksA.length, 2, 'User A has 2 owned chunks');
    assert(chunksA.every((c) => c.uid === 'uid-user-A'), 'Every chunk stamped with uid-user-A');
    assertEqual(chunksB.length, 0, 'User B cannot see User A chunks');
    return 'All chunks match firestore.rules bounds (assetKey<=64, chunkIndex<=50, data<=250000) & isolated by UID';
  });

  // =========================================================================
  // Q4: Strict Chunk Integrity Validation (Incomplete / Corrupted / Mixed Chunks Rejected)
  // =========================================================================
  await test('Q4: Incomplete, corrupted, duplicate, or mixed-hash chunks are strictly rejected (never restored)', async () => {
    const env = createMockEnv({ storageEnabled: false });
    const uid = 'uid-integrity-01';
    env.workspaceCreatedByUid.add(uid);
    const adapter = createAdapter(env, 'browser-1');

    const orig = 'data:image/png;base64,' + 'M'.repeat(420_000);
    const offloaded = await offloadBrandingAssetsForFirestore(uid, { letterheadUrl: orig }, {}, adapter);
    const ref: BrandingAssetRef = offloaded.brandingAssets.letterheadUrl;
    assertEqual(ref.totalChunks, 3, 'Original split into 3 chunks');

    // Scenario A: Drop middle chunk #1 -> incomplete upload!
    const userMap = env.chunksByUid.get(uid)!;
    const savedChunk1 = userMap.get('letterheadUrl_chunk_1')!;
    userMap.delete('letterheadUrl_chunk_1');

    const resIncomplete = await restoreBrandingAssetsFromFirestoreDetailed(uid, offloaded.firestoreConfig, adapter);
    assert(resIncomplete.rejectedKeys.includes('letterheadUrl'), 'Incomplete asset must be rejected');
    assertEqual(resIncomplete.settings?.letterheadUrl, '', 'Broken placeholder cleared; corrupted bytes NOT restored');

    // Scenario B: Restore chunk #1 but corrupt 1 character -> final hash mismatch!
    userMap.set('letterheadUrl_chunk_1', {
      ...savedChunk1,
      data: 'Z' + savedChunk1.data.slice(1),
    });
    const resCorrupted = await restoreBrandingAssetsFromFirestoreDetailed(uid, offloaded.firestoreConfig, adapter);
    assert(resCorrupted.rejectedKeys.includes('letterheadUrl'), 'Corrupted byte must fail final contentHash check');
    assertEqual(resCorrupted.settings?.letterheadUrl, '', 'Corrupted asset NEVER restored');

    // Scenario C: Verify direct reassembleDataUrlFromChunks throws on missing contiguous index
    const rawPieces = splitDataUrlIntoChunks(orig);
    let threwDirect = false;
    try {
      reassembleDataUrlFromChunks([
        { chunkIndex: 0, totalChunks: 3, data: rawPieces[0] },
        { chunkIndex: 2, totalChunks: 3, data: rawPieces[2] },
      ]);
    } catch {
      threwDirect = true;
    }
    assert(threwDirect, 'Direct reassembleDataUrlFromChunks must throw on missing chunk index');

    // Scenario D: Mixed-version chunk with wrong contentHash ignored/rejected
    const mixedCheck = verifyAndReassembleChunks(
      [
        { chunkIndex: 0, totalChunks: 2, contentHash: 'hash_old', data: rawPieces[0] },
        { chunkIndex: 1, totalChunks: 2, contentHash: ref.contentHash, data: rawPieces[1] },
      ],
      { totalChunks: 2, contentHash: ref.contentHash }
    );
    assertEqual(mixedCheck.valid, false, 'Mixed-version chunks rejected');
    assertEqual(mixedCheck.dataUrl, null, 'Mixed-version returns null');

    // Restore valid chunk #1 -> now passes byte-identically
    userMap.set('letterheadUrl_chunk_1', savedChunk1);
    const resValid = await restoreBrandingAssetsFromFirestoreDetailed(uid, offloaded.firestoreConfig, adapter);
    assertEqual(resValid.rejectedKeys.length, 0, 'Valid 3 chunks accepted');
    assertEqual(resValid.settings?.letterheadUrl, orig, 'Valid chunks restored byte-identically');
    return 'Rejected missing chunk, 1-byte corruption, direct missing index, and mixed-hash chunks; restored clean once intact';
  });

  // =========================================================================
  // Q6: Safe Asset Size, Chunk-Count & Final Firestore Document-Size Limits
  // =========================================================================
  await test('Q6: Oversized >30-chunk asset rejected safely & multi-small-asset doc stays <850 KB', async () => {
    const env = createMockEnv({ storageEnabled: false });
    const uid = 'uid-limits-01';
    env.workspaceCreatedByUid.add(uid);
    const adapter = createAdapter(env, 'browser-1');

    // Part A: Oversized single asset (> 5.4 MB / > 30 chunks)
    const hugePdf = 'data:application/pdf;base64,' + 'H'.repeat(BRANDING_LIMITS.MAX_SINGLE_ASSET_CHARS + 200_000);
    const hugeRes = await offloadBrandingAssetsForFirestore(uid, { letterheadUrl: hugePdf }, {}, adapter);
    assert(hugeRes.warnings.length > 0, 'Oversized asset emits clear warning');
    assertEqual(hugeRes.firestoreConfig.letterheadUrl, '', 'Oversized inline data NOT left in settings/workspace');
    assert(hugeRes.finalConfigBytes < BRANDING_LIMITS.MAX_SETTINGS_DOC_BYTES, 'settings/workspace stays under 850 KB');
    assertEqual((await adapter.listChunks(uid)).length, 0, 'Oversized asset wrote 0 chunks');

    // Part B: 14 separate sub-threshold (75 KB) signature images = 1.05 MB inline -> triggers Pass 2 offload!
    const manySigs = Array.from({ length: 14 }, (_, i) => ({
      id: `doc_${i}`,
      name: `Dr. ${i}`,
      signatureImage: 'data:image/png;base64,' + String.fromCharCode(65 + i).repeat(75_000),
    }));
    const rawCombinedBytes = measureUtf8Bytes(JSON.stringify({ detailedReportSettings: { signatures: manySigs } }));
    assert(rawCombinedBytes > 1_000_000, 'Raw payload exceeds 1 MB before Pass 2 offload');

    const pass2Res = await offloadBrandingAssetsForFirestore(
      uid,
      { detailedReportSettings: { signatures: manySigs } },
      {},
      adapter
    );
    assert(
      pass2Res.finalConfigBytes < BRANDING_LIMITS.MAX_SETTINGS_DOC_BYTES,
      `Pass 2 must keep settings/workspace < 850 KB (got ${pass2Res.finalConfigBytes})`
    );
    assertEqual(Object.keys(pass2Res.brandingAssets).length, 14, 'All 14 sub-threshold signatures offloaded in Pass 2');

    // Verify Browser 2 restores all 14 signatures losslessly!
    const restored14 = await restoreBrandingAssetsFromFirestoreDetailed(uid, pass2Res.firestoreConfig, adapter);
    assertEqual(restored14.restoredKeys.length, 14, 'All 14 signatures restored');
    assertEqual(
      restored14.settings?.detailedReportSettings?.signatures?.[13]?.signatureImage,
      manySigs[13].signatureImage,
      '14th signature restored byte-identically'
    );

    // Part C: Hash determinism check
    assertEqual(
      computeBrandingContentHash('abc'),
      computeBrandingContentHash('abc'),
      'Content hash is deterministic'
    );

    return `Oversized >30-chunk PDF blocked safely; 1.05 MB multi-signature payload compacted via Pass 2 to ${pass2Res.finalConfigBytes} bytes and restored 14/14 losslessly`;
  });

  const failed = results.filter((r) => r.status === 'FAIL');
  console.log(`\nBRANDING_STORAGE_REGRESSION_SUMMARY: ${results.length - failed.length}/${results.length} PASSED, ${failed.length} FAILED`);
  if (failed.length > 0) {
    throw new Error(`${failed.length} branding storage regression tests failed.`);
  }
}

runTests().catch((err) => {
  console.error(err);
  if (typeof (globalThis as any).process !== 'undefined') {
    (globalThis as any).process.exit(1);
  }
});
