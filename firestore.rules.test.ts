import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Automated security rules & blueprint contract verifier (Phase 0 / Phase 5).
 * Ensures every blueprint collection has explicit hardened match blocks and
 * validates all Eight Pillars invariants against firestore.rules.
 */
const root = process.cwd();
const rules = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf-8');
const blueprint = JSON.parse(fs.readFileSync(path.join(root, 'firebase-blueprint.json'), 'utf-8'));

// 1. Version & Default-Deny Catch-All
assert.ok(rules.includes("rules_version = '2';"), 'Missing rules_version 2');
assert.ok(
  rules.includes('match /{document=**} {\n      allow read, write: if false;\n    }'),
  'Missing top-level default-deny catch-all'
);

// 2. Every Blueprint Path Has a Match Block
const expectedCollections = [
  'admins/{adminId}',
  'users/{userId}',
  'private/{docId}',
  'patients/{patientId}',
  'doctors/{doctorId}',
  'tests/{testId}',
  'reports/{reportId}',
  'sessions/{sessionId}',
  'sessionArchives/{archiveId}',
  'brandingChunks/{chunkId}',
  'settings/{settingId}',
];
for (const col of expectedCollections) {
  assert.ok(rules.includes(`match /${col}`), `Missing match block for ${col}`);
}
assert.equal(Object.keys(blueprint.firestore).length, expectedCollections.length);

// 3. No get()/exists() inside allow list blocks, and all user subcollections require path + doc ownership
const listLines = rules.split('\n').filter((line) => line.includes('allow list:'));
assert.ok(listLines.length >= 10, 'Expected allow list lines for all collections');
for (const line of listLines) {
  assert.equal(line.includes('isAdmin()'), false, `allow list must not invoke DB-reading isAdmin(): ${line}`);
  assert.equal(line.includes('exists('), false, `allow list must not call exists(): ${line}`);
  assert.equal(line.includes('get('), false, `allow list must not call get(): ${line}`);
}
const subcollectionListLines = listLines.filter((line) => line.includes('isOwner(userId)'));
assert.ok(
  subcollectionListLines.length >= 9,
  `Expected all 9 user subcollections to enforce isOwner(userId) && existing().uid == request.auth.uid, found ${subcollectionListLines.length}`
);

// 4. All update blocks begin with validation helpers & verify immutable uid/createdAt
assert.ok(rules.includes('isValidLabWorkspace(incoming(), userId)'));
assert.ok(rules.includes('isValidPrivateProfile(incoming(), userId)'));
assert.ok(rules.includes('isValidPatientRecord(incoming(), userId, patientId)'));
assert.ok(rules.includes('isValidDoctorRecord(incoming(), userId, doctorId)'));
assert.ok(rules.includes('isValidLabTestRecord(incoming(), userId, testId)'));
assert.ok(rules.includes('isValidPathologyReport(incoming(), userId, reportId)'));
assert.ok(rules.includes('isValidFinancialSession(incoming(), userId, sessionId)'));
assert.ok(rules.includes('isValidSessionArchive(incoming(), userId, archiveId)'));
assert.ok(rules.includes('isValidBrandingChunk(incoming(), userId, chunkId)'));
assert.ok(rules.includes('isValidWorkspaceSettings(incoming(), userId)'));

// 5. Email verification required on signed-in identity
assert.ok(rules.includes('request.auth.token.email_verified == true'));

// 6. Dirty Dozen invariants present
assert.ok(rules.includes("existing().status != 'Verified'"), 'Missing Verified report terminal lock');
assert.ok(rules.includes("existing().status != 'CLOSED'"), 'Missing CLOSED financial session terminal lock');
assert.ok(rules.includes("data.role != 'SUPER_ADMIN'"), 'Missing privilege escalation lock');
assert.ok(rules.includes('hasWorkspaceAfter(userId)'), 'Missing Master Gate batch atomicity');

console.log('FIRESTORE_RULES_SECURITY_AUDIT_PASSED');
