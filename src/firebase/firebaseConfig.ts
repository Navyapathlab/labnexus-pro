export const STAGING_FIREBASE_PROJECT_ID = 'pathoxpert-staging';

export interface StagingFirebaseConfigEnvironment {
  VITE_APP_ENV?: string;
  VITE_FIREBASE_API_KEY?: string;
  VITE_FIREBASE_AUTH_DOMAIN?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_STORAGE_BUCKET?: string;
  VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  VITE_FIREBASE_APP_ID?: string;
  VITE_FIREBASE_STORAGE_ENABLED?: string;
}

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

function requiredValue(value: string | undefined, key: string): string {
  const normalized = value?.trim();
  if (!normalized) {
    throw new Error(`Missing required staging Firebase setting: ${key}.`);
  }
  return normalized;
}

export function createStagingFirebaseConfig(
  environment: StagingFirebaseConfigEnvironment
): FirebaseConfig {
  if (environment.VITE_APP_ENV?.trim() !== 'staging') {
    throw new Error('Staging Firebase configuration requires VITE_APP_ENV=staging.');
  }

  const config = {
    apiKey: requiredValue(environment.VITE_FIREBASE_API_KEY, 'VITE_FIREBASE_API_KEY'),
    authDomain: requiredValue(environment.VITE_FIREBASE_AUTH_DOMAIN, 'VITE_FIREBASE_AUTH_DOMAIN'),
    projectId: requiredValue(environment.VITE_FIREBASE_PROJECT_ID, 'VITE_FIREBASE_PROJECT_ID'),
    storageBucket: requiredValue(environment.VITE_FIREBASE_STORAGE_BUCKET, 'VITE_FIREBASE_STORAGE_BUCKET'),
    messagingSenderId: requiredValue(
      environment.VITE_FIREBASE_MESSAGING_SENDER_ID,
      'VITE_FIREBASE_MESSAGING_SENDER_ID'
    ),
    appId: requiredValue(environment.VITE_FIREBASE_APP_ID, 'VITE_FIREBASE_APP_ID'),
  };

  if (config.projectId !== STAGING_FIREBASE_PROJECT_ID) {
    throw new Error('Staging Firebase project ID does not match the required staging project.');
  }
  if (config.authDomain !== `${STAGING_FIREBASE_PROJECT_ID}.firebaseapp.com`) {
    throw new Error('Staging Firebase auth domain does not match the required staging project.');
  }
  if (!config.storageBucket.startsWith(`${STAGING_FIREBASE_PROJECT_ID}.`)) {
    throw new Error('Staging Firebase Storage bucket does not match the required staging project.');
  }
  const appIdProjectNumber = config.appId.match(/^1:(\d+):web:/)?.[1];
  if (!appIdProjectNumber || appIdProjectNumber !== config.messagingSenderId) {
    throw new Error('Staging Firebase App ID does not match its messaging sender ID.');
  }
  if (environment.VITE_FIREBASE_STORAGE_ENABLED?.trim() === 'true') {
    throw new Error('Firebase Storage must remain disabled in staging.');
  }

  return config;
}

export function isFirebaseStorageEnabledForMode(mode: string, setting?: string): boolean {
  return mode !== 'staging' && setting === 'true';
}
