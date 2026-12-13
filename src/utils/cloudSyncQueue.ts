/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CLOUD_SYNC_POLICY } from '../config/runtimeConfig';
import {
  fetchCloudSyncTarget,
  normalizeCloudSyncEndpoint,
} from './cloudSyncPolicy';
import {
  getAuthenticatedExpressUserId,
  getIndexedDBItemStrict,
  removeIndexedDBItem,
  setIndexedDBItem,
} from './storageManager';
import { getAuthHeaders, getAuthToken, getStoredPrincipalType } from './authSession';

const LEGACY_QUEUE_META_KEY = 'pathoxpert_cloud_sync_queue_v1';
const QUEUE_META_PREFIX = 'pathoxpert_cloud_sync_queue_v2_';
const PAYLOAD_PREFIX = 'pathoxpert_sync_payload_';
const ENVELOPE_AAD_PREFIX = 'labnexus-offline-queue:v1:';

export type CloudSyncTaskType = 'lab-save' | 'save-public' | 'canonical-pdf';

export interface OfflineQueueKeyMaterial {
  keyB64: string;
  keyId?: string;
  algorithm?: 'AES-256-GCM';
  isEphemeralFallback?: boolean;
}

export interface EncryptedOfflineQueueEnvelope {
  __encrypted: true;
  v: 1;
  alg: 'AES-256-GCM';
  ownerUserId: string;
  keyId: string;
  iv: string;
  ciphertext: string;
}

export interface CloudSyncQueueMeta {
  key: string;
  ownerUserId?: string;
  operationId: string;
  snapshotFingerprint?: string;
  type: CloudSyncTaskType;
  endpoint: string;
  targetMode: 'same-origin' | 'remote';
  createdAt: string;
  retryCount: number;
  encrypted?: boolean;
  keyId?: string;
  payloadStorageKey?: string;
  lastAttemptAt?: string;
  lastError?: string;
}

export interface CloudSyncConflictItem {
  key: string;
  ownerUserId?: string;
  operationId?: string;
  localPayload?: any;
  serverData?: any;
  currentVersion?: number;
  emptyOverwriteBlocked?: boolean;
  error?: string;
}

export type CloudSyncFlushBlockedReason =
  | 'missing-identity'
  | 'unauthenticated'
  | 'identity-mismatch'
  | 'decryption-failed'
  | 'auth-rejected'
  | 'storage-failed'
  | 'payload-missing'
  | 'remote-sync-disabled'
  | 'lock-unavailable';

export interface CloudSyncFlushResult {
  flushed: number;
  remaining: number;
  allSynced: boolean;
  conflicts: CloudSyncConflictItem[];
  latestVersion?: number;
  replayedLabSave?: boolean;
  undecryptableCount?: number;
  blockedReason?: CloudSyncFlushBlockedReason;
  error?: string;
}

export type CloudSyncEnqueueBlockedReason =
  | 'missing-identity'
  | 'encryption-key-unavailable'
  | 'encryption-failed'
  | 'remote-sync-disabled'
  | 'storage-failed'
  | 'lock-unavailable';

export interface CloudSyncQueueIdentity {
  ownerUserId: string;
  key: string;
  operationId: string;
  snapshotFingerprint: string;
}

export interface CloudSyncEnqueueResult {
  queued: boolean;
  pendingCount: number;
  queueIdentity?: CloudSyncQueueIdentity;
  blockedReason?: CloudSyncEnqueueBlockedReason;
  error?: string;
}

export interface OfflineQueueProtectionSummary {
  pendingCount: number;
  encryptedCount: number;
  unencryptedCount: number;
  allEncrypted: boolean;
}

interface ActiveOfflineQueueKey {
  ownerUserId: string;
  keyId: string;
  cryptoKey: CryptoKey;
}

// Strictly in-memory non-extractable AES-256-GCM key for the currently authenticated Express user.
// NEVER persisted to localStorage, sessionStorage, IndexedDB, or window globals.
let activeOfflineQueueKey: ActiveOfflineQueueKey | null = null;
const queueLockTails = new Map<string, Promise<void>>();

function hasCrossTabQueueLock(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.locks?.request === 'function';
}

async function withQueueOwnerLock<T>(
  ownerUserId: string,
  operation: () => Promise<T>
): Promise<T> {
  const lockKey = encodeURIComponent(ownerUserId);
  if (!hasCrossTabQueueLock()) {
    throw new Error('Cross-tab offline queue locking is unavailable.');
  }
  const previous = queueLockTails.get(lockKey) || Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const tail = previous.then(() => current);
  queueLockTails.set(lockKey, tail);
  await previous;
  try {
    const lockManager = typeof navigator !== 'undefined' ? navigator.locks : undefined;
    if (!lockManager?.request) {
      throw new Error('Cross-tab offline queue locking is unavailable.');
    }
    return await lockManager.request(`labnexus-offline-queue:${lockKey}`, { mode: 'exclusive' }, operation);
  } finally {
    release();
    if (queueLockTails.get(lockKey) === tail) queueLockTails.delete(lockKey);
  }
}

function getCloudSyncRelayHeaders(targetUrl: string, extra?: HeadersInit): Headers {
  const headers = getAuthHeaders(extra, false);
  headers.set('X-Cloud-Target-URL', targetUrl);
  return headers;
}

function getWebCrypto(): Crypto | null {
  if (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.subtle) {
    return globalThis.crypto;
  }
  return null;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x2000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(b64, 'base64');
    const out = new Uint8Array(new ArrayBuffer(buf.length));
    out.set(buf);
    return out;
  }
  const binary = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function buildQueuePayloadAad(ownerUserId: string, safeKey: string, endpoint: string): Uint8Array<ArrayBuffer> {
  const encoded = new TextEncoder().encode(`${ENVELOPE_AAD_PREFIX}${ownerUserId}:${safeKey}:${endpoint}`);
  const out = new Uint8Array(new ArrayBuffer(encoded.byteLength));
  out.set(encoded);
  return out;
}

export function isEncryptedOfflineQueueEnvelope(value: unknown): value is EncryptedOfflineQueueEnvelope {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    v.__encrypted === true &&
    v.v === 1 &&
    v.alg === 'AES-256-GCM' &&
    typeof v.ownerUserId === 'string' &&
    v.ownerUserId.trim().length > 0 &&
    typeof v.iv === 'string' &&
    v.iv.length > 0 &&
    typeof v.ciphertext === 'string' &&
    v.ciphertext.length > 0
  );
}

async function encryptPayloadWithKey(
  payload: unknown,
  keyEntry: ActiveOfflineQueueKey,
  safeKey: string,
  endpoint: string
): Promise<EncryptedOfflineQueueEnvelope | null> {
  const webCrypto = getWebCrypto();
  if (!webCrypto?.subtle) return null;
  const iv = new Uint8Array(new ArrayBuffer(12));
  webCrypto.getRandomValues(iv);
  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  const aad = buildQueuePayloadAad(keyEntry.ownerUserId, safeKey, endpoint);
  const cipherBuffer = await webCrypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad, tagLength: 128 },
    keyEntry.cryptoKey,
    plaintext
  );
  return {
    __encrypted: true,
    v: 1,
    alg: 'AES-256-GCM',
    ownerUserId: keyEntry.ownerUserId,
    keyId: keyEntry.keyId,
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
}

