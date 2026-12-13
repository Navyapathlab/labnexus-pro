import {
  getIndexedDBItemStrict,
  purgeInactiveUserWorkspaceCachesAfterRecovery,
  setIndexedDBItem,
} from './storageManager';
import type { WorkspaceRecoveryOutcome } from './storageManager';
import type { CloudSyncQueueIdentity } from './cloudSyncQueue';

export interface LogoutSaveResult {
  synced: boolean;
  status: 'synced' | 'offline' | 'error';
  durablyQueued?: boolean;
  queueIdentity?: CloudSyncQueueIdentity;
  error?: string;
}

export type LogoutPreservationFailure =
  | 'failed'
  | 'timeout'
  | 'queue-unconfirmed'
  | 'lock-unavailable';

export interface WorkspaceProtectionLockResult<T> {
  acquired: boolean;
  value?: T;
}

export interface LogoutWorkspaceProtectionEnvironment {
  getStorage: () => Storage | null;
  requestLock: (
    name: string,
    operation: () => Promise<unknown>
  ) => Promise<unknown> | null;
  getIndexedDbItem: <T>(key: string) => Promise<T | null>;
  setIndexedDbItem: (key: string, value: unknown) => Promise<void>;
}

export interface LogoutWorkspaceProtectionContext {
  withWorkspaceProtectionLock<T>(
    operation: () => T | Promise<T>
  ): Promise<WorkspaceProtectionLockResult<T>>;
  beginLogoutWorkspacePreservation(ownerUserId?: string | null): Promise<void>;
  completeLogoutWorkspacePreservation(ownerUserId?: string | null): Promise<void>;
  retainLogoutWorkspace(ownerUserId?: string | null): Promise<void>;
  releaseLogoutWorkspaceProtection(ownerUserId?: string | null): Promise<boolean>;
  getLogoutWorkspaceProtectionOwners(): Promise<string[]>;
  isLogoutWorkspaceProtected(ownerUserId?: string | null): boolean;
  isLogoutWorkspaceProtectedDurably(ownerUserId?: string | null): Promise<boolean>;
  runWorkspaceCleanupUnlessLogoutProtected(
    ownerUserId: string,
    cleanup: () => void | Promise<void>
  ): Promise<boolean>;
}

const WORKSPACE_PROTECTION_LOCK = 'labnexus-workspace-protection-v1';
const WORKSPACE_PROTECTION_KEY_PREFIX = 'pathoxpert_logout_workspace_protection_v1:';
const WORKSPACE_PROTECTION_REGISTRY_KEY = 'pathoxpert_logout_workspace_protection_registry_v1';
const WORKSPACE_PROTECTION_LOCAL_HEALTH_KEY = 'pathoxpert_logout_workspace_health_v1';
const WORKSPACE_PROTECTION_IDB_HEALTH_KEY = 'pathoxpert_logout_workspace_health_v1';
type ProtectionState = 'pending' | 'retained';
type ProtectionRegistry = Record<string, ProtectionState>;

function normalizeOwnerId(ownerUserId?: string | null): string {
  return typeof ownerUserId === 'string' ? ownerUserId.trim() : '';
}

function isProtectionRegistry(value: unknown): value is ProtectionRegistry {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value).every(
    ([owner, state]) =>
      Boolean(owner) && (state === 'pending' || state === 'retained')
  );
}

