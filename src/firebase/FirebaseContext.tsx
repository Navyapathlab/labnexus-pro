import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  boundString,
  db,
  ExpectedFirebaseOwner,
  FirebaseConnectionState,
  googleProvider,
  handleFirestoreError,
  OperationType,
  sanitizeFirestoreId,
  stripUndefinedDeep,
  testConnection,
  verifyFirebaseOwnership,
} from './firebaseClient';
import {
  CloudRecordConflict,
  computeRecordFingerprint,
  evaluateRecordWriteSafety,
  extractVersionNumber,
  loadSyncBaseline,
  parseTimestampMs,
  saveSyncBaseline,
  SyncBaselineMap,
} from './conflictResolver';
import { createIdentityGenerationTracker } from '../utils/cloudRestoreSession';
import type { IdentityGenerationSnapshot } from '../utils/cloudRestoreSession';
import type { CloudRestoreApplyGuard } from '../utils/cloudRestoreSession';
import type { LetterheadGenerationTicket } from '../utils/storageManager';
import {
  BrandingAssetRef,
  offloadBrandingAssetsForFirestore,
  restoreBrandingAssetsFromFirestoreDetailed,
} from './brandingStorage';
import { Doctor, LabFinancialSession, LabSettings, LabTest, PathologyReport, Patient } from '../types';
import type { ServerSessionArchivePayload } from '../utils/sessionManager';
import type { Language } from '../i18n/translations';
import {
  applyBillingAmendmentToReport,
  mergeReportBillingAmendments,
  mergeTombstones,
  parseIsoTimestampMs,
  shouldBlockEmptyOverwrite,
  type ReportBillingAmendment,
  type WorkspaceTombstones,
} from '../utils/syncMerger';

const CONFLICT_MUTABLE_KEYS: Record<string, Set<string>> = {
  patients: new Set([
    'regNo', 'title', 'name', 'age', 'ageUnit', 'gender',
    'mobile', 'email', 'address', 'patientType', 'refDoctorId', 'refDoctorName',
    'centre', 'registrationDate', 'active', 'sessionId', 'financialYear',
    'version', 'clientUpdatedAt',
  ]),
  doctors: new Set([
    'name', 'qualification', 'specialization', 'mobile',
    'address', 'regNo', 'centre', 'active', 'version', 'clientUpdatedAt',
  ]),
  tests: new Set([
    'type', 'category', 'subCategory', 'testName', 'price',
    'parameters', 'active', 'comments', 'version', 'clientUpdatedAt',
  ]),
  reports: new Set([
    'reportNo', 'patientId', 'patientRegNo', 'patientTitle',
    'patientName', 'patientAge', 'patientAgeUnit', 'patientGender',
    'patientMobile', 'refDoctorId', 'refDoctorName', 'centre',
    'sampleDate', 'reportDate', 'status', 'tests', 'clinicalNotes',
    'technicianName', 'pathologistName', 'verifiedBy', 'verifiedAt',
    'totalAmount', 'discount', 'paidAmount', 'dueAmount', 'paymentMode',
    'billNo', 'active', 'version', 'clientUpdatedAt',
  ]),
  sessions: new Set([
    'label', 'financialYear', 'startDate', 'endDate', 'status',
    'patientCount', 'reportCount', 'totalBilled', 'totalPaid',
    'version', 'clientUpdatedAt',
  ]),
  sessionArchives: new Set([
    'sessionId', 'patients', 'reports', 'archivedUpdatedAt', 'version',
  ]),
};

/**
 * Filters a local record through firestore.rules `hasOnly(...)` whitelists
 * so resolveCloudConflict('keep_local') never fails rule validation on extra keys.
 */
export function sanitizeLocalRecordForConflictUpdate(
  colName: string,
  rawRecord: Record<string, any>
): Record<string, any> {
  const allowed = CONFLICT_MUTABLE_KEYS[colName];
  if (!rawRecord || typeof rawRecord !== 'object') return {};
  const mapped: Record<string, any> =
    colName === 'sessions'
      ? {
          ...rawRecord,
          label: rawRecord.label || rawRecord.name || rawRecord.financialYear || rawRecord.id,
          totalBilled: rawRecord.totalBilled ?? rawRecord.totalRevenue ?? 0,
          totalPaid: rawRecord.totalPaid ?? rawRecord.totalCollected ?? 0,
          status: String(rawRecord.status || 'ACTIVE').toUpperCase(),
        }
      : { ...rawRecord };

  const cleaned = stripUndefinedDeep(mapped) as Record<string, any>;
  if (!allowed) {
    const { id: _id, uid: _uid, createdAt: _ca, userId: _userId, ...rest } = cleaned;
    return rest;
  }
  const out: Record<string, any> = {};
  for (const key of Object.keys(cleaned)) {
    if (allowed.has(key)) {
      out[key] = cleaned[key];
    }
  }
  return out;
}

export interface FirebaseCloudCounts {
  patients: number;
  doctors: number;
  tests: number;
  reports: number;
  sessions: number;
  sessionArchives?: number;
}

export interface FirebaseSyncPayload {
  patients: Patient[];
  doctors: Doctor[];
  tests: LabTest[];
  reports: PathologyReport[];
  settings: LabSettings;
  collectionCentres?: string[];
  language?: Language;
  tombstones?: WorkspaceTombstones;
  reportBillingAmendments?: Record<string, ReportBillingAmendment>;
  sessions?: LabFinancialSession[];
  financialSessionArchives?: Record<string, ServerSessionArchivePayload>;
  ownerName?: string;
  expressUserId?: string | null;
  expectedOwner?: ExpectedFirebaseOwner;
  allowEmptyOverwrite?: boolean;
  forceConflictKeys?: string[];
}

export interface FirebaseRestorePayload {
  patients: Patient[];
  doctors: Doctor[];
  tests: LabTest[];
  reports: PathologyReport[];
  workspaceExists?: boolean;
  sessions?: LabFinancialSession[];
  financialSessionArchives?: Record<string, ServerSessionArchivePayload>;
  settings?: Partial<LabSettings>;
  collectionCentres?: string[];
  language?: Language;
  tombstones?: WorkspaceTombstones;
  reportBillingAmendments?: Record<string, ReportBillingAmendment>;
  profile?: {
    ownerName?: string;
    email?: string;
    phone?: string;
    address?: string;
  };
}

interface FirebaseContextValue {
  firebaseUser: User | null;
  isAuthReady: boolean;
  connectionStatus: FirebaseConnectionState;
  cloudSyncState: 'idle' | 'syncing' | 'synced' | 'error';
  lastFirestoreSyncAt: string | null;
  firestoreError: string | null;
  cloudCounts: FirebaseCloudCounts | null;
  cloudConflicts: CloudRecordConflict[];
  addCloudConflicts: (conflicts: CloudRecordConflict[]) => void;
  clearCloudConflicts: () => void;
  resolveCloudConflict: (
    conflictKey: string,
    choice: 'keep_cloud' | 'keep_local',
    expectedOwner?: ExpectedFirebaseOwner
  ) => Promise<{ success: boolean; resolvedRecord?: any; collection?: string; error?: string }>;
  signInWithGoogle: () => Promise<{ success: boolean; error?: string; idToken?: string; uid?: string; email?: string; displayName?: string }>;
  sendFirebaseEmailVerificationLink: (
    email: string,
    password: string
  ) => Promise<{ success: boolean; alreadyVerified?: boolean; idToken?: string; message?: string; error?: string; needsConsoleEnable?: boolean }>;
  reloadFirebaseUser: () => Promise<{ emailVerified: boolean; email?: string; idToken?: string }>;
  getFirebaseIdToken: () => Promise<string | null>;
  signOutFirebase: () => Promise<void>;
  refreshCloudSummary: (expectedOwner?: ExpectedFirebaseOwner) => Promise<void>;
  syncWorkspaceToFirestore: (
    payload: FirebaseSyncPayload
  ) => Promise<{
    success: boolean;
    syncedCount?: number;
    skippedVerified?: number;
    conflicts?: CloudRecordConflict[];
    emptyOverwriteBlocked?: boolean;
    error?: string;
  }>;
  loadWorkspaceFromFirestore: (
    expectedOwner?: ExpectedFirebaseOwner,
    expressUserId?: string | null,
    restoreGuard?: CloudRestoreApplyGuard,
    letterheadGenerationTicket?: LetterheadGenerationTicket | null
  ) => Promise<{
    success: boolean;
    data?: FirebaseRestorePayload;
    error?: string;
  }>;
  getFirebaseRestoreSessionSnapshot: () => IdentityGenerationSnapshot;
}