async function decryptPayloadWithKey(
  envelope: EncryptedOfflineQueueEnvelope,
  keyEntry: ActiveOfflineQueueKey,
  safeKey: string,
  endpoint: string
): Promise<any> {
  const webCrypto = getWebCrypto();
  if (!webCrypto?.subtle) {
    throw new Error('Web Crypto API unavailable for offline queue decryption.');
  }
  if (envelope.ownerUserId !== keyEntry.ownerUserId) {
    throw new Error('Encrypted offline queue owner mismatch.');
  }
  const iv = base64ToBytes(envelope.iv);
  const cipherBytes = base64ToBytes(envelope.ciphertext);
  const aad = buildQueuePayloadAad(keyEntry.ownerUserId, safeKey, endpoint);
  const plainBuffer = await webCrypto.subtle.decrypt(
    { name: 'AES-GCM', iv, additionalData: aad, tagLength: 128 },
    keyEntry.cryptoKey,
    cipherBytes
  );
  const decoded = new TextDecoder().decode(plainBuffer);
  return JSON.parse(decoded);
}

async function fingerprintQueueSnapshot(snapshot: unknown): Promise<string> {
  const webCrypto = getWebCrypto();
  const serialized = JSON.stringify(snapshot);
  if (!webCrypto?.subtle || typeof serialized !== 'string') {
    throw new Error('Could not fingerprint the offline queue snapshot.');
  }
  const digest = await webCrypto.subtle.digest('SHA-256', new TextEncoder().encode(serialized));
  const encoded = bytesToBase64(new Uint8Array(digest))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
  return `sha256:${encoded}`;
}

/**
 * Loads the server-derived per-user AES-256-GCM key into an in-memory non-extractable
 * CryptoKey bound strictly to the authenticated Express user ID.
 * Passing null clears any active key immediately.
 */
export async function setOfflineQueueEncryptionKey(
  ownerUserId?: string | null,
  keyMaterial?: OfflineQueueKeyMaterial | null
): Promise<boolean> {
  // Always erase any prior user's key first so account switches can never overlap
  activeOfflineQueueKey = null;

  const trimmedOwner = typeof ownerUserId === 'string' ? ownerUserId.trim() : '';
  if (!trimmedOwner || !keyMaterial?.keyB64) {
    return false;
  }

  const webCrypto = getWebCrypto();
  if (!webCrypto?.subtle) {
    return false;
  }

  try {
    const rawKeyBytes = base64ToBytes(keyMaterial.keyB64);
    if (rawKeyBytes.byteLength !== 32) {
      return false;
    }
    const cryptoKey = await webCrypto.subtle.importKey(
      'raw',
      rawKeyBytes,
      { name: 'AES-GCM', length: 256 },
      false, // non-extractable
      ['encrypt', 'decrypt']
    );
    activeOfflineQueueKey = {
      ownerUserId: trimmedOwner,
      keyId: String(keyMaterial.keyId || 'v1'),
      cryptoKey,
    };
    return true;
  } catch {
    activeOfflineQueueKey = null;
    return false;
  }
}

/**
 * Immediately wipes the active user's in-memory AES-256-GCM queue encryption key.
 * Called on logout, account switch, session expiration, and Super Admin sign-in.
 */
export function clearOfflineQueueEncryptionKey(): void {
  activeOfflineQueueKey = null;
}

/**
 * Returns true if an in-memory AES-256-GCM encryption key is currently loaded
 * (optionally matching a specific authenticated Express user ID).
 */
export function hasOfflineQueueEncryptionKey(ownerUserId?: string | null): boolean {
  if (!activeOfflineQueueKey) return false;
  if (ownerUserId === undefined) return true;
  const trimmed = typeof ownerUserId === 'string' ? ownerUserId.trim() : '';
  return Boolean(trimmed && activeOfflineQueueKey.ownerUserId === trimmed);
}

/**
 * Fetches the authenticated Express user's deterministic AES-256-GCM offline queue key
 * from the server when online, verifying the returned `userId` matches `activeUserId`.
 */
export async function ensureOfflineQueueKeyFromServer(
  configuredBaseUrl?: string,
  activeUserId?: string | null
): Promise<boolean> {
  const trimmedOwner = typeof activeUserId === 'string' ? activeUserId.trim() : '';
  if (!trimmedOwner) return false;
  if (hasOfflineQueueEncryptionKey(trimmedOwner)) return true;

  if (!getAuthToken() || getStoredPrincipalType() === 'super_admin') {
    return false;
  }
  const storedExpressUserId = getAuthenticatedExpressUserId();
  if (storedExpressUserId && storedExpressUserId !== trimmedOwner) {
    return false;
  }

  const remoteBase = configuredBaseUrl ? normalizeCloudServerUrl(configuredBaseUrl) : '';
  if (CLOUD_SYNC_POLICY.mode === 'staging' && configuredBaseUrl && !remoteBase) {
    return false;
  }
  const keyUrl = remoteBase
    ? `${remoteBase}/api/auth/offline-queue-key`
    : '/api/auth/offline-queue-key';
  const useRelay = shouldUseCloudSyncRelay(keyUrl);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const requestUrl = useRelay ? '/api/cloud-sync/relay' : keyUrl;
    const res = await fetchCloudSyncTarget(keyUrl, requestUrl, {
      method: 'GET',
      headers: useRelay ? getCloudSyncRelayHeaders(keyUrl) : getAuthHeaders(undefined, false),
      credentials: 'same-origin',
      signal: controller.signal,
    }, CLOUD_SYNC_POLICY);
    clearTimeout(timeout);
    if (!res || !res.ok) return false;
    const data = await res.json().catch(() => null);
    if (!data?.success || data.userId !== trimmedOwner || !data.offlineQueueKey?.keyB64) {
      return false;
    }
    return await setOfflineQueueEncryptionKey(trimmedOwner, data.offlineQueueKey);
  } catch {
    return false;
  }
}

function encodeScopeId(ownerUserId?: string | null): string | null {
  const trimmed = typeof ownerUserId === 'string' ? ownerUserId.trim() : '';
  if (!trimmed) return null;
  return encodeURIComponent(trimmed);
}

function getQueueMetaKey(ownerUserId?: string | null): string | null {
  const encoded = encodeScopeId(ownerUserId);
  return encoded ? `${QUEUE_META_PREFIX}${encoded}` : null;
}

function getPayloadStorageKey(
  key: string,
  ownerUserId?: string | null,
  operationId?: string
): string | null {
  const encoded = encodeScopeId(ownerUserId);
  if (!encoded) return null;
  const safeKey = key.replace(/[^a-zA-Z0-9:_-]/g, '_');
  const baseKey = `${PAYLOAD_PREFIX}${encoded}_${safeKey}`;
  if (!operationId) return baseKey;
  const safeOperationId = operationId.replace(/[^a-zA-Z0-9:_-]/g, '_');
  return `${baseKey}_${safeOperationId}`;
}

function getQueueItemPayloadStorageKey(
  item: CloudSyncQueueMeta,
  ownerUserId?: string | null
): string | null {
  const owner = item.ownerUserId || ownerUserId;
  const legacyKey = getPayloadStorageKey(item.key, owner);
  if (!legacyKey) return null;
  if (!Object.prototype.hasOwnProperty.call(item, 'payloadStorageKey')) return legacyKey;
  if (typeof item.payloadStorageKey !== 'string' || item.payloadStorageKey.length === 0) return null;
  const expectedKey = getPayloadStorageKey(item.key, owner, item.operationId);
  return item.payloadStorageKey === expectedKey ? expectedKey : null;
}