export function createLogoutWorkspaceProtectionContext(
  environment: LogoutWorkspaceProtectionEnvironment
): LogoutWorkspaceProtectionContext {
  const getProtectionKey = (owner: string) =>
    `${WORKSPACE_PROTECTION_KEY_PREFIX}${encodeURIComponent(owner)}`;

  const readProtectionRegistry = async (): Promise<ProtectionRegistry> => {
    const value = await environment.getIndexedDbItem<unknown>(
      WORKSPACE_PROTECTION_REGISTRY_KEY
    );
    if (value === null) return {};
    if (!isProtectionRegistry(value)) {
      throw new Error('Logout protection registry is invalid.');
    }
    return value;
  };

  const writeProtectionRegistry = async (
    owner: string,
    state: ProtectionState | null
  ): Promise<void> => {
    const registry = await readProtectionRegistry();
    if (state) registry[owner] = state;
    else delete registry[owner];
    await environment.setIndexedDbItem(WORKSPACE_PROTECTION_REGISTRY_KEY, registry);
    const verified = await readProtectionRegistry();
    if (verified[owner] !== (state || undefined)) {
      throw new Error('Logout protection registry could not be verified.');
    }
  };

  const writeProtectionState = async (
    owner: string,
    state: ProtectionState
  ): Promise<void> => {
    const errors: unknown[] = [];
    try {
      await writeProtectionRegistry(owner, state);
    } catch (error) {
      errors.push(error);
    }

    try {
      const storage = environment.getStorage();
      if (!storage) throw new Error('Shared logout protection storage is unavailable.');
      storage.setItem(getProtectionKey(owner), state);
    } catch (error) {
      errors.push(error);
    }

    if (errors.length === 2) {
      throw new Error('Could not write a durable cross-tab logout protection marker.');
    }
  };

  const removeProtectionState = async (owner: string): Promise<void> => {
    const errors: unknown[] = [];
    try {
      await writeProtectionRegistry(owner, null);
    } catch (error) {
      errors.push(error);
    }

    try {
      const storage = environment.getStorage();
      if (!storage) throw new Error('Shared logout protection storage is unavailable.');
      storage.removeItem(getProtectionKey(owner));
    } catch (error) {
      errors.push(error);
    }

    if (errors.length > 0) {
      throw new Error('Could not safely release the logout protection marker.');
    }
  };

  const withWorkspaceProtectionLock = async <T>(
    operation: () => T | Promise<T>
  ): Promise<WorkspaceProtectionLockResult<T>> => {
    let entered = false;
    try {
      const pending = environment.requestLock(
        WORKSPACE_PROTECTION_LOCK,
        async () => {
          entered = true;
          return await operation();
        }
      );
      if (!pending) return { acquired: false };
      const value = (await pending) as T;
      return { acquired: true, value };
    } catch (error) {
      if (!entered) return { acquired: false };
      throw error;
    }
  };

  const getLogoutWorkspaceProtectionOwners = async (): Promise<string[]> => {
    const storage = environment.getStorage();
    if (!storage) return ['*'];

    try {
      const healthValue = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
      storage.setItem(WORKSPACE_PROTECTION_LOCAL_HEALTH_KEY, healthValue);
      if (storage.getItem(WORKSPACE_PROTECTION_LOCAL_HEALTH_KEY) !== healthValue) return ['*'];

      await environment.setIndexedDbItem(WORKSPACE_PROTECTION_IDB_HEALTH_KEY, healthValue);
      if (
        (await environment.getIndexedDbItem<string>(
          WORKSPACE_PROTECTION_IDB_HEALTH_KEY
        )) !== healthValue
      ) {
        return ['*'];
      }

      const owners = new Set<string>();
      for (let index = 0; index < storage.length; index++) {
        const key = storage.key(index);
        if (!key || !key.startsWith(WORKSPACE_PROTECTION_KEY_PREFIX)) continue;
        const state = storage.getItem(key);
        if (state !== 'pending' && state !== 'retained') return ['*'];
        try {
          owners.add(decodeURIComponent(key.slice(WORKSPACE_PROTECTION_KEY_PREFIX.length)));
        } catch {
          return ['*'];
        }
      }

      const registry = await readProtectionRegistry();
      for (const owner of Object.keys(registry)) owners.add(owner);
      return Array.from(owners);
    } catch {
      return ['*'];
    }
  };

  const isLogoutWorkspaceProtected = (ownerUserId?: string | null): boolean => {
    const owner = normalizeOwnerId(ownerUserId);
    const storage = environment.getStorage();
    if (!storage) return true;
    try {
      if (!owner) {
        for (let index = 0; index < storage.length; index++) {
          if (storage.key(index)?.startsWith(WORKSPACE_PROTECTION_KEY_PREFIX)) return true;
        }
        return false;
      }
      return storage.getItem(getProtectionKey(owner)) !== null;
    } catch {
      return true;
    }
  };

  const isLogoutWorkspaceProtectedDurably = async (
    ownerUserId?: string | null
  ): Promise<boolean> => {
    const owner = normalizeOwnerId(ownerUserId);
    const owners = await getLogoutWorkspaceProtectionOwners();
    return owners.includes('*') || (owner ? owners.includes(owner) : owners.length > 0);
  };

  const runWorkspaceCleanupUnlessLogoutProtected = async (
    ownerUserId: string,
    cleanup: () => void | Promise<void>
  ): Promise<boolean> => {
    const owner = normalizeOwnerId(ownerUserId);
    if (!owner) return false;
    const result = await withWorkspaceProtectionLock(async () => {
      const owners = await getLogoutWorkspaceProtectionOwners();
      if (owners.includes('*') || owners.includes(owner)) return false;
      await cleanup();
      return true;
    });
    return result.acquired && result.value === true;
  };

  return {
    withWorkspaceProtectionLock,
    beginLogoutWorkspacePreservation: async (ownerUserId) => {
      const owner = normalizeOwnerId(ownerUserId);
      if (!owner) throw new Error('Cannot protect logout workspace without an owner ID.');
      await writeProtectionState(owner, 'pending');
    },
    completeLogoutWorkspacePreservation: async (ownerUserId) => {
      const owner = normalizeOwnerId(ownerUserId);
      if (!owner) return;
      await removeProtectionState(owner);
    },
    retainLogoutWorkspace: async (ownerUserId) => {
      const owner = normalizeOwnerId(ownerUserId);
      if (!owner) return;
      await writeProtectionState(owner, 'retained');
    },
    releaseLogoutWorkspaceProtection: async (ownerUserId) => {
      const owner = normalizeOwnerId(ownerUserId);
      if (!owner) return false;
      const result = await withWorkspaceProtectionLock(async () => {
        await removeProtectionState(owner);
        return true;
      });
      return result.acquired && result.value === true;
    },
    getLogoutWorkspaceProtectionOwners,
    isLogoutWorkspaceProtected,
    isLogoutWorkspaceProtectedDurably,
    runWorkspaceCleanupUnlessLogoutProtected,
  };
}

