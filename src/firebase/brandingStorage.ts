/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref as storageRef, uploadString } from 'firebase/storage';
import {
  db,
  getFirebaseStorageIfEnabled,
  isFirebaseStorageEnabled,
  sanitizeFirestoreId,
} from './firebaseClient';
import {
  getIndexedDBItem,
  getLetterheadIndexedDbKey,
  persistUserLetterheadAssetWithTicket,
} from '../utils/storageManager';
import type { LetterheadGenerationTicket } from '../utils/storageManager';

export interface BrandingAssetRef {
  assetKey: string;
  mode: 'storage' | 'firestore-chunks';
  storagePath?: string;
  downloadUrl?: string;
  totalChunks?: number;
  contentHash: string;
  byteLength?: number;
  mimeType?: string;
  updatedAt: string;
}

export interface BrandingChunkDoc {
  id: string;
  uid: string;
  assetKey: string;
  chunkIndex: number;
  totalChunks: number;
  contentHash?: string;
  data: string;
}

export interface BrandingChunkMutation {
  type: 'set' | 'update' | 'delete';
  chunkId: string;
  docData?: Record<string, unknown>;
}

/**
 * Dependency-injectable storage adapter enabling both real Firestore execution
 * and deterministic automated regression tests without mutating production data.
 */
export interface BrandingStorageAdapter {
  listChunks: (uid: string) => Promise<BrandingChunkDoc[]>;
  commitMutations: (uid: string, mutations: BrandingChunkMutation[]) => Promise<void>;
  uploadToFirebaseStorage?: (storagePath: string, dataUrl: string) => Promise<string>;
  getIndexedDbAsset?: (key: string) => Promise<string | null>;
  setIndexedDbAsset?: (
    key: string,
    value: string,
    ticket?: LetterheadGenerationTicket | null,
    isSessionCurrent?: () => boolean
  ) => Promise<void>;
  isStorageEnabled?: () => boolean;
  letterheadIdbKey?: string | null;
}

export interface VerifiedReassemblyResult {
  valid: boolean;
  dataUrl: string | null;
  reason?: string;
}

export interface OffloadBrandingResult {
  firestoreConfig: Record<string, any>;
  brandingAssets: Record<string, BrandingAssetRef>;
  warnings: string[];
  deletedChunkCount: number;
  writtenChunkCount: number;
  finalConfigBytes: number;
}

export interface RestoreBrandingResult {
  settings: Record<string, any> | undefined;
  warnings: string[];
  restoredKeys: string[];
  rejectedKeys: string[];
  persistedKeys: string[];
  persistenceFailedKeys: string[];
  persistenceSkippedKeys: string[];
}

// Safe limits aligned with firestore.rules (250,000 char/chunk, 50 chunks/asset) & Firestore 1 MiB doc limit
export const BRANDING_LIMITS = {
  CHUNK_SIZE: 180_000, // Safely below 250,000 firestore.rules cap & 1 MiB Firestore doc limit
  INLINE_THRESHOLD: 80_000, // Offload assets > 80 KB by default
  SECOND_PASS_INLINE_THRESHOLD: 10_000, // Aggressive pass if settings/workspace exceeds MAX_SETTINGS_DOC_BYTES
  MAX_CHUNKS_PER_ASSET: 30, // <= 50 firestore.rules cap (~5.4 MB base64 ≈ ~4 MB raw file)
  MAX_SINGLE_ASSET_CHARS: 180_000 * 30, // 5,400,000 chars
  MAX_TOTAL_BRANDING_CHARS: 180_000 * 60, // 10,800,000 chars (~60 chunks total across workspace)
  MAX_SETTINGS_DOC_BYTES: 850_000, // Strictly below Firestore 1,048,576-byte limit with metadata headroom
  MAX_BATCH_OPS: 400, // Safely below Firestore 500-op WriteBatch limit
  MAX_ASSET_KEY_LEN: 64, // Aligned with firestore.rules isBoundedStr(data.assetKey, 1, 64)
} as const;

const BRANDING_TOKEN_PREFIX = '__BRANDING_ASSET__:';
const PLACEHOLDER_TOKENS = new Set(['__INDEXED_DB__', '__SAVED_IN_SETTINGS__']);

// Runtime circuit breaker: if Firebase Storage is ever enabled (e.g. Blaze) and fails once,
// permanently disable further Storage attempts for the session to avoid repeated errors.
let storageCircuitBroken = false;

export function shouldAttemptFirebaseStorage(adapter?: BrandingStorageAdapter): boolean {
  if (storageCircuitBroken) return false;
  const enabled = adapter?.isStorageEnabled ? adapter.isStorageEnabled() : isFirebaseStorageEnabled();
  if (!enabled) return false;
  if (adapter?.uploadToFirebaseStorage) return true;
  return getFirebaseStorageIfEnabled() !== null;
}

export function resetStorageCircuitBreaker(): void {
  storageCircuitBroken = false;
}

export function isStorageCircuitBroken(): boolean {
  return storageCircuitBroken;
}

export function isSupportedBrandingDataUrl(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  return val.startsWith('data:image/') || val.startsWith('data:application/pdf');
}

export function isBrandingToken(val: unknown): val is string {
  return typeof val === 'string' && val.startsWith(BRANDING_TOKEN_PREFIX);
}

export function isIndexedDbPlaceholder(val: unknown): boolean {
  return typeof val === 'string' && PLACEHOLDER_TOKENS.has(val);
}

export function extractDataUrlMimeType(dataUrl: string): string {
  const match = dataUrl.match(/^data:([^;,]+)[;,]/i);
  return match ? match[1].toLowerCase() : 'application/octet-stream';
}

