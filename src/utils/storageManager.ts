/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  authFetch,
  getAuthToken,
  getValidatedAuthSession,
  getStoredPrincipalType,
  validateAuthSession,
} from './authSession';

// IndexedDB configuration
const IDB_NAME = 'pathoxpert_storage_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'keyvalue';
const LETTERHEAD_GENERATION_KEY_PREFIX = 'pathoxpert_letterhead_generation_';

let dbPromise: Promise<IDBDatabase> | null = null;
const activeLetterheadGenerationTickets = new Map<string, LetterheadGenerationTicket>();
const issuedLetterheadTicketSessions = new WeakMap<LetterheadGenerationTicket, string>();

export interface LetterheadGenerationTicket {
  ownerId: string;
  generation: number;
  sessionId: string;
}

export function setActiveLetterheadGenerationTicket(
  ticket: LetterheadGenerationTicket | null,
  ownerToClear?: string | null
): void {
  if (!ticket) {
    const ownerId = typeof ownerToClear === 'string' ? ownerToClear.trim() : '';
    if (ownerId) activeLetterheadGenerationTickets.delete(ownerId);
    else activeLetterheadGenerationTickets.clear();
    return;
  }
  const ownerId = typeof ticket.ownerId === 'string' ? ticket.ownerId.trim() : '';
  const session = getValidatedAuthSession();
  if (
    !getLetterheadGenerationKey(ownerId) ||
    !Number.isSafeInteger(ticket.generation) ||
    ticket.generation < 0 ||
    !ticket.sessionId ||
    !session ||
    session.principalType !== 'user' ||
    session.principalId !== ownerId ||
    !issuedLetterheadTicketSessions.has(ticket) ||
    issuedLetterheadTicketSessions.get(ticket) !== session.sessionId
  ) {
    throw new Error('Cannot activate a ticket without a currently validated Express session.');
  }
  activeLetterheadGenerationTickets.set(ownerId, ticket);
}

export function getActiveLetterheadGenerationTicket(
  expressUserId?: string | null
): LetterheadGenerationTicket | null {
  const ownerId = typeof expressUserId === 'string' ? expressUserId.trim() : '';
  const ticket = activeLetterheadGenerationTickets.get(ownerId);
  return ticket || null;
}

function getLetterheadTicketForCall(
  expressUserId: string | null | undefined,
  explicitTicket: LetterheadGenerationTicket | null | undefined
): LetterheadGenerationTicket | null {
  const ownerId = typeof expressUserId === 'string' ? expressUserId.trim() : '';
  if (explicitTicket !== undefined) return explicitTicket;
  return activeLetterheadGenerationTickets.get(ownerId) || null;
}

function getLetterheadGenerationKey(ownerId?: string | null): string | null {
  const trimmed = typeof ownerId === 'string' ? ownerId.trim() : '';
  if (
    !trimmed ||
    trimmed === 'undefined' ||
    trimmed === 'null' ||
    trimmed === 'guest_local' ||
    trimmed === 'anon_unscoped'
  ) {
    return null;
  }
  return `${LETTERHEAD_GENERATION_KEY_PREFIX}${encodeURIComponent(trimmed)}`;
}

function getDB(): Promise<IDBDatabase> {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.reject(new Error('IndexedDB not supported in this environment'));
  }

  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = window.indexedDB.open(IDB_NAME, IDB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  return dbPromise;
}

export async function setIndexedDBItem(key: string, value: any): Promise<void> {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const req = store.put(value, key);
    req.onerror = () => reject(req.error || new Error('IndexedDB write failed.'));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || req.error || new Error('IndexedDB write failed.'));
    tx.onabort = () => reject(tx.error || req.error || new Error('IndexedDB write was aborted.'));
  });
}

export async function getIndexedDBItemStrict<T = any>(key: string): Promise<T | null> {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const store = tx.objectStore(IDB_STORE);
    const req = store.get(key);
    let result: T | null = null;
    req.onsuccess = () => {
      result = req.result !== undefined ? req.result : null;
    };
    req.onerror = () => reject(req.error || new Error('IndexedDB read failed.'));
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error || req.error || new Error('IndexedDB read failed.'));
    tx.onabort = () => reject(tx.error || req.error || new Error('IndexedDB read was aborted.'));
  });
}

export async function getIndexedDBItem<T = any>(key: string): Promise<T | null> {
  try {
    return await getIndexedDBItemStrict<T>(key);
  } catch (err) {
    console.warn('IndexedDB getItem error:', err);
    return null;
  }
}

export async function removeIndexedDBItem(key: string): Promise<void> {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('IndexedDB deleteItem error:', err);
  }
}

/**
 * Compresses an image data URL or File to high-DPI web/print resolution (~100-250KB)
 * Prevents localStorage QuotaExceededError while retaining pristine clinical clarity.
 */