export function normalizeCloudServerUrl(rawUrl?: string): string {
  return normalizeCloudSyncEndpoint(rawUrl, CLOUD_SYNC_POLICY);
}

export function resolvePublicCloudOrigin(configuredUrl?: string): string {
  if (typeof window === 'undefined') {
    return normalizeCloudServerUrl(configuredUrl);
  }
  const currentOrigin = window.location?.origin || '';
  if (currentOrigin.includes('localhost') || currentOrigin.includes('127.0.0.1')) {
    return normalizeCloudServerUrl(configuredUrl || currentOrigin);
  }
  return currentOrigin;
}

function isLocalhostOrigin(): boolean {
  if (typeof window === 'undefined') return false;
  const currentOrigin = (window.location?.origin || '').replace(/\/+$/, '');
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(currentOrigin);
}

export function shouldMirrorToRemoteCloud(configuredUrl?: string): boolean {
  if (typeof window === 'undefined') return false;
  const currentOrigin = (window.location?.origin || '').replace(/\/+$/, '');
  if (isLocalhostOrigin()) return false;
  const remoteOrigin = normalizeCloudServerUrl(configuredUrl);
  return Boolean(configuredUrl && remoteOrigin && remoteOrigin !== currentOrigin);
}

function shouldUseCloudSyncRelay(url: string): boolean {
  if (typeof window === 'undefined' || !window.location?.origin) return true;
  try {
    const target = new URL(url, window.location.origin);
    if (target.hostname === 'localhost' || target.hostname === '127.0.0.1' || target.hostname === '::1') {
      return false;
    }
    return target.origin !== window.location.origin;
  } catch {
    return false;
  }
}

/**
 * Deduplicates clinical record arrays by `id` (keeping the latest entry) so repeated offline
 * queue replays can NEVER create duplicate patients, doctors, tests, reports, or billing entries.
 */
export function deduplicateLabSavePayload(payload: any): any {
  if (!payload || typeof payload !== 'object') return payload;
  const dedupeById = (arr: unknown) => {
    if (!Array.isArray(arr)) return arr;
    const map = new Map<string, any>();
    for (const item of arr) {
      if (item && typeof item === 'object' && typeof (item as any).id === 'string' && (item as any).id.trim()) {
        map.set((item as any).id, item);
      }
    }
    return Array.from(map.values());
  };

  return {
    ...payload,
    ...(Array.isArray(payload.patients) ? { patients: dedupeById(payload.patients) } : {}),
    ...(Array.isArray(payload.doctors) ? { doctors: dedupeById(payload.doctors) } : {}),
    ...(Array.isArray(payload.tests) ? { tests: dedupeById(payload.tests) } : {}),
    ...(Array.isArray(payload.reports) ? { reports: dedupeById(payload.reports) } : {}),
    ...(Array.isArray(payload.financialSessions) ? { financialSessions: dedupeById(payload.financialSessions) } : {}),
  };
}

function readQueueMeta(ownerUserId?: string | null): CloudSyncQueueMeta[] {
  const metaKey = getQueueMetaKey(ownerUserId);
  if (!metaKey || typeof localStorage === 'undefined') {
    throw new Error('Queue metadata storage is unavailable.');
  }
  const raw = localStorage.getItem(metaKey);
  if (!raw) return [];
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error('Queue metadata is invalid and was preserved.');
  }
  const normalizedOwner = String(ownerUserId).trim();
  return parsed.filter((item) => !item?.ownerUserId || item.ownerUserId === normalizedOwner);
}

function writeQueueMeta(items: CloudSyncQueueMeta[], ownerUserId?: string | null): void {
  const metaKey = getQueueMetaKey(ownerUserId);
  if (!metaKey || typeof localStorage === 'undefined') {
    throw new Error('Queue metadata storage is unavailable.');
  }
  if (items.length === 0) {
    localStorage.removeItem(metaKey);
  } else {
    localStorage.setItem(metaKey, JSON.stringify(items));
  }
}

export function getPendingCloudSyncCount(ownerUserId?: string | null): number {
  return readQueueMeta(ownerUserId).length;
}

/**
 * Returns a conservative non-empty signal when queue metadata cannot be read.
 * Use only where callers need a safe pending-queue decision, not an exact count.
 */
export function getPendingCloudSyncCountConservative(ownerUserId?: string | null): number {
  try {
    return getPendingCloudSyncCount(ownerUserId);
  } catch {
    console.error('[Sync] Could not read offline queue metadata; treating the queue as non-empty.');
    return 1;
  }
}

export function getPendingCloudSyncItems(ownerUserId?: string | null): CloudSyncQueueMeta[] {
  return readQueueMeta(ownerUserId);
}

/**
 * Inspects actual IndexedDB entries for a user's pending queue to report accurately
 * how many queued payloads are AES-256-GCM encrypted vs unencrypted.
 */
export async function getOfflineQueueProtectionSummary(
  ownerUserId?: string | null
): Promise<OfflineQueueProtectionSummary> {
  const items = readQueueMeta(ownerUserId);
  if (items.length === 0) {
    return { pendingCount: 0, encryptedCount: 0, unencryptedCount: 0, allEncrypted: true };
  }
  let encryptedCount = 0;
  let unencryptedCount = 0;
  for (const item of items) {
    const payloadKey = getQueueItemPayloadStorageKey(item, ownerUserId);
    if (!payloadKey) continue;
    const stored = await getIndexedDBItemStrict<any>(payloadKey);
    if (isEncryptedOfflineQueueEnvelope(stored)) {
      encryptedCount++;
    } else if (stored !== null) {
      unencryptedCount++;
    }
  }
  return {
    pendingCount: items.length,
    encryptedCount,
    unencryptedCount,
    allEncrypted: encryptedCount === items.length,
  };
}

async function verifyQueuedCloudSyncOperationUnlocked(
  identity: CloudSyncQueueIdentity
): Promise<boolean> {
  const owner = identity.ownerUserId.trim();
  const activeKey = activeOfflineQueueKey;
  if (
    !owner ||
    !identity.key ||
    !identity.operationId ||
    !identity.snapshotFingerprint ||
    !activeKey ||
    activeKey.ownerUserId !== owner
  ) {
    return false;
  }

  const queueItems = readQueueMeta(owner);
  if (queueItems.length === 0) return false;
  for (const queuedItem of queueItems) {
    if (
      (queuedItem.ownerUserId && queuedItem.ownerUserId !== owner) ||
      queuedItem.encrypted !== true ||
      typeof queuedItem.keyId !== 'string' ||
      !queuedItem.keyId
    ) {
      return false;
    }
    const queuedPayloadKey = getQueueItemPayloadStorageKey(queuedItem, owner);
    if (!queuedPayloadKey) return false;
    const queuedPayload = await getIndexedDBItemStrict<EncryptedOfflineQueueEnvelope>(queuedPayloadKey);
    if (
      !isEncryptedOfflineQueueEnvelope(queuedPayload) ||
      queuedPayload.ownerUserId !== owner ||
      queuedPayload.keyId !== queuedItem.keyId
    ) {
      return false;
    }
  }

  const matchingItems = queueItems.filter((item) => item.key === identity.key);
  if (matchingItems.length !== 1) return false;
  const item = matchingItems[0];
  if (
    item.ownerUserId !== owner ||
    item.operationId !== identity.operationId ||
    item.snapshotFingerprint !== identity.snapshotFingerprint ||
    item.type !== 'lab-save' ||
    item.encrypted !== true ||
    item.keyId !== activeKey.keyId ||
    typeof item.endpoint !== 'string' ||
    item.endpoint.length === 0 ||
    (item.targetMode !== 'same-origin' && item.targetMode !== 'remote')
  ) {
    return false;
  }

  const payloadKey = getQueueItemPayloadStorageKey(item, owner);
  if (!payloadKey) return false;
  const stored = await getIndexedDBItemStrict<EncryptedOfflineQueueEnvelope>(payloadKey);
  if (
    !isEncryptedOfflineQueueEnvelope(stored) ||
    stored.ownerUserId !== owner ||
    stored.keyId !== item.keyId
  ) {
    return false;
  }

  const payload = await decryptPayloadWithKey(stored, activeKey, item.key, item.endpoint);
  if (
    !payload ||
    typeof payload !== 'object' ||
    Array.isArray(payload) ||
    payload.__ownerUserId !== owner ||
    payload.__queueOperationId !== identity.operationId ||
    payload.__queueSnapshotFingerprint !== identity.snapshotFingerprint ||
    (typeof payload.userId === 'string' &&
      payload.userId.trim().length > 0 &&
      payload.userId.trim() !== owner)
  ) {
    return false;
  }

  const snapshot = { ...payload };
  delete snapshot.__ownerUserId;
  delete snapshot.__queueOperationId;
  delete snapshot.__queueSnapshotFingerprint;
  return (await fingerprintQueueSnapshot(snapshot)) === identity.snapshotFingerprint;
}

