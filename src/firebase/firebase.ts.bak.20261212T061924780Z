/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import type { Firestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import type { FirebaseStorage } from 'firebase/storage';

export const firebaseConfig = {
  apiKey: 'AIzaSyC6wYFl7Cmk7PeZmSKPD6Q8x4TbMfl1YfE',
  authDomain: 'labnexus-pro-3d74f.firebaseapp.com',
  projectId: 'labnexus-pro-3d74f',
  storageBucket: 'labnexus-pro-3d74f.firebasestorage.app',
  messagingSenderId: '74861201372',
  appId: '1:74861201372:web:144ad954af3f7a6b9c7119',
} as const;

// Initialize Firebase strictly once across the entire application lifecycle.
export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Standard (default) Firestore database for labnexus-pro-3d74f with persistent multi-tab offline cache.
let resolvedDb: Firestore;
try {
  if (typeof window !== 'undefined' && typeof indexedDB !== 'undefined') {
    resolvedDb = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } else {
    resolvedDb = getFirestore(app);
  }
} catch {
  resolvedDb = getFirestore(app);
}

/**
 * Firebase Cloud Storage requires the Blaze pricing plan.
 * Keep Cloud Storage disabled by default (Spark-plan safe) so the app never
 * initializes Storage or attempts unavailable Storage network calls.
 * Branding assets (logos, letterheads, footers, signatures, and PDF letterheads)
 * are stored and restored losslessly via verified Firestore `brandingChunks`.
 *
 * To opt in later after upgrading to Blaze and publishing Storage rules, set:
 *   VITE_FIREBASE_STORAGE_ENABLED=true
 */
export function isFirebaseStorageEnabled(): boolean {
  try {
    const env = (import.meta as any)?.env;
    return env?.VITE_FIREBASE_STORAGE_ENABLED === 'true';
  } catch {
    return false;
  }
}

let cachedStorage: FirebaseStorage | null = null;
export function getFirebaseStorageIfEnabled(): FirebaseStorage | null {
  if (!isFirebaseStorageEnabled()) return null;
  if (!cachedStorage) {
    try {
      cachedStorage = getStorage(app);
    } catch {
      return null;
    }
  }
  return cachedStorage;
}

export const db: Firestore = resolvedDb;
export const auth = getAuth(app);
export const storage: FirebaseStorage | null = getFirebaseStorageIfEnabled();
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