export function measureUtf8Bytes(value: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(value).byteLength;
  }
  return unescape(encodeURIComponent(value)).length;
}

/**
 * Deterministic 64-bit dual-FNV-1a content hash with exact length suffix.
 * Bounded <= 40 chars (well within firestore.rules 80-char contentHash limit).
 */
export function computeBrandingContentHash(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= (c + i) & 0xffff;
    h2 = Math.imul(h2, 0x01000193);
  }
  return `fnv64_${(h1 >>> 0).toString(16).padStart(8, '0')}_${(h2 >>> 0).toString(16).padStart(8, '0')}_${input.length}`;
}

export function splitDataUrlIntoChunks(
  dataUrl: string,
  chunkSize: number = BRANDING_LIMITS.CHUNK_SIZE
): string[] {
  if (!dataUrl) return [];
  const chunks: string[] = [];
  for (let i = 0; i < dataUrl.length; i += chunkSize) {
    chunks.push(dataUrl.slice(i, i + chunkSize));
  }
  return chunks;
}

/**
 * Strictly validates chunk completeness, contiguous 0..totalChunks-1 indices,
 * per-chunk contentHash matching, final reassembled hash, and supported data URL prefix.
 * NEVER returns incomplete or corrupted assets.
 */
export function verifyAndReassembleChunks(
  chunks: Array<{
    chunkIndex: number;
    totalChunks?: number;
    contentHash?: string;
    data: string;
  }>,
  expected: { totalChunks?: number; contentHash?: string }
): VerifiedReassemblyResult {
  const expectedTotal = Number(expected.totalChunks);
  const expectedHash = String(expected.contentHash || '').trim();

  if (!Number.isInteger(expectedTotal) || expectedTotal < 1 || expectedTotal > 50) {
    return { valid: false, dataUrl: null, reason: `Invalid expected totalChunks (${expected.totalChunks}).` };
  }
  if (!expectedHash) {
    return { valid: false, dataUrl: null, reason: 'Missing expected contentHash for chunk integrity verification.' };
  }
  if (!Array.isArray(chunks) || chunks.length === 0) {
    return { valid: false, dataUrl: null, reason: 'No chunks found in Firestore.' };
  }

  // Strictly match chunks belonging to this exact upload revision (contentHash + totalChunks)
  const matchedByIndex = new Map<number, string>();
  for (const chunk of chunks) {
    if (!chunk || typeof chunk.data !== 'string' || chunk.data.length === 0) continue;
    if (String(chunk.contentHash || '').trim() !== expectedHash) continue;
    if (chunk.totalChunks !== undefined && Number(chunk.totalChunks) !== expectedTotal) continue;

    const idx = Number(chunk.chunkIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= expectedTotal) {
      return { valid: false, dataUrl: null, reason: `Out-of-range chunkIndex (${chunk.chunkIndex}) detected.` };
    }
    if (matchedByIndex.has(idx)) {
      return { valid: false, dataUrl: null, reason: `Duplicate chunkIndex (${idx}) detected.` };
    }
    matchedByIndex.set(idx, chunk.data);
  }

  if (matchedByIndex.size !== expectedTotal) {
    return {
      valid: false,
      dataUrl: null,
      reason: `Incomplete chunk upload: expected ${expectedTotal} chunks, found ${matchedByIndex.size} matching chunks.`,
    };
  }

  const orderedParts: string[] = [];
  for (let i = 0; i < expectedTotal; i++) {
    const part = matchedByIndex.get(i);
    if (!part) {
      return { valid: false, dataUrl: null, reason: `Missing contiguous chunk index ${i} of ${expectedTotal}.` };
    }
    orderedParts.push(part);
  }

  const reassembled = orderedParts.join('');
  const actualHash = computeBrandingContentHash(reassembled);
  if (actualHash !== expectedHash) {
    return {
      valid: false,
      dataUrl: null,
      reason: `Content hash mismatch after reassembly (expected ${expectedHash}, got ${actualHash}).`,
    };
  }

  if (!isSupportedBrandingDataUrl(reassembled)) {
    return {
      valid: false,
      dataUrl: null,
      reason: 'Reassembled asset does not have a valid image or PDF data URL header.',
    };
  }

  return { valid: true, dataUrl: reassembled };
}

/**
 * Safe wrapper for direct callers: validates contiguous 0..N-1 indices and throws
 * if chunks are missing, duplicated, or empty.
 */
export function reassembleDataUrlFromChunks(
  chunks: Array<{ chunkIndex: number; totalChunks?: number; contentHash?: string; data: string }>,
  expected?: { totalChunks?: number; contentHash?: string }
): string {
  if (expected?.totalChunks && expected?.contentHash) {
    const verified = verifyAndReassembleChunks(chunks, expected);
    if (!verified.valid || !verified.dataUrl) {
      throw new Error(verified.reason || 'Branding chunk integrity validation failed.');
    }
    return verified.dataUrl;
  }

  if (!Array.isArray(chunks) || chunks.length === 0) {
    throw new Error('Cannot reassemble empty chunk list.');
  }
  const expectedTotal =
    expected?.totalChunks ||
    (typeof chunks[0]?.totalChunks === 'number' ? chunks[0].totalChunks : chunks.length);
  const byIdx = new Map<number, string>();
  for (const c of chunks) {
    const idx = Number(c.chunkIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= expectedTotal || byIdx.has(idx) || !c.data) {
      throw new Error(`Invalid or duplicate chunk index (${c.chunkIndex}).`);
    }
    byIdx.set(idx, c.data);
  }
  if (byIdx.size !== expectedTotal) {
    throw new Error(`Incomplete chunk set: expected ${expectedTotal}, received ${byIdx.size}.`);
  }
  const out: string[] = [];
  for (let i = 0; i < expectedTotal; i++) {
    const part = byIdx.get(i);
    if (!part) throw new Error(`Missing contiguous chunk index ${i}.`);
    out.push(part);
  }
  return out.join('');
}