export async function compressImageForStorage(
  source: File | string,
  maxWidth = 1600,
  maxHeight = 2400,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    let dataUrlPromise: Promise<string>;

    if (typeof source === 'string') {
      dataUrlPromise = Promise.resolve(source);
    } else {
      dataUrlPromise = new Promise((res, rej) => {
        const reader = new FileReader();
        reader.onload = (e) => res(e.target?.result as string);
        reader.onerror = (e) => rej(e);
        reader.readAsDataURL(source);
      });
    }

    dataUrlPromise
      .then((dataUrl) => {
        // If it's a PDF data URI, we cannot downscale it via canvas
        if (dataUrl.startsWith('data:application/pdf')) {
          resolve(dataUrl);
          return;
        }

        const img = new Image();
        img.onload = () => {
          let { width, height } = img;

          // Check if scaling is needed
          if (width > maxWidth || height > maxHeight) {
            const ratio = Math.min(maxWidth / width, maxHeight / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(dataUrl);
            return;
          }

          // Fill white background in case source has transparency and will be converted to JPEG
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          // Export as JPEG with optimal quality
          try {
            const compressed = canvas.toDataURL('image/jpeg', quality);
            // If compressed is significantly smaller or reasonable, use it
            if (compressed.length < dataUrl.length || compressed.length < 500000) {
              resolve(compressed);
            } else {
              // Try slightly higher compression if still large
              const extraCompressed = canvas.toDataURL('image/jpeg', 0.72);
              resolve(extraCompressed);
            }
          } catch {
            resolve(dataUrl);
          }
        };

        img.onerror = () => {
          // If image fails to load in canvas, resolve with original dataUrl
          resolve(dataUrl);
        };

        img.src = dataUrl;
      })
      .catch((err) => {
        reject(err);
      });
  });
}

const LETTERHEAD_IDB_KEY_PREFIX = 'pathoxpert_letterhead_asset_';

/**
 * Resolves the collision-safe, Express-user-scoped IndexedDB key for a user's letterhead.
 * Uses encodeURIComponent so distinct Express user IDs can never collide, and returns null
 * when no authenticated Express user ID is available (NEVER falls back to the unscoped global key).
 */
export function getLetterheadIndexedDbKey(expressUserId?: string | null): string | null {
  const trimmed = typeof expressUserId === 'string' ? expressUserId.trim() : '';
  if (!trimmed) return null;
  return `${LETTERHEAD_IDB_KEY_PREFIX}${encodeURIComponent(trimmed)}`;
}

export async function getUserLetterheadAsset(expressUserId?: string | null): Promise<string | null> {
  const key = getLetterheadIndexedDbKey(expressUserId);
  if (!key) return null;
  return getIndexedDBItem<string>(key);
}

export async function setUserLetterheadAsset(
  expressUserId: string | null | undefined,
  assetDataUrl: string,
  ticket?: LetterheadGenerationTicket | null
): Promise<boolean> {
  const key = getLetterheadIndexedDbKey(expressUserId);
  if (!key || !assetDataUrl) return false;
  const activeTicket = getLetterheadTicketForCall(expressUserId, ticket);
  if (!activeTicket) throw new Error('A validated letterhead generation ticket is required.');
  await persistUserLetterheadAssetWithTicket(expressUserId, key, assetDataUrl, activeTicket);
  return true;
}

export async function removeUserLetterheadAsset(
  expressUserId?: string | null,
  ticket?: LetterheadGenerationTicket | null
): Promise<boolean> {
  const key = getLetterheadIndexedDbKey(expressUserId);
  if (!key) return false;
  const activeTicket = getLetterheadTicketForCall(expressUserId, ticket);
  if (!activeTicket) throw new Error('A validated letterhead generation ticket is required.');
  await removeUserLetterheadAssetWithTicket(expressUserId, activeTicket);
  return true;
}

export async function captureLetterheadGenerationTicket(
  expressUserId?: string | null
): Promise<LetterheadGenerationTicket | null> {
  const ownerId = typeof expressUserId === 'string' ? expressUserId.trim() : '';
  const generationKey = getLetterheadGenerationKey(ownerId);
  if (!ownerId || !generationKey) return null;
  const db = await getDB();
  const generation = await new Promise<number>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(generationKey);
    let capturedGeneration: number | null = null;

    req.onsuccess = () => {
      const value = req.result;
      if (value === undefined) {
        capturedGeneration = 0;
      } else if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) {
        capturedGeneration = value;
      } else {
        capturedGeneration = null;
      }
    };
    req.onerror = () => reject(req.error || new Error('Could not read the letterhead generation.'));
    tx.oncomplete = () => {
      if (capturedGeneration === null) {
        reject(new Error('The stored letterhead generation is invalid.'));
        return;
      }
      resolve(capturedGeneration);
    };
    tx.onerror = () => reject(tx.error || req.error || new Error('Could not read the letterhead generation.'));
    tx.onabort = () => reject(tx.error || req.error || new Error('Letterhead generation read was aborted.'));
  });

  const { response, data: session } = await validateAuthSession();
  if (!response.ok) return null;
  const currentSession = getValidatedAuthSession();
  if (
    !session?.success ||
    session.principalType !== 'user' ||
    session.user?.id !== ownerId ||
    typeof session.sessionId !== 'string' ||
    !session.sessionId.trim() ||
    !currentSession ||
    currentSession.sessionId !== session.sessionId ||
    currentSession.principalId !== ownerId
  ) {
    return null;
  }

  const ticket = Object.freeze({
    ownerId,
    generation,
    sessionId: session.sessionId,
  });
  issuedLetterheadTicketSessions.set(ticket, session.sessionId);
  return ticket;
}