async function sealQueueForLogoutUnderLock(
  owner: string,
  detachedKey: ActiveOfflineQueueKey | null
): Promise<OfflineQueueProtectionSummary> {
  const items = readQueueMeta(owner);
  let metaChanged = false;
  const updatedMeta: CloudSyncQueueMeta[] = [];

  for (const item of items) {
    if (item.ownerUserId && item.ownerUserId !== owner) {
      throw new Error('Offline queue owner mismatch during logout sealing.');
    }
    const payloadKey = getQueueItemPayloadStorageKey(item, owner);
    if (!payloadKey) {
      updatedMeta.push(item);
      continue;
    }
    const stored = await getIndexedDBItemStrict<unknown>(payloadKey);
    if (stored === null) {
      updatedMeta.push(item);
      continue;
    }

    let envelope: EncryptedOfflineQueueEnvelope | null = null;
    if (isEncryptedOfflineQueueEnvelope(stored)) {
      envelope = stored;
    } else if (detachedKey?.ownerUserId === owner) {
      envelope = await encryptPayloadWithKey(stored, detachedKey, item.key, item.endpoint);
      if (envelope) {
        await setIndexedDBItem(payloadKey, envelope);
      }
    }

    if (
      !envelope ||
      !isEncryptedOfflineQueueEnvelope(envelope) ||
      envelope.ownerUserId !== owner ||
      !detachedKey ||
      detachedKey.ownerUserId !== owner ||
      envelope.keyId !== detachedKey.keyId
    ) {
      updatedMeta.push(item);
      continue;
    }

    const payload = await decryptPayloadWithKey(envelope, detachedKey, item.key, item.endpoint);
    if (
      item.operationId &&
      payload &&
      typeof payload === 'object' &&
      payload.__queueOperationId !== undefined &&
      payload.__queueOperationId !== item.operationId
    ) {
      throw new Error('Offline queue operation changed during logout sealing.');
    }
    if (item.snapshotFingerprint) {
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        throw new Error('Offline queue snapshot failed final verification.');
      }
      const snapshot = { ...payload };
      delete snapshot.__ownerUserId;
      delete snapshot.__queueOperationId;
      delete snapshot.__queueSnapshotFingerprint;
      if (
        payload.__ownerUserId !== owner ||
        payload.__queueOperationId !== item.operationId ||
        payload.__queueSnapshotFingerprint !== item.snapshotFingerprint ||
        (await fingerprintQueueSnapshot(snapshot)) !== item.snapshotFingerprint
      ) {
        throw new Error('Offline queue snapshot failed final verification.');
      }
    }

    const updatedItem = {
      ...item,
      ownerUserId: owner,
      encrypted: true,
      keyId: envelope.keyId,
    };
    if (item.ownerUserId !== owner || !item.encrypted || item.keyId !== envelope.keyId) {
      metaChanged = true;
    }
    updatedMeta.push(updatedItem);
  }

  if (metaChanged) writeQueueMeta(updatedMeta, owner);

  const finalMeta = readQueueMeta(owner);
  const originalIdentities = new Set(items.map((item) => `${item.key}\u0000${item.operationId}`));
  if (
    finalMeta.length !== items.length ||
    finalMeta.some((item) => !originalIdentities.has(`${item.key}\u0000${item.operationId}`))
  ) {
    throw new Error('Offline queue changed during logout sealing.');
  }

  let verifiedEncryptedCount = 0;
  let verifiedUnencryptedCount = 0;
  for (const item of finalMeta) {
    const payloadKey = getQueueItemPayloadStorageKey(item, owner);
    if (!payloadKey) {
      verifiedUnencryptedCount++;
      continue;
    }
    const stored = await getIndexedDBItemStrict<unknown>(payloadKey);
    if (!isEncryptedOfflineQueueEnvelope(stored)) {
      verifiedUnencryptedCount++;
      continue;
    }
    if (
      stored.ownerUserId !== owner ||
      item.ownerUserId !== owner ||
      item.encrypted !== true ||
      item.keyId !== stored.keyId ||
      !detachedKey ||
      stored.keyId !== detachedKey.keyId
    ) {
      throw new Error('Offline queue encryption metadata failed final verification.');
    }
    await decryptPayloadWithKey(stored, detachedKey, item.key, item.endpoint);
    verifiedEncryptedCount++;
  }

  return {
    pendingCount: finalMeta.length,
    encryptedCount: verifiedEncryptedCount,
    unencryptedCount: verifiedUnencryptedCount,
    allEncrypted: verifiedEncryptedCount === finalMeta.length && verifiedUnencryptedCount === 0,
  };
}

export async function verifyQueuedCloudSyncOperation(
  identity: CloudSyncQueueIdentity
): Promise<boolean> {
  if (!hasCrossTabQueueLock()) return false;
  try {
    return await withQueueOwnerLock(identity.ownerUserId, () =>
      verifyQueuedCloudSyncOperationUnlocked(identity)
    );
  } catch {
    return false;
  }
}

export async function verifyQueuedCloudSyncOperationAndFinalize(
  identity: CloudSyncQueueIdentity,
  finalizeIfActive: (queueSealed: boolean) => Promise<boolean>,
  isActive: () => boolean
): Promise<boolean> {
  if (!hasCrossTabQueueLock()) return false;
  try {
    return await withQueueOwnerLock(identity.ownerUserId, async () => {
      const detachedKey = activeOfflineQueueKey;
      if (
        !isActive() ||
        !(await verifyQueuedCloudSyncOperationUnlocked(identity)) ||
        !isActive()
      ) {
        return false;
      }
      const summary = await sealQueueForLogoutUnderLock(identity.ownerUserId, detachedKey);
      if (!summary.allEncrypted || !isActive()) return false;
      if (activeOfflineQueueKey === detachedKey) activeOfflineQueueKey = null;
      try {
        const finalized = await finalizeIfActive(true);
        if (!finalized && activeOfflineQueueKey === null) {
          activeOfflineQueueKey = detachedKey;
        }
        return finalized;
      } catch (error) {
        if (activeOfflineQueueKey === null) activeOfflineQueueKey = detachedKey;
        throw error;
      }
    });
  } catch {
    return false;
  }
}

