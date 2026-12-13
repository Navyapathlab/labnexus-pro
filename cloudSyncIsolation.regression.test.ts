import assert from 'node:assert/strict';
import {
  CLOUD_SYNC_POLICY as productionPolicy,
} from './src/config/runtimeConfig.ts';
import {
  createStagingCloudSyncConfiguration,
  fetchCloudSyncTarget,
  normalizeCloudSyncEndpoint,
} from './src/utils/cloudSyncPolicy.ts';
import {
  isCloudSyncRelayOriginAllowed,
  resolveCloudSyncRelayAllowedOrigins,
} from './src/server/cloudSyncRelayPolicy.ts';

const noEndpoint = createStagingCloudSyncConfiguration({});
assert.equal(noEndpoint.endpoint, '');
assert.deepEqual(noEndpoint.approvedOrigins, []);

const disabledStagingPolicy = {
  mode: 'staging' as const,
  defaultEndpoint: noEndpoint.endpoint,
  approvedStagingOrigins: noEndpoint.approvedOrigins,
};
const productionOrigin = new URL(productionPolicy.defaultEndpoint).origin;
assert.equal(normalizeCloudSyncEndpoint(undefined, disabledStagingPolicy), '');
assert.equal(normalizeCloudSyncEndpoint(productionPolicy.defaultEndpoint, disabledStagingPolicy), '');

assert.throws(
  () => createStagingCloudSyncConfiguration({
    VITE_STAGING_CLOUD_SYNC_URL: 'http://staging-api.example.test',
    VITE_STAGING_CLOUD_SYNC_APPROVED_ORIGIN: 'http://staging-api.example.test',
  }),
  /valid HTTPS URLs/
);
assert.throws(
  () => createStagingCloudSyncConfiguration({
    VITE_STAGING_CLOUD_SYNC_URL: 'https://staging-api.example.test',
    VITE_STAGING_CLOUD_SYNC_APPROVED_ORIGIN: 'https://other-api.example.test',
  }),
  /does not match/
);

const requests: string[] = [];
const mockFetch: typeof fetch = async (input) => {
  requests.push(String(input));
  return new Response(null, { status: 204 });
};

const productionTargets = [
  { flow: 'offline-key retrieval', url: `${productionPolicy.defaultEndpoint}/api/auth/offline-queue-key` },
  { flow: 'queue replay', url: `${productionPolicy.defaultEndpoint}/api/lab/save` },
  { flow: 'online sync', url: `${productionPolicy.defaultEndpoint}/api/reports/save-public` },
];
for (const { flow, url } of productionTargets) {
  const response = await fetchCloudSyncTarget(
    url,
    '/api/cloud-sync/relay',
    { method: 'POST' },
    disabledStagingPolicy,
    mockFetch
  );
  assert.equal(response, null, `staging must reject production targets for ${flow}`);
}
assert.deepEqual(requests, [], 'staging must not send requests to an unapproved remote endpoint');

const approvedStaging = createStagingCloudSyncConfiguration({
  VITE_STAGING_CLOUD_SYNC_URL: 'https://staging-api.example.test/base',
  VITE_STAGING_CLOUD_SYNC_APPROVED_ORIGIN: 'https://staging-api.example.test',
});
const enabledStagingPolicy = {
  mode: 'staging' as const,
  defaultEndpoint: approvedStaging.endpoint,
  approvedStagingOrigins: approvedStaging.approvedOrigins,
};
const acceptedResponse = await fetchCloudSyncTarget(
  `${approvedStaging.endpoint}/api/lab/save`,
  '/api/cloud-sync/relay',
  { method: 'POST' },
  enabledStagingPolicy,
  mockFetch
);
assert.equal(acceptedResponse?.status, 204);
assert.deepEqual(requests, ['/api/cloud-sync/relay']);

const stagingWithoutRelay = resolveCloudSyncRelayAllowedOrigins({ PATHOXPERT_ENV: 'staging' });
assert.equal(stagingWithoutRelay.size, 0);
assert.throws(
  () => resolveCloudSyncRelayAllowedOrigins({ PATHOXPERT_ENV: 'stagin' }),
  /environment configuration is invalid/
);
assert.equal(
  isCloudSyncRelayOriginAllowed(new URL(productionOrigin), stagingWithoutRelay),
  false
);

const stagingConfiguredToProduction = resolveCloudSyncRelayAllowedOrigins({
  PATHOXPERT_ENV: 'staging',
  PATHOXPERT_STAGING_CLOUD_SYNC_ORIGIN: productionOrigin,
});
assert.equal(stagingConfiguredToProduction.size, 0);

const approvedRelayOrigin = 'https://staging-api.example.test';
const stagingRelayPolicy = resolveCloudSyncRelayAllowedOrigins({
  PATHOXPERT_ENV: 'staging',
  PATHOXPERT_STAGING_CLOUD_SYNC_ORIGIN: approvedRelayOrigin,
});
assert.equal(
  isCloudSyncRelayOriginAllowed(new URL(approvedRelayOrigin), stagingRelayPolicy),
  true
);
assert.equal(
  isCloudSyncRelayOriginAllowed(new URL(productionOrigin), stagingRelayPolicy),
  false
);

const productionRelayPolicy = resolveCloudSyncRelayAllowedOrigins({ PATHOXPERT_ENV: 'production' });
assert.equal(
  isCloudSyncRelayOriginAllowed(new URL(productionOrigin), productionRelayPolicy),
  true
);

console.log('CLOUD_SYNC_ISOLATION_REGRESSION_SUMMARY: passed');