function makeSafeAssetKey(rawKey: string): string {
  return sanitizeFirestoreId(rawKey, 'asset').slice(0, BRANDING_LIMITS.MAX_ASSET_KEY_LEN);
}

export function makeSignatureAssetKey(sig: { id?: string }, index: number): string {
  const suffix = sanitizeFirestoreId(sig?.id || `idx_${index}`, `idx_${index}`).slice(0, 56);
  return makeSafeAssetKey(`sig_${suffix}`);
}

function makeChunkDocId(safeKey: string, chunkIndex: number): string {
  return sanitizeFirestoreId(`${safeKey}_chunk_${chunkIndex}`, 'chk');
}

function parseAssetKeyFromChunkId(chunkId: string): string | null {
  const match = chunkId.match(/^(.+)_chunk_\d+$/);
  return match ? match[1] : null;
}

function createDefaultFirestoreAdapter(expressUserId?: string | null): BrandingStorageAdapter {
  const scopedLetterheadKey = getLetterheadIndexedDbKey(expressUserId);
  return {
    listChunks: async (uid: string) => {
      const snap = await getDocs(
        query(collection(db, 'users', uid, 'brandingChunks'), where('uid', '==', uid))
      );
      return snap.docs.map((d) => {
        const data = d.data() as any;
        return {
          id: d.id,
          uid: String(data.uid || uid),
          assetKey: String(data.assetKey || parseAssetKeyFromChunkId(d.id) || ''),
          chunkIndex: Number(data.chunkIndex ?? -1),
          totalChunks: Number(data.totalChunks ?? 0),
          contentHash: typeof data.contentHash === 'string' ? data.contentHash : undefined,
          data: typeof data.data === 'string' ? data.data : '',
        };
      });
    },
    commitMutations: async (uid: string, mutations: BrandingChunkMutation[]) => {
      for (let i = 0; i < mutations.length; i += BRANDING_LIMITS.MAX_BATCH_OPS) {
        const slice = mutations.slice(i, i + BRANDING_LIMITS.MAX_BATCH_OPS);
        const batch = writeBatch(db);
        for (const m of slice) {
          const chunkRef = doc(db, 'users', uid, 'brandingChunks', m.chunkId);
          if (m.type === 'delete') {
            batch.delete(chunkRef);
          } else if (m.type === 'update') {
            batch.update(chunkRef, {
              ...(m.docData || {}),
              updatedAt: serverTimestamp(),
            } as any);
          } else {
            batch.set(chunkRef, {
              ...(m.docData || {}),
              id: m.chunkId,
              uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            } as any);
          }
        }
        await batch.commit();
      }
    },
    uploadToFirebaseStorage: async (storagePath: string, dataUrl: string) => {
      const activeStorage = getFirebaseStorageIfEnabled();
      if (!activeStorage) {
        throw new Error('Firebase Storage is disabled on Starter Tier.');
      }
      const fileRef = storageRef(activeStorage, storagePath);
      await uploadString(fileRef, dataUrl, 'data_url');
      return getDownloadURL(fileRef);
    },
    getIndexedDbAsset: async (key: string) => {
      if (typeof indexedDB === 'undefined') return null;
      return getIndexedDBItem<string>(key);
    },
    setIndexedDbAsset: async (
      key: string,
      value: string,
      ticket?: LetterheadGenerationTicket | null,
      isSessionCurrent?: () => boolean
    ) => {
      if (!ticket) throw new Error('A validated letterhead generation ticket is required.');
      await persistUserLetterheadAssetWithTicket(expressUserId, key, value, ticket, isSessionCurrent);
    },
    isStorageEnabled: () => isFirebaseStorageEnabled(),
    letterheadIdbKey: scopedLetterheadKey,
  };
}

interface CandidateAsset {
  key: string;
  getter: () => unknown;
  setter: (val: string) => void;
}