const defaultProtectionContext = createLogoutWorkspaceProtectionContext({
  getStorage: () => {
    try {
      return typeof localStorage === 'undefined' ? null : localStorage;
    } catch {
      return null;
    }
  },
  requestLock: (name, operation) => {
    const lockManager =
      typeof navigator !== 'undefined' ? navigator.locks : undefined;
    if (!lockManager?.request) return null;
    return lockManager.request(name, { mode: 'exclusive' }, operation);
  },
  getIndexedDbItem: getIndexedDBItemStrict,
  setIndexedDbItem: setIndexedDBItem,
});

export const withWorkspaceProtectionLock =
  defaultProtectionContext.withWorkspaceProtectionLock;
export const beginLogoutWorkspacePreservation =
  defaultProtectionContext.beginLogoutWorkspacePreservation;
export const completeLogoutWorkspacePreservation =
  defaultProtectionContext.completeLogoutWorkspacePreservation;
export const retainLogoutWorkspace = defaultProtectionContext.retainLogoutWorkspace;
export const releaseLogoutWorkspaceProtection =
  defaultProtectionContext.releaseLogoutWorkspaceProtection;
export const getLogoutWorkspaceProtectionOwners =
  defaultProtectionContext.getLogoutWorkspaceProtectionOwners;
export const isLogoutWorkspaceProtected =
  defaultProtectionContext.isLogoutWorkspaceProtected;