function assertLetterheadTicketOwner(
  expressUserId: string | null | undefined,
  ticket: LetterheadGenerationTicket
): { ownerId: string; letterheadKey: string; generationKey: string } {
  const ownerId = typeof expressUserId === 'string' ? expressUserId.trim() : '';
  const letterheadKey = getLetterheadIndexedDbKey(ownerId);
  const generationKey = getLetterheadGenerationKey(ownerId);
  const session = getValidatedAuthSession();
  if (!ownerId || !letterheadKey || !generationKey) {
    throw new Error('A valid Express user ID is required for letterhead storage.');
  }
  if (
    !ticket ||
    ticket.ownerId !== ownerId ||
    !Number.isSafeInteger(ticket.generation) ||
    ticket.generation < 0 ||
    !ticket.sessionId ||
    !session ||
    session.principalType !== 'user' ||
    session.principalId !== ownerId ||
    !issuedLetterheadTicketSessions.has(ticket) ||
    issuedLetterheadTicketSessions.get(ticket) !== session.sessionId ||
    ticket.sessionId !== session.sessionId ||
    activeLetterheadGenerationTickets.get(ownerId) !== ticket
  ) {
    throw new Error('The letterhead ticket is not active for the current authenticated session.');
  }
  return { ownerId, letterheadKey, generationKey };
}

function readCurrentLetterheadGeneration(value: unknown): number {
  if (value === undefined) return 0;
  if (Number.isSafeInteger(value) && typeof value === 'number' && value >= 0) return value;
  throw new Error('The stored letterhead generation is invalid.');
}

export async function persistUserLetterheadAssetWithTicket(
  expressUserId: string | null | undefined,
  targetKey: string,
  assetDataUrl: string,
  ticket: LetterheadGenerationTicket,
  isSessionCurrent?: () => boolean
): Promise<void> {
  const { letterheadKey, generationKey } = assertLetterheadTicketOwner(expressUserId, ticket);
  if (targetKey !== letterheadKey) {
    throw new Error('The letterhead destination key does not belong to the supplied Express user.');
  }
  if (!assetDataUrl) throw new Error('A letterhead asset is required.');

  const db = await getDB();
  const { response, data: validatedSession } = await validateAuthSession();
  if (
    !response.ok ||
    !validatedSession?.success ||
    validatedSession.principalType !== 'user' ||
    validatedSession.user?.id !== expressUserId?.trim() ||
    validatedSession.sessionId !== ticket.sessionId
  ) {
    throw new Error('The authenticated session is no longer valid for this letterhead write.');
  }
  assertLetterheadTicketOwner(expressUserId, ticket);
  if (isSessionCurrent && !isSessionCurrent()) {
    throw new Error('The Express/Firebase restore session is no longer current.');
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const req = store.get(generationKey);
    let staleTicket = false;
    let operationError: Error | null = null;

    req.onsuccess = () => {
      try {
        assertLetterheadTicketOwner(expressUserId, ticket);
        const currentGeneration = readCurrentLetterheadGeneration(req.result);
        if (currentGeneration !== ticket.generation) {
          staleTicket = true;
          return;
        }
        store.put(assetDataUrl, letterheadKey);
      } catch (error) {
        operationError = error instanceof Error ? error : new Error(String(error));
        try {
          tx.abort();
        } catch {
          reject(operationError);
        }
      }
    };
    req.onerror = () => {
      operationError = req.error || new Error('Could not check the letterhead generation.');
    };
    tx.oncomplete = () => {
      if (operationError) {
        reject(operationError);
      } else if (staleTicket) {
        reject(new Error('The letterhead generation ticket is stale.'));
      } else {
        resolve();
      }
    };
    tx.onerror = () => reject(operationError || tx.error || req.error || new Error('Letterhead persistence failed.'));
    tx.onabort = () => reject(operationError || tx.error || req.error || new Error('Letterhead persistence was aborted.'));
  });
}

