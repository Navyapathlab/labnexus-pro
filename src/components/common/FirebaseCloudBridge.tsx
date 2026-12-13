/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Cloud, CheckCircle2, Loader2, RefreshCw, X, AlertCircle, ShieldAlert, GitCompare } from 'lucide-react';
import { useLab } from '../../context/LabContext';
import { useFirebase } from '../../firebase/FirebaseContext';
import { verifyFirebaseOwnership } from '../../firebase/firebaseClient';
import {
  CloudRecordConflict,
  loadSyncBaseline,
  mergeCollectionByVersionAndTimestamp,
} from '../../firebase/conflictResolver';
import {
  exportAllSessionArchivesForServer,
  resolveUserSessionScopeKey,
} from '../../utils/sessionManager';
import {
  mergeReportBillingAmendments,
  mergeTombstones,
} from '../../utils/syncMerger';
import { isCloudRestoreSessionCurrent } from '../../utils/cloudRestoreSession';
import type { CloudRestoreApplyGuard, CloudRestoreSessionSnapshot } from '../../utils/cloudRestoreSession';
import type { Language } from '../../i18n/translations';

/**
 * Hardened Cloud Sync Bridge enforcing:
 * 1. Strict Firebase Session Ownership (auto sign-out on mismatched email/UID or user switch).
 * 2. Strict Recovery-Before-Sync Gate (auto-push stays LOCKED if recovery fails, with Retry option).
 * 3. Per-record timestamp & version merge + explicit Conflict Resolution UI (never silently overwrites newer cloud records).
 * 4. Reliable Offline Reconnect Sync (replays recovery & push when internet returns).
 * 5. Complete Firestore coverage including financialSessionArchives, collectionCentres, language, tombstones & branding assets.
 */