function buildBrandingCandidates(cloned: Record<string, any>): CandidateAsset[] {
  const candidates: CandidateAsset[] = [
    {
      key: 'letterheadUrl',
      getter: () =>
        cloned.letterheadUrl ||
        cloned.detailedReportSettings?.header?.letterheadUrl ||
        cloned.detailedPageSetup?.headerFooter?.letterheadUrl,
      setter: (v) => {
        cloned.letterheadUrl = v;
        if (cloned.detailedReportSettings?.header) cloned.detailedReportSettings.header.letterheadUrl = v;
        if (cloned.detailedPageSetup?.headerFooter) cloned.detailedPageSetup.headerFooter.letterheadUrl = v;
      },
    },
    {
      key: 'letterheadBase64',
      getter: () => cloned.letterheadBase64,
      setter: (v) => {
        if (cloned.letterheadBase64 !== undefined) cloned.letterheadBase64 = v;
      },
    },
    {
      key: 'logoUrl',
      getter: () => cloned.logoUrl || cloned.detailedReportSettings?.header?.logoUrl,
      setter: (v) => {
        if (cloned.logoUrl !== undefined) cloned.logoUrl = v;
        if (cloned.detailedReportSettings?.header && cloned.detailedReportSettings.header.logoUrl !== undefined) {
          cloned.detailedReportSettings.header.logoUrl = v;
        }
      },
    },
    {
      key: 'headerLogoUrl',
      getter: () => {
        const top = cloned.logoUrl;
        const nested = cloned.detailedReportSettings?.header?.logoUrl;
        return nested && nested !== top ? nested : undefined;
      },
      setter: (v) => {
        if (cloned.detailedReportSettings?.header) {
          cloned.detailedReportSettings.header.logoUrl = v;
        }
      },
    },
    {
      key: 'logoBase64',
      getter: () => cloned.logoBase64,
      setter: (v) => {
        if (cloned.logoBase64 !== undefined) cloned.logoBase64 = v;
      },
    },
    {
      key: 'letterheadFooterUrl',
      getter: () =>
        cloned.letterheadFooterUrl ||
        cloned.detailedReportSettings?.header?.letterheadFooterUrl ||
        cloned.detailedReportSettings?.footer?.letterheadFooterUrl ||
        cloned.detailedPageSetup?.headerFooter?.letterheadFooterUrl,
      setter: (v) => {
        if (cloned.letterheadFooterUrl !== undefined) cloned.letterheadFooterUrl = v;
        if (cloned.detailedReportSettings?.header && cloned.detailedReportSettings.header.letterheadFooterUrl !== undefined) {
          cloned.detailedReportSettings.header.letterheadFooterUrl = v;
        }
        if (cloned.detailedReportSettings?.footer && cloned.detailedReportSettings.footer.letterheadFooterUrl !== undefined) {
          cloned.detailedReportSettings.footer.letterheadFooterUrl = v;
        }
        if (cloned.detailedPageSetup?.headerFooter && cloned.detailedPageSetup.headerFooter.letterheadFooterUrl !== undefined) {
          cloned.detailedPageSetup.headerFooter.letterheadFooterUrl = v;
        }
      },
    },
    {
      key: 'footerImageBase64',
      getter: () => cloned.footerImageBase64,
      setter: (v) => {
        if (cloned.footerImageBase64 !== undefined) cloned.footerImageBase64 = v;
      },
    },
    {
      key: 'signatureImageBase64',
      getter: () => cloned.signatureImageBase64 || cloned.signatureUrl,
      setter: (v) => {
        if (cloned.signatureImageBase64 !== undefined) cloned.signatureImageBase64 = v;
        if (cloned.signatureUrl !== undefined) cloned.signatureUrl = v;
      },
    },
  ];

  // Dynamic doctor signature images inside detailedReportSettings.signatures[]
  if (Array.isArray(cloned.detailedReportSettings?.signatures)) {
    cloned.detailedReportSettings.signatures.forEach((sig: any, idx: number) => {
      if (!sig || typeof sig !== 'object') return;
      const sigKey = makeSignatureAssetKey(sig, idx);
      candidates.push({
        key: sigKey,
        getter: () => sig.signatureImage,
        setter: (v) => {
          sig.signatureImage = v;
        },
      });
    });
  }

  return candidates;
}

function stripOversizedInlineDataUrlsDeep(obj: unknown, maxInlineChars: number, warnings: string[]): void {
  if (!obj || typeof obj !== 'object') return;
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      if (typeof obj[i] === 'string' && isSupportedBrandingDataUrl(obj[i]) && obj[i].length > maxInlineChars) {
        obj[i] = '';
        warnings.push('Stripped an oversized inline data URL from settings array to stay within Firestore 1 MiB limit.');
      } else {
        stripOversizedInlineDataUrlsDeep(obj[i], maxInlineChars, warnings);
      }
    }
    return;
  }
  const record = obj as Record<string, unknown>;
  for (const [k, v] of Object.entries(record)) {
    if (typeof v === 'string' && isSupportedBrandingDataUrl(v) && v.length > maxInlineChars) {
      record[k] = '';
      warnings.push(`Stripped oversized inline asset "${k}" to prevent exceeding Firestore 1 MiB document size limit.`);
    } else if (v && typeof v === 'object') {
      stripOversizedInlineDataUrlsDeep(v, maxInlineChars, warnings);
    }
  }
}

/**
 * Extracts branding data URLs (images & PDFs) from settings, stores them primarily in
 * Firestore `/users/{uid}/brandingChunks` (Starter-Tier safe, zero wasted Storage calls),
 * cleans up obsolete/shrunken/deleted chunks, enforces size/chunk/doc-size limits,
 * and replaces inline strings with secure `brandingAssets` references.
 *
 * IMPORTANT: Caller MUST ensure `/users/{uid}` exists before calling this function
 * so `hasWorkspaceAfter(userId)` in `firestore.rules` is satisfied on first-time sync.
 */