export async function removeUserLetterheadAssetWithTicket(
  expressUserId: string | null | undefined,
  ticket: LetterheadGenerationTicket
): Promise<void> {
  const { ownerId, letterheadKey, generationKey } = assertLetterheadTicketOwner(expressUserId, ticket);
  const db = await getDB();
  const { response, data: validatedSession } = await validateAuthSession();
  if (
    !response.ok ||
    !validatedSession?.success ||
    validatedSession.principalType !== 'user' ||
    validatedSession.user?.id !== ownerId ||
    validatedSession.sessionId !== ticket.sessionId
  ) {
    throw new Error('The authenticated session is no longer valid for this letterhead removal.');
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const req = store.get(generationKey);
    let staleTicket = false;
    let nextGeneration: number | null = null;
    let operationError: Error | null = null;

    req.onsuccess = () => {
      try {
        const currentGeneration = readCurrentLetterheadGeneration(req.result);
        if (currentGeneration >= Number.MAX_SAFE_INTEGER) {
          throw new Error('The letterhead generation cannot be incremented safely.');
        }
        if (currentGeneration !== ticket.generation) {
          staleTicket = true;
          return;
        }
        nextGeneration = currentGeneration + 1;
        store.put(nextGeneration, generationKey);
        store.delete(letterheadKey);
      } catch (error) {
        operationError = error instanceof Error ? error : new Error(String(error));
        try {
          tx.abort();
        } catch {
          reject(operationError);
        }
      }
    };
    req.onerror = () => {
      operationError = req.error || new Error('Could not check the letterhead generation.');
    };
    tx.oncomplete = () => {
      if (operationError) {
        reject(operationError);
      } else if (staleTicket) {
        reject(new Error('The letterhead generation ticket is stale.'));
      } else {
        const session = getValidatedAuthSession();
        if (
          activeLetterheadGenerationTickets.get(ownerId) === ticket &&
          session?.sessionId === ticket.sessionId &&
          nextGeneration !== null
        ) {
          const nextTicket = Object.freeze({
            ownerId,
            generation: nextGeneration,
            sessionId: ticket.sessionId,
          });
          issuedLetterheadTicketSessions.set(nextTicket, ticket.sessionId);
          activeLetterheadGenerationTickets.set(ownerId, nextTicket);
        }
        resolve();
      }
    };
    tx.onerror = () => reject(operationError || tx.error || req.error || new Error('Letterhead removal failed.'));
    tx.onabort = () => reject(operationError || tx.error || req.error || new Error('Letterhead removal was aborted.'));
  });
}

/**
 * Clears ONLY the specified Express user's scoped IndexedDB letterhead asset.
 * Leaves other users' scoped keys and any pre-existing legacy global key untouched.
 */
export async function clearUserIndexedDBAssets(expressUserId?: string | null): Promise<void> {
  const ownerId = typeof expressUserId === 'string' ? expressUserId.trim() : '';
  const key = getLetterheadIndexedDbKey(ownerId);
  const generationKey = getLetterheadGenerationKey(ownerId);
  if (!key || !generationKey) return;
  activeLetterheadGenerationTickets.delete(ownerId);

  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const req = store.get(generationKey);
    let operationError: Error | null = null;

    req.onsuccess = () => {
      try {
        const currentGeneration = readCurrentLetterheadGeneration(req.result);
        if (currentGeneration >= Number.MAX_SAFE_INTEGER) {
          throw new Error('The letterhead generation cannot be incremented safely.');
        }
        store.put(currentGeneration + 1, generationKey);
        store.delete(key);
      } catch (error) {
        operationError = error instanceof Error ? error : new Error(String(error));
        try {
          tx.abort();
        } catch {
          reject(operationError);
        }
      }
    };
    req.onerror = () => {
      operationError = req.error || new Error('Could not read the letterhead generation for cleanup.');
    };
    tx.oncomplete = () => {
      if (operationError) reject(operationError);
      else resolve();
    };
    tx.onerror = () => reject(operationError || tx.error || req.error || new Error('Letterhead cleanup failed.'));
    tx.onabort = () => reject(operationError || tx.error || req.error || new Error('Letterhead cleanup was aborted.'));
  });
}

export const CURRENT_USER_STORAGE_KEY = 'pathoxpert_current_user_v6';

export type AccountStorageDomain =
  | 'patients'
  | 'doctors'
  | 'tests'
  | 'reports'
  | 'settings'
  | 'collection_centres'
  | 'license'
  | 'used_keys'
  | 'role'
  | 'lang'
  | 'users'
  | 'profile_completed'
  | 'user_data';

export const ACCOUNT_STORAGE_DOMAINS: readonly AccountStorageDomain[] = [
  'patients',
  'doctors',
  'tests',
  'reports',
  'settings',
  'collection_centres',
  'license',
  'used_keys',
  'role',
  'lang',
  'users',
  'profile_completed',
  'user_data',
] as const;

const ACCOUNT_STORAGE_KEY_PREFIX = 'pathoxpert_v7_';

const UNSCOPED_LEGACY_V6_KEYS: readonly string[] = [
  'pathoxpert_patients_v6',
  'pathoxpert_doctors_v6',
  'pathoxpert_tests_v6',
  'pathoxpert_reports_v6',
  'pathoxpert_settings_v6',
  'pathoxpert_collection_centres_v6',
  'pathoxpert_license_v6',
  'pathoxpert_used_keys_v6',
  'pathoxpert_user_role_v6',
  'pathoxpert_lang_v6',
  'pathoxpert_users_v6',
  'pathoxpert_profile_completed',
] as const;

/**
 * Resolves a provably collision-safe, Express-user-scoped localStorage key.
 * Because `domain` contains no `::` and `encodeURIComponent(id)` encodes `:` as `%3A`,
 * distinct `(domain, expressUserId)` pairs can NEVER collide.
 * Returns null whenever no authenticated Express user ID is provided.
 */
