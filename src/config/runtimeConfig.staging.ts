import { createStagingFirebaseConfig } from '../firebase/firebaseConfig';
import { createStagingCloudSyncConfiguration } from '../utils/cloudSyncPolicy';
import type { CloudSyncEndpointPolicy } from '../utils/cloudSyncPolicy';

const environment = import.meta.env;

export const firebaseRuntimeMode = 'staging' as const;
export const firebaseConfig = createStagingFirebaseConfig({
  VITE_APP_ENV: environment.VITE_APP_ENV,
  VITE_FIREBASE_API_KEY: environment.VITE_FIREBASE_API_KEY,
  VITE_FIREBASE_AUTH_DOMAIN: environment.VITE_FIREBASE_AUTH_DOMAIN,
  VITE_FIREBASE_PROJECT_ID: environment.VITE_FIREBASE_PROJECT_ID,
  VITE_FIREBASE_STORAGE_BUCKET: environment.VITE_FIREBASE_STORAGE_BUCKET,
  VITE_FIREBASE_MESSAGING_SENDER_ID: environment.VITE_FIREBASE_MESSAGING_SENDER_ID,
  VITE_FIREBASE_APP_ID: environment.VITE_FIREBASE_APP_ID,
  VITE_FIREBASE_STORAGE_ENABLED: environment.VITE_FIREBASE_STORAGE_ENABLED,
});

const stagingCloudSync = createStagingCloudSyncConfiguration({
  VITE_STAGING_CLOUD_SYNC_URL: environment.VITE_STAGING_CLOUD_SYNC_URL,
  VITE_STAGING_CLOUD_SYNC_APPROVED_ORIGIN: environment.VITE_STAGING_CLOUD_SYNC_APPROVED_ORIGIN,
});

export const DEFAULT_CLOUD_SERVER_URL = stagingCloudSync.endpoint;
export const DEFAULT_AUTO_CLOUD_SYNC = false;
export const CLOUD_SYNC_POLICY: CloudSyncEndpointPolicy = {
  mode: 'staging',
  defaultEndpoint: stagingCloudSync.endpoint,
  approvedStagingOrigins: stagingCloudSync.approvedOrigins,
};
