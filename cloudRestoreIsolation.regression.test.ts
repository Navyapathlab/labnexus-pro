import assert from 'node:assert/strict';
import {
  createIdentityGenerationTracker,
  isCloudRestoreSessionCurrent,
  type CloudRestoreSessionSnapshot,
} from './src/utils/cloudRestoreSession.ts';

function createRestoreHarness(initialExpressId: string, initialFirebaseUid: string) {
  const expressSession = createIdentityGenerationTracker(initialExpressId);
  const firebaseSession = createIdentityGenerationTracker(initialFirebaseUid);
  const appliedOwners: string[] = [];
  const persistedOwners: string[] = [];

  const readCurrent = (): CloudRestoreSessionSnapshot | null => {
    const express = expressSession.getSnapshot();
    const firebase = firebaseSession.getSnapshot();
    if (!express.identity || !firebase.identity) return null;
    return {
      expressUserId: express.identity,
      firebaseUid: firebase.identity,
      expressGeneration: express.generation,
      firebaseGeneration: firebase.generation,
    };
  };
  const capture = (): CloudRestoreSessionSnapshot => {
    const snapshot = readCurrent();
    assert.ok(snapshot);
    return snapshot;
  };
  const apply = (expected: CloudRestoreSessionSnapshot, payloadOwner: string): boolean => {
    const current = readCurrent();
    if (!current || !isCloudRestoreSessionCurrent(expected, current)) return false;
    appliedOwners.push(payloadOwner);
    persistedOwners.push(current.expressUserId);
    return true;
  };

  return { expressSession, firebaseSession, capture, apply, appliedOwners, persistedOwners };
}

const userA = { expressUserId: 'express-a', firebaseUid: 'firebase-a' };
const userB = { expressUserId: 'express-b', firebaseUid: 'firebase-b' };

{
  const harness = createRestoreHarness(userA.expressUserId, userA.firebaseUid);
  const pendingRestore = harness.capture();
  harness.expressSession.update(userB.expressUserId);
  harness.firebaseSession.update(userB.firebaseUid);

  assert.equal(harness.apply(pendingRestore, userA.expressUserId), false);
  assert.deepEqual(harness.appliedOwners, []);
  assert.deepEqual(harness.persistedOwners, [], 'stale User A restore must not persist under User B');
}

{
  const harness = createRestoreHarness(userA.expressUserId, userA.firebaseUid);
  const pendingRestore = harness.capture();
  harness.expressSession.update(null);
  harness.firebaseSession.update(null);

  assert.equal(harness.apply(pendingRestore, userA.expressUserId), false);
  assert.deepEqual(harness.appliedOwners, []);
}

{
  const harness = createRestoreHarness(userA.expressUserId, userA.firebaseUid);
  const pendingRestore = harness.capture();
  harness.firebaseSession.update('firebase-a-new-session');

  assert.equal(harness.apply(pendingRestore, userA.expressUserId), false);
  assert.deepEqual(harness.appliedOwners, []);
}

{
  const harness = createRestoreHarness(userA.expressUserId, userA.firebaseUid);
  const pendingRestore = harness.capture();
  harness.expressSession.update('express-a-new-session');

  assert.equal(harness.apply(pendingRestore, userA.expressUserId), false);
  assert.deepEqual(harness.appliedOwners, []);
}

{
  const harness = createRestoreHarness(userA.expressUserId, userA.firebaseUid);
  const pendingRestore = harness.capture();

  assert.equal(harness.apply(pendingRestore, userA.expressUserId), true);
  assert.deepEqual(harness.appliedOwners, [userA.expressUserId]);
  assert.deepEqual(harness.persistedOwners, [userA.expressUserId]);
}

{
  const harness = createRestoreHarness(userA.expressUserId, userA.firebaseUid);
  const pendingRestore = harness.capture();
  harness.expressSession.invalidate();

  assert.equal(harness.apply(pendingRestore, userA.expressUserId), false);
  assert.deepEqual(harness.persistedOwners, []);
}

console.log('CLOUD_RESTORE_ISOLATION_REGRESSION_SUMMARY: 6/6 passed');