/**
 * Atomically detaches and wipes the global in-memory encryption key synchronously on logout,
 * then seals any unencrypted pending items for `ownerUserId` with AES-256-GCM using the
 * detached local key reference (if it belonged to `ownerUserId`) before returning.
 * NEVER discards or reassigns pending items.
 */
export function sealAndClearOfflineQueueKeyForLogout(
  ownerUserId?: string | null
): Promise<OfflineQueueProtectionSummary> {
  // Synchronously wipe the global key reference first so no subsequent code or next user can access it
  const detachedKey = activeOfflineQueueKey;
  activeOfflineQueueKey = null;

  const trimmedOwner = typeof ownerUserId === 'string' ? ownerUserId.trim() : '';
  if (!trimmedOwner) {
    return Promise.resolve({ pendingCount: 0, encryptedCount: 0, unencryptedCount: 0, allEncrypted: true });
  }

  return withQueueOwnerLock(trimmedOwner, () =>
    sealQueueForLogoutUnderLock(trimmedOwner, detachedKey)
  ).catch((error) => {
    if (
      detachedKey?.ownerUserId === trimmedOwner &&
      activeOfflineQueueKey === null
    ) {
      activeOfflineQueueKey = detachedKey;
    }
    throw error;
  });
}

export async function sealAndFinalizeOfflineQueueForLogout(
  ownerUserId: string,
  finalize: () => void | Promise<void>
): Promise<OfflineQueueProtectionSummary> {
  const owner = ownerUserId.trim();
  if (!owner) {
    throw new Error('Cannot finalize logout queue preservation without an owner ID.');
  }
  const detachedKey = activeOfflineQueueKey;
  activeOfflineQueueKey = null;
  return withQueueOwnerLock(
    owner,
    async () => {
      const summary = await sealQueueForLogoutUnderLock(owner, detachedKey);
      if (!summary.allEncrypted) {
        throw new Error('Pending offline queue data could not be verified as durably encrypted.');
      }
      await finalize();
      return summary;
    }
  ).catch((error) => {
    if (detachedKey?.ownerUserId === owner && activeOfflineQueueKey === null) {
      activeOfflineQueueKey = detachedKey;
    }
    throw error;
  });
}

/**
 * Removes a single resolved conflict/synced task from both metadata and IndexedDB.
 * Called ONLY after HTTP 200 OK confirms persistence (never prematurely on 409!).
 */
export async function completeCloudSyncTask(
  key: string,
  ownerUserId?: string | null,
  expectedOperationId?: string
): Promise<number> {
  const owner = typeof ownerUserId === 'string' ? ownerUserId.trim() : '';
  if (!owner) throw new Error('Cannot complete an offline queue task without its owner identity.');
  if (!expectedOperationId?.trim()) {
    throw new Error('Cannot complete an offline queue task without its operation identity.');
  }
  const safeKey = key.replace(/[^a-zA-Z0-9:_-]/g, '_');
  return withQueueOwnerLock(owner, async () => {
    const current = readQueueMeta(owner);
    const completed = current.filter(
      (item) =>
        item.key === safeKey &&
        item.operationId === expectedOperationId
    );
    if (completed.length === 0) return current.length;
    const completedIdentities = new Set(completed.map((item) => `${item.key}\u0000${item.operationId}`));
    const next = current.filter((item) => !completedIdentities.has(`${item.key}\u0000${item.operationId}`));
    writeQueueMeta(next, owner);
    if (completed.length > 0) {
      for (const item of completed) {
        const payloadKey = getQueueItemPayloadStorageKey(item, owner);
        if (payloadKey) await removeIndexedDBItem(payloadKey);
      }
    }
    return next.length;
  });
}

/**
 * Clears all queued offline tasks ONLY for a specific authenticated Express user.
 * Never deletes other users' queues or pre-existing unscoped legacy queue keys.
 */
export async function clearCloudSyncQueueForUser(
  ownerUserId?: string | null,
  options: { onlyIfEmpty?: boolean } = {}
): Promise<void> {
  const owner = typeof ownerUserId === 'string' ? ownerUserId.trim() : '';
  if (!owner) return;
  await withQueueOwnerLock(owner, async () => {
    const items = readQueueMeta(owner);
    if (options.onlyIfEmpty && items.length > 0) return;
    writeQueueMeta([], owner);
    for (const item of items) {
      const payloadKey = getQueueItemPayloadStorageKey(item, owner);
      if (payloadKey) {
        await removeIndexedDBItem(payloadKey).catch(() => {});
      }
    }
  });
}

/**
 * Fail-closed offline clinical queue writer.
 * Requires a valid authenticated Express user ID AND an active in-memory AES-256-GCM key
 * bound to that exact owner. NEVER writes plaintext clinical payloads to IndexedDB or
 * localStorage, and NEVER overwrites or deletes existing encrypted pending queues on failure.
 */