export async function offloadBrandingAssetsForFirestore(
  uid: string,
  rawSettings: Record<string, any>,
  existingAssetRefs: Record<string, BrandingAssetRef> = {},
  adapter?: BrandingStorageAdapter,
  expressUserId?: string | null
): Promise<OffloadBrandingResult> {
  const resolvedAdapter = adapter ?? createDefaultFirestoreAdapter(expressUserId);
  const cloned = JSON.parse(JSON.stringify(rawSettings || {})) as Record<string, any>;
  const nextBrandingAssets: Record<string, BrandingAssetRef> = {};
  const warnings: string[] = [];

  // 1. Hydrate Express-user-scoped IndexedDB letterhead placeholder before scanning.
  // NEVER falls back to an unscoped global key and NEVER substitutes firebaseUid for expressUserId.
  const rawLetterhead =
    cloned.letterheadUrl ||
    cloned.detailedReportSettings?.header?.letterheadUrl ||
    cloned.detailedPageSetup?.headerFooter?.letterheadUrl;

  let letterheadWasUnresolvedPlaceholder = false;
  if (isIndexedDbPlaceholder(rawLetterhead)) {
    const primaryIdbKey =
      resolvedAdapter.letterheadIdbKey !== undefined
        ? resolvedAdapter.letterheadIdbKey
        : getLetterheadIndexedDbKey(expressUserId);
    if (primaryIdbKey && resolvedAdapter.getIndexedDbAsset) {
      try {
        const idbAsset = await resolvedAdapter.getIndexedDbAsset(primaryIdbKey);
        if (isSupportedBrandingDataUrl(idbAsset)) {
          cloned.letterheadUrl = idbAsset;
          if (cloned.detailedReportSettings?.header) cloned.detailedReportSettings.header.letterheadUrl = idbAsset;
          if (cloned.detailedPageSetup?.headerFooter) cloned.detailedPageSetup.headerFooter.letterheadUrl = idbAsset;
        } else {
          letterheadWasUnresolvedPlaceholder = true;
        }
      } catch {
        letterheadWasUnresolvedPlaceholder = true;
      }
    } else {
      letterheadWasUnresolvedPlaceholder = true;
    }
  }

  // Normalize nested letterhead to top-level if top-level is missing/placeholder
  const nestedLetterhead =
    cloned.detailedReportSettings?.header?.letterheadUrl ||
    cloned.detailedPageSetup?.headerFooter?.letterheadUrl;
  if (
    (!cloned.letterheadUrl || isIndexedDbPlaceholder(cloned.letterheadUrl)) &&
    isSupportedBrandingDataUrl(nestedLetterhead)
  ) {
    cloned.letterheadUrl = nestedLetterhead;
    letterheadWasUnresolvedPlaceholder = false;
  }

  // 2. Read existing chunks once for diffing & obsolete chunk cleanup
  let existingChunks: BrandingChunkDoc[] = [];
  try {
    existingChunks = await resolvedAdapter.listChunks(uid);
  } catch (err: any) {
    warnings.push(`Could not list existing branding chunks prior to sync: ${err?.message || 'Read failed'}`);
  }

  const existingChunksByAsset = new Map<string, BrandingChunkDoc[]>();
  const existingChunkById = new Map<string, BrandingChunkDoc>();
  for (const chk of existingChunks) {
    existingChunkById.set(chk.id, chk);
    const key = chk.assetKey || parseAssetKeyFromChunkId(chk.id) || '';
    if (!key) continue;
    const list = existingChunksByAsset.get(key) || [];
    list.push(chk);
    existingChunksByAsset.set(key, list);
  }

  const mutations: BrandingChunkMutation[] = [];
  const keptChunkIds = new Set<string>();
  const handledKeys = new Set<string>();
  let totalBrandingCharsCommitted = 0;

  const processCandidatePass = async (threshold: number) => {
    const candidates = buildBrandingCandidates(cloned);

    for (const item of candidates) {
      const safeKey = makeSafeAssetKey(item.key);
      if (handledKeys.has(item.key)) continue;

      const val = item.getter();

      // Case A: Already a token referencing an existing valid cloud asset (e.g. syncing settings before re-edit)
      if (isBrandingToken(val)) {
        const prevRef = existingAssetRefs[item.key] || existingAssetRefs[safeKey];
        if (prevRef) {
          nextBrandingAssets[item.key] = prevRef;
          for (const c of existingChunksByAsset.get(prevRef.assetKey) || []) {
            keptChunkIds.add(c.id);
          }
          totalBrandingCharsCommitted += prevRef.byteLength || (prevRef.totalChunks || 0) * BRANDING_LIMITS.CHUNK_SIZE;
          handledKeys.add(item.key);
          continue;
        }
      }

      // Case B: Letterhead is an unresolved IndexedDB placeholder -> preserve existing cloud ref instead of deleting!
      if (item.key === 'letterheadUrl' && letterheadWasUnresolvedPlaceholder) {
        const prevRef = existingAssetRefs.letterheadUrl;
        if (prevRef) {
          nextBrandingAssets.letterheadUrl = prevRef;
          for (const c of existingChunksByAsset.get(prevRef.assetKey) || []) {
            keptChunkIds.add(c.id);
          }
          item.setter(
            prevRef.mode === 'storage' && prevRef.downloadUrl
              ? prevRef.downloadUrl
              : `${BRANDING_TOKEN_PREFIX}${prevRef.assetKey}`
          );
          totalBrandingCharsCommitted += prevRef.byteLength || (prevRef.totalChunks || 0) * BRANDING_LIMITS.CHUNK_SIZE;
          handledKeys.add(item.key);
          continue;
        }
      }

      // Case C: Real image or PDF data URL above offload threshold
      if (isSupportedBrandingDataUrl(val) && val.length > threshold) {
        const contentHash = computeBrandingContentHash(val);
        const mimeType = extractDataUrlMimeType(val);
        const pieces = splitDataUrlIntoChunks(val, BRANDING_LIMITS.CHUNK_SIZE);

        // Enforce single-asset size & chunk-count limits (aligned with firestore.rules <= 50 chunks)
        if (
          val.length > BRANDING_LIMITS.MAX_SINGLE_ASSET_CHARS ||
          pieces.length > BRANDING_LIMITS.MAX_CHUNKS_PER_ASSET
        ) {
          warnings.push(
            `Branding asset "${item.key}" (${Math.round(val.length / 1024)} KB, ${pieces.length} chunks) exceeds safe Starter-Tier limit (${BRANDING_LIMITS.MAX_CHUNKS_PER_ASSET} chunks / ${Math.round(BRANDING_LIMITS.MAX_SINGLE_ASSET_CHARS / 1024)} KB) and was not uploaded.`
          );
          const prevRef = existingAssetRefs[item.key];
          if (prevRef) {
            nextBrandingAssets[item.key] = prevRef;
            for (const c of existingChunksByAsset.get(prevRef.assetKey) || []) {
              keptChunkIds.add(c.id);
            }
            item.setter(
              prevRef.mode === 'storage' && prevRef.downloadUrl
                ? prevRef.downloadUrl
                : `${BRANDING_TOKEN_PREFIX}${prevRef.assetKey}`
            );
          } else {
            item.setter('');
          }
          handledKeys.add(item.key);
          continue;
        }

        // Enforce total workspace branding storage budget
        if (totalBrandingCharsCommitted + val.length > BRANDING_LIMITS.MAX_TOTAL_BRANDING_CHARS) {
          warnings.push(
            `Workspace branding storage budget (${Math.round(BRANDING_LIMITS.MAX_TOTAL_BRANDING_CHARS / 1024)} KB) reached; skipped uploading "${item.key}".`
          );
          item.setter('');
          handledKeys.add(item.key);
          continue;
        }

        const existingRef = existingAssetRefs[item.key] || existingAssetRefs[safeKey];
        const existingAssetChunks = existingChunksByAsset.get(safeKey) || [];

        // Verify whether existing cloud chunks already match this exact contentHash completely
        const existingChunksComplete =
          existingRef?.mode === 'firestore-chunks' &&
          existingRef.contentHash === contentHash &&
          existingRef.totalChunks === pieces.length &&
          verifyAndReassembleChunks(existingAssetChunks, {
            totalChunks: pieces.length,
            contentHash,
          }).valid;

        if (existingRef?.mode === 'storage' && existingRef.contentHash === contentHash && existingRef.downloadUrl) {
          nextBrandingAssets[item.key] = existingRef;
          item.setter(existingRef.downloadUrl);
          totalBrandingCharsCommitted += val.length;
          handledKeys.add(item.key);
          continue;
        }

        if (existingChunksComplete) {
          nextBrandingAssets[item.key] = {
            ...existingRef!,
            assetKey: safeKey,
            byteLength: val.length,
            mimeType,
          };
          for (let idx = 0; idx < pieces.length; idx++) {
            keptChunkIds.add(makeChunkDocId(safeKey, idx));
          }
          item.setter(`${BRANDING_TOKEN_PREFIX}${safeKey}`);
          totalBrandingCharsCommitted += val.length;
          handledKeys.add(item.key);
          continue;
        }

        // Optional Blaze-tier Firebase Storage attempt ONLY if explicitly enabled and circuit breaker is closed
        let uploadedToStorage: BrandingAssetRef | null = null;
        if (shouldAttemptFirebaseStorage(resolvedAdapter) && resolvedAdapter.uploadToFirebaseStorage) {
          const storagePath = `users/${uid}/branding/${safeKey}`;
          try {
            const downloadUrl = await resolvedAdapter.uploadToFirebaseStorage(storagePath, val);
            uploadedToStorage = {
              assetKey: safeKey,
              mode: 'storage',
              storagePath,
              downloadUrl,
              contentHash,
              byteLength: val.length,
              mimeType,
              updatedAt: new Date().toISOString(),
            };
          } catch (storageErr: any) {
            storageCircuitBroken = true;
            console.warn(
              `[BrandingStorage] Firebase Storage unavailable; circuit breaker tripped — using Firestore brandingChunks for session:`,
              storageErr?.message || storageErr
            );
          }
        }

        if (uploadedToStorage) {
          nextBrandingAssets[item.key] = uploadedToStorage;
          item.setter(uploadedToStorage.downloadUrl!);
          totalBrandingCharsCommitted += val.length;
          handledKeys.add(item.key);
          continue;
        }

        // Primary Starter-Tier storage: write verified chunks into /users/{uid}/brandingChunks
        pieces.forEach((chunkData, idx) => {
          const chunkId = makeChunkDocId(safeKey, idx);
          keptChunkIds.add(chunkId);
          const docData = {
            assetKey: safeKey,
            chunkIndex: idx,
            totalChunks: pieces.length,
            contentHash,
            data: chunkData,
          };
          if (existingChunkById.has(chunkId)) {
            mutations.push({ type: 'update', chunkId, docData });
          } else {
            mutations.push({ type: 'set', chunkId, docData });
          }
        });

        const newRef: BrandingAssetRef = {
          assetKey: safeKey,
          mode: 'firestore-chunks',
          totalChunks: pieces.length,
          contentHash,
          byteLength: val.length,
          mimeType,
          updatedAt: new Date().toISOString(),
        };
        nextBrandingAssets[item.key] = newRef;
        item.setter(`${BRANDING_TOKEN_PREFIX}${safeKey}`);
        totalBrandingCharsCommitted += val.length;
        handledKeys.add(item.key);
      }
    }
  };

  // Pass 1: standard threshold (> 80 KB)
  await processCandidatePass(BRANDING_LIMITS.INLINE_THRESHOLD);

  // Clean up brandingAssets field on cloned settings
  if (Object.keys(nextBrandingAssets).length > 0) {
    cloned.brandingAssets = nextBrandingAssets;
  } else {
    delete cloned.brandingAssets;
  }

  // 3. Final Firestore document-size safety guard (< 850 KB UTF-8 bytes)
  let finalConfigBytes = measureUtf8Bytes(JSON.stringify(cloned));
  if (finalConfigBytes > BRANDING_LIMITS.MAX_SETTINGS_DOC_BYTES) {
    // Pass 2: offload smaller inline branding assets (> 10 KB) so combined sub-threshold assets never exceed 1 MiB
    await processCandidatePass(BRANDING_LIMITS.SECOND_PASS_INLINE_THRESHOLD);
    if (Object.keys(nextBrandingAssets).length > 0) {
      cloned.brandingAssets = nextBrandingAssets;
    } else {
      delete cloned.brandingAssets;
    }
    finalConfigBytes = measureUtf8Bytes(JSON.stringify(cloned));
  }

  if (finalConfigBytes > BRANDING_LIMITS.MAX_SETTINGS_DOC_BYTES) {
    stripOversizedInlineDataUrlsDeep(cloned, BRANDING_LIMITS.SECOND_PASS_INLINE_THRESHOLD, warnings);
    finalConfigBytes = measureUtf8Bytes(JSON.stringify(cloned));
  }

  // 4. Delete ALL obsolete chunks (replaced/shrunken trailing chunks, deleted assets, and orphaned chunks)
  let deletedChunkCount = 0;
  for (const existing of existingChunks) {
    if (!keptChunkIds.has(existing.id)) {
      mutations.push({ type: 'delete', chunkId: existing.id });
      deletedChunkCount++;
    }
  }

  const writtenChunkCount = mutations.filter((m) => m.type === 'set' || m.type === 'update').length;
  if (mutations.length > 0) {
    await resolvedAdapter.commitMutations(uid, mutations);
  }

  return {
    firestoreConfig: cloned,
    brandingAssets: nextBrandingAssets,
    warnings,
    deletedChunkCount,
    writtenChunkCount,
    finalConfigBytes,
  };
}

