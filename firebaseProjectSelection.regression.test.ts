import assert from 'node:assert/strict';
import { resolveFirebaseProjectId } from './src/server/firebaseTokenVerifier.ts';

assert.equal(
  resolveFirebaseProjectId({
    PATHOXPERT_ENV: 'staging',
    FIREBASE_PROJECT_ID: 'pathoxpert-staging',
  }),
  'pathoxpert-staging'
);
assert.equal(
  resolveFirebaseProjectId({
    PATHOXPERT_ENV: 'staging',
  }),
  null
);
assert.equal(
  resolveFirebaseProjectId({
    PATHOXPERT_ENV: 'staging',
    FIREBASE_PROJECT_ID: 'labnexus-pro-3d74f',
  }),
  null
);
assert.equal(
  resolveFirebaseProjectId({
    PATHOXPERT_ENV: 'stagng',
  }),
  null
);
assert.equal(
  resolveFirebaseProjectId({
    PATHOXPERT_ENV: 'production',
    FIREBASE_PROJECT_ID: 'labnexus-pro-3d74f',
  }),
  'labnexus-pro-3d74f'
);
assert.equal(
  resolveFirebaseProjectId({ PATHOXPERT_ENV: 'production' }),
  'labnexus-pro-3d74f'
);

console.log('FIREBASE_PROJECT_SELECTION_REGRESSION_SUMMARY: passed');