export async function enqueueCloudSyncTaskDetailed(
  key: string,
  type: CloudSyncTaskType,
  endpoint: string,
  payload: unknown,
  targetMode: 'same-origin' | 'remote' = 'remote',
  ownerUserId?: string | null
): Promise<CloudSyncEnqueueResult> {
  const rawOwner =
    (typeof ownerUserId === 'string' && ownerUserId.trim()) ||
    (payload && typeof payload === 'object' && typeof (payload as any).userId === 'string' && (payload as any).userId.trim()) ||
    '';
  if (!rawOwner) {
    return {
      queued: false,
      pendingCount: 0,
      blockedReason: 'missing-identity',
      error: 'Cannot queue offline changes without an authenticated account identity.',
    };
  }
  if (
    targetMode === 'remote' &&
    CLOUD_SYNC_POLICY.mode === 'staging' &&
    CLOUD_SYNC_POLICY.approvedStagingOrigins.length === 0
  ) {
    return {
      queued: false,
      pendingCount: getPendingCloudSyncCountConservative(rawOwner),
      blockedReason: 'remote-sync-disabled',
    };
  }
  const resolvedOwner = rawOwner;
  if (!hasCrossTabQueueLock()) {
    return {
      queued: false,
      pendingCount: 0,
      blockedReason: 'lock-unavailable',
      error: 'Offline queue changes are paused because cross-tab locking is unavailable. Existing queued data was retained.',
    };
  }

  return withQueueOwnerLock(resolvedOwner, async () => {
  const safeKey = key.replace(/[^a-zA-Z0-9:_-]/g, '_');
  if (!getPayloadStorageKey(safeKey, resolvedOwner)) {
    return {
      queued: false,
      pendingCount: 0,
      blockedReason: 'missing-identity',
      error: 'Invalid account identity for offline sync queue.',
    };
  }

  let existingQueue: CloudSyncQueueMeta[];
  try {
    existingQueue = readQueueMeta(resolvedOwner);
  } catch (err: any) {
    return {
      queued: false,
      pendingCount: 0,
      blockedReason: 'storage-failed',
      error: err?.message || 'Could not read offline queue metadata.',
    };
  }

  // Fail closed when the per-user in-memory AES-256-GCM key or Web Crypto is unavailable.
  // Existing encrypted pending entries in IndexedDB & localStorage remain completely untouched.
  if (
    !activeOfflineQueueKey ||
    activeOfflineQueueKey.ownerUserId !== resolvedOwner ||
    !getWebCrypto()?.subtle
  ) {
    return {
      queued: false,
      pendingCount: existingQueue.length,
      blockedReason: 'encryption-key-unavailable',
      error:
        'Offline encryption key is unavailable. Reconnect and sign in online to restore session encryption before saving new offline edits. Existing encrypted pending edits remain safely preserved.',
    };
  }

  const operationId = `op_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const payloadKey = getPayloadStorageKey(safeKey, resolvedOwner, operationId);
  if (!payloadKey) {
    return {
      queued: false,
      pendingCount: existingQueue.length,
      blockedReason: 'missing-identity',
      error: 'Invalid account identity for offline sync queue.',
    };
  }
  const sanitizedPayload = type === 'lab-save' ? deduplicateLabSavePayload(payload) : payload;
  const snapshotPayload =
    sanitizedPayload && typeof sanitizedPayload === 'object'
      ? { ...sanitizedPayload }
      : { value: sanitizedPayload };
  let snapshotFingerprint = '';
  try {
    snapshotFingerprint = await fingerprintQueueSnapshot(snapshotPayload);
  } catch (err: any) {
    return {
      queued: false,
      pendingCount: existingQueue.length,
      blockedReason: 'encryption-failed',
      error: err?.message || 'Could not verify the offline queue snapshot.',
    };
  }
  const wrappedPayload = {
    ...snapshotPayload,
    __queueOperationId: operationId,
    __ownerUserId: resolvedOwner,
    __queueSnapshotFingerprint: snapshotFingerprint,
  };

  let encryptedEnvelope: EncryptedOfflineQueueEnvelope | null = null;
  try {
    encryptedEnvelope = await encryptPayloadWithKey(
      wrappedPayload,
      activeOfflineQueueKey,
      safeKey,
      endpoint
    );
  } catch {
    encryptedEnvelope = null;
  }

  if (!isEncryptedOfflineQueueEnvelope(encryptedEnvelope)) {
    return {
      queued: false,
      pendingCount: existingQueue.length,
      blockedReason: 'encryption-failed',
      error:
        'Could not encrypt offline edit. Reconnect and sign in online before retrying. Existing encrypted pending edits remain safely preserved.',
    };
  }

  try {
    await setIndexedDBItem(payloadKey, encryptedEnvelope);
  } catch (err: any) {
    return {
      queued: false,
      pendingCount: existingQueue.length,
      blockedReason: 'storage-failed',
      error: err?.message || 'Could not persist the encrypted offline payload.',
    };
  }

  // Keep the previous payload intact until its replacement metadata is durably stored.
  const queue = existingQueue.filter((item) => item.key !== safeKey);
  const queueItem: CloudSyncQueueMeta = {
    key: safeKey,
    ownerUserId: resolvedOwner,
    operationId,
    snapshotFingerprint,
    type,
    endpoint,
    targetMode,
    createdAt: new Date().toISOString(),
    retryCount: 0,
    encrypted: true,
    keyId: encryptedEnvelope.keyId,
    payloadStorageKey: payloadKey,
  };
  queue.push(queueItem);
  try {
    writeQueueMeta(queue, resolvedOwner);
  } catch (err: any) {
    return {
      queued: false,
      pendingCount: existingQueue.length,
      blockedReason: 'storage-failed',
      error: err?.message || 'Could not persist offline queue metadata.',
    };
  }

  for (const previousItem of existingQueue) {
    if (previousItem.key !== safeKey) continue;
    const previousPayloadKey = getQueueItemPayloadStorageKey(previousItem, resolvedOwner);
    if (previousPayloadKey && previousPayloadKey !== payloadKey) {
      await removeIndexedDBItem(previousPayloadKey);
    }
  }
  return {
    queued: true,
    pendingCount: queue.length,
    queueIdentity: {
      ownerUserId: resolvedOwner,
      key: safeKey,
      operationId,
      snapshotFingerprint,
    },
  };
  });
}

export async function enqueueCloudSyncTask(
  key: string,
  type: CloudSyncTaskType,
  endpoint: string,
  payload: unknown,
  targetMode: 'same-origin' | 'remote' = 'remote',
  ownerUserId?: string | null
): Promise<number> {
  const res = await enqueueCloudSyncTaskDetailed(key, type, endpoint, payload, targetMode, ownerUserId);
  return res.pendingCount;
}

const activeFlushByScope = new Map<string, Promise<CloudSyncFlushResult>>();

export async function flushCloudSyncQueue(
  configuredUrl?: string,
  activeUserId?: string | null
): Promise<CloudSyncFlushResult> {
  const trimmedActiveUserId = typeof activeUserId === 'string' ? activeUserId.trim() : '';
  const scopeKey = encodeScopeId(trimmedActiveUserId);
  if (!scopeKey || !trimmedActiveUserId) {
    return {
      flushed: 0,
      remaining: 0,
      allSynced: true,
      conflicts: [],
      replayedLabSave: false,
      undecryptableCount: 0,
      blockedReason: 'missing-identity',
    };
  }
  if (!hasCrossTabQueueLock()) {
    return {
      flushed: 0,
      remaining: getPendingCloudSyncCountConservative(trimmedActiveUserId),
      allSynced: false,
      conflicts: [],
      replayedLabSave: false,
      undecryptableCount: 0,
      blockedReason: 'lock-unavailable',
      error: 'Offline queue replay is paused because cross-tab locking is unavailable. Queued data was retained.',
    };
  }
  const existingFlush = activeFlushByScope.get(scopeKey);
  if (existingFlush) return existingFlush;

  const flushPromise = withQueueOwnerLock(trimmedActiveUserId, async (): Promise<CloudSyncFlushResult> => {
    let queue: CloudSyncQueueMeta[];
    try {
      queue = readQueueMeta(trimmedActiveUserId);
    } catch (err: any) {
      return {
        flushed: 0,
        remaining: 1,
        allSynced: false,
        conflicts: [],
        replayedLabSave: false,
        undecryptableCount: 0,
        blockedReason: 'storage-failed',
        error: err?.message || 'Could not read offline queue metadata.',
      };
    }
    if (queue.length === 0) {
      return {
        flushed: 0,
        remaining: 0,
        allSynced: true,
        conflicts: [],
        replayedLabSave: false,
        undecryptableCount: 0,
      };
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return {
        flushed: 0,
        remaining: queue.length,
        allSynced: false,
        conflicts: [],
        replayedLabSave: false,
        undecryptableCount: 0,
      };
    }

    // Strict authentication & Express user-identity gate:
    // NEVER replay any queue without an active lab-user Bearer token, and NEVER replay
    // User A's queue when User B (or Super Admin) is authenticated.
    if (!getAuthToken() || getStoredPrincipalType() === 'super_admin') {
      return {
        flushed: 0,
        remaining: queue.length,
        allSynced: false,
        conflicts: [],
        replayedLabSave: false,
        undecryptableCount: 0,
        blockedReason: 'unauthenticated',
      };
    }

    const storedExpressUserId = getAuthenticatedExpressUserId();
    if (storedExpressUserId && storedExpressUserId !== trimmedActiveUserId) {
      return {
        flushed: 0,
        remaining: queue.length,
        allSynced: false,
        conflicts: [],
        replayedLabSave: false,
        undecryptableCount: 0,
        blockedReason: 'identity-mismatch',
      };
    }

    const remoteBase = normalizeCloudServerUrl(configuredUrl);
    const isLocalhost = isLocalhostOrigin();
    const remaining: CloudSyncQueueMeta[] = [];
    const conflicts: CloudSyncConflictItem[] = [];
    const deliveredPayloadKeys: string[] = [];
    let latestVersion: number | undefined;
    let replayedLabSave = false;
    let undecryptableCount = 0;
    let blockedReason: CloudSyncFlushBlockedReason | undefined;
    let flushError: string | undefined;

    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];

      // Strict tenant isolation: never replay another user's queued mutation
      if (item.ownerUserId && item.ownerUserId !== trimmedActiveUserId) {
        remaining.push(item);
        continue;
      }

      if (isLocalhost && item.targetMode === 'remote') {
        remaining.push(item);
        continue;
      }
      if (
        item.targetMode === 'remote' &&
        CLOUD_SYNC_POLICY.mode === 'staging' &&
        !remoteBase
      ) {
        blockedReason = blockedReason || 'remote-sync-disabled';
        remaining.push(item);
        continue;
      }

      const targetUrl =
        item.targetMode === 'same-origin'
          ? item.endpoint
          : `${remoteBase}${item.endpoint}`;

      try {
        const payloadKey = getQueueItemPayloadStorageKey(item, trimmedActiveUserId);
        if (!payloadKey) {
          blockedReason = blockedReason || 'storage-failed';
          flushError = 'Offline queue payload reference is invalid; the queue was preserved.';
          remaining.push(...queue.slice(i));
          break;
        }

        let storedRecord: any;
        try {
          storedRecord = await getIndexedDBItemStrict<any>(payloadKey);
        } catch (err: any) {
          blockedReason = blockedReason || 'storage-failed';
          flushError = err?.message || 'Could not read the encrypted offline queue payload.';
          remaining.push(...queue.slice(i));
          break;
        }
        if (storedRecord === null) {
          blockedReason = blockedReason || 'payload-missing';
          flushError = 'Offline queue payload is missing; queue metadata was preserved.';
          remaining.push(...queue.slice(i));
          break;
        }

        if (!isEncryptedOfflineQueueEnvelope(storedRecord)) {
          // Strict fail-closed replay: refuse unencrypted records without deleting or transmitting them
          undecryptableCount++;
          blockedReason = blockedReason || 'decryption-failed';
          remaining.push({
            ...item,
            retryCount: (item.retryCount || 0) + 1,
            lastAttemptAt: new Date().toISOString(),
            lastError: 'Unencrypted offline queue record rejected; preserved without replay.',
          });
          continue;
        }

        if (storedRecord.ownerUserId !== trimmedActiveUserId) {
          undecryptableCount++;
          blockedReason = blockedReason || 'identity-mismatch';
          remaining.push({
            ...item,
            lastAttemptAt: new Date().toISOString(),
            lastError: 'Encrypted offline payload owner mismatch; preserved without replay.',
          });
          continue;
        }

        if (!hasOfflineQueueEncryptionKey(trimmedActiveUserId)) {
          const keyBase = item.targetMode === 'same-origin' ? undefined : remoteBase;
          await ensureOfflineQueueKeyFromServer(keyBase, trimmedActiveUserId);
        }

        if (!activeOfflineQueueKey || activeOfflineQueueKey.ownerUserId !== trimmedActiveUserId) {
          undecryptableCount++;
          blockedReason = blockedReason || 'decryption-failed';
          remaining.push({
            ...item,
            retryCount: (item.retryCount || 0) + 1,
            lastAttemptAt: new Date().toISOString(),
            lastError: 'Offline queue encryption key unavailable for this account; preserved safely.',
          });
          continue;
        }

        let rawPayload: any;
        try {
          rawPayload = await decryptPayloadWithKey(
            storedRecord,
            activeOfflineQueueKey,
            item.key,
            item.endpoint
          );
        } catch {
          undecryptableCount++;
          blockedReason = blockedReason || 'decryption-failed';
          remaining.push({
            ...item,
            retryCount: (item.retryCount || 0) + 1,
            lastAttemptAt: new Date().toISOString(),
            lastError: 'Encrypted offline payload could not be decrypted with the active session key; preserved safely.',
          });
          continue;
        }

        // Verify payload-level owner match before sending (NEVER replay User A's payload under User B's token)
        if (rawPayload.__ownerUserId && rawPayload.__ownerUserId !== trimmedActiveUserId) {
          blockedReason = blockedReason || 'identity-mismatch';
          remaining.push(item);
          continue;
        }
        if (
          typeof rawPayload.userId === 'string' &&
          rawPayload.userId.trim() &&
          rawPayload.userId.trim() !== trimmedActiveUserId
        ) {
          blockedReason = blockedReason || 'identity-mismatch';
          remaining.push(item);
          continue;
        }

        if (item.snapshotFingerprint) {
          const snapshot = { ...rawPayload };
          delete snapshot.__ownerUserId;
          delete snapshot.__queueOperationId;
          delete snapshot.__queueSnapshotFingerprint;
          const actualFingerprint = await fingerprintQueueSnapshot(snapshot);
          if (
            rawPayload.__queueOperationId !== item.operationId ||
            rawPayload.__queueSnapshotFingerprint !== item.snapshotFingerprint ||
            actualFingerprint !== item.snapshotFingerprint
          ) {
            undecryptableCount++;
            blockedReason = blockedReason || 'decryption-failed';
            remaining.push({
              ...item,
              lastAttemptAt: new Date().toISOString(),
              lastError: 'Encrypted offline snapshot identity did not match its queue metadata; preserved safely.',
            });
            continue;
          }
        }

        const {
          __ownerUserId: _ignoredOwner,
          __queueOperationId: _ignoredOp,
          __queueSnapshotFingerprint: _ignoredFingerprint,
          ...strippedPayload
        } = rawPayload;
        const cleanPayload =
          item.type === 'lab-save' ? deduplicateLabSavePayload(strippedPayload) : strippedPayload;

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);
        const isRemoteTarget = item.targetMode === 'remote';
        const useRelay = isRemoteTarget && shouldUseCloudSyncRelay(targetUrl);
        const requestHeaders = getAuthHeaders({
          'Content-Type': 'application/json',
          'X-Idempotency-Key': item.operationId,
        }, false);
        if (useRelay) {
          requestHeaders.set('X-Cloud-Target-URL', targetUrl);
        }
        const requestUrl = useRelay ? '/api/cloud-sync/relay' : targetUrl;
        const res = await fetchCloudSyncTarget(targetUrl, requestUrl, {
          method: 'POST',
          headers: requestHeaders,
          body: JSON.stringify(cleanPayload),
          credentials: 'same-origin',
          signal: controller.signal,
        }, CLOUD_SYNC_POLICY);
        clearTimeout(timeout);
        if (!res) {
          blockedReason = blockedReason || 'remote-sync-disabled';
          remaining.push(item);
          continue;
        }

        if (res.status === 409) {
          // CRITICAL DATA SAFETY: NEVER delete the IndexedDB payload on HTTP 409!
          // Keep it safely queued (still encrypted in IndexedDB) and pass BOTH localPayload
          // and serverData to the caller for deterministic 3-way merge & re-save.
          // Caller calls completeCloudSyncTask() only after HTTP 200.
          const conflictJson = await res.json().catch(() => ({}));
          conflicts.push({
            key: item.key,
            ownerUserId: item.ownerUserId || trimmedActiveUserId,
            operationId: item.operationId,
            localPayload: cleanPayload,
            serverData: conflictJson?.serverData,
            currentVersion: conflictJson?.currentVersion,
            emptyOverwriteBlocked: Boolean(conflictJson?.emptyOverwriteBlocked),
            error: conflictJson?.error || 'Version conflict during offline replay.',
          });
          remaining.push({
            ...item,
            retryCount: (item.retryCount || 0) + 1,
            lastAttemptAt: new Date().toISOString(),
            lastError: conflictJson?.error || 'HTTP 409 conflict pending 3-way merge',
          });
          continue;
        }

        if (res.status === 401 || res.status === 403) {
          blockedReason = blockedReason || 'auth-rejected';
          remaining.push({
            ...item,
            retryCount: (item.retryCount || 0) + 1,
            lastAttemptAt: new Date().toISOString(),
            lastError: `Auth HTTP ${res.status}`,
          });
          remaining.push(...queue.slice(i + 1));
          break;
        }

        if (!res.ok) {
          remaining.push({
            ...item,
            retryCount: (item.retryCount || 0) + 1,
            lastAttemptAt: new Date().toISOString(),
            lastError: `HTTP ${res.status}`,
          });
          remaining.push(...queue.slice(i + 1));
          break;
        }

        const okJson = await res.json().catch(() => ({}));
        if (typeof okJson?.version === 'number') {
          latestVersion = okJson.version;
        }
        if (item.type === 'lab-save') {
          replayedLabSave = true;
        }

        deliveredPayloadKeys.push(payloadKey);
      } catch (err: any) {
        remaining.push({
          ...item,
          retryCount: (item.retryCount || 0) + 1,
          lastAttemptAt: new Date().toISOString(),
          lastError: err?.message || 'Network unavailable',
        });
        remaining.push(...queue.slice(i + 1));
        break;
      }
    }

    const queueMetadataChanged =
      remaining.length !== queue.length || remaining.some((item, index) => item !== queue[index]);
    if (queueMetadataChanged) {
      try {
        writeQueueMeta(remaining, trimmedActiveUserId);
      } catch (err: any) {
        return {
          flushed: 0,
          remaining: queue.length,
          allSynced: false,
          conflicts,
          replayedLabSave: false,
          undecryptableCount,
          blockedReason: 'storage-failed',
          error: err?.message || 'Could not persist offline queue metadata; queued payloads were retained.',
        };
      }
    }

    for (const payloadKey of deliveredPayloadKeys) {
      await removeIndexedDBItem(payloadKey);
    }
    return {
      flushed: deliveredPayloadKeys.length,
      remaining: remaining.length,
      allSynced: remaining.length === 0,
      conflicts,
      latestVersion,
      replayedLabSave,
      undecryptableCount,
      ...(blockedReason ? { blockedReason } : {}),
      ...(flushError ? { error: flushError } : {}),
    };
  }).finally(() => {
    activeFlushByScope.delete(scopeKey);
  });

  activeFlushByScope.set(scopeKey, flushPromise);
  return flushPromise;
}

/**
 * Enqueues a same-origin API mutation (such as /api/lab/save) when offline or unreachable,
 * returning full fail-closed enqueue status so callers can block unsafe unencrypted offline writes.
 */
export async function enqueueSameOriginOfflineSaveDetailed(
  key: string,
  type: CloudSyncTaskType,
  endpoint: string,
  payload: unknown,
  ownerUserId?: string | null
): Promise<CloudSyncEnqueueResult> {
  return enqueueCloudSyncTaskDetailed(`same-origin:${key}`, type, endpoint, payload, 'same-origin', ownerUserId);
}

/**
 * Enqueues a same-origin API mutation (such as /api/lab/save) when offline or unreachable.
 */
export async function enqueueSameOriginOfflineSave(
  key: string,
  type: CloudSyncTaskType,
  endpoint: string,
  payload: unknown,
  ownerUserId?: string | null
): Promise<number> {
  const res = await enqueueSameOriginOfflineSaveDetailed(key, type, endpoint, payload, ownerUserId);
  return res.pendingCount;
}

/**
 * Sends a request to the remote cloud server if mirror sync is active; queues it encrypted for retry when offline.
 * Fails closed without writing plaintext if the per-user offline encryption key is unavailable.
 */
export async function syncPayloadWithRemoteCloud(
  configuredUrl: string | undefined,
  autoSyncEnabled: boolean | undefined,
  key: string,
  type: CloudSyncTaskType,
  endpoint: string,
  payload: unknown,
  ownerUserId?: string | null
): Promise<{
  synced: boolean;
  queued: boolean;
  pendingCount: number;
  queueIdentity?: CloudSyncQueueIdentity;
  blockedReason?: CloudSyncEnqueueBlockedReason;
  error?: string;
}> {
  const trimmedOwner = typeof ownerUserId === 'string' ? ownerUserId.trim() : '';
  if (!trimmedOwner) {
    return { synced: false, queued: false, pendingCount: 0, blockedReason: 'missing-identity' };
  }

  if (autoSyncEnabled === false) {
    return { synced: true, queued: false, pendingCount: getPendingCloudSyncCountConservative(trimmedOwner) };
  }

  const remoteBase = normalizeCloudServerUrl(configuredUrl);
  if (CLOUD_SYNC_POLICY.mode === 'staging' && !remoteBase) {
    return {
      synced: false,
      queued: false,
      pendingCount: getPendingCloudSyncCountConservative(trimmedOwner),
      blockedReason: 'remote-sync-disabled',
    };
  }
  if (!shouldMirrorToRemoteCloud(configuredUrl)) {
    return { synced: true, queued: false, pendingCount: getPendingCloudSyncCountConservative(trimmedOwner) };
  }
  const targetUrl = `${remoteBase}${endpoint}`;
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

  if (!isOffline) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      const useRelay = shouldUseCloudSyncRelay(targetUrl);
      const requestUrl = useRelay ? '/api/cloud-sync/relay' : targetUrl;
      const res = await fetchCloudSyncTarget(targetUrl, requestUrl, {
        method: 'POST',
        headers: useRelay
          ? getCloudSyncRelayHeaders(targetUrl, { 'Content-Type': 'application/json' })
          : getAuthHeaders({ 'Content-Type': 'application/json' }, false),
        body: JSON.stringify(type === 'lab-save' ? deduplicateLabSavePayload(payload) : payload),
        credentials: 'same-origin',
        signal: controller.signal,
      }, CLOUD_SYNC_POLICY);
      clearTimeout(timeout);

      if (!res) {
        return {
          synced: false,
          queued: false,
          pendingCount: getPendingCloudSyncCountConservative(trimmedOwner),
          blockedReason: 'remote-sync-disabled',
        };
      }
      if (res.ok) {
        return { synced: true, queued: false, pendingCount: getPendingCloudSyncCountConservative(trimmedOwner) };
      }
    } catch {}
  }

  const enqueueRes = await enqueueCloudSyncTaskDetailed(key, type, endpoint, payload, 'remote', trimmedOwner);
  return {
    synced: false,
    queued: enqueueRes.queued,
    pendingCount: enqueueRes.pendingCount,
    ...(enqueueRes.queueIdentity ? { queueIdentity: enqueueRes.queueIdentity } : {}),
    ...(enqueueRes.blockedReason ? { blockedReason: enqueueRes.blockedReason } : {}),
    ...(enqueueRes.error ? { error: enqueueRes.error } : {}),
  };
}