export const isLogoutWorkspaceProtectedDurably =
  defaultProtectionContext.isLogoutWorkspaceProtectedDurably;
export const runWorkspaceCleanupUnlessLogoutProtected =
  defaultProtectionContext.runWorkspaceCleanupUnlessLogoutProtected;

export async function purgeWorkspaceCachesAfterRecovery(
  outcome: WorkspaceRecoveryOutcome
): Promise<{ purgedUserIds: string[]; purgedKeyCount: number }> {
  const emptyResult = { purgedUserIds: [], purgedKeyCount: 0 };
  if (outcome.status !== 'verified-restore') return emptyResult;

  const ownerId = typeof outcome.ownerId === 'string' ? outcome.ownerId.trim() : '';
  if (
    !ownerId ||
    ownerId === 'undefined' ||
    ownerId === 'null' ||
    ownerId === 'guest_local' ||
    ownerId === 'anon_unscoped'
  ) {
    return emptyResult;
  }

  const result = await withWorkspaceProtectionLock(async () => {
    const preserveUserIds = await getLogoutWorkspaceProtectionOwners();
    if (preserveUserIds.includes('*')) return emptyResult;
    return purgeInactiveUserWorkspaceCachesAfterRecovery(outcome, { preserveUserIds });
  });

  return result.acquired ? result.value || emptyResult : emptyResult;
}

export async function gateLogoutOnPersistence(
  save: () => Promise<LogoutSaveResult>,
  verifyQueue: (
    identity: CloudSyncQueueIdentity,
    finalizeIfActive: (queueSealed: boolean) => Promise<boolean>,
    isActive: () => boolean
  ) => Promise<boolean>,
  timeoutMs: number,
  finalize: (queueSealed: boolean) => void | Promise<void>,
  onBlocked: (reason: LogoutPreservationFailure) => void | Promise<void>
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let gateActive = true;
  let finalized = false;
  const isActive = () => gateActive && Date.now() < deadline;
  const finalizeIfActive = async (queueSealed: boolean) => {
    if (!isActive() || finalized) return false;
    finalized = true;
    await finalize(queueSealed);
    return true;
  };

  const persistenceCheck = Promise.resolve()
    .then(save)
    .then(async (result): Promise<
      | { confirmed: true; finalizedByQueue: boolean }
      | { confirmed: false; reason: LogoutPreservationFailure }
    > => {
      if (result.synced) {
        return result.status === 'synced'
          ? { confirmed: true, finalizedByQueue: false }
          : { confirmed: false, reason: 'failed' };
      }
      if (
        result.status !== 'offline' ||
        result.durablyQueued !== true ||
        !result.queueIdentity
      ) {
        return { confirmed: false, reason: 'failed' };
      }
      try {
        return (await verifyQueue(result.queueIdentity, finalizeIfActive, isActive))
          ? { confirmed: true, finalizedByQueue: true }
          : { confirmed: false, reason: 'queue-unconfirmed' };
      } catch {
        return { confirmed: false, reason: 'queue-unconfirmed' };
      }
    })
    .catch((): { confirmed: false; reason: LogoutPreservationFailure } => ({
      confirmed: false,
      reason: 'failed',
    }));

  let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
  const timeout = new Promise<{ confirmed: false; reason: 'timeout' }>((resolve) => {
    timeoutHandle = setTimeout(() => {
      gateActive = false;
      resolve({ confirmed: false, reason: 'timeout' });
    }, timeoutMs);
  });
  const result = await Promise.race([persistenceCheck, timeout]);
  if (timeoutHandle) clearTimeout(timeoutHandle);

  if ('reason' in result) {
    gateActive = false;
    await onBlocked(result.reason);
  } else if (result.finalizedByQueue) {
    gateActive = false;
  } else {
    try {
      if (!(await finalizeIfActive(false))) {
        gateActive = false;
        await onBlocked('timeout');
      } else {
        gateActive = false;
      }
    } catch {
      gateActive = false;
      await onBlocked('failed');
    }
  }
}