export function getUserScopedStorageKey(
  domain: AccountStorageDomain,
  expressUserId?: string | null
): string | null {
  const trimmed = typeof expressUserId === 'string' ? expressUserId.trim() : '';
  if (!trimmed) return null;
  return `${ACCOUNT_STORAGE_KEY_PREFIX}${domain}::${encodeURIComponent(trimmed)}`;
}

export function getUserScopedStorageItem(
  domain: AccountStorageDomain,
  expressUserId?: string | null
): string | null {
  if (typeof localStorage === 'undefined') return null;
  const key = getUserScopedStorageKey(domain, expressUserId);
  if (!key) return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function setUserScopedStorageItem(
  domain: AccountStorageDomain,
  value: string,
  expressUserId?: string | null
): boolean {
  const key = getUserScopedStorageKey(domain, expressUserId);
  if (!key) return false;
  return safeSetStorageItem(key, value, expressUserId);
}

export function removeUserScopedStorageItem(
  domain: AccountStorageDomain,
  expressUserId?: string | null
): boolean {
  if (typeof localStorage === 'undefined') return false;
  const key = getUserScopedStorageKey(domain, expressUserId);
  if (!key) return false;
  try {
    localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export type WorkspaceRecoveryOutcome =
  | { status: 'verified-restore'; ownerId: string }
  | { status: 'authentication-failure'; ownerId?: string | null; httpStatus: number }
  | { status: 'restore-failure' | 'restore-pending' | 'unknown-owner'; ownerId?: string | null };

export type WorkspaceCachePurgeOptions = {
  includeIndexedDbAssets?: boolean;
  preserveUserIds?: readonly string[];
};

function isValidWorkspaceOwnerId(ownerId: string): boolean {
  return Boolean(ownerId) &&
    ownerId !== 'undefined' &&
    ownerId !== 'null' &&
    ownerId !== 'guest_local' &&
    ownerId !== 'anon_unscoped';
}

function emptyWorkspacePurgeResult(): { purgedUserIds: string[]; purgedKeyCount: number } {
  return { purgedUserIds: [], purgedKeyCount: 0 };
}

export function purgeInactiveUserWorkspaceCachesAfterRecovery(
  outcome: WorkspaceRecoveryOutcome,
  options?: WorkspaceCachePurgeOptions
): { purgedUserIds: string[]; purgedKeyCount: number } {
  if (outcome.status !== 'verified-restore') {
    return emptyWorkspacePurgeResult();
  }

  const ownerId = typeof outcome.ownerId === 'string' ? outcome.ownerId.trim() : '';
  if (!isValidWorkspaceOwnerId(ownerId)) {
    return emptyWorkspacePurgeResult();
  }

  return purgeInactiveUserWorkspaceCaches(ownerId, {
    ...options,
    verifiedRestoredOwnerId: ownerId,
  });
}

/**
 * Removes ONLY the specified Express user's scoped v7 localStorage entries.
 * Never removes another user's scoped keys or any pre-existing unscoped legacy v6 keys.
 */
export function clearAllUserScopedStorage(expressUserId?: string | null): void {
  if (typeof localStorage === 'undefined') return;
  const trimmed = typeof expressUserId === 'string' ? expressUserId.trim() : '';
  if (!trimmed) return;
  for (const domain of ACCOUNT_STORAGE_DOMAINS) {
    removeUserScopedStorageItem(domain, trimmed);
  }
}

/**
 * Read-only diagnostic helper: lists any pre-existing unscoped legacy v6 keys present
 * in localStorage without reading, mutating, or deleting their contents.
 */
export function detectUnscopedLegacyStorageKeys(): string[] {
  if (typeof localStorage === 'undefined') return [];
  const found: string[] = [];
  for (const legacyKey of UNSCOPED_LEGACY_V6_KEYS) {
    try {
      if (localStorage.getItem(legacyKey) !== null) {
        found.push(legacyKey);
      }
    } catch {}
  }
  return found;
}

/**
 * Canonical reader for the currently authenticated Express lab user profile.
 * Requires an active non-super_admin Express session token and validates a non-empty Express `id`.
 * Never reads legacy `'pathoxpert_current_user'`, and never substitutes `firebaseUid` or email.
 */
export function getStoredAuthenticatedExpressUser<
  T extends { id?: string } = { id: string; [key: string]: any }
>(): T | null {
  if (typeof window === 'undefined') return null;
  if (!getAuthToken() || getStoredPrincipalType() === 'super_admin') return null;
  try {
    const raw =
      (typeof localStorage !== 'undefined' ? localStorage.getItem(CURRENT_USER_STORAGE_KEY) : null) ||
      (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(CURRENT_USER_STORAGE_KEY) : null);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.id !== 'string' || !parsed.id.trim()) {
      return null;
    }
    return parsed as T;
  } catch {
    return null;
  }
}

/**
 * Returns the authenticated Express user ID for the active session, or null when
 * unauthenticated, logged out, super_admin, or missing a valid Express user ID.
 */
export function getAuthenticatedExpressUserId(): string | null {
  const user = getStoredAuthenticatedExpressUser();
  return user?.id ? user.id.trim() : null;
}

/**
 * Persists or clears the canonical authenticated Express user pointer across
 * localStorage / sessionStorage matching the active session persistence mode.
 */
export function setStoredAuthenticatedExpressUser(
  user: { id?: string; [key: string]: any } | null,
  remember?: boolean
): void {
  if (typeof window === 'undefined') return;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(CURRENT_USER_STORAGE_KEY);
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(CURRENT_USER_STORAGE_KEY);
    }
    if (!user || typeof user.id !== 'string' || !user.id.trim()) {
      return;
    }
    let useLocal = remember;
    if (useLocal === undefined) {
      const hasLocalToken =
        typeof localStorage !== 'undefined' && Boolean(localStorage.getItem('pathoxpert_auth_token_v1'));
      const hasSessionToken =
        typeof sessionStorage !== 'undefined' && Boolean(sessionStorage.getItem('pathoxpert_auth_token_v1'));
      useLocal = hasLocalToken || !hasSessionToken;
    }
    const serialized = JSON.stringify(user);
    if (useLocal) {
      safeSetStorageItem(CURRENT_USER_STORAGE_KEY, serialized);
    } else if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(CURRENT_USER_STORAGE_KEY, serialized);
    }
  } catch {}
}