export const FirebaseCloudBridge: React.FC = () => {
  const {
    principalType,
    currentUser,
    patients,
    doctors,
    tests,
    reports,
    sessions,
    settings,
    collectionCentres,
    language,
    tombstones,
    reportBillingAmendments,
    isOnline,
    linkFirebaseIdentity,
    applyCloudRestorePayload,
    letterheadGenerationTicket,
    isExpressSessionValidatedForRestore,
    getCloudRestoreAccountSnapshot,
    isCloudRestoreAccountCurrent,
  } = useLab();

  const {
    firebaseUser,
    isAuthReady,
    cloudSyncState,
    lastFirestoreSyncAt,
    cloudConflicts,
    addCloudConflicts,
    resolveCloudConflict,
    signInWithGoogle,
    signOutFirebase,
    syncWorkspaceToFirestore,
    loadWorkspaceFromFirestore,
    getFirebaseRestoreSessionSnapshot,
  } = useFirebase();

  const [dismissedBanner, setDismissedBanner] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [recoveryState, setRecoveryState] = useState<'idle' | 'recovering' | 'succeeded' | 'failed'>('idle');
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [bridgeNotice, setBridgeNotice] = useState<{ type: 'success' | 'error' | 'warning'; text: string } | null>(null);
  const [resolvingConflictKey, setResolvingConflictKey] = useState<string | null>(null);

  const previousUserIdRef = useRef<string | null>(null);
  const linkedPairRef = useRef<string | null>(null);
  const initialPullCompletedKeyRef = useRef<string | null>(null);
  const autoPushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isPullingRef = useRef(false);
  const activeRestoreKeysRef = useRef(new Set<string>());

  const expectedOwner =
    principalType === 'user' && currentUser
      ? { email: currentUser.email, firebaseUid: currentUser.firebaseUid }
      : null;

  const ownership = verifyFirebaseOwnership(firebaseUser, expectedOwner);
  const isMatchingFirebaseSession = Boolean(
    isAuthReady && principalType === 'user' && currentUser && ownership.authorized
  );

  const captureRestoreApplyGuard = (
    expectedExpressUserId?: string | null,
    expectedFirebaseUid?: string | null
  ): CloudRestoreApplyGuard | null => {
    if (!isExpressSessionValidatedForRestore) return null;
    const account = getCloudRestoreAccountSnapshot();
    const firebase = getFirebaseRestoreSessionSnapshot();
    const expressUserId = typeof expectedExpressUserId === 'string'
      ? expectedExpressUserId.trim()
      : '';
    const firebaseUid = typeof expectedFirebaseUid === 'string'
      ? expectedFirebaseUid.trim()
      : '';
    if (
      !expressUserId ||
      !firebaseUid ||
      account.identity !== expressUserId ||
      firebase.identity !== firebaseUid
    ) {
      return null;
    }

    const session: CloudRestoreSessionSnapshot = {
      expressUserId,
      firebaseUid,
      expressGeneration: account.generation,
      firebaseGeneration: firebase.generation,
    };
    const isCurrent = () => {
      if (!isExpressSessionValidatedForRestore) return false;
      const currentAccount = getCloudRestoreAccountSnapshot();
      const currentFirebase = getFirebaseRestoreSessionSnapshot();
      if (!currentAccount.identity || !currentFirebase.identity) return false;
      const current: CloudRestoreSessionSnapshot = {
        expressUserId: currentAccount.identity,
        firebaseUid: currentFirebase.identity,
        expressGeneration: currentAccount.generation,
        firebaseGeneration: currentFirebase.generation,
      };
      return (
        isCloudRestoreSessionCurrent(session, current) &&
        isCloudRestoreAccountCurrent(session.expressUserId, session.expressGeneration)
      );
    };
    return { session, isCurrent };
  };

  // FIX 1: Automatically sign out mismatched Firebase sessions on user change or email/UID mismatch
  useEffect(() => {
    const currentId = currentUser?.id || null;
    const prevId = previousUserIdRef.current;

    if (prevId && prevId !== currentId) {
      linkedPairRef.current = null;
      initialPullCompletedKeyRef.current = null;
      setRecoveryState('idle');
      setRecoveryError(null);
      setDismissedBanner(false);
      // Sign out lingering Firebase Auth session when switching accounts or logging out
      if (firebaseUser) {
        signOutFirebase().catch(() => {});
      }
    }
    previousUserIdRef.current = currentId;

    if (!currentUser) {
      linkedPairRef.current = null;
      initialPullCompletedKeyRef.current = null;
      setRecoveryState('idle');
      setRecoveryError(null);
      return;
    }

    if (isAuthReady && principalType === 'user' && firebaseUser && ownership.mismatch) {
      linkedPairRef.current = null;
      initialPullCompletedKeyRef.current = null;
      setRecoveryState('idle');
      setBridgeNotice({
        type: 'warning',
        text:
          ownership.reason ||
          'Signed out a mismatched Firebase Google session to protect account data. Connect using your registered email.',
      });
      signOutFirebase().catch(() => {});
    }
  }, [
    isAuthReady,
    principalType,
    currentUser?.id,
    currentUser?.email,
    currentUser?.firebaseUid,
    firebaseUser?.uid,
    ownership.mismatch,
    ownership.reason,
    signOutFirebase,
  ]);

  // 1. Auto-bind permanent Firebase Auth UID when a matching verified Firebase session exists
  useEffect(() => {
    if (!isMatchingFirebaseSession || !currentUser || !firebaseUser) return;
    const pairKey = `${currentUser.id}:${firebaseUser.uid}`;
    if (linkedPairRef.current === pairKey && currentUser.firebaseUid === firebaseUser.uid) return;
    linkedPairRef.current = pairKey;

    if (!currentUser.firebaseUid) {
      firebaseUser
        .getIdToken(true)
        .then((token) => linkFirebaseIdentity(token))
        .catch(() => {});
    }
  }, [isMatchingFirebaseSession, currentUser?.id, currentUser?.firebaseUid, firebaseUser, linkFirebaseIdentity]);

  // Helper to run strict Cloud Recovery (FIX 2 + FIX 3 + FIX 5)
  const runCloudRecovery = useCallback(async () => {
    if (!isMatchingFirebaseSession || !currentUser || !firebaseUser || !expectedOwner) return false;

    const restoreGuard = captureRestoreApplyGuard(currentUser.id, firebaseUser.uid);
    if (!restoreGuard) return false;
    const pullKey = `${currentUser.id}:${firebaseUser.uid}`;
    if (activeRestoreKeysRef.current.has(pullKey)) return false;
    activeRestoreKeysRef.current.add(pullKey);
    isPullingRef.current = true;
    setRecoveryState('recovering');
    setRecoveryError(null);

    try {
      const res = await loadWorkspaceFromFirestore(
        expectedOwner,
        currentUser.id,
        restoreGuard,
        letterheadGenerationTicket
      );
      if (!restoreGuard.isCurrent()) return false;
      if (!res.success || !res.data) {
        // FIX 2: Keep initialPullCompletedKeyRef UNSET on failure so auto-push remains strictly LOCKED!
        initialPullCompletedKeyRef.current = null;
        setRecoveryState('failed');
        setRecoveryError(res.error || 'Could not recover cloud workspace from Firestore. Auto-sync is paused to protect cloud data.');
        return false;
      }

      const baseline = loadSyncBaseline(firebaseUser.uid);
      const mergedTombstones = mergeTombstones(tombstones, res.data.tombstones);
      const mergedBillingAmendments = mergeReportBillingAmendments(
        reportBillingAmendments,
        res.data.reportBillingAmendments
      );

      const mergedPatients = mergeCollectionByVersionAndTimestamp({
        collection: 'patients',
        localRecords: patients,
        cloudRecords: res.data.patients || [],
        baseline,
        labelOf: (p) => `${p.name} (${p.regNo || p.id})`,
        tombstones: mergedTombstones.patients,
      });
      const mergedDoctors = mergeCollectionByVersionAndTimestamp({
        collection: 'doctors',
        localRecords: doctors,
        cloudRecords: res.data.doctors || [],
        baseline,
        labelOf: (d) => d.name || d.id,
        tombstones: mergedTombstones.doctors,
      });
      const mergedTests = mergeCollectionByVersionAndTimestamp({
        collection: 'tests',
        localRecords: tests,
        cloudRecords: res.data.tests || [],
        baseline,
        labelOf: (t) => t.testName || t.id,
        tombstones: mergedTombstones.tests,
      });
      const mergedReports = mergeCollectionByVersionAndTimestamp({
        collection: 'reports',
        localRecords: reports,
        cloudRecords: res.data.reports || [],
        baseline,
        labelOf: (r) => `Report ${r.reportNo || r.id} (${r.patientName || 'Patient'})`,
        tombstones: mergedTombstones.reports,
        billingAmendments: mergedBillingAmendments,
      });
      const mergedSessions = mergeCollectionByVersionAndTimestamp({
        collection: 'sessions',
        localRecords: sessions,
        cloudRecords: res.data.sessions || [],
        baseline,
        labelOf: (s) => s.name || s.financialYear || s.id,
        tombstones: mergedTombstones.sessions,
      });

      const allConflicts: CloudRecordConflict[] = [
        ...mergedPatients.conflicts,
        ...mergedDoctors.conflicts,
        ...mergedTests.conflicts,
        ...mergedReports.conflicts,
        ...mergedSessions.conflicts,
      ];
      if (allConflicts.length > 0) {
        addCloudConflicts(allConflicts);
      }

      const hasCloudData =
        Boolean(res.data.workspaceExists) ||
        (res.data.patients?.length || 0) > 0 ||
        (res.data.doctors?.length || 0) > 0 ||
        (res.data.tests?.length || 0) > 0 ||
        (res.data.reports?.length || 0) > 0 ||
        (res.data.sessions?.length || 0) > 0 ||
        (res.data.collectionCentres?.length || 0) > 0 ||
        Object.keys(res.data.financialSessionArchives || {}).length > 0 ||
        Boolean(res.data.settings);

      if (hasCloudData) {
        const restoreResult = applyCloudRestorePayload({
          patients: mergedPatients.merged,
          doctors: mergedDoctors.merged,
          tests: mergedTests.merged,
          reports: mergedReports.merged,
          sessions: mergedSessions.merged,
          financialSessionArchives: res.data.financialSessionArchives,
          settings: res.data.settings,
          collectionCentres: res.data.collectionCentres,
          language: res.data.language as Language | undefined,
          tombstones: mergedTombstones,
          reportBillingAmendments: mergedBillingAmendments,
        }, restoreGuard);

        if (!restoreResult.success) {
          initialPullCompletedKeyRef.current = null;
          setRecoveryState('failed');
          setRecoveryError(
            restoreResult.error || 'Cloud data could not be applied. Auto-sync remains paused.'
          );
          return false;
        }
      }

      if (!restoreGuard.isCurrent()) return false;
      // ONLY unlock auto-push after recovery explicitly succeeds!
      initialPullCompletedKeyRef.current = pullKey;
      setRecoveryState('succeeded');
      setRecoveryError(null);
      return true;
    } catch (err: any) {
      if (!restoreGuard.isCurrent()) return false;
      // FIX 2: Keep auto-push strictly LOCKED when an exception occurs
      initialPullCompletedKeyRef.current = null;
      setRecoveryState('failed');
      setRecoveryError(err?.message || 'Cloud recovery failed unexpectedly. Auto-sync remains paused.');
      return false;
    } finally {
      activeRestoreKeysRef.current.delete(pullKey);
      isPullingRef.current = activeRestoreKeysRef.current.size > 0;
    }
  }, [
    isMatchingFirebaseSession,
    currentUser,
    firebaseUser,
    expectedOwner,
    patients,
    doctors,
    tests,
    reports,
    sessions,
    tombstones,
    reportBillingAmendments,
    loadWorkspaceFromFirestore,
    applyCloudRestorePayload,
    addCloudConflicts,
    captureRestoreApplyGuard,
    letterheadGenerationTicket,
    isExpressSessionValidatedForRestore,
    isCloudRestoreAccountCurrent,
    getCloudRestoreAccountSnapshot,
    getFirebaseRestoreSessionSnapshot,
  ]);

  // 2. Trigger automatic recovery once per verified matching login session
  useEffect(() => {
    if (!isMatchingFirebaseSession || !currentUser || !firebaseUser) return;
    const pullKey = `${currentUser.id}:${firebaseUser.uid}`;
    if (initialPullCompletedKeyRef.current === pullKey || isPullingRef.current || recoveryState === 'failed') return;
    void runCloudRecovery();
  }, [isMatchingFirebaseSession, currentUser?.id, firebaseUser?.uid, recoveryState, runCloudRecovery]);

  // Helper to push verified local workspace to Firestore (only when recovery succeeded!)
  const pushVerifiedWorkspace = useCallback(async () => {
    if (!isMatchingFirebaseSession || !currentUser || !firebaseUser || !expectedOwner) return;
    if (settings.autoCloudSync === false) return;
    const pullKey = `${currentUser.id}:${firebaseUser.uid}`;
    if (initialPullCompletedKeyRef.current !== pullKey || isPullingRef.current) return;
    if (!isOnline) return;

    const scopeKey = resolveUserSessionScopeKey(currentUser);
    const archiveBundle = exportAllSessionArchivesForServer(sessions, scopeKey);

    await syncWorkspaceToFirestore({
      patients,
      doctors,
      tests,
      reports,
      sessions: archiveBundle.financialSessions,
      financialSessionArchives: archiveBundle.financialSessionArchives,
      settings,
      collectionCentres,
      language,
      tombstones,
      reportBillingAmendments,
      ownerName: currentUser.name || settings.labName || 'Lab Owner',
      expressUserId: currentUser.id,
      expectedOwner,
    }).catch(() => {});
  }, [
    isMatchingFirebaseSession,
    currentUser,
    firebaseUser,
    expectedOwner,
    settings,
    collectionCentres,
    language,
    tombstones,
    reportBillingAmendments,
    isOnline,
    patients,
    doctors,
    tests,
    reports,
    sessions,
    syncWorkspaceToFirestore,
  ]);

  // 3. Automatic debounced background push to Firestore strictly AFTER recovery succeeded
  useEffect(() => {
    if (!isMatchingFirebaseSession || !currentUser || !firebaseUser) return;
    if (settings.autoCloudSync === false || !isOnline) return;
    if (recoveryState !== 'succeeded') return;
    const pullKey = `${currentUser.id}:${firebaseUser.uid}`;
    if (initialPullCompletedKeyRef.current !== pullKey || isPullingRef.current) return;

    if (autoPushTimerRef.current) {
      clearTimeout(autoPushTimerRef.current);
    }

    autoPushTimerRef.current = setTimeout(() => {
      autoPushTimerRef.current = null;
      void pushVerifiedWorkspace();
    }, 2200);

    return () => {
      if (autoPushTimerRef.current) {
        clearTimeout(autoPushTimerRef.current);
        autoPushTimerRef.current = null;
      }
    };
  }, [
    isMatchingFirebaseSession,
    currentUser?.id,
    firebaseUser?.uid,
    recoveryState,
    isOnline,
    patients,
    doctors,
    tests,
    reports,
    sessions,
    settings,
    collectionCentres,
    language,
    tombstones,
    reportBillingAmendments,
    pushVerifiedWorkspace,
  ]);

  // 4. Replay recovery or flush pending sync immediately when internet returns or tab hides
  useEffect(() => {
    if (!isMatchingFirebaseSession || !currentUser || !firebaseUser) return;
    const handleReconnect = async () => {
      const pullKey = `${currentUser.id}:${firebaseUser.uid}`;
      if (initialPullCompletedKeyRef.current !== pullKey) {
        await runCloudRecovery();
      } else {
        await pushVerifiedWorkspace();
      }
    };
    const handleVisibilityHide = () => {
      if (document.visibilityState === 'hidden' && autoPushTimerRef.current) {
        clearTimeout(autoPushTimerRef.current);
        autoPushTimerRef.current = null;
        void pushVerifiedWorkspace();
      }
    };
    window.addEventListener('online', handleReconnect);
    window.addEventListener('labnexus_online_reconnect', handleReconnect);
    document.addEventListener('visibilitychange', handleVisibilityHide);
    return () => {
      window.removeEventListener('online', handleReconnect);
      window.removeEventListener('labnexus_online_reconnect', handleReconnect);
      document.removeEventListener('visibilitychange', handleVisibilityHide);
    };
  }, [isMatchingFirebaseSession, currentUser?.id, firebaseUser?.uid, runCloudRecovery, pushVerifiedWorkspace]);

  if (principalType !== 'user' || !currentUser) return null;

  const handleConnectFirebaseCloud = async () => {
    setBridgeNotice(null);
    setConnecting(true);
    const connectAccount = getCloudRestoreAccountSnapshot();
    if (!currentUser?.id || connectAccount.identity !== currentUser.id) {
      setConnecting(false);
      return;
    }
    try {
      const gRes = await signInWithGoogle();
      if (!gRes.success || !gRes.idToken) {
        setBridgeNotice({ type: 'error', text: gRes.error || 'Firebase Cloud sign-in was cancelled.' });
        return;
      }
      if (!isCloudRestoreAccountCurrent(currentUser.id, connectAccount.generation)) return;

      const appEmail = String(currentUser.email || '').trim().toLowerCase();
      const signedEmail = String(gRes.email || '').trim().toLowerCase();
      if (!appEmail || signedEmail !== appEmail) {
        await signOutFirebase().catch(() => {});
        setBridgeNotice({
          type: 'error',
          text: `Selected Google account (${signedEmail}) does not match your registered LabNexus email (${appEmail}). Signed out automatically to protect user data.`,
        });
        return;
      }

      if (currentUser.firebaseUid && gRes.uid && currentUser.firebaseUid !== gRes.uid) {
        await signOutFirebase().catch(() => {});
        setBridgeNotice({
          type: 'error',
          text: `UID mismatch: your account is permanently bound to UID ${currentUser.firebaseUid}. Contact Super Admin for audited UID recovery.`,
        });
        return;
      }

      const linkRes = await linkFirebaseIdentity(gRes.idToken);
      if (!linkRes.success) {
        await signOutFirebase().catch(() => {});
        setBridgeNotice({ type: 'error', text: linkRes.error || 'Could not link permanent Firebase UID.' });
        return;
      }

      const ownerCheck = { email: currentUser.email, firebaseUid: linkRes.firebaseUid || gRes.uid };
      const restoreGuard = captureRestoreApplyGuard(
        currentUser.id,
        linkRes.firebaseUid || gRes.uid
      );
      if (!restoreGuard || !restoreGuard.isCurrent()) return;
      const pullRes = await loadWorkspaceFromFirestore(
        ownerCheck,
        currentUser.id,
        restoreGuard,
        letterheadGenerationTicket
      );
      if (!restoreGuard.isCurrent()) return;
      if (!pullRes.success || !pullRes.data) {
        initialPullCompletedKeyRef.current = null;
        setRecoveryState('failed');
        setRecoveryError(pullRes.error || 'Failed to recover cloud data after sign-in. Retry before syncing.');
        return;
      }

      const baseline = loadSyncBaseline(gRes.uid || '');
      const mergedTombstones = mergeTombstones(tombstones, pullRes.data.tombstones);
      const mergedBillingAmendments = mergeReportBillingAmendments(
        reportBillingAmendments,
        pullRes.data.reportBillingAmendments
      );

      const mergedPatients = mergeCollectionByVersionAndTimestamp({
        collection: 'patients',
        localRecords: patients,
        cloudRecords: pullRes.data.patients || [],
        baseline,
        labelOf: (p) => `${p.name} (${p.regNo || p.id})`,
        tombstones: mergedTombstones.patients,
      });
      const mergedDoctors = mergeCollectionByVersionAndTimestamp({
        collection: 'doctors',
        localRecords: doctors,
        cloudRecords: pullRes.data.doctors || [],
        baseline,
        labelOf: (d) => d.name || d.id,
        tombstones: mergedTombstones.doctors,
      });
      const mergedTests = mergeCollectionByVersionAndTimestamp({
        collection: 'tests',
        localRecords: tests,
        cloudRecords: pullRes.data.tests || [],
        baseline,
        labelOf: (t) => t.testName || t.id,
        tombstones: mergedTombstones.tests,
      });
      const mergedReports = mergeCollectionByVersionAndTimestamp({
        collection: 'reports',
        localRecords: reports,
        cloudRecords: pullRes.data.reports || [],
        baseline,
        labelOf: (r) => `Report ${r.reportNo || r.id}`,
        tombstones: mergedTombstones.reports,
        billingAmendments: mergedBillingAmendments,
      });
      const mergedSessions = mergeCollectionByVersionAndTimestamp({
        collection: 'sessions',
        localRecords: sessions,
        cloudRecords: pullRes.data.sessions || [],
        baseline,
        labelOf: (s) => s.name || s.financialYear || s.id,
        tombstones: mergedTombstones.sessions,
      });

      const foundConflicts = [
        ...mergedPatients.conflicts,
        ...mergedDoctors.conflicts,
        ...mergedTests.conflicts,
        ...mergedReports.conflicts,
        ...mergedSessions.conflicts,
      ];
      if (foundConflicts.length > 0) addCloudConflicts(foundConflicts);

      const cloudCount =
        (pullRes.data.patients?.length || 0) +
        (pullRes.data.doctors?.length || 0) +
        (pullRes.data.tests?.length || 0) +
        (pullRes.data.reports?.length || 0) +
        (pullRes.data.sessions?.length || 0) +
        (pullRes.data.collectionCentres?.length || 0) +
        Object.keys(pullRes.data.financialSessionArchives || {}).length;

      const hasCloudWorkspace =
        Boolean(pullRes.data.workspaceExists) ||
        cloudCount > 0 ||
        Boolean(pullRes.data.settings);

      if (hasCloudWorkspace) {
        const restoreResult = applyCloudRestorePayload({
          patients: mergedPatients.merged,
          doctors: mergedDoctors.merged,
          tests: mergedTests.merged,
          reports: mergedReports.merged,
          sessions: mergedSessions.merged,
          financialSessionArchives: pullRes.data.financialSessionArchives,
          settings: pullRes.data.settings,
          collectionCentres: pullRes.data.collectionCentres,
          language: pullRes.data.language as Language | undefined,
          tombstones: mergedTombstones,
          reportBillingAmendments: mergedBillingAmendments,
        }, restoreGuard);
        if (!restoreResult.success) {
          initialPullCompletedKeyRef.current = null;
          setRecoveryState('failed');
          setRecoveryError(restoreResult.error || 'Cloud data could not be applied. Auto-sync remains paused.');
          return;
        }
      }

      if (!restoreGuard.isCurrent()) return;
      if (autoPushTimerRef.current) {
        clearTimeout(autoPushTimerRef.current);
        autoPushTimerRef.current = null;
      }

      // Push merged local-only additions (if any) BEFORE unlocking debounced auto-push so they never race
      isPullingRef.current = true;
      try {
        if (
          mergedPatients.merged.length > 0 ||
          mergedReports.merged.length > 0 ||
          mergedDoctors.merged.length > 0 ||
          mergedTests.merged.length > 0 ||
          mergedSessions.merged.length > 0 ||
          Boolean(settings?.labName)
        ) {
          const scopeKey = resolveUserSessionScopeKey(currentUser);
          const archiveBundle = exportAllSessionArchivesForServer(mergedSessions.merged, scopeKey);
          await syncWorkspaceToFirestore({
            patients: mergedPatients.merged,
            doctors: mergedDoctors.merged,
            tests: mergedTests.merged,
            reports: mergedReports.merged,
            sessions: archiveBundle.financialSessions,
            financialSessionArchives: archiveBundle.financialSessionArchives,
            settings: { ...settings, ...(pullRes.data.settings || {}) },
            collectionCentres: pullRes.data.collectionCentres || collectionCentres,
            language: pullRes.data.language || language,
            tombstones: mergedTombstones,
            reportBillingAmendments: mergedBillingAmendments,
            ownerName: currentUser.name || settings.labName || 'Lab Owner',
            expressUserId: currentUser.id,
            expectedOwner: ownerCheck,
          });
        }
      } finally {
        isPullingRef.current = false;
      }

      if (!restoreGuard.isCurrent()) return;
      initialPullCompletedKeyRef.current = `${currentUser.id}:${gRes.uid || ''}`;
      setRecoveryState('succeeded');
      setRecoveryError(null);

      setBridgeNotice({
        type: 'success',
        text: `Permanent Firebase Cloud UID linked (${linkRes.firebaseUid || gRes.uid}) and recovered ${mergedPatients.merged.length} patients & ${mergedReports.merged.length} reports.`,
      });
    } finally {
      setConnecting(false);
    }
  };

  const handleResolveConflict = async (conflict: CloudRecordConflict, choice: 'keep_cloud' | 'keep_local') => {
    const restoreGuard = captureRestoreApplyGuard(currentUser?.id, firebaseUser?.uid);
    if (!restoreGuard) return;
    setResolvingConflictKey(conflict.conflictKey);
    try {
      const res = await resolveCloudConflict(conflict.conflictKey, choice, expectedOwner || undefined);
      if (!restoreGuard.isCurrent()) return;
      if (res.success && choice === 'keep_cloud' && res.resolvedRecord) {
        if (conflict.collection === 'patients') {
          applyCloudRestorePayload({
            patients: patients.map((p) => (p.id === conflict.recordId ? res.resolvedRecord : p)),
          }, restoreGuard);
        } else if (conflict.collection === 'doctors') {
          applyCloudRestorePayload({
            doctors: doctors.map((d) => (d.id === conflict.recordId ? res.resolvedRecord : d)),
          }, restoreGuard);
        } else if (conflict.collection === 'tests') {
          applyCloudRestorePayload({
            tests: tests.map((t) => (t.id === conflict.recordId ? res.resolvedRecord : t)),
          }, restoreGuard);
        } else if (conflict.collection === 'reports') {
          applyCloudRestorePayload({
            reports: reports.map((r) => (r.id === conflict.recordId ? res.resolvedRecord : r)),
          }, restoreGuard);
        }
        setBridgeNotice({ type: 'success', text: `Conflict resolved: kept newer Cloud version of ${conflict.recordLabel}.` });
      } else if (res.success && choice === 'keep_local') {
        setBridgeNotice({ type: 'success', text: `Conflict resolved: saved Local version of ${conflict.recordLabel} to Cloud.` });
      } else if (res.error) {
        setBridgeNotice({ type: 'error', text: res.error });
      }
    } finally {
      setResolvingConflictKey(null);
    }
  };

  // Automatically resolve any multi-device Firestore conflicts silently in the background using latest timestamps
  useEffect(() => {
    if (!isMatchingFirebaseSession || cloudConflicts.length === 0 || resolvingConflictKey) return;
    const nextConflict = cloudConflicts[0];
    if (!nextConflict) return;
    const cloudMs = nextConflict.cloudUpdatedAt ? new Date(nextConflict.cloudUpdatedAt).getTime() : 0;
    const localMs = nextConflict.localUpdatedAt ? new Date(nextConflict.localUpdatedAt).getTime() : 0;
    const autoChoice: 'keep_cloud' | 'keep_local' =
      !Number.isNaN(cloudMs) && !Number.isNaN(localMs) && localMs > cloudMs ? 'keep_local' : 'keep_cloud';
    void handleResolveConflict(nextConflict, autoChoice);
  }, [isMatchingFirebaseSession, cloudConflicts, resolvingConflictKey]);

  // Silent background synchronization: no confirmation popups or online sync banners
  return null;
};
