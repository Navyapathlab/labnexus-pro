import assert from 'node:assert/strict';
import {
  createStagingFirebaseConfig,
  isFirebaseStorageEnabledForMode,
} from './src/firebase/firebaseConfig.ts';
import { verifyFirebaseIdToken } from './src/server/firebaseTokenVerifier.ts';

const validFrontendEnvironment = {
  VITE_APP_ENV: 'staging',
  VITE_FIREBASE_API_KEY: 'test-api-key',
  VITE_FIREBASE_AUTH_DOMAIN: 'pathoxpert-staging.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'pathoxpert-staging',
  VITE_FIREBASE_STORAGE_BUCKET: 'pathoxpert-staging.firebasestorage.app',
  VITE_FIREBASE_MESSAGING_SENDER_ID: '123456789',
  VITE_FIREBASE_APP_ID: '1:123456789:web:test',
};

const stagingConfig = createStagingFirebaseConfig(validFrontendEnvironment);
assert.equal(stagingConfig.projectId, 'pathoxpert-staging');
assert.equal(isFirebaseStorageEnabledForMode('staging', 'true'), false);
assert.equal(isFirebaseStorageEnabledForMode('production', 'true'), true);

assert.throws(
  () => createStagingFirebaseConfig({ ...validFrontendEnvironment, VITE_APP_ENV: 'production' }),
  /VITE_APP_ENV=staging/
);
assert.throws(
  () => createStagingFirebaseConfig({ ...validFrontendEnvironment, VITE_FIREBASE_PROJECT_ID: 'wrong-project' }),
  /project ID does not match/
);
assert.throws(
  () => createStagingFirebaseConfig({
    ...validFrontendEnvironment,
    VITE_FIREBASE_AUTH_DOMAIN: 'wrong-project.firebaseapp.com',
  }),
  /auth domain does not match/
);
assert.throws(
  () => createStagingFirebaseConfig({
    ...validFrontendEnvironment,
    VITE_FIREBASE_STORAGE_BUCKET: 'wrong-project.firebasestorage.app',
  }),
  /Storage bucket does not match/
);
assert.throws(
  () => createStagingFirebaseConfig({
    ...validFrontendEnvironment,
    VITE_FIREBASE_MESSAGING_SENDER_ID: '987654321',
  }),
  /App ID does not match/
);
assert.throws(
  () => createStagingFirebaseConfig({ ...validFrontendEnvironment, VITE_FIREBASE_APP_ID: ' ' }),
  /VITE_FIREBASE_APP_ID/
);
assert.throws(
  () => createStagingFirebaseConfig({
    ...validFrontendEnvironment,
    VITE_FIREBASE_STORAGE_ENABLED: 'true',
  }),
  /Storage must remain disabled/
);

async function withFirebaseEnvironment(
  values: { PATHOXPERT_ENV?: string; FIREBASE_PROJECT_ID?: string },
  operation: () => Promise<void>
): Promise<void> {
  const originalEnvironment = process.env.PATHOXPERT_ENV;
  const originalProjectId = process.env.FIREBASE_PROJECT_ID;
  try {
    if (values.PATHOXPERT_ENV === undefined) delete process.env.PATHOXPERT_ENV;
    else process.env.PATHOXPERT_ENV = values.PATHOXPERT_ENV;
    if (values.FIREBASE_PROJECT_ID === undefined) delete process.env.FIREBASE_PROJECT_ID;
    else process.env.FIREBASE_PROJECT_ID = values.FIREBASE_PROJECT_ID;
    await operation();
  } finally {
    if (originalEnvironment === undefined) delete process.env.PATHOXPERT_ENV;
    else process.env.PATHOXPERT_ENV = originalEnvironment;
    if (originalProjectId === undefined) delete process.env.FIREBASE_PROJECT_ID;
    else process.env.FIREBASE_PROJECT_ID = originalProjectId;
  }
}

async function assertServerProjectConfiguration(
  values: { PATHOXPERT_ENV?: string; FIREBASE_PROJECT_ID?: string },
  expectedError: RegExp
): Promise<void> {
  await withFirebaseEnvironment(values, async () => {
    const result = await verifyFirebaseIdToken('');
    assert.equal(result.valid, false);
    if (!result.valid) assert.match(result.error, expectedError);
  });
}

await assertServerProjectConfiguration(
  { PATHOXPERT_ENV: 'staging' },
  /project configuration is missing/
);
await assertServerProjectConfiguration(
  { PATHOXPERT_ENV: 'staging', FIREBASE_PROJECT_ID: 'wrong-project' },
  /project configuration is missing/
);
await assertServerProjectConfiguration(
  { FIREBASE_PROJECT_ID: 'pathoxpert-staging' },
  /project configuration is missing/
);
await assertServerProjectConfiguration(
  { PATHOXPERT_ENV: 'staging', FIREBASE_PROJECT_ID: 'pathoxpert-staging' },
  /Malformed Firebase ID token/
);
await assertServerProjectConfiguration(
  { PATHOXPERT_ENV: 'production' },
  /Malformed Firebase ID token/
);

console.log('STAGING_FIREBASE_CONFIGURATION_REGRESSION_SUMMARY: passed');