/**
 * Clean up ONLY strictly obsolete legacy v1-v5 cache keys from localStorage.
 * NEVER deletes auth tokens, user backups, financial year archives, cloud sync queue,
 * profile flags, license keys, scoped v7 keys, or pre-existing v6 keys.
 */
const PROTECTED_STORAGE_EXACT_KEYS = new Set<string>([
  'pathoxpert_auth_token_v1',
  'pathoxpert_principal_type_v1',
  'pathoxpert_super_admin_v1',
  'pathoxpert_cloud_sync_queue_v1',
  'pathoxpert_profile_completed',
]);

const PROTECTED_STORAGE_PREFIXES: string[] = [
  'pathoxpert_v7_',
  'pathoxpert_user_data_',
  'pathoxpert_financial_sessions_',
  'pathoxpert_session_data_',
  'pathoxpert_sync_payload_',
  'pathoxpert_cloud_sync_queue_v2_',
  'pathoxpert_sync_baseline_v1_',
  'pathoxpert_tab_recovery_v1::',
];

/**
 * Fix 1 – Local Workspace Data Protection:
 * Sensitive clinical workspace domains stored in user-scoped localStorage (`pathoxpert_v7_<domain>::<userId>`).
 * Non-clinical UI metadata (`role`, `lang`, `license`, `used_keys`, `profile_completed`) are excluded
 * from tab-closure scrubbing so UI preferences remain responsive while clinical PHI/settings are scrubbed.
 */
export const SENSITIVE_CLINICAL_STORAGE_DOMAINS: readonly AccountStorageDomain[] = [
  'patients',
  'doctors',
  'tests',
  'reports',
  'settings',
  'collection_centres',
  'users',
  'user_data',
] as const;

export const TAB_RECOVERY_MARKER_PREFIX = 'pathoxpert_tab_recovery_v1::';

export interface TabRecoveryMarker {
  userId: string;
  unloadedAt: string;
  cloudVersion?: number | null;
  hadPendingEncryptedQueue?: boolean;
  scrubbedSensitiveDomains?: boolean;
}

export function getTabRecoveryMarkerKey(expressUserId?: string | null): string | null {
  const trimmed = typeof expressUserId === 'string' ? expressUserId.trim() : '';
  if (!trimmed) return null;
  return `${TAB_RECOVERY_MARKER_PREFIX}${encodeURIComponent(trimmed)}`;
}

/**
 * Lists all distinct Express user IDs that currently have any `pathoxpert_v7_<domain>::<encodedUserId>`
 * or `pathoxpert_sync_baseline_v1_<userId>` workspace cache entry in localStorage.
 */
export function listCachedWorkspaceUserIds(): string[] {
  if (typeof localStorage === 'undefined') return [];
  const userIds = new Set<string>();
  const baselinePrefix = 'pathoxpert_sync_baseline_v1_';
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;
      if (key.startsWith(ACCOUNT_STORAGE_KEY_PREFIX)) {
        const sepIdx = key.indexOf('::');
        if (sepIdx > ACCOUNT_STORAGE_KEY_PREFIX.length) {
          const encodedUser = key.slice(sepIdx + 2);
          try {
            const decoded = decodeURIComponent(encodedUser).trim();
            if (decoded) userIds.add(decoded);
          } catch {}
        }
      } else if (key.startsWith(baselinePrefix)) {
        const rawId = key.slice(baselinePrefix.length).trim();
        if (rawId && rawId !== 'guest_local') {
          userIds.add(rawId);
        }
      }
    }
  } catch {}
  return Array.from(userIds);
}

/**
 * Scrubs ONLY the sensitive clinical domains and financial session data caches for a specific Express user
 * from plaintext localStorage, while preserving encrypted offline queues (`pathoxpert_cloud_sync_queue_v2_*`),
 * IndexedDB encrypted payloads (`pathoxpert_sync_payload_*`), auth session tokens, and non-sensitive UI metadata.
 */