const FirebaseContext = createContext<FirebaseContextValue | undefined>(undefined);

function buildBaselineFromSnapshot(
  uid: string,
  entries: Array<{ key: string; record: any }>
): SyncBaselineMap {
  const existing = loadSyncBaseline(uid);
  const next: SyncBaselineMap = { ...existing };
  for (const { key, record } of entries) {
    if (!record) continue;
    next[key] = {
      updatedAtMs: parseTimestampMs(record.updatedAt) || parseTimestampMs(record.clientUpdatedAt) || Date.now(),
      version: extractVersionNumber(record),
      fingerprint: computeRecordFingerprint(record),
    };
  }
  saveSyncBaseline(uid, next);
  return next;
}

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const firebaseSessionTrackerRef = useRef(
    createIdentityGenerationTracker(auth.currentUser?.uid)
  );
  const firebaseAuthReadyRef = useRef(false);
  const [connectionStatus, setConnectionStatus] = useState<FirebaseConnectionState>('checking');
  const [cloudSyncState, setCloudSyncState] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [lastFirestoreSyncAt, setLastFirestoreSyncAt] = useState<string | null>(null);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [cloudCounts, setCloudCounts] = useState<FirebaseCloudCounts | null>(null);
  const [cloudConflicts, setCloudConflicts] = useState<CloudRecordConflict[]>([]);

  // Single-flight Firestore sync lock + latest-payload coalescing queue (prevents concurrent batch.set createdAt races)
  const isSyncingFirestoreRef = useRef<boolean>(false);
  const activeFirestoreSyncRef = useRef<Promise<{
    success: boolean;
    syncedCount?: number;
    skippedVerified?: number;
    conflicts?: CloudRecordConflict[];
    emptyOverwriteBlocked?: boolean;
    error?: string;
  }> | null>(null);
  const queuedFirestorePayloadRef = useRef<FirebaseSyncPayload | null>(null);

  useEffect(() => {
    let mounted = true;
    testConnection().then((status) => {
      if (mounted) setConnectionStatus(status);
    });

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!mounted) return;
      firebaseSessionTrackerRef.current.update(user?.uid);
      firebaseAuthReadyRef.current = true;
      setFirebaseUser(user);
      setIsAuthReady(true);
      if (!user) {
        setCloudCounts(null);
        setCloudSyncState('idle');
        setCloudConflicts([]);
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  const getFirebaseRestoreSessionSnapshot = (): IdentityGenerationSnapshot => {
    const snapshot = firebaseSessionTrackerRef.current.getSnapshot();
    const activeUid = auth.currentUser?.uid || null;
    if (!firebaseAuthReadyRef.current || snapshot.identity !== activeUid) {
      return { identity: null, generation: snapshot.generation };
    }
    return snapshot;
  };

  const ownedCollectionQuery = (uid: string, subcollection: string) =>
    query(collection(db, 'users', uid, subcollection), where('uid', '==', uid));

  const addCloudConflicts = useCallback((incoming: CloudRecordConflict[]) => {
    if (!incoming || incoming.length === 0) return;
    setCloudConflicts((prev) => {
      const byKey = new Map<string, CloudRecordConflict>();
      for (const c of prev) byKey.set(c.conflictKey, c);
      for (const c of incoming) byKey.set(c.conflictKey, c);
      return Array.from(byKey.values());
    });
  }, []);

  const clearCloudConflicts = useCallback(() => {
    setCloudConflicts([]);
  }, []);

  const refreshCloudSummary = useCallback(
    async (expectedOwner?: ExpectedFirebaseOwner) => {
      const activeUser = firebaseUser || auth.currentUser;
      if (!isAuthReady || !activeUser || !activeUser.emailVerified) return;
      const ownership = verifyFirebaseOwnership(activeUser, expectedOwner);
      if (!ownership.authorized || !ownership.uid) return;

      const uid = ownership.uid;
      try {
        const [pSnap, dSnap, tSnap, rSnap, sSnap, aSnap] = await Promise.all([
          getDocs(ownedCollectionQuery(uid, 'patients')),
          getDocs(ownedCollectionQuery(uid, 'doctors')),
          getDocs(ownedCollectionQuery(uid, 'tests')),
          getDocs(ownedCollectionQuery(uid, 'reports')),
          getDocs(ownedCollectionQuery(uid, 'sessions')),
          getDocs(ownedCollectionQuery(uid, 'sessionArchives')).catch(() => ({ size: 0 })),
        ]);
        setCloudCounts({
          patients: pSnap.size,
          doctors: dSnap.size,
          tests: tSnap.size,
          reports: rSnap.size,
          sessions: sSnap.size,
          sessionArchives: aSnap.size,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, `users/${uid}`);
      }
    },
    [isAuthReady, firebaseUser]
  );

  useEffect(() => {
    if (isAuthReady && firebaseUser && firebaseUser.emailVerified) {
      refreshCloudSummary().catch((err) => {
        setFirestoreError(err instanceof Error ? err.message : 'Unable to fetch Firebase summary');
      });
    }
  }, [isAuthReady, firebaseUser, refreshCloudSummary]);

  const signInWithGoogle = async (): Promise<{
    success: boolean;
    error?: string;
    idToken?: string;
    uid?: string;
    email?: string;
    displayName?: string;
  }> => {
    setFirestoreError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (!cred.user.emailVerified) {
        return { success: false, error: 'Google account email must be verified to sync with Firestore.' };
      }
      const idToken = await cred.user.getIdToken(true);
      setConnectionStatus('connected');
      return {
        success: true,
        idToken,
        uid: cred.user.uid,
        email: cred.user.email || undefined,
        displayName: cred.user.displayName || undefined,
      };
    } catch (err: any) {
      const msg = err?.message || 'Google Sign-In failed.';
      setFirestoreError(msg);
      return { success: false, error: msg };
    }
  };

  const sendFirebaseEmailVerificationLink = async (
    email: string,
    password: string
  ): Promise<{
    success: boolean;
    alreadyVerified?: boolean;
    idToken?: string;
    message?: string;
    error?: string;
    needsConsoleEnable?: boolean;
  }> => {
    setFirestoreError(null);
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { success: false, error: 'Please enter a valid email address.' };
    }
    if (!password || password.length < 6) {
      return { success: false, error: 'Firebase Email Verification requires a password of at least 6 characters.' };
    }

    try {
      let userCred;
      try {
        userCred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      } catch (createErr: any) {
        if (createErr?.code === 'auth/email-already-in-use') {
          userCred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        } else {
          throw createErr;
        }
      }

      if (userCred.user.emailVerified) {
        const idToken = await userCred.user.getIdToken(true);
        return {
          success: true,
          alreadyVerified: true,
          idToken,
          message: `Email ${cleanEmail} is already verified in Firebase Auth.`,
        };
      }

      await sendEmailVerification(userCred.user);
      return {
        success: true,
        alreadyVerified: false,
        message: `Firebase verification email sent to ${cleanEmail}. Open your inbox, click the link, then click "Check Verification Status".`,
      };
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/operation-not-allowed') {
        return {
          success: false,
          needsConsoleEnable: true,
          error:
            'Firebase Email/Password sign-in is not enabled yet in Firebase Console. Enable Authentication → Sign-in method → Email/Password for this Firebase project, or use Google Sign-In / 6-Digit Email OTP.',
        };
      }
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        return {
          success: false,
          error: 'An account with this email already exists in Firebase Auth with a different password.',
        };
      }
      return { success: false, error: err?.message || 'Failed to initiate Firebase email verification.' };
    }
  };

  const reloadFirebaseUser = async (): Promise<{
    emailVerified: boolean;
    email?: string;
    idToken?: string;
  }> => {
    if (!auth.currentUser) {
      return { emailVerified: false };
    }
    await reload(auth.currentUser);
    const refreshed = auth.currentUser;
    setFirebaseUser(refreshed);
    if (refreshed.emailVerified) {
      const idToken = await refreshed.getIdToken(true);
      return {
        emailVerified: true,
        email: refreshed.email || undefined,
        idToken,
      };
    }
    return {
      emailVerified: false,
      email: refreshed.email || undefined,
    };
  };

  const getFirebaseIdToken = async (): Promise<string | null> => {
    if (!auth.currentUser) return null;
    try {
      return await auth.currentUser.getIdToken(true);
    } catch {
      return null;
    }
  };

  const signOutFirebase = async (): Promise<void> => {
    await signOut(auth);
    setCloudCounts(null);
    setCloudSyncState('idle');
    setFirestoreError(null);
    setCloudConflicts([]);
  };

  const executeSyncWorkspaceToFirestore = async (
    payload: FirebaseSyncPayload
  ): Promise<{
    success: boolean;
    syncedCount?: number;
    skippedVerified?: number;
    conflicts?: CloudRecordConflict[];
    emptyOverwriteBlocked?: boolean;
    error?: string;
  }> => {
    const activeUser = firebaseUser || auth.currentUser;
    const ownership = verifyFirebaseOwnership(activeUser, payload.expectedOwner);
    if (!ownership.authorized || !ownership.uid || !activeUser) {
      const errMsg = ownership.reason || 'Firebase ownership could not be verified. Cloud push blocked.';
      setFirestoreError(errMsg);
      return { success: false, error: errMsg };
    }

    const uid = ownership.uid;
    setCloudSyncState('syncing');
    setFirestoreError(null);

    try {
      const workspaceRef = doc(db, 'users', uid);
      const profileRef = doc(db, 'users', uid, 'private', 'profile');
      const settingsRef = doc(db, 'users', uid, 'settings', 'workspace');

      const [existingPatients, existingDoctors, existingTests, existingReports, existingSessions, existingArchives, existingSettingsSnap] =
        await Promise.all([
          getDocs(ownedCollectionQuery(uid, 'patients')).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, `users/${uid}/patients`)
          ),
          getDocs(ownedCollectionQuery(uid, 'doctors')).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, `users/${uid}/doctors`)
          ),
          getDocs(ownedCollectionQuery(uid, 'tests')).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, `users/${uid}/tests`)
          ),
          getDocs(ownedCollectionQuery(uid, 'reports')).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, `users/${uid}/reports`)
          ),
          getDocs(ownedCollectionQuery(uid, 'sessions')).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, `users/${uid}/sessions`)
          ),
          getDocs(ownedCollectionQuery(uid, 'sessionArchives')).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, `users/${uid}/sessionArchives`)
          ),
          getDoc(settingsRef).catch((err) =>
            handleFirestoreError(err, OperationType.GET, `users/${uid}/settings/workspace`)
          ),
        ]);

      const existingPatientDocs = existingPatients.docs.map((d) => ({ ...d.data(), id: d.id }));
      const existingDoctorDocs = existingDoctors.docs.map((d) => ({ ...d.data(), id: d.id }));
      const existingTestDocs = existingTests.docs.map((d) => ({ ...d.data(), id: d.id }));
      const existingReportDocs = existingReports.docs.map((d) => ({ ...d.data(), id: d.id }));
      const existingSessionDocs = existingSessions.docs.map((d) => ({ ...d.data(), id: d.id }));
      const existingSettingsData = existingSettingsSnap.exists() ? (existingSettingsSnap.data() as any) : null;
      const existingConfig = existingSettingsData?.config && typeof existingSettingsData.config === 'object'
        ? existingSettingsData.config
        : {};

      const mergedTombstones = mergeTombstones(existingConfig.tombstones, payload.tombstones);
      const mergedBillingAmendments = mergeReportBillingAmendments(
        existingConfig.reportBillingAmendments,
        payload.reportBillingAmendments
      );

      // Full-Category Empty-Overwrite Guard across every workspace category
      const existingArchivesMapObj: Record<string, any> = {};
      existingArchives.docs.forEach((d) => {
        existingArchivesMapObj[d.id] = d.data();
      });
      const emptyGuard = shouldBlockEmptyOverwrite(
        {
          patients: existingPatientDocs,
          doctors: existingDoctorDocs,
          tests: existingTestDocs,
          reports: existingReportDocs,
          settings: existingConfig,
          collectionCentres: Array.isArray(existingConfig.collectionCentres) ? existingConfig.collectionCentres : [],
          financialSessions: existingSessionDocs,
          financialSessionArchives: existingArchivesMapObj,
        },
        {
          patients: payload.patients,
          doctors: payload.doctors,
          tests: payload.tests,
          reports: payload.reports,
          settings: payload.settings,
          collectionCentres: payload.collectionCentres,
          financialSessions: payload.sessions,
          financialSessionArchives: payload.financialSessionArchives,
          tombstones: mergedTombstones,
        },
        payload.allowEmptyOverwrite ? 'restore' : undefined
      );
      if (emptyGuard.blocked) {
        const guardError =
          emptyGuard.reason ||
          `Safety guard blocked empty cloud push: Firestore already holds existing data (${emptyGuard.wipedCategories.join(', ')}). Recover cloud data first.`;
        setCloudSyncState('error');
        setFirestoreError(guardError);
        return { success: false, emptyOverwriteBlocked: true, error: guardError };
      }

      const existingPatientMap = new Map(existingPatients.docs.map((d) => [d.id, d.data()]));
      const existingDoctorMap = new Map(existingDoctors.docs.map((d) => [d.id, d.data()]));
      const existingTestMap = new Map(existingTests.docs.map((d) => [d.id, d.data()]));
      const existingReportMap = new Map(existingReports.docs.map((d) => [d.id, d.data()]));
      const existingSessionMap = new Map(existingSessions.docs.map((d) => [d.id, d.data()]));
      const existingArchiveMap = new Map(existingArchives.docs.map((d) => [d.id, d.data()]));
      const existingAssetRefs = (existingConfig?.brandingAssets || {}) as Record<string, BrandingAssetRef>;

      // Step 1 (Atomic Transaction): Ensure Master Workspace (/users/{uid}) and Private Profile
      // exist BEFORE writing ANY subcollections (including brandingChunks) so firestore.rules
      // `hasWorkspaceAfter(userId)` succeeds reliably even on a brand-new user's first cloud sync.
      const wsBase = {
        labName: boundString(payload.settings?.labName || 'LabNexus Pro Diagnostics', 200, 'LabNexus Pro Diagnostics'),
        planStatus: 'ACTIVE',
        totalPatients: Math.max(0, payload.patients.length),
        totalReports: Math.max(0, payload.reports.length),
        updatedAt: serverTimestamp(),
      };
      const profileMutable = {
        ownerName: boundString(payload.ownerName || activeUser.displayName || 'Lab Owner', 150, 'Lab Owner'),
        email: boundString(payload.settings?.email || activeUser.email || '', 180),
        phone: boundString(payload.settings?.phone || '', 32),
        address: boundString(payload.settings?.address || '', 400),
        updatedAt: serverTimestamp(),
      };

      try {
        await runTransaction(db, async (tx) => {
          const [wsDoc, profDoc] = await Promise.all([
            tx.get(workspaceRef),
            tx.get(profileRef),
          ]);

          if (wsDoc.exists()) {
            tx.update(workspaceRef, wsBase as any);
          } else {
            tx.set(workspaceRef, { uid, role: 'LAB_OWNER', ...wsBase, createdAt: serverTimestamp() } as any);
          }

          if (profDoc.exists()) {
            tx.update(profileRef, profileMutable as any);
          } else {
            tx.set(profileRef, { uid, ...profileMutable, createdAt: serverTimestamp() } as any);
          }
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
      }

      // Step 2: Offload large branding assets (images & PDFs) to Firestore brandingChunks
      // (Firestore-first for Starter Tier, obsolete chunk cleanup, and <850 KB doc-size guard).
      const rawSettingsClean = stripUndefinedDeep({ ...(payload.settings || {}) }) as Record<string, any>;
      const offloadResult = await offloadBrandingAssetsForFirestore(
        uid,
        rawSettingsClean,
        existingAssetRefs,
        undefined,
        payload.expressUserId
      );
      if (offloadResult.warnings.length > 0) {
        console.warn('[BrandingStorage] Offload warnings:', offloadResult.warnings);
      }

      // Step 3 (Atomic Transaction): Persist verified, size-guarded Workspace Settings referencing brandingChunks
      // + compact Phase 1 sync metadata (collectionCentres, language, tombstones, reportBillingAmendments) inside config map
      const enrichedFirestoreConfig = stripUndefinedDeep({
        ...(offloadResult.firestoreConfig || {}),
        ...(Array.isArray(payload.collectionCentres)
          ? { collectionCentres: payload.collectionCentres.slice(0, 100) }
          : {}),
        ...(payload.language ? { language: boundString(payload.language, 16, 'en') } : {}),
        ...(Object.keys(mergedTombstones).length > 0 ? { tombstones: mergedTombstones } : {}),
        ...(Object.keys(mergedBillingAmendments).length > 0
          ? { reportBillingAmendments: mergedBillingAmendments }
          : {}),
      });

      const settingsMutableBase = {
        labName: boundString(payload.settings?.labName || 'LabNexus Pro Diagnostics', 200, 'LabNexus Pro Diagnostics'),
        tagline: boundString(payload.settings?.tagline || '', 240),
        theme: boundString(payload.settings?.theme || 'emerald-teal', 64, 'emerald-teal'),
        defaultLandingPage: boundString(payload.settings?.defaultLandingPage || 'dashboard', 64, 'dashboard'),
        autoCloudSync: payload.settings?.autoCloudSync !== false,
        config: enrichedFirestoreConfig,
        updatedAt: serverTimestamp(),
      };

      try {
        await runTransaction(db, async (tx) => {
          const setDocSnap = await tx.get(settingsRef);
          const nextSettingsVersion = setDocSnap.exists()
            ? extractVersionNumber(setDocSnap.data()) + 1
            : 1;
          if (setDocSnap.exists()) {
            tx.update(settingsRef, { ...settingsMutableBase, version: nextSettingsVersion } as any);
          } else {
            tx.set(settingsRef, {
              uid,
              ...settingsMutableBase,
              version: nextSettingsVersion,
              createdAt: serverTimestamp(),
            } as any);
          }
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/settings/workspace`);
      }

      // FIX 3: Per-record version & updatedAt conflict detection across all collections
      const baseline = loadSyncBaseline(uid);
      const forceSet = new Set(payload.forceConflictKeys || []);
      const detectedConflicts: CloudRecordConflict[] = [];
      const baselineUpdates: Array<{ key: string; record: any }> = [];
      const nowIso = new Date().toISOString();

      type BatchOp = {
        kind: 'set' | 'update' | 'delete';
        ref: ReturnType<typeof doc>;
        data: Record<string, unknown>;
        mutableData: Record<string, unknown>;
        path: string;
        conflictKey: string;
        baselineRecord: any;
      };
      const ops: BatchOp[] = [];

      // Enqueue safe deletion propagation for tombstoned records (honoring Verified report & CLOSED session rules)
      const scheduleTombstoneDeletes = (
        colName: 'patients' | 'doctors' | 'tests' | 'reports',
        existingMap: Map<string, any>,
        tombMap?: Record<string, string>
      ) => {
        if (!tombMap) return;
        for (const [rawId, deletedAtIso] of Object.entries(tombMap)) {
          const docId = sanitizeFirestoreId(rawId, colName.slice(0, 3));
          const cloudDoc = existingMap.get(docId);
          if (!cloudDoc) continue;
          if (colName === 'reports' && cloudDoc.status === 'Verified') continue;
          const tombMs = parseIsoTimestampMs(deletedAtIso);
          const cloudMs = parseTimestampMs(cloudDoc.clientUpdatedAt || cloudDoc.updatedAt);
          if (tombMs > 0 && tombMs >= cloudMs) {
            ops.push({
              kind: 'delete',
              ref: doc(db, 'users', uid, colName, docId),
              data: {},
              mutableData: {},
              path: `users/${uid}/${colName}/${docId}`,
              conflictKey: `${colName}:${docId}`,
              baselineRecord: null,
            });
          }
        }
      };

      scheduleTombstoneDeletes('patients', existingPatientMap, mergedTombstones.patients);
      scheduleTombstoneDeletes('doctors', existingDoctorMap, mergedTombstones.doctors);
      scheduleTombstoneDeletes('tests', existingTestMap, mergedTombstones.tests);
      scheduleTombstoneDeletes('reports', existingReportMap, mergedTombstones.reports);

      // 4. Patients
      for (const p of payload.patients) {
        const id = sanitizeFirestoreId(p.id, 'pat');
        const cloudDoc = existingPatientMap.get(id) || null;
        const cKey = `patients:${id}`;
        const decision = evaluateRecordWriteSafety({
          collection: 'patients',
          recordId: id,
          recordLabel: `${p.name || 'Patient'} (${p.regNo || id})`,
          localRecord: p,
          cloudRecord: cloudDoc,
          baseline: baseline[cKey],
          forceOverwrite: forceSet.has(cKey),
        });
        if (decision.action === 'conflict' && decision.conflict) {
          detectedConflicts.push(decision.conflict);
          continue;
        }
        if (decision.action === 'skip_unchanged' || decision.action === 'skip_terminal') {
          baselineUpdates.push({ key: cKey, record: cloudDoc || p });
          continue;
        }

        const ref = doc(db, 'users', uid, 'patients', id);
        const mutable = {
          ...stripUndefinedDeep({
            regNo: boundString(p.regNo || id, 64, id),
            title: boundString(p.title || 'Mr.', 24, 'Mr.'),
            name: boundString(p.name || 'Patient', 160, 'Patient'),
            age: Math.min(150, Math.max(0, Number(p.age) || 0)),
            ageUnit: boundString(p.ageUnit || 'Years', 16, 'Years'),
            gender: boundString(p.gender || 'Male', 16, 'Male'),
            mobile: boundString(p.mobile || '', 32),
            ...(p.email !== undefined ? { email: boundString(p.email, 180) } : {}),
            ...(p.address !== undefined ? { address: boundString(p.address, 400) } : {}),
            patientType: boundString(p.patientType || 'General', 40, 'General'),
            refDoctorId: boundString(p.refDoctorId || '', 128),
            refDoctorName: boundString(p.refDoctorName || 'Self', 160),
            centre: boundString(p.centre || 'Main Lab', 160),
            ...(p.registrationDate !== undefined ? { registrationDate: boundString(p.registrationDate, 40) } : {}),
            active: p.active !== false,
            ...(p.sessionId !== undefined ? { sessionId: boundString(p.sessionId, 64) } : {}),
            ...(p.financialYear !== undefined ? { financialYear: boundString(p.financialYear, 32) } : {}),
            version: decision.nextVersion,
            clientUpdatedAt: boundString((p as any).updatedAt || nowIso, 40, nowIso),
          }),
          updatedAt: serverTimestamp(),
        };
        const baselineRec = { ...p, id, version: decision.nextVersion, updatedAt: nowIso };
        if (decision.action === 'update') {
          ops.push({ kind: 'update', ref, data: mutable, mutableData: mutable, path: `users/${uid}/patients/${id}`, conflictKey: cKey, baselineRecord: baselineRec });
        } else {
          ops.push({ kind: 'set', ref, data: { id, uid, ...mutable, createdAt: serverTimestamp() }, mutableData: mutable, path: `users/${uid}/patients/${id}`, conflictKey: cKey, baselineRecord: baselineRec });
        }
      }

      // 5. Doctors
      for (const d of payload.doctors) {
        const id = sanitizeFirestoreId(d.id, 'doc');
        const cloudDoc = existingDoctorMap.get(id) || null;
        const cKey = `doctors:${id}`;
        const decision = evaluateRecordWriteSafety({
          collection: 'doctors',
          recordId: id,
          recordLabel: d.name || id,
          localRecord: d,
          cloudRecord: cloudDoc,
          baseline: baseline[cKey],
          forceOverwrite: forceSet.has(cKey),
        });
        if (decision.action === 'conflict' && decision.conflict) {
          detectedConflicts.push(decision.conflict);
          continue;
        }
        if (decision.action === 'skip_unchanged' || decision.action === 'skip_terminal') {
          baselineUpdates.push({ key: cKey, record: cloudDoc || d });
          continue;
        }

        const ref = doc(db, 'users', uid, 'doctors', id);
        const mutable = {
          ...stripUndefinedDeep({
            name: boundString(d.name || 'Doctor', 160, 'Doctor'),
            qualification: boundString(d.qualification || '', 160),
            specialization: boundString(d.specialization || '', 160),
            mobile: boundString(d.mobile || '', 32),
            ...(d.address !== undefined ? { address: boundString(d.address, 400) } : {}),
            ...(d.regNo !== undefined ? { regNo: boundString(d.regNo, 80) } : {}),
            centre: boundString(d.centre || 'Main Lab', 160),
            active: d.active !== false,
            version: decision.nextVersion,
            clientUpdatedAt: boundString((d as any).updatedAt || nowIso, 40, nowIso),
          }),
          updatedAt: serverTimestamp(),
        };
        const baselineRec = { ...d, id, version: decision.nextVersion, updatedAt: nowIso };
        if (decision.action === 'update') {
          ops.push({ kind: 'update', ref, data: mutable, mutableData: mutable, path: `users/${uid}/doctors/${id}`, conflictKey: cKey, baselineRecord: baselineRec });
        } else {
          ops.push({ kind: 'set', ref, data: { id, uid, ...mutable, createdAt: serverTimestamp() }, mutableData: mutable, path: `users/${uid}/doctors/${id}`, conflictKey: cKey, baselineRecord: baselineRec });
        }
      }

      // 6. Tests
      for (const t of payload.tests) {
        const id = sanitizeFirestoreId(t.id, 'tst');
        const cloudDoc = existingTestMap.get(id) || null;
        const cKey = `tests:${id}`;
        const decision = evaluateRecordWriteSafety({
          collection: 'tests',
          recordId: id,
          recordLabel: t.testName || id,
          localRecord: t,
          cloudRecord: cloudDoc,
          baseline: baseline[cKey],
          forceOverwrite: forceSet.has(cKey),
        });
        if (decision.action === 'conflict' && decision.conflict) {
          detectedConflicts.push(decision.conflict);
          continue;
        }
        if (decision.action === 'skip_unchanged' || decision.action === 'skip_terminal') {
          baselineUpdates.push({ key: cKey, record: cloudDoc || t });
          continue;
        }

        const ref = doc(db, 'users', uid, 'tests', id);
        const params = Array.isArray(t.parameters)
          ? stripUndefinedDeep(t.parameters.filter((item) => item && typeof item === 'object').slice(0, 150))
          : [];
        const mutable = {
          ...stripUndefinedDeep({
            type: t.type === 'PROFILE' ? 'PROFILE' : 'TEST',
            category: boundString(t.category || 'General', 120, 'General'),
            ...(t.subCategory !== undefined ? { subCategory: boundString(t.subCategory, 120) } : {}),
            testName: boundString(t.testName || id, 220, id),
            price: Math.max(0, Number(t.price) || 0),
            parameters: params,
            active: t.active !== false,
            ...(t.comments !== undefined ? { comments: boundString(t.comments, 4000) } : {}),
            version: decision.nextVersion,
            clientUpdatedAt: boundString((t as any).updatedAt || nowIso, 40, nowIso),
          }),
          updatedAt: serverTimestamp(),
        };
        const baselineRec = { ...t, id, version: decision.nextVersion, updatedAt: nowIso };
        if (decision.action === 'update') {
          ops.push({ kind: 'update', ref, data: mutable, mutableData: mutable, path: `users/${uid}/tests/${id}`, conflictKey: cKey, baselineRecord: baselineRec });
        } else {
          ops.push({ kind: 'set', ref, data: { id, uid, ...mutable, createdAt: serverTimestamp() }, mutableData: mutable, path: `users/${uid}/tests/${id}`, conflictKey: cKey, baselineRecord: baselineRec });
        }
      }

      // 7. Pathology Reports (respect terminal 'Verified' lock + per-record conflict check)
      let skippedVerified = 0;
      for (const r of payload.reports) {
        const id = sanitizeFirestoreId(r.id, 'rep');
        const cloudDoc = existingReportMap.get(id) || null;
        const cKey = `reports:${id}`;
        const decision = evaluateRecordWriteSafety({
          collection: 'reports',
          recordId: id,
          recordLabel: `Report ${r.reportNo || id} (${r.patientName || 'Patient'})`,
          localRecord: r,
          cloudRecord: cloudDoc,
          baseline: baseline[cKey],
          forceOverwrite: forceSet.has(cKey),
        });
        if (decision.action === 'skip_terminal') {
          skippedVerified++;
          baselineUpdates.push({ key: cKey, record: cloudDoc });
          continue;
        }
        if (decision.action === 'conflict' && decision.conflict) {
          detectedConflicts.push(decision.conflict);
          continue;
        }
        if (decision.action === 'skip_unchanged') {
          baselineUpdates.push({ key: cKey, record: cloudDoc || r });
          continue;
        }

        const ref = doc(db, 'users', uid, 'reports', id);
        const testsList = Array.isArray(r.tests)
          ? stripUndefinedDeep(r.tests.filter((item) => item && typeof item === 'object').slice(0, 100))
          : [];
        const mutable = {
          ...stripUndefinedDeep({
            reportNo: boundString(r.reportNo || id, 64, id),
            patientId: boundString(r.patientId || 'pat', 128, 'pat'),
            patientRegNo: boundString(r.patientRegNo || '', 64),
            patientTitle: boundString(r.patientTitle || 'Mr.', 24),
            patientName: boundString(r.patientName || 'Patient', 160, 'Patient'),
            patientAge: Math.min(150, Math.max(0, Number(r.patientAge) || 0)),
            patientAgeUnit: boundString(r.patientAgeUnit || 'Years', 16, 'Years'),
            patientGender: boundString(r.patientGender || 'Male', 16, 'Male'),
            patientMobile: boundString(r.patientMobile || '', 32),
            refDoctorId: boundString(r.refDoctorId || '', 128),
            refDoctorName: boundString(r.refDoctorName || 'Self', 160),
            centre: boundString(r.centre || 'Main Lab', 160),
            sampleDate: boundString(r.sampleDate || '', 40),
            reportDate: boundString(r.reportDate || '', 40),
            status: ['Draft', 'Pending', 'Completed', 'Printed', 'Verified'].includes(r.status) ? r.status : 'Draft',
            tests: testsList,
            ...(r.clinicalNotes !== undefined ? { clinicalNotes: boundString(r.clinicalNotes, 4000) } : {}),
            technicianName: boundString(r.technicianName || '', 160),
            pathologistName: boundString(r.pathologistName || '', 160),
            ...(r.verifiedBy !== undefined ? { verifiedBy: boundString(r.verifiedBy, 160) } : {}),
            ...(r.verifiedAt !== undefined ? { verifiedAt: boundString(r.verifiedAt, 40) } : {}),
            totalAmount: Math.max(0, Number(r.totalAmount) || 0),
            discount: Math.max(0, Number(r.discount) || 0),
            paidAmount: Math.max(0, Number(r.paidAmount) || 0),
            dueAmount: Math.max(0, Number(r.dueAmount) || 0),
            paymentMode: boundString(r.paymentMode || 'Cash', 32, 'Cash'),
            billNo: boundString(r.billNo || '', 64),
            active: r.active !== false,
            version: decision.nextVersion,
            clientUpdatedAt: boundString(r.updatedAt || nowIso, 40, nowIso),
          }),
          updatedAt: serverTimestamp(),
        };
        const baselineRec = { ...r, id, version: decision.nextVersion, updatedAt: nowIso };
        if (decision.action === 'update') {
          ops.push({ kind: 'update', ref, data: mutable, mutableData: mutable, path: `users/${uid}/reports/${id}`, conflictKey: cKey, baselineRecord: baselineRec });
        } else {
          ops.push({ kind: 'set', ref, data: { id, uid, ...mutable, createdAt: serverTimestamp() }, mutableData: mutable, path: `users/${uid}/reports/${id}`, conflictKey: cKey, baselineRecord: baselineRec });
        }
      }

      // 8. Financial Sessions (respect terminal 'CLOSED' lock + normalized fingerprint for skip_unchanged)
      for (const s of payload.sessions || []) {
        const id = sanitizeFirestoreId(s.id, 'ses');
        const cloudDoc = existingSessionMap.get(id) || null;
        const cKey = `sessions:${id}`;
        const rawStatus = String(s.status || 'ACTIVE').toUpperCase();
        const normalizedStatus = ['ACTIVE', 'ARCHIVED', 'CLOSED'].includes(rawStatus) ? rawStatus : 'ACTIVE';
        const normalizedLocalSession = {
          id,
          label: boundString(s.name || s.financialYear || id, 80, id),
          financialYear: boundString(s.financialYear || id, 32, id),
          startDate: boundString(s.startDate || '2026-04-01', 40, '2026-04-01'),
          endDate: boundString(s.endDate || '2027-03-31', 40, '2027-03-31'),
          status: normalizedStatus,
          patientCount: Math.max(0, Number(s.patientCount) || 0),
          reportCount: Math.max(0, Number(s.reportCount) || 0),
          totalBilled: Math.max(0, Number(s.totalRevenue) || 0),
          totalPaid: Math.max(0, Number((s as any).totalCollected) || 0),
        };
        const decision = evaluateRecordWriteSafety({
          collection: 'sessions',
          recordId: id,
          recordLabel: s.name || s.financialYear || id,
          localRecord: normalizedLocalSession,
          cloudRecord: cloudDoc,
          baseline: baseline[cKey],
          forceOverwrite: forceSet.has(cKey),
        });
        if (decision.action === 'skip_terminal' || decision.action === 'skip_unchanged') {
          baselineUpdates.push({ key: cKey, record: cloudDoc || normalizedLocalSession });
          continue;
        }
        if (decision.action === 'conflict' && decision.conflict) {
          detectedConflicts.push(decision.conflict);
          continue;
        }

        const ref = doc(db, 'users', uid, 'sessions', id);
        const mutable = {
          label: normalizedLocalSession.label,
          financialYear: normalizedLocalSession.financialYear,
          startDate: normalizedLocalSession.startDate,
          endDate: normalizedLocalSession.endDate,
          status: normalizedLocalSession.status,
          patientCount: normalizedLocalSession.patientCount,
          reportCount: normalizedLocalSession.reportCount,
          totalBilled: normalizedLocalSession.totalBilled,
          totalPaid: normalizedLocalSession.totalPaid,
          version: decision.nextVersion,
          clientUpdatedAt: boundString(nowIso, 40, nowIso),
          updatedAt: serverTimestamp(),
        };
        const baselineRec = { ...normalizedLocalSession, version: decision.nextVersion, updatedAt: nowIso };
        if (decision.action === 'update') {
          ops.push({ kind: 'update', ref, data: mutable, mutableData: mutable, path: `users/${uid}/sessions/${id}`, conflictKey: cKey, baselineRecord: baselineRec });
        } else {
          ops.push({ kind: 'set', ref, data: { id, uid, ...mutable, createdAt: serverTimestamp() }, mutableData: mutable, path: `users/${uid}/sessions/${id}`, conflictKey: cKey, baselineRecord: baselineRec });
        }
      }

      // 9. Financial Session Archives (FIX 5: full archived FY patient & report recovery)
      for (const [rawSessionId, archive] of Object.entries(payload.financialSessionArchives || {})) {
        if (!archive) continue;
        const id = sanitizeFirestoreId(rawSessionId, 'arch');
        const cloudDoc = existingArchiveMap.get(id) || null;
        const cKey = `sessionArchives:${id}`;
        const safePatients = Array.isArray(archive.patients)
          ? stripUndefinedDeep(archive.patients.filter((x) => x && typeof x === 'object').slice(0, 500))
          : [];
        const safeReports = Array.isArray(archive.reports)
          ? stripUndefinedDeep(archive.reports.filter((x) => x && typeof x === 'object').slice(0, 500))
          : [];

        // Guard: do not overwrite a non-empty cloud archive with an empty local archive
        if (
          cloudDoc &&
          ((cloudDoc.patients?.length || 0) > 0 || (cloudDoc.reports?.length || 0) > 0) &&
          safePatients.length === 0 &&
          safeReports.length === 0
        ) {
          continue;
        }

        const localArchiveObj = {
          id,
          sessionId: archive.sessionId || rawSessionId,
          patients: safePatients,
          reports: safeReports,
          archivedUpdatedAt: archive.updatedAt || nowIso,
        };
        const decision = evaluateRecordWriteSafety({
          collection: 'sessionArchives',
          recordId: id,
          recordLabel: `Financial Archive (${rawSessionId})`,
          localRecord: localArchiveObj,
          cloudRecord: cloudDoc,
          baseline: baseline[cKey],
          forceOverwrite: forceSet.has(cKey),
        });
        if (decision.action === 'conflict' && decision.conflict) {
          detectedConflicts.push(decision.conflict);
          continue;
        }
        if (decision.action === 'skip_unchanged' || decision.action === 'skip_terminal') {
          baselineUpdates.push({ key: cKey, record: cloudDoc || localArchiveObj });
          continue;
        }

        const ref = doc(db, 'users', uid, 'sessionArchives', id);
        const mutable = {
          sessionId: boundString(archive.sessionId || rawSessionId, 128, id),
          patients: safePatients,
          reports: safeReports,
          archivedUpdatedAt: boundString(archive.updatedAt || nowIso, 40, nowIso),
          version: decision.nextVersion,
          updatedAt: serverTimestamp(),
        };
        const baselineRec = { ...localArchiveObj, version: decision.nextVersion, updatedAt: nowIso };
        if (decision.action === 'update') {
          ops.push({ kind: 'update', ref, data: mutable, mutableData: mutable, path: `users/${uid}/sessionArchives/${id}`, conflictKey: cKey, baselineRecord: baselineRec });
        } else {
          ops.push({ kind: 'set', ref, data: { id, uid, ...mutable, createdAt: serverTimestamp() }, mutableData: mutable, path: `users/${uid}/sessionArchives/${id}`, conflictKey: cKey, baselineRecord: baselineRec });
        }
      }

      // Deduplicate ops by document path (keep latest) so two batches never race on the same doc
      const dedupedOpsMap = new Map<string, BatchOp>();
      for (const op of ops) {
        dedupedOpsMap.set(op.path, op);
      }
      const dedupedOps = Array.from(dedupedOpsMap.values());

      // Execute Firestore batches (max 200 ops per batch for reliable rule evaluation & network speed)
      const BATCH_LIMIT = 200;
      for (let i = 0; i < dedupedOps.length; i += BATCH_LIMIT) {
        const chunk = dedupedOps.slice(i, i + BATCH_LIMIT);
        const batch = writeBatch(db);
        for (const op of chunk) {
          if (op.kind === 'delete') {
            batch.delete(op.ref);
          } else if (op.kind === 'set') {
            batch.set(op.ref, op.data as any);
          } else {
            batch.update(op.ref, op.data as any);
          }
        }
        try {
          await batch.commit();
          for (const op of chunk) {
            if (op.kind !== 'delete' && op.baselineRecord) {
              baselineUpdates.push({ key: op.conflictKey, record: op.baselineRecord });
            }
          }
        } catch (batchErr: any) {
          const isPermDenied =
            batchErr?.code === 'permission-denied' ||
            String(batchErr?.message || '').toLowerCase().includes('missing or insufficient permissions');

          if (!isPermDenied) {
            handleFirestoreError(batchErr, OperationType.WRITE, chunk[0]?.path || `users/${uid}`);
          }

          // Reconcile per-document on permission-denied: handles concurrent multi-tab creates
          // (where a doc was created seconds earlier and batch.set would overwrite createdAt)
          // and pinpoints the EXACT failing doc path if a true rule rejection occurs.
          for (const op of chunk) {
            if (op.kind === 'delete') {
              continue;
            }
            try {
              const liveSnap = await getDoc(op.ref);
              if (liveSnap.exists()) {
                const liveData = liveSnap.data() as any;
                // Respect terminal locks in case another tab just verified/closed this record
                if (op.conflictKey.startsWith('reports:') && liveData?.status === 'Verified') {
                  baselineUpdates.push({ key: op.conflictKey, record: liveData });
                  continue;
                }
                if (op.conflictKey.startsWith('sessions:') && String(liveData?.status || '').toUpperCase() === 'CLOSED') {
                  baselineUpdates.push({ key: op.conflictKey, record: liveData });
                  continue;
                }
                await updateDoc(op.ref, op.mutableData as any);
              } else {
                await setDoc(op.ref, op.data as any);
              }
              baselineUpdates.push({ key: op.conflictKey, record: op.baselineRecord });
            } catch (docErr) {
              handleFirestoreError(docErr, OperationType.WRITE, op.path);
            }
          }
        }
      }

      if (baselineUpdates.length > 0) {
        buildBaselineFromSnapshot(uid, baselineUpdates);
      }

      if (detectedConflicts.length > 0) {
        addCloudConflicts(detectedConflicts);
      }

      setCloudSyncState('synced');
      setLastFirestoreSyncAt(new Date().toLocaleTimeString());
      await refreshCloudSummary(payload.expectedOwner);
      return {
        success: true,
        syncedCount: dedupedOps.length + 3,
        skippedVerified,
        conflicts: detectedConflicts,
      };
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : 'Firebase sync failed.';
      setCloudSyncState('error');
      setFirestoreError(msg);
      return { success: false, error: msg };
    }
  };

  // Public single-flight serialized wrapper so overlapping triggers NEVER race on batch.set createdAt
  const syncWorkspaceToFirestore = async (
    payload: FirebaseSyncPayload
  ): Promise<{
    success: boolean;
    syncedCount?: number;
    skippedVerified?: number;
    conflicts?: CloudRecordConflict[];
    emptyOverwriteBlocked?: boolean;
    error?: string;
  }> => {
    if (isSyncingFirestoreRef.current) {
      queuedFirestorePayloadRef.current = payload;
      if (activeFirestoreSyncRef.current) {
        return await activeFirestoreSyncRef.current;
      }
    }

    isSyncingFirestoreRef.current = true;
    const drainPromise = (async () => {
      let result = await executeSyncWorkspaceToFirestore(payload);
      while (queuedFirestorePayloadRef.current) {
        const nextPayload = queuedFirestorePayloadRef.current;
        queuedFirestorePayloadRef.current = null;
        result = await executeSyncWorkspaceToFirestore(nextPayload);
      }
      return result;
    })().finally(() => {
      isSyncingFirestoreRef.current = false;
      activeFirestoreSyncRef.current = null;
    });

    activeFirestoreSyncRef.current = drainPromise;
    return await drainPromise;
  };

  const resolveCloudConflict = async (
    conflictKey: string,
    choice: 'keep_cloud' | 'keep_local',
    expectedOwner?: ExpectedFirebaseOwner
  ): Promise<{ success: boolean; resolvedRecord?: any; collection?: string; error?: string }> => {
    const activeUser = firebaseUser || auth.currentUser;
    const ownership = verifyFirebaseOwnership(activeUser, expectedOwner);
    if (!ownership.authorized || !ownership.uid) {
      return { success: false, error: ownership.reason || 'Firebase ownership not verified.' };
    }
    const uid = ownership.uid;
    const target = cloudConflicts.find((c) => c.conflictKey === conflictKey);
    if (!target) {
      return { success: false, error: 'Conflict item no longer exists.' };
    }

    if (choice === 'keep_cloud') {
      buildBaselineFromSnapshot(uid, [{ key: conflictKey, record: target.cloudRecord }]);
      setCloudConflicts((prev) => prev.filter((c) => c.conflictKey !== conflictKey));
      return { success: true, resolvedRecord: target.cloudRecord, collection: target.collection };
    }

    // choice === 'keep_local': perform atomic Firestore transaction to promote local record cleanly
    try {
      const colName = target.collection;
      const docRef = doc(db, 'users', uid, colName, target.recordId);
      const nowIso = new Date().toISOString();

      await runTransaction(db, async (tx) => {
        const snap = await tx.get(docRef);
        if (!snap.exists()) return;
        const currentCloud = snap.data() as any;
        // Never override terminal Verified reports or CLOSED financial sessions
        if (colName === 'reports' && currentCloud.status === 'Verified') {
          throw new Error('Verified pathology reports are permanently locked and cannot be overwritten.');
        }
        if (colName === 'sessions' && String(currentCloud.status || '').toUpperCase() === 'CLOSED') {
          throw new Error('Closed financial sessions are locked and cannot be overwritten.');
        }
        const nextVer = extractVersionNumber(currentCloud) + 1;
        const sanitizedFields = sanitizeLocalRecordForConflictUpdate(colName, target.localRecord || {});
        const updatePayload: Record<string, any> = {
          ...sanitizedFields,
          version: nextVer,
          updatedAt: serverTimestamp(),
        };
        if (colName !== 'sessionArchives') {
          updatePayload.clientUpdatedAt = nowIso;
        }
        tx.update(docRef, updatePayload as any);
      });

      buildBaselineFromSnapshot(uid, [
        {
          key: conflictKey,
          record: {
            ...target.localRecord,
            version: target.cloudVersion + 1,
            updatedAt: nowIso,
          },
        },
      ]);
      setCloudConflicts((prev) => prev.filter((c) => c.conflictKey !== conflictKey));
      return { success: true, resolvedRecord: target.localRecord, collection: target.collection };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to resolve conflict in Firestore.' };
    }
  };

  const loadWorkspaceFromFirestore = async (
    expectedOwner?: ExpectedFirebaseOwner,
    expressUserId?: string | null,
    restoreGuard?: CloudRestoreApplyGuard,
    letterheadGenerationTicket?: LetterheadGenerationTicket | null
  ): Promise<{
    success: boolean;
    data?: FirebaseRestorePayload;
    error?: string;
  }> => {
    const ownerId = typeof expressUserId === 'string' ? expressUserId.trim() : '';
    if (
      !ownerId ||
      !restoreGuard ||
      restoreGuard.session.expressUserId !== ownerId ||
      (letterheadGenerationTicket && letterheadGenerationTicket.ownerId !== ownerId) ||
      !restoreGuard.isCurrent()
    ) {
      return { success: false, error: 'A current, authenticated Express restore session is required.' };
    }

    const activeUser = firebaseUser || auth.currentUser;
    const ownership = verifyFirebaseOwnership(activeUser, expectedOwner);
    if (!ownership.authorized || !ownership.uid) {
      const errMsg = ownership.reason || 'Firebase ownership could not be verified. Cloud recovery blocked.';
      setFirestoreError(errMsg);
      return { success: false, error: errMsg };
    }

    const uid = ownership.uid;
    setCloudSyncState('syncing');
    setFirestoreError(null);

    try {
      const [wsSnap, pSnap, dSnap, tSnap, rSnap, sSnap, aSnap, setSnap, profSnap] = await Promise.all([
        getDoc(doc(db, 'users', uid)).catch((err) =>
          handleFirestoreError(err, OperationType.GET, `users/${uid}`)
        ),
        getDocs(ownedCollectionQuery(uid, 'patients')).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/patients`)
        ),
        getDocs(ownedCollectionQuery(uid, 'doctors')).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/doctors`)
        ),
        getDocs(ownedCollectionQuery(uid, 'tests')).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/tests`)
        ),
        getDocs(ownedCollectionQuery(uid, 'reports')).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/reports`)
        ),
        getDocs(ownedCollectionQuery(uid, 'sessions')).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/sessions`)
        ),
        getDocs(ownedCollectionQuery(uid, 'sessionArchives')).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/sessionArchives`)
        ),
        getDoc(doc(db, 'users', uid, 'settings', 'workspace')).catch((err) =>
          handleFirestoreError(err, OperationType.GET, `users/${uid}/settings/workspace`)
        ),
        getDoc(doc(db, 'users', uid, 'private', 'profile')).catch(() => null),
      ]);

      const toIso = (val: any) =>
        val && typeof val.toDate === 'function' ? val.toDate().toISOString() : String(val || new Date().toISOString());

      const baselineEntries: Array<{ key: string; record: any }> = [];

      const patients: Patient[] = pSnap.docs.map((d) => {
        const raw = d.data() as any;
        baselineEntries.push({ key: `patients:${d.id}`, record: raw });
        return { ...raw, id: d.id, createdAt: toIso(raw.createdAt), updatedAt: toIso(raw.updatedAt) } as Patient;
      });
      const doctors: Doctor[] = dSnap.docs.map((d) => {
        const raw = d.data() as any;
        baselineEntries.push({ key: `doctors:${d.id}`, record: raw });
        return { ...raw, id: d.id } as Doctor;
      });
      const tests: LabTest[] = tSnap.docs.map((d) => {
        const raw = d.data() as any;
        baselineEntries.push({ key: `tests:${d.id}`, record: raw });
        return { ...raw, id: d.id } as LabTest;
      });
      const reports: PathologyReport[] = rSnap.docs.map((d) => {
        const raw = d.data() as any;
        baselineEntries.push({ key: `reports:${d.id}`, record: raw });
        return {
          ...raw,
          id: d.id,
          createdAt: toIso(raw.createdAt),
          updatedAt: toIso(raw.updatedAt),
        } as PathologyReport;
      });
      const sessions: LabFinancialSession[] = sSnap.docs.map((d) => {
        const raw = d.data() as any;
        baselineEntries.push({ key: `sessions:${d.id}`, record: raw });
        return {
          id: d.id,
          name: raw.label || raw.financialYear || d.id,
          financialYear: raw.financialYear || d.id,
          startDate: raw.startDate || '',
          endDate: raw.endDate || '',
          status: ['ARCHIVED', 'CLOSED'].includes(String(raw.status || '').toUpperCase())
            ? 'archived'
            : 'active',
          patientCount: Number(raw.patientCount || 0),
          reportCount: Number(raw.reportCount || 0),
          totalRevenue: Number(raw.totalBilled || 0),
          createdAt: toIso(raw.createdAt),
        } as LabFinancialSession;
      });

      const financialSessionArchives: Record<string, ServerSessionArchivePayload> = {};
      for (const d of aSnap.docs) {
        const raw = d.data() as any;
        const sessionKey = String(raw.sessionId || d.id);
        baselineEntries.push({ key: `sessionArchives:${d.id}`, record: raw });
        financialSessionArchives[sessionKey] = {
          sessionId: sessionKey,
          updatedAt: raw.archivedUpdatedAt || toIso(raw.updatedAt),
          patients: Array.isArray(raw.patients) ? raw.patients : [],
          reports: Array.isArray(raw.reports) ? raw.reports : [],
        };
      }

      if (baselineEntries.length > 0) {
        buildBaselineFromSnapshot(uid, baselineEntries);
      }

      const rawSettingsConfig = setSnap.exists()
        ? ((setSnap.data() as any)?.config as Record<string, any> | undefined)
        : undefined;
      const restoredTombstones: WorkspaceTombstones =
        rawSettingsConfig?.tombstones && typeof rawSettingsConfig.tombstones === 'object'
          ? rawSettingsConfig.tombstones
          : {};
      const restoredBillingAmendments: Record<string, ReportBillingAmendment> =
        rawSettingsConfig?.reportBillingAmendments && typeof rawSettingsConfig.reportBillingAmendments === 'object'
          ? rawSettingsConfig.reportBillingAmendments
          : {};
      const restoredCollectionCentres: string[] | undefined = Array.isArray(rawSettingsConfig?.collectionCentres)
        ? rawSettingsConfig.collectionCentres
        : undefined;
      const restoredLanguage: Language | undefined =
        rawSettingsConfig?.language === 'en' || rawSettingsConfig?.language === 'hi'
          ? rawSettingsConfig.language
          : undefined;

      // Apply post-verification billing settlements onto restored Verified reports
      const amendedReports = reports.map((r) => applyBillingAmendmentToReport(r, restoredBillingAmendments));

      // Rehydrate branding assets (images & PDFs) with strict chunk integrity validation
      // and Express-user-scoped IndexedDB caching (never substituting firebaseUid)
      const restoreBrandingResult = await restoreBrandingAssetsFromFirestoreDetailed(
        uid,
        rawSettingsConfig,
        undefined,
        ownerId,
        {
          generationTicket: letterheadGenerationTicket || null,
          isSessionCurrent: restoreGuard.isCurrent,
        }
      );
      if (restoreBrandingResult.warnings.length > 0) {
        console.warn('[BrandingStorage] Restore integrity warnings:', restoreBrandingResult.warnings);
      }
      const hydratedSettings = restoreBrandingResult.settings as Partial<LabSettings> | undefined;

      const profileData = profSnap && profSnap.exists() ? (profSnap.data() as any) : undefined;
      setCloudSyncState('synced');
      setLastFirestoreSyncAt(new Date().toLocaleTimeString());
      return {
        success: true,
        data: {
          workspaceExists: wsSnap.exists(),
          patients,
          doctors,
          tests,
          reports: amendedReports,
          sessions,
          financialSessionArchives,
          settings: hydratedSettings,
          collectionCentres: restoredCollectionCentres,
          language: restoredLanguage,
          tombstones: restoredTombstones,
          reportBillingAmendments: restoredBillingAmendments,
          profile: profileData
            ? {
                ownerName: profileData.ownerName,
                email: profileData.email,
                phone: profileData.phone,
                address: profileData.address,
              }
            : undefined,
        },
      };
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : 'Failed to load workspace from Firestore.';
      setCloudSyncState('error');
      setFirestoreError(msg);
      return { success: false, error: msg };
    }
  };

  return (
    <FirebaseContext.Provider
      value={{
        firebaseUser,
        isAuthReady,
        connectionStatus,
        cloudSyncState,
        lastFirestoreSyncAt,
        firestoreError,
        cloudCounts,
        cloudConflicts,
        addCloudConflicts,
        clearCloudConflicts,
        resolveCloudConflict,
        signInWithGoogle,
        sendFirebaseEmailVerificationLink,
        reloadFirebaseUser,
        getFirebaseIdToken,
        signOutFirebase,
        refreshCloudSummary,
        syncWorkspaceToFirestore,
        loadWorkspaceFromFirestore,
        getFirebaseRestoreSessionSnapshot,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
};

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside a FirebaseProvider');
  }
  return ctx;
}
