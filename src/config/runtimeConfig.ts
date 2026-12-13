import type { FirebaseConfig } from '../firebase/firebaseConfig';
import type { CloudSyncEndpointPolicy } from '../utils/cloudSyncPolicy';

export const firebaseRuntimeMode: 'production' | 'staging' = 'production';

export const firebaseConfig: FirebaseConfig = {
  apiKey: 'AIzaSyC6wYFl7Cmk7PeZmSKPD6Q8x4TbMfl1YfE',
  authDomain: 'labnexus-pro-3d74f.firebaseapp.com',
  projectId: 'labnexus-pro-3d74f',
  storageBucket: 'labnexus-pro-3d74f.firebasestorage.app',
  messagingSenderId: '74861201372',
  appId: '1:74861201372:web:144ad954af3f7a6b9c7119',
};

export const DEFAULT_CLOUD_SERVER_URL =
  'https://ais-pre-2c2vnmrryggio3wxh5gtbq-889665398064.asia-southeast1.run.app';
export const DEFAULT_AUTO_CLOUD_SYNC = true;

export const CLOUD_SYNC_POLICY: CloudSyncEndpointPolicy = {
  mode: 'production',
  defaultEndpoint: DEFAULT_CLOUD_SERVER_URL,
  approvedStagingOrigins: [],
};