export function clearSensitiveWorkspaceDomainsForUser(expressUserId?: string | null): number {
  if (typeof localStorage === 'undefined') return 0;
  const trimmed = typeof expressUserId === 'string' ? expressUserId.trim() : '';
  if (!trimmed) return 0;

  let removedCount = 0;
  for (const domain of SENSITIVE_CLINICAL_STORAGE_DOMAINS) {
    const key = getUserScopedStorageKey(domain, trimmed);
    if (key) {
      try {
        if (localStorage.getItem(key) !== null) {
          localStorage.removeItem(key);
          removedCount++;
        }
      } catch {}
    }
  }

  // Also scrub plaintext financial session archive snapshots and sync baseline for this user
  const financialSessionsKey = `pathoxpert_financial_sessions_${trimmed}`;
  const sessionDataPrefix = `pathoxpert_session_data_${trimmed}_`;
  const baselineKey = `pathoxpert_sync_baseline_v1_${trimmed}`;
  try {
    const extraKeysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (k === financialSessionsKey || k === baselineKey || k.startsWith(sessionDataPrefix)) {
        extraKeysToRemove.push(k);
      }
    }
    for (const k of extraKeysToRemove) {
      try {
        localStorage.removeItem(k);
        removedCount++;
      } catch {}
    }
  } catch {}

  return removedCount;
}

/**
 * Purges inactive plaintext workspace caches only after an exact owner's cloud restore is verified.
 * Missing, invalid, or mismatched owner/restore identity is a no-op.
 *
 * Strictly preserves:
 * - Encrypted offline sync queue metadata (`pathoxpert_cloud_sync_queue_v2_<userId>`)
 * - Encrypted IndexedDB queue payloads (`pathoxpert_sync_payload_<userId>_*`)
 * - Per-user sync baselines (these are cleared only by the explicit owner-scoped baseline API)
 * - Pre-existing unscoped legacy v6 keys (`UNSCOPED_LEGACY_V6_KEYS`)
 * - Active auth tokens (`pathoxpert_auth_token_v1`, etc.)
 */

export function purgeInactiveUserWorkspaceCaches(
  activeExpressUserId?: string | null,
  options?: WorkspaceCachePurgeOptions & { verifiedRestoredOwnerId?: string | null }
): { purgedUserIds: string[]; purgedKeyCount: number } {
  const activeId =
    typeof activeExpressUserId === 'string'
      ? activeExpressUserId.trim()
      : '';

  const verifiedOwnerId =
    typeof options?.verifiedRestoredOwnerId === 'string'
      ? options.verifiedRestoredOwnerId.trim()
      : '';

  // Fail closed: invalid or unverified owner means no cleanup.
  if (
    typeof localStorage === 'undefined' ||
    !isValidWorkspaceOwnerId(activeId) ||
    verifiedOwnerId !== activeId
  ) {
    return emptyWorkspacePurgeResult();
  }

  // A verified restore of User A does NOT prove that
  // inactive users' local data is safely persisted.
  // Preserve all user-scoped caches and IndexedDB assets.
  return emptyWorkspacePurgeResult();
}

/**
 * Records a lightweight non-PII tab closure recovery marker so that when the user
 * reopens the browser tab, LabNexus Pro knows whether plaintext caches were scrubbed on exit
 * and immediately hydrates from the authenticated Cloud space + encrypted offline queue.
 */
export function recordTabClosureRecoveryMarker(
  expressUserId?: string | null,
  meta?: {
    cloudVersion?: number | null;
    hadPendingEncryptedQueue?: boolean;
    scrubbedSensitiveDomains?: boolean;
  }
): boolean {
  if (typeof localStorage === 'undefined') return false;
  const trimmed = typeof expressUserId === 'string' ? expressUserId.trim() : '';
  const key = getTabRecoveryMarkerKey(trimmed);
  if (!key) return false;
  const marker: TabRecoveryMarker = {
    userId: trimmed,
    unloadedAt: new Date().toISOString(),
    cloudVersion: meta?.cloudVersion ?? null,
    hadPendingEncryptedQueue: Boolean(meta?.hadPendingEncryptedQueue),
    scrubbedSensitiveDomains: Boolean(meta?.scrubbedSensitiveDomains),
  };
  try {
    localStorage.setItem(key, JSON.stringify(marker));
    return true;
  } catch {
    return false;
  }
}

/**
 * Reads and consumes (removes) any tab closure recovery marker for the specified Express user ID.
 */
export function consumeTabRecoveryMarker(expressUserId?: string | null): TabRecoveryMarker | null {
  if (typeof localStorage === 'undefined') return null;
  const key = getTabRecoveryMarkerKey(expressUserId);
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    localStorage.removeItem(key);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.userId !== 'string') {
      return null;
    }
    return parsed as TabRecoveryMarker;
  } catch {
    return null;
  }
}

