import type { User } from 'firebase/auth';
import { doc, getDocFromServer } from 'firebase/firestore';
import {
  app,
  auth,
  db,
  firebaseConfig,
  getFirebaseStorageIfEnabled,
  googleProvider,
  isFirebaseStorageEnabled,
  storage,
} from './firebase';

export {
  app,
  auth,
  db,
  firebaseConfig,
  getFirebaseStorageIfEnabled,
  googleProvider,
  isFirebaseStorageEnabled,
  storage,
};

export interface ExpectedFirebaseOwner {
  email?: string | null;
  firebaseUid?: string | null;
}

export interface FirebaseOwnershipCheck {
  authorized: boolean;
  uid?: string;
  email?: string;
  mismatch: boolean;
  reason?: string;
}

/**
 * Strictly validates that the active Firebase Auth session belongs to the logged-in LabNexus user:
 * 1. Firebase user must exist and have a verified email.
 * 2. LabNexus user must have a registered email that matches firebaseUser.email (case-insensitive).
 * 3. If currentUser.firebaseUid is already bound, firebaseUser.uid MUST strictly match it.
 */
export function verifyFirebaseOwnership(
  firebaseUser: Pick<User, 'uid' | 'email' | 'emailVerified'> | null | undefined,
  expectedOwner?: ExpectedFirebaseOwner | null
): FirebaseOwnershipCheck {
  if (!firebaseUser) {
    return {
      authorized: false,
      mismatch: false,
      reason: 'No Firebase Cloud session is active. Sign in with your registered Google account first.',
    };
  }
  if (!firebaseUser.emailVerified) {
    return {
      authorized: false,
      mismatch: false,
      reason: 'Firebase account email is not verified. Cloud sync is blocked until email verification is complete.',
    };
  }

  const fbEmail = String(firebaseUser.email || '').trim().toLowerCase();
  if (!fbEmail) {
    return {
      authorized: false,
      mismatch: false,
      reason: 'Active Firebase session does not expose a verified email address.',
    };
  }

  if (expectedOwner) {
    const appEmail = String(expectedOwner.email || '').trim().toLowerCase();
    const boundUid = String(expectedOwner.firebaseUid || '').trim();

    if (!appEmail) {
      return {
        authorized: false,
        mismatch: false,
        reason: 'Your laboratory account does not have a verified email address yet. Cloud operations are blocked.',
      };
    }

    if (fbEmail !== appEmail) {
      return {
        authorized: false,
        mismatch: true,
        reason: `Firebase session (${fbEmail}) does not match your signed-in LabNexus account (${appEmail}). Cloud access blocked to protect user data.`,
      };
    }

    if (boundUid && firebaseUser.uid !== boundUid) {
      return {
        authorized: false,
        mismatch: true,
        reason: `Firebase UID mismatch: this account is permanently bound to UID ${boundUid}, but active Firebase session is ${firebaseUser.uid}. Cloud access blocked.`,
      };
    }
  }

  return {
    authorized: true,
    uid: firebaseUser.uid,
    email: fbEmail,
    mismatch: false,
  };
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export type FirebaseConnectionState = 'checking' | 'connected' | 'offline' | 'error';

export async function testConnection(): Promise<FirebaseConnectionState> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return 'connected';
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return 'offline';
    }
    // Permission-denied or not-found from Firestore server proves online reachability
    return 'connected';
  }
}

// Validation Synchronicity helpers aligned with firebase-blueprint.json limits
export function sanitizeFirestoreId(raw: string, fallbackPrefix = 'rec'): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 128);
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}_${Date.now()}`;
}

export function boundString(value: unknown, maxLen: number, fallback = ''): string {
  const str = value === undefined || value === null ? fallback : String(value);
  return str.length > maxLen ? str.slice(0, maxLen) : str;
}

export function stripUndefinedDeep<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (input && typeof input === 'object') {
    // Only recurse into plain objects; preserve Firestore FieldValue (e.g. serverTimestamp()),
    // Timestamp, DocumentReference, GeoPoint, Date, and other class instances intact.
    const proto = Object.getPrototypeOf(input);
    if (proto !== Object.prototype && proto !== null) {
      return input;
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return input;
}
