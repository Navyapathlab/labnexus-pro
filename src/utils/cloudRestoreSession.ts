export interface IdentityGenerationSnapshot {
  identity: string | null;
  generation: number;
}

export interface CloudRestoreSessionSnapshot {
  expressUserId: string;
  firebaseUid: string;
  expressGeneration: number;
  firebaseGeneration: number;
}

export interface CloudRestoreApplyGuard {
  session: CloudRestoreSessionSnapshot;
  isCurrent: () => boolean;
}

export function createIdentityGenerationTracker(initialIdentity?: string | null) {
  let identity = normalizeIdentity(initialIdentity);
  let generation = 0;

  return {
    getSnapshot(): IdentityGenerationSnapshot {
      return { identity, generation };
    },
    update(nextIdentity?: string | null): void {
      const next = normalizeIdentity(nextIdentity);
      if (next === identity) return;
      identity = next;
      generation += 1;
    },
    invalidate(): void {
      generation += 1;
    },
  };
}

export function isCloudRestoreSessionCurrent(
  expected: CloudRestoreSessionSnapshot | null | undefined,
  current: CloudRestoreSessionSnapshot | null | undefined
): boolean {
  if (!expected || !current) return false;
  const expectedExpressId = normalizeIdentity(expected.expressUserId);
  const expectedFirebaseUid = normalizeIdentity(expected.firebaseUid);
  const currentExpressId = normalizeIdentity(current.expressUserId);
  const currentFirebaseUid = normalizeIdentity(current.firebaseUid);

  return Boolean(
    expectedExpressId &&
      expectedFirebaseUid &&
      currentExpressId &&
      currentFirebaseUid &&
      expectedExpressId === currentExpressId &&
      expectedFirebaseUid === currentFirebaseUid &&
      Number.isSafeInteger(expected.expressGeneration) &&
      Number.isSafeInteger(expected.firebaseGeneration) &&
      expected.expressGeneration === current.expressGeneration &&
      expected.firebaseGeneration === current.firebaseGeneration
  );
}

function normalizeIdentity(value?: string | null): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}