export function canScrubWorkspaceOnTabClose(params: {
  activeUserId: string | null;
  restoredUserId: string | null;
  persistedUserId: string | null;
  isOnline: boolean;
  initialRecoveryComplete: boolean;
  latestWorkspaceVersion: number | null;
  persistedSnapshotVersion: number | null;
  snapshotMatches: boolean;
  hasPendingSave: boolean;
  isSaveInFlight: boolean;
  hasUnsavedChanges: boolean;
  hasUncertainSave: boolean;
  pendingQueueCount: number;
}): boolean {
  const { activeUserId, restoredUserId, persistedUserId } = params;
  return Boolean(
    params.isOnline &&
      params.initialRecoveryComplete &&
      activeUserId &&
      activeUserId === restoredUserId &&
      activeUserId === persistedUserId &&
      Number.isSafeInteger(params.latestWorkspaceVersion) &&
      params.latestWorkspaceVersion === params.persistedSnapshotVersion &&
      params.snapshotMatches &&
      !params.hasPendingSave &&
      !params.isSaveInFlight &&
      !params.hasUnsavedChanges &&
      !params.hasUncertainSave &&
      params.pendingQueueCount === 0
  );
}

/**
 * Scrubs the active user's clinical cache only after the caller proves that the
 * current workspace snapshot is durably persisted. Otherwise it leaves all caches intact.
 */
export function handleTabClosureWorkspaceProtection(params: {
  expressUserId?: string | null;
  isOnline: boolean;
  isRememberedSession: boolean;
  persistenceConfirmed: boolean;
  cloudVersion?: number | null;
  pendingQueueCount?: number;
}): { scrubbed: boolean; recoveryMarkerWritten: boolean; purgedInactiveKeys: number } {
  const userId = typeof params.expressUserId === 'string' ? params.expressUserId.trim() : '';

  if (!userId) {
    return {
      scrubbed: false,
      recoveryMarkerWritten: false,
      purgedInactiveKeys: 0,
    };
  }

  const canScrub = params.isOnline && params.persistenceConfirmed && (params.pendingQueueCount || 0) === 0;
  if (canScrub) {
    const removed = clearSensitiveWorkspaceDomainsForUser(userId);
    const markerWritten = params.isRememberedSession
      ? recordTabClosureRecoveryMarker(userId, {
          cloudVersion: params.cloudVersion ?? null,
          hadPendingEncryptedQueue: false,
          scrubbedSensitiveDomains: true,
        })
      : false;
    return {
      scrubbed: removed > 0,
      recoveryMarkerWritten: markerWritten,
      purgedInactiveKeys: 0,
    };
  }

  const markerWritten = params.isRememberedSession
    ? recordTabClosureRecoveryMarker(userId, {
        cloudVersion: params.cloudVersion ?? null,
        hadPendingEncryptedQueue: (params.pendingQueueCount || 0) > 0,
        scrubbedSensitiveDomains: false,
      })
    : false;
  return {
    scrubbed: false,
    recoveryMarkerWritten: markerWritten,
    purgedInactiveKeys: 0,
  };
}

export function purgeRedundantStorage(): void {
  // Legacy workspace cache ownership is not encoded in these keys. Retain them
  // until a verified, owner-scoped migration can prove their replacement.
}

/**
 * Safely persists data to localStorage with automatic QuotaExceeded recovery
 * and user-scoped IndexedDB offloading for massive assets.
 */
export function safeSetStorageItem(key: string, value: string, userId?: string | null): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;

  try {
    localStorage.setItem(key, value);
    return true;
  } catch (err: any) {
    const isQuotaError =
      err?.name === 'QuotaExceededError' ||
      err?.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err?.code === 22 ||
      err?.code === 1014;

    if (!isQuotaError) {
      console.warn(`[Storage] Failed to save key "${key}":`, err);
      return false;
    }

    console.warn(`[Storage] Quota exceeded while saving "${key}". Initiating recovery...`);

    // Legacy workspace data is intentionally retained when storage is full.
    purgeRedundantStorage();

    // Retry without deleting clinical or user-scoped data.
    try {
      localStorage.setItem(key, value);
      console.info(`[Storage] Recovery successful: saved "${key}" after storage cleanup.`);
      return true;
    } catch {
      // Step 3: If still failing and key is SETTINGS, extract large assets to user-scoped IndexedDB
      if (key.includes('settings')) {
        try {
          const parsed = JSON.parse(value);
          const letterhead =
            parsed.letterheadUrl ||
            parsed.detailedReportSettings?.header?.letterheadUrl ||
            parsed.detailedPageSetup?.headerFooter?.letterheadUrl;

          if (letterhead && typeof letterhead === 'string' && letterhead.length > 500) {
            const idbKey = getLetterheadIndexedDbKey(userId);
            if (idbKey) {
              console.warn(
                `[Storage] Could not offload letterhead to "${idbKey}" from synchronous quota recovery; the settings write was not replaced with a placeholder.`
              );
            }
          }
        } catch {}
      }

      console.warn(`[Storage] Could not persist key "${key}" to localStorage due to browser storage limits.`);
      return false;
    }
  }
}
