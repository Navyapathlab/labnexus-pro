import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_CLOUD_SERVER_URL as productionCloudEndpoint,
  firebaseConfig as productionFirebaseConfig,
} from './src/config/runtimeConfig.ts';
import { DEFAULT_SETTINGS } from './src/data/seedData.ts';
import { STAGING_FIREBASE_PROJECT_ID } from './src/firebase/firebaseConfig.ts';

const [mode, outputArgument] = process.argv.slice(2);
if (mode !== 'staging' && mode !== 'production') {
  throw new Error('Expected build mode argument.');
}
if (!outputArgument) {
  throw new Error('Expected build output directory argument.');
}

const outputDirectory = path.resolve(outputArgument);
const outputFiles: string[] = [];
function collectFiles(directory: string): void {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) collectFiles(fullPath);
    else if (/\.(?:js|html|css|json)$/i.test(entry.name)) outputFiles.push(fullPath);
  }
}

collectFiles(outputDirectory);
assert.ok(outputFiles.length > 0, 'Build output directory contains no inspectable assets.');
const bundleText = outputFiles.map((file) => fs.readFileSync(file, 'utf8')).join('\n');
const productionSettings = Object.values(productionFirebaseConfig).filter(Boolean);

if (mode === 'staging') {
  for (const setting of productionSettings) {
    assert.ok(!bundleText.includes(setting), 'Staging build contains production Firebase configuration.');
  }
  assert.ok(
    !bundleText.includes(productionCloudEndpoint),
    'Staging build contains the production Cloud Sync endpoint.'
  );
  assert.ok(
    bundleText.includes(STAGING_FIREBASE_PROJECT_ID),
    'Staging build does not contain its required Firebase project identifier.'
  );
  assert.ok(
    /autoCloudSync.{0,24}(?:false|!1)/.test(bundleText),
    'Staging build does not default autoCloudSync to false.'
  );
  assert.ok(
    /cloudServerUrl.{0,24}(?:""|'')/.test(bundleText),
    'Staging build does not default the Cloud Sync endpoint to empty.'
  );
  console.log('STAGING_BUILD_ISOLATION_SUMMARY: passed');
} else {
  for (const setting of productionSettings) {
    assert.ok(bundleText.includes(setting), 'Production build configuration differs from the production runtime config.');
  }
  assert.ok(
    bundleText.includes(productionCloudEndpoint),
    'Production build is missing its configured Cloud Sync endpoint.'
  );
  assert.ok(
    !bundleText.includes(STAGING_FIREBASE_PROJECT_ID),
    'Production build contains staging Firebase configuration.'
  );
  assert.ok(DEFAULT_SETTINGS.autoCloudSync === true, 'Production autoCloudSync default changed.');
  assert.ok(
    DEFAULT_SETTINGS.cloudServerUrl === productionCloudEndpoint,
    'Production Cloud Sync default changed.'
  );
  console.log('PRODUCTION_BUILD_CONFIGURATION_SUMMARY: passed');
}