/**
 * Restores branding assets referenced in Firestore settings (from Firestore chunks
 * or legacy Firebase Storage URLs) with STRICT integrity verification.
 * Incomplete or corrupted chunk sets are rejected cleanly and NEVER restored.
 */
export async function restoreBrandingAssetsFromFirestoreDetailed(
  uid: string,
  settingsConfig: Record<string, any> | undefined,
  adapter?: BrandingStorageAdapter,
  expressUserId?: string | null,
  restoreContext?: {
    generationTicket: LetterheadGenerationTicket | null;
    isSessionCurrent: () => boolean;
  }
): Promise<RestoreBrandingResult> {
  if (!settingsConfig || typeof settingsConfig !== 'object') {
    return {
      settings: settingsConfig,
      warnings: [],
      restoredKeys: [],
      rejectedKeys: [],
      persistedKeys: [],
      persistenceFailedKeys: [],
      persistenceSkippedKeys: [],
    };
  }

  if (restoreContext && !restoreContext.isSessionCurrent()) {
    throw new Error('The Express/Firebase restore session is no longer current.');
  }
  if (
    restoreContext?.generationTicket &&
    restoreContext.generationTicket.ownerId !== expressUserId?.trim()
  ) {
    throw new Error('The letterhead generation ticket belongs to a different Express user.');
  }

  const resolvedAdapter = adapter ?? createDefaultFirestoreAdapter(expressUserId);
  const restored = JSON.parse(JSON.stringify(settingsConfig)) as Record<string, any>;
  const refs = (restored.brandingAssets || {}) as Record<string, BrandingAssetRef>;
  const refEntries = Object.entries(refs);
  const warnings: string[] = [];
  const restoredKeys: string[] = [];
  const rejectedKeys: string[] = [];
  const persistedKeys: string[] = [];
  const persistenceFailedKeys: string[] = [];
  const persistenceSkippedKeys: string[] = [];

  if (refEntries.length === 0) {
    return {
      settings: restored,
      warnings,
      restoredKeys,
      rejectedKeys,
      persistedKeys,
      persistenceFailedKeys,
      persistenceSkippedKeys,
    };
  }

  const needsChunks = refEntries.some(([, r]) => r?.mode === 'firestore-chunks');
  const chunksByAsset = new Map<string, BrandingChunkDoc[]>();

  if (needsChunks) {
    try {
      const allChunks = await resolvedAdapter.listChunks(uid);
      for (const chk of allChunks) {
        if (!chk.assetKey || typeof chk.data !== 'string') continue;
        const list = chunksByAsset.get(chk.assetKey) || [];
        list.push(chk);
        chunksByAsset.set(chk.assetKey, list);
      }
    } catch (err: any) {
      warnings.push(`Failed loading branding chunks from Firestore: ${err?.message || 'Read error'}`);
    }
  }

  if (restoreContext && !restoreContext.isSessionCurrent()) {
    throw new Error('The Express/Firebase restore session changed while branding chunks were loading.');
  }

  const clearBrokenToken = (key: string) => {
    const clearIfToken = (obj: any, prop: string) => {
      if (obj && isBrandingToken(obj[prop])) {
        obj[prop] = '';
      }
    };
    if (key === 'letterheadUrl') {
      clearIfToken(restored, 'letterheadUrl');
      clearIfToken(restored.detailedReportSettings?.header, 'letterheadUrl');
      clearIfToken(restored.detailedPageSetup?.headerFooter, 'letterheadUrl');
    } else if (key === 'logoUrl') {
      clearIfToken(restored, 'logoUrl');
      clearIfToken(restored.detailedReportSettings?.header, 'logoUrl');
    } else if (key === 'headerLogoUrl') {
      clearIfToken(restored.detailedReportSettings?.header, 'logoUrl');
    } else if (key === 'letterheadFooterUrl') {
      clearIfToken(restored, 'letterheadFooterUrl');
      clearIfToken(restored.detailedReportSettings?.header, 'letterheadFooterUrl');
      clearIfToken(restored.detailedReportSettings?.footer, 'letterheadFooterUrl');
      clearIfToken(restored.detailedPageSetup?.headerFooter, 'letterheadFooterUrl');
    } else if (key === 'signatureImageBase64') {
      clearIfToken(restored, 'signatureImageBase64');
      clearIfToken(restored, 'signatureUrl');
    } else if (key.startsWith('sig_') && Array.isArray(restored.detailedReportSettings?.signatures)) {
      restored.detailedReportSettings.signatures.forEach((sig: any, idx: number) => {
        if (sig && makeSignatureAssetKey(sig, idx) === key) {
          clearIfToken(sig, 'signatureImage');
        }
      });
    } else {
      clearIfToken(restored, key);
    }
  };

  for (const [key, refObj] of refEntries) {
    if (!refObj) continue;

    let resolvedValue: string | null = null;
    if (refObj.mode === 'storage' && refObj.downloadUrl) {
      resolvedValue = refObj.downloadUrl;
    } else if (refObj.mode === 'firestore-chunks') {
      const list = chunksByAsset.get(refObj.assetKey) || [];
      const verification = verifyAndReassembleChunks(list, {
        totalChunks: refObj.totalChunks,
        contentHash: refObj.contentHash,
      });
      if (!verification.valid || !verification.dataUrl) {
        const warnMsg = `Skipped restoring branding asset "${key}": ${verification.reason || 'Integrity check failed.'}`;
        console.warn(`[BrandingStorage] ${warnMsg}`);
        warnings.push(warnMsg);
        rejectedKeys.push(key);
        clearBrokenToken(key);
        continue;
      }
      resolvedValue = verification.dataUrl;
    }

    if (!resolvedValue) {
      rejectedKeys.push(key);
      clearBrokenToken(key);
      continue;
    }

    restoredKeys.push(key);

    if (key === 'letterheadUrl') {
      restored.letterheadUrl = resolvedValue;
      if (restored.detailedReportSettings?.header) {
        restored.detailedReportSettings.header.letterheadUrl = resolvedValue;
      }
      if (restored.detailedPageSetup?.headerFooter) {
        restored.detailedPageSetup.headerFooter.letterheadUrl = resolvedValue;
      }
      const expectedIdbKey = getLetterheadIndexedDbKey(expressUserId);
      const targetIdbKey =
        resolvedAdapter.letterheadIdbKey !== undefined
          ? resolvedAdapter.letterheadIdbKey
          : expectedIdbKey;
      if (!expectedIdbKey || targetIdbKey !== expectedIdbKey || !resolvedAdapter.setIndexedDbAsset) {
        persistenceSkippedKeys.push(key);
        warnings.push(`Letterhead was restored in memory but not persisted because its Express-scoped IndexedDB destination is unavailable.`);
      } else if (!restoreContext?.generationTicket) {
        persistenceFailedKeys.push(key);
        warnings.push('Letterhead was restored in memory but not persisted because no generation ticket was available.');
      } else {
        if (restoreContext && !restoreContext.isSessionCurrent()) {
          throw new Error('The Express/Firebase restore session changed before letterhead persistence.');
        }
        try {
          await resolvedAdapter.setIndexedDbAsset(
            targetIdbKey,
            resolvedValue,
            restoreContext.generationTicket,
            restoreContext?.isSessionCurrent
          );
          persistedKeys.push(key);
        } catch (err: any) {
          persistenceFailedKeys.push(key);
          warnings.push(
            `Letterhead was restored in memory but IndexedDB persistence failed: ${err?.message || 'Write failed'}.`
          );
        }
      }
    } else if (key === 'logoUrl') {
      if (restored.logoUrl !== undefined || !restored.detailedReportSettings?.header) {
        restored.logoUrl = resolvedValue;
      }
      if (
        restored.detailedReportSettings?.header &&
        (isBrandingToken(restored.detailedReportSettings.header.logoUrl) ||
          restored.detailedReportSettings.header.logoUrl !== undefined)
      ) {
        restored.detailedReportSettings.header.logoUrl = resolvedValue;
      }
    } else if (key === 'headerLogoUrl') {
      if (restored.detailedReportSettings?.header) {
        restored.detailedReportSettings.header.logoUrl = resolvedValue;
      }
    } else if (key === 'letterheadFooterUrl') {
      if (restored.letterheadFooterUrl !== undefined) {
        restored.letterheadFooterUrl = resolvedValue;
      }
      if (restored.detailedReportSettings?.header && restored.detailedReportSettings.header.letterheadFooterUrl !== undefined) {
        restored.detailedReportSettings.header.letterheadFooterUrl = resolvedValue;
      }
      if (restored.detailedReportSettings?.footer && restored.detailedReportSettings.footer.letterheadFooterUrl !== undefined) {
        restored.detailedReportSettings.footer.letterheadFooterUrl = resolvedValue;
      }
      if (restored.detailedPageSetup?.headerFooter && restored.detailedPageSetup.headerFooter.letterheadFooterUrl !== undefined) {
        restored.detailedPageSetup.headerFooter.letterheadFooterUrl = resolvedValue;
      }
    } else if (key === 'signatureImageBase64') {
      if (restored.signatureImageBase64 !== undefined || !restored.signatureUrl) {
        restored.signatureImageBase64 = resolvedValue;
      }
      if (restored.signatureUrl !== undefined) {
        restored.signatureUrl = resolvedValue;
      }
    } else if (key.startsWith('sig_') && Array.isArray(restored.detailedReportSettings?.signatures)) {
      restored.detailedReportSettings.signatures.forEach((sig: any, idx: number) => {
        if (sig && makeSignatureAssetKey(sig, idx) === key) {
          sig.signatureImage = resolvedValue;
        }
      });
    } else {
      restored[key] = resolvedValue;
    }
  }

  return {
    settings: restored,
    warnings,
    restoredKeys,
    rejectedKeys,
    persistedKeys,
    persistenceFailedKeys,
    persistenceSkippedKeys,
  };
}

export async function restoreBrandingAssetsFromFirestore(
  uid: string,
  settingsConfig: Record<string, any> | undefined,
  adapter?: BrandingStorageAdapter,
  expressUserId?: string | null
): Promise<Record<string, any> | undefined> {
  const result = await restoreBrandingAssetsFromFirestoreDetailed(uid, settingsConfig, adapter, expressUserId);
  return result.settings;
}
