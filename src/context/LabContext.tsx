import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  Patient,
  Doctor,
  LabTest,
  PathologyReport,
  LabSettings,
  UserRole,
  ReportParameterResult,
  ReportTestGroup,
  LabUser,
  PaymentMode,
  LabFinancialSession,
  AuthPrincipalType,
  SuperAdminProfile
} from '../types';
import {
  INITIAL_TESTS,
  INITIAL_DOCTORS,
  INITIAL_PATIENTS,
  INITIAL_REPORTS,
  DEFAULT_SETTINGS,
  INITIAL_USERS,
  STANDARD_CLINICAL_TESTS
} from '../data/seedData';
import { evaluateResult } from '../utils/rangeEvaluator';
import { Language, translations } from '../i18n/translations';
import { applyThemeToDOM } from '../utils/themeManager';
import { getHydratedPageSetup, getHydratedReportSettings } from '../data/defaultErpSettings';
import {
  getFinancialYearInfo,
  getSavedSessions,
  saveSessions,
  getSessionData,
  saveSessionData,
  checkAutoSessionRollover,
  manualArchiveAndStartNewSession,
  deleteSessionArchive,
  exportSessionAsJson,
  exportSessionAsCsv,
  exportAllSessionArchivesForServer,
  hydrateSessionArchivesFromServer,
  resolveUserSessionScopeKey,
  clearUserSessionStorage,
} from '../utils/sessionManager';
import {
  TRIAL_REPORT_LIMIT,
  getUpcomingMarch31st,
  getSystemInstallationId,
  validateProductKey,
  OWNER_CONTACT
} from '../utils/productKeyManager';
import {
  getUserLetterheadAsset,
  setUserLetterheadAsset,
  captureLetterheadGenerationTicket,
  getActiveLetterheadGenerationTicket,
  setActiveLetterheadGenerationTicket,
  clearUserIndexedDBAssets,
  getAuthenticatedExpressUserId,
  getStoredAuthenticatedExpressUser,
  setStoredAuthenticatedExpressUser,
  getUserScopedStorageItem,
  setUserScopedStorageItem,
  clearAllUserScopedStorage,
  canScrubWorkspaceOnTabClose,
  handleTabClosureWorkspaceProtection,
  consumeTabRecoveryMarker,
  CURRENT_USER_STORAGE_KEY,
} from '../utils/storageManager';
import type { LetterheadGenerationTicket } from '../utils/storageManager';
import {
  createIdentityGenerationTracker,
  isCloudRestoreSessionCurrent,
} from '../utils/cloudRestoreSession';
import type { CloudRestoreApplyGuard } from '../utils/cloudRestoreSession';
import {
  enqueueSameOriginOfflineSaveDetailed,
  ensureOfflineQueueKeyFromServer,
  flushCloudSyncQueue,
  getPendingCloudSyncCountConservative,
  verifyQueuedCloudSyncOperationAndFinalize,
  hasOfflineQueueEncryptionKey,
  syncPayloadWithRemoteCloud,
  completeCloudSyncTask,
  setOfflineQueueEncryptionKey,
  clearOfflineQueueEncryptionKey,
  sealAndClearOfflineQueueKeyForLogout,
  sealAndFinalizeOfflineQueueForLogout,
  clearCloudSyncQueueForUser,
} from '../utils/cloudSyncQueue';
import {
  beginLogoutWorkspacePreservation,
  completeLogoutWorkspacePreservation,
  gateLogoutOnPersistence,
  isLogoutWorkspaceProtected,
  isLogoutWorkspaceProtectedDurably,
  purgeWorkspaceCachesAfterRecovery as purgeWorkspaceCachesSafely,
  releaseLogoutWorkspaceProtection,
  retainLogoutWorkspace,
  runWorkspaceCleanupUnlessLogoutProtected,
  withWorkspaceProtectionLock,
} from '../utils/logoutSafety';
import type { LogoutPreservationFailure, LogoutSaveResult } from '../utils/logoutSafety';
import type { ServerSessionArchivePayload } from '../utils/sessionManager';
import {
  authFetch,
  clearAllAuthStorage,
  getAuthToken,
  getStoredPrincipalType,
  getStoredSuperAdmin,
  prepareForCookieSessionValidation,
  setStoredPrincipalType,
  setStoredSuperAdmin,
  validateAuthSession,
} from '../utils/authSession';
import { clearSyncBaseline } from '../firebase/conflictResolver';
import {
  applyBillingAmendmentToReport,
  computePatientDeletionUpdate,
  createTombstoneTimestamp,
  extractBillingAmendmentFromReport,
  filterCloudRestorePayloadByTombstones,
  filterOperatorsByTombstones,
  filterRecordsByTombstones,
  filterSessionArchivesByTombstones,
  filterStringListByTombstones,
  isRecordTombstoned,
  mergeReportBillingAmendments,
  mergeTombstones,
  mergeWorkspaceThreeWay,
  reconcileOperatorRoleConflict,
  type MergeableWorkspaceSnapshot,
  type OperatorRoleConflictRecord,
  type ReportBillingAmendment,
  type WorkspaceTombstones,
} from '../utils/syncMerger';

interface LabContextType {
  // Data
  patients: Patient[];
  doctors: Doctor[];
  tests: LabTest[];
  reports: PathologyReport[];
  settings: LabSettings;
  userRole: UserRole;
  language: Language;
  t: (key: keyof typeof translations.en) => string;
  isOnline: boolean;
  
  // Navigation
  activeTab: string;
  setActiveTab: (tab: string) => void;

  // Active workflow state
  isPatientRegOpen: boolean;
  setIsPatientRegOpen: (open: boolean) => void;
  isTestSelectionOpen: boolean;
  setIsTestSelectionOpen: (open: boolean) => void;
  selectedPatientForTest: Patient | null;
  setSelectedPatientForTest: (p: Patient | null) => void;
  activeReportForEditing: PathologyReport | null;
  setActiveReportForEditing: (r: PathologyReport | null) => void;
  activeReportForPreview: PathologyReport | null;
  setActiveReportForPreview: (r: PathologyReport | null) => void;
  activePatientForHistory: Patient | null;
  setActivePatientForHistory: (p: Patient | null) => void;
  isDoctorPatientModalOpen: boolean;
  setIsDoctorPatientModalOpen: (open: boolean) => void;
  selectedDoctorIdForPatientList: string | null;
  setSelectedDoctorIdForPatientList: (id: string | null) => void;

  // Actions
  addPatient: (data: Omit<Patient, 'id' | 'regNo' | 'createdAt' | 'active'>) => Patient;
  updatePatient: (id: string, data: Partial<Patient>) => void;
  deletePatient: (id: string) => void;

  addDoctor: (data: Omit<Doctor, 'id' | 'active'>) => Doctor;
  updateDoctor: (id: string, data: Partial<Doctor>) => void;
  deleteDoctor: (id: string) => void;
  collectionCentres: string[];
  addCollectionCentre: (name: string) => void;
  deleteCollectionCentre: (name: string) => void;

  addTest: (test: LabTest) => void;
  updateTest: (id: string, updates: Partial<LabTest>) => void;
  deleteTest: (id: string) => void;
  importTestsList: (tests: LabTest[], replace: boolean) => void;

  createDraftReport: (
    patient: Patient, 
    selectedTests: LabTest[],
    billingOverrides?: { discount?: number; paidAmount?: number; dueAmount?: number; paymentMode?: PaymentMode }
  ) => PathologyReport;
  saveReport: (report: PathologyReport) => void;
  deleteReport: (id: string) => void;
  
  updateSettings: (newSettings: Partial<LabSettings>) => void;
  setUserRole: (role: UserRole) => void;
  setLanguage: (lang: Language) => void;

  // Template Management
  applyTemplate: (templateId: string) => void;
  createTemplate: (name: string, description: string) => void;
  deleteTemplate: (templateId: string) => void;
  setDefaultTemplate: (templateId: string) => void;

  // Users & Two-Way Authentication
  principalType: AuthPrincipalType | null;
  superAdmin: SuperAdminProfile | null;
  setSuperAdmin: React.Dispatch<React.SetStateAction<SuperAdminProfile | null>>;
  authNotice: string | null;
  clearAuthNotice: () => void;
  users: LabUser[];
  currentUser: LabUser | null;
  letterheadGenerationTicket: LetterheadGenerationTicket | null;
  isExpressSessionValidatedForRestore: boolean;
  refreshLetterheadGenerationTicket: (ownerId: string) => void;
  getCloudRestoreAccountSnapshot: () => { identity: string | null; generation: number };
  isCloudRestoreAccountCurrent: (ownerId: string, generation: number) => boolean;
  invalidateCloudRestoreAccountSession: () => void;
  isLoginModalOpen: boolean;
  setIsLoginModalOpen: (open: boolean) => void;
  isProfileModalOpen: boolean;
  setIsProfileModalOpen: (open: boolean) => void;
  loginOwner: (email: string, otp: string, remember?: boolean) => Promise<{ success: boolean; error?: string; needsSetup?: boolean; remainingAttempts?: number; admin?: SuperAdminProfile }>;
  setupOwner: (params: { name: string; email: string; otp: string }) => Promise<{ success: boolean; error?: string; remainingAttempts?: number; admin?: SuperAdminProfile }>;
  registerUserAccount: (params: { email: string; otp: string; firebaseIdToken?: string; mobile?: string; name: string; labName: string; address?: string }) => Promise<{ success: boolean; error?: string; user?: LabUser; accountId?: string; alreadyRegistered?: boolean; emailOtpRequired?: boolean; remainingAttempts?: number }>;
  sendEmailOtp: (email: string, purpose: 'register' | 'login' | 'verify-email' | 'owner-setup' | 'owner-login') => Promise<{ success: boolean; channel?: 'email'; purpose?: string; provider?: string; maskedEmail?: string; expiresInSeconds?: number; retryAfterSeconds?: number; gatewayConfigured?: boolean; error?: string; blocked?: boolean; alreadyRegistered?: boolean; notRegistered?: boolean; needsSetup?: boolean }>;
  verifyAccountEmail: (params: { email: string; otp: string }) => Promise<{ success: boolean; error?: string; user?: LabUser; message?: string }>;
  linkFirebaseIdentity: (idToken: string) => Promise<{ success: boolean; error?: string; user?: LabUser; firebaseUid?: string; message?: string }>;
  verifyAccountEmailWithFirebase: (idToken: string) => Promise<{ success: boolean; error?: string; user?: LabUser; firebaseUid?: string; message?: string }>;
  updateUserProfile: (params: { name?: string; mobile?: string; labName?: string; address?: string }) => Promise<{ success: boolean; error?: string; user?: LabUser }>;
  sendOtp: (email: string, purpose?: 'register' | 'login' | 'verify-email' | 'owner-setup' | 'owner-login') => Promise<{ success: boolean; channel?: 'email'; provider?: string; maskedEmail?: string; expiresInSeconds?: number; retryAfterSeconds?: number; gatewayConfigured?: boolean; error?: string; isNewUser?: boolean }>;
  verifyOtpAndLogin: (email: string, otp: string, remember?: boolean) => Promise<{ success: boolean; error?: string; user?: LabUser; blocked?: boolean; notRegistered?: boolean; remainingAttempts?: number }>;
  logout: () => void;
  setCurrentUser: (user: LabUser | null) => void;
  addUser: (data: Omit<LabUser, 'id' | 'createdAt'>) => Promise<{ success: boolean; error?: string; user?: LabUser }>;
  updateUser: (id: string, updates: Partial<LabUser>) => Promise<{ success: boolean; error?: string }>;
  deleteUser: (id: string) => Promise<{ success: boolean; error?: string }>;
  otpDeliveryNotice: { email: string; maskedEmail: string; channel: 'email'; purpose?: string; provider?: string; expiresAt: number; message: string } | null;
  clearOtpDeliveryNotice: () => void;
  tombstones: WorkspaceTombstones;
  reportBillingAmendments: Record<string, ReportBillingAmendment>;
  userRoleUpdatedAt: string | null;
  roleAndOperatorConflicts: OperatorRoleConflictRecord[];
  resolveRoleAndOperatorConflict: (recordId: string, chosenVersionIndex: number) => void;
  applyCloudRestorePayload: (payload: {
    patients?: Patient[];
    doctors?: Doctor[];
    tests?: LabTest[];
    reports?: PathologyReport[];
    sessions?: LabFinancialSession[];
    financialSessionArchives?: Record<string, ServerSessionArchivePayload>;
    settings?: Partial<LabSettings>;
    collectionCentres?: string[];
    language?: Language;
    tombstones?: WorkspaceTombstones;
    reportBillingAmendments?: Record<string, ReportBillingAmendment>;
  }, guard: CloudRestoreApplyGuard) => { success: boolean; restoredCount: number; error?: string };

  // Financial Year Sessions
  sessions: LabFinancialSession[];
  currentSessionId: string;
  viewingSessionId: string | null;
  openSession: (sessionId: string) => { patients: Patient[]; reports: PathologyReport[]; session: LabFinancialSession | null };
  switchActiveViewingSession: (sessionId: string | null) => void;
  deleteSession: (sessionId: string) => void;
  exportSession: (sessionId: string, format: 'json' | 'csv') => void;
  archiveAndCreateNewSession: (sessionLabel?: string) => void;

  // Online Cloud Sync & Real-Time Persistence
  cloudSyncStatus: 'synced' | 'saving' | 'offline' | 'error';
  lastSyncTime: string | null;
  pendingSyncCount: number;
  triggerCloudSave: () => Promise<{ synced: boolean; status: 'synced' | 'offline' | 'error'; error?: string }>;

  // Backup & Restore
  exportDatabaseJSON: () => void;
  restoreDatabaseJSON: (jsonStr: string) => { success: boolean; error?: string };
  resetToDefaultData: () => void;
  loadStandardTests: () => void;

  // 12-Digit Product License & Activation
  license: {
    isActivated: boolean;
    productKey: string | null;
    activatedAt: string | null;
    expiresAt: string | null;
    systemId: string;
    isExpired: boolean;
    daysRemaining: number;
    reportsCount: number;
    trialLimit: number;
    trialRemaining: number;
  };
  isActivationModalOpen: boolean;
  setIsActivationModalOpen: (open: boolean) => void;
  activateWithProductKey: (key: string) => Promise<{ success: boolean; error?: string }>;
  canCreateReport: boolean;

  // Exit Confirmation Modal
  isExitModalOpen: boolean;
  setIsExitModalOpen: (open: boolean) => void;
  confirmExitApp: () => void;
}

type CloudSaveResult = LogoutSaveResult;

function isCloudRestorePayload(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function clearUserWorkspaceSafely(ownerUserId: string): Promise<boolean> {
  return runWorkspaceCleanupUnlessLogoutProtected(ownerUserId, () => {
    clearAllUserScopedStorage(ownerUserId);
  });
}

function clearUserSessionsSafely(scopeKey: string, ownerUserId: string): Promise<boolean> {
  return runWorkspaceCleanupUnlessLogoutProtected(ownerUserId, () => {
    clearUserSessionStorage(scopeKey);
  });
}

function clearUserAssetsSafely(ownerUserId: string): Promise<boolean> {
  return runWorkspaceCleanupUnlessLogoutProtected(ownerUserId, () =>
    clearUserIndexedDBAssets(ownerUserId)
  );
}

async function sealOfflineQueueBeforeWorkspaceCleanup(ownerUserId: string): Promise<void> {
  const summary = await sealAndClearOfflineQueueKeyForLogout(ownerUserId);
  if (!summary.allEncrypted) {
    throw new Error('Pending offline queue data could not be verified as durably encrypted.');
  }
}

const LabContext = createContext<LabContextType | undefined>(undefined);

function readScopedLicenseState(expressUserId: string | null, systemId: string) {
  if (expressUserId) {
    try {
      const saved = getUserScopedStorageItem('license', expressUserId);
      if (saved) {
        const parsed = JSON.parse(saved);
        const isExp = Boolean(parsed.expiresAt && new Date() > new Date(parsed.expiresAt));
        const days = parsed.expiresAt
          ? Math.max(0, Math.ceil((new Date(parsed.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
          : 0;
        return {
          isActivated: Boolean(parsed.isActivated && !isExp),
          productKey: parsed.productKey || null,
          activatedAt: parsed.activatedAt || null,
          expiresAt: parsed.expiresAt || null,
          systemId,
          isExpired: isExp,
          daysRemaining: days,
          reportsCount: 0,
          trialLimit: TRIAL_REPORT_LIMIT,
          trialRemaining: TRIAL_REPORT_LIMIT,
        };
      }
    } catch {}
  }

  return {
    isActivated: false,
    productKey: null,
    activatedAt: null,
    expiresAt: null,
    systemId,
    isExpired: false,
    daysRemaining: 0,
    reportsCount: 0,
    trialLimit: TRIAL_REPORT_LIMIT,
    trialRemaining: TRIAL_REPORT_LIMIT,
  };
}

export const DEFAULT_COLLECTION_CENTRES: string[] = [
  'Main Lab Counter',
  'City Branch Collection Centre',
  'OPD Sample Collection Desk',
  'Civil Lines Collection Point',
  'Hospital Wing Desk'
];

interface ConfirmedCloudPersistence {
  ownerUserId: string;
  version: number;
  snapshot: MergeableWorkspaceSnapshot;
}

function createWorkspacePersistenceSnapshot(snapshot: MergeableWorkspaceSnapshot): MergeableWorkspaceSnapshot {
  return {
    patients: snapshot.patients,
    doctors: snapshot.doctors,
    tests: snapshot.tests,
    reports: snapshot.reports,
    settings: snapshot.settings,
    collectionCentres: snapshot.collectionCentres,
    language: snapshot.language,
    userRole: snapshot.userRole,
    userRoleUpdatedAt: snapshot.userRoleUpdatedAt,
    operators: snapshot.operators,
    roleAndOperatorConflicts: snapshot.roleAndOperatorConflicts,
    ownerUserId: snapshot.ownerUserId,
    financialSessions: snapshot.financialSessions,
    financialSessionArchives: snapshot.financialSessionArchives,
    tombstones: snapshot.tombstones,
    reportBillingAmendments: snapshot.reportBillingAmendments,
  };
}

function persistenceSnapshotsMatch(
  current: MergeableWorkspaceSnapshot,
  persisted: MergeableWorkspaceSnapshot
): boolean {
  try {
    return JSON.stringify(current) === JSON.stringify(persisted);
  } catch (error) {
    console.warn('[Tab Close Persistence Check] Snapshot comparison failed; preserving local workspace cache.', error);
    return false;
  }
}

export function ensureUniqueReportParamIds(report: PathologyReport): PathologyReport {
  if (!report || !report.tests) return report;
  const seen = new Set<string>();
  return {
    ...report,
    tests: report.tests.map((test, tIdx) => ({
      ...test,
      parameters: (test.parameters || []).map((param, pIdx) => {
        let uniqueId = param.paramId;
        if (!uniqueId || seen.has(uniqueId)) {
          uniqueId = `${uniqueId || 'p'}-${test.testId || tIdx}-${pIdx}-${Math.random().toString(36).slice(2, 7)}`;
        }
        seen.add(uniqueId);
        return { ...param, paramId: uniqueId, result: param.result ?? '' };
      }),
    })),
  };
}

export const LabProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Resolve authenticated Express user identity ONCE on mount.
  // Anonymous, logged-out, and Super Admin states strictly get null and NEVER read any user's cached localStorage.
  const initialAuthenticatedUserRef = useRef<LabUser | null | undefined>(undefined);
  if (initialAuthenticatedUserRef.current === undefined) {
    initialAuthenticatedUserRef.current = getStoredAuthenticatedExpressUser<LabUser>();
  }
  const initialUser = initialAuthenticatedUserRef.current;
  const initialUserId = initialUser?.id?.trim() || null;

  // Consume the tab-closure recovery marker, but defer cache cleanup until cloud restore succeeds.
  const initialTabRecoveryRef = useRef<{ initialized: boolean; scrubbedOnExit: boolean }>({
    initialized: false,
    scrubbedOnExit: false,
  });
  if (!initialTabRecoveryRef.current.initialized) {
    initialTabRecoveryRef.current.initialized = true;
    void purgeWorkspaceCachesSafely(
      initialUserId
        ? { status: 'restore-pending', ownerId: initialUserId }
        : { status: 'unknown-owner' }
    );
    if (initialUserId) {
      const marker = consumeTabRecoveryMarker(initialUserId);
      if (marker?.scrubbedSensitiveDomains) {
        initialTabRecoveryRef.current.scrubbedOnExit = true;
      }
    }
  }

  // Tracks which Express user ID owns the current in-memory workspace state so account switching
  // can NEVER write User A's React state into User B's scoped localStorage keys.
  const hydratedStorageOwnerRef = useRef<string | null>(initialUserId);

  // Load initial states strictly from Express-user-scoped localStorage (never from unscoped global keys or demo seed records)
  const [patients, setPatients] = useState<Patient[]>(() => {
    if (!initialUserId) return [];
    try {
      const saved = getUserScopedStorageItem('patients', initialUserId);
      const parsed: Patient[] = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [doctors, setDoctors] = useState<Doctor[]>(() => {
    if (!initialUserId) return [];
    try {
      const saved = getUserScopedStorageItem('doctors', initialUserId);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [collectionCentres, setCollectionCentres] = useState<string[]>(() => {
    if (!initialUserId) return DEFAULT_COLLECTION_CENTRES;
    try {
      const saved = getUserScopedStorageItem('collection_centres', initialUserId);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      return DEFAULT_COLLECTION_CENTRES;
    } catch {
      return DEFAULT_COLLECTION_CENTRES;
    }
  });

  const [tests, setTests] = useState<LabTest[]>(() => {
    if (!initialUserId) return INITIAL_TESTS;
    try {
      const saved = getUserScopedStorageItem('tests', initialUserId);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const initialMap = new Map(INITIAL_TESTS.map(t => [t.id, t]));
          const nameMap = new Map(INITIAL_TESTS.map(t => [(t.testName || '').toLowerCase().trim(), t]));
          const existingIds = new Set(parsed.map((t: LabTest) => t.id));
          const existingNames = new Set(parsed.map((t: LabTest) => (t.testName || '').toLowerCase().trim()));
          const missingTests = INITIAL_TESTS.filter(t => !existingIds.has(t.id) && !existingNames.has((t.testName || '').toLowerCase().trim()));
          
          // Ensure comments are present for all tests and update default clinical comments
          const updatedDefaultIds = new Set(['t-cbc', 't-lft', 't-kft', 't-lipid']);
          const enriched = parsed.map((t: LabTest) => {
            const initial = initialMap.get(t.id) || nameMap.get((t.testName || '').toLowerCase().trim());
            const isPriorityDefault = updatedDefaultIds.has(t.id) || 
              (initial?.comments && (
                !t.comments ||
                !t.comments.trim() ||
                t.comments.includes('Normocytic normochromic') ||
                t.comments.includes('Hepatic enzymes (SGOT') ||
                t.comments.includes('Serum Urea and Creatinine levels within standard') ||
                t.comments.includes('Lipid parameters and atherogenic risk ratios')
              ));

            const comment = (isPriorityDefault && initial?.comments)
              ? initial.comments
              : (t.comments && t.comments.trim())
                || (initial?.comments && initial.comments.trim())
                || `Clinical correlation is recommended for ${t.testName}. Results to be evaluated in clinical context.`;
            return { ...t, comments: comment };
          });

          const combined = missingTests.length > 0 ? [...enriched, ...missingTests] : enriched;
          setUserScopedStorageItem('tests', JSON.stringify(combined), initialUserId);
          return combined;
        }
      }
      return INITIAL_TESTS;
    } catch {
      return INITIAL_TESTS;
    }
  });

  const [reports, setReports] = useState<PathologyReport[]>(() => {
    if (!initialUserId) return [];
    try {
      const saved = getUserScopedStorageItem('reports', initialUserId);
      const list: PathologyReport[] = saved ? JSON.parse(saved) : [];
      return (Array.isArray(list) ? list : []).map((r) => {
        const normalized = ensureUniqueReportParamIds(r);
        return normalized.userId?.trim() ? normalized : { ...normalized, userId: initialUserId };
      });
    } catch {
      return [];
    }
  });

  const [users, setUsers] = useState<LabUser[]>(() => {
    if (!initialUserId) return [];
    try {
      const saved = getUserScopedStorageItem('users', initialUserId);
      const parsed = saved ? JSON.parse(saved) : (initialUser ? [initialUser] : []);
      return Array.isArray(parsed) ? parsed : (initialUser ? [initialUser] : []);
    } catch {
      return initialUser ? [initialUser] : [];
    }
  });

  const [principalType, setPrincipalType] = useState<AuthPrincipalType | null>(() => {
    if (!getAuthToken()) return null;
    return getStoredPrincipalType();
  });

  const [superAdmin, setSuperAdmin] = useState<SuperAdminProfile | null>(() => {
    if (!getAuthToken() || getStoredPrincipalType() !== 'super_admin') return null;
    return getStoredSuperAdmin();
  });

  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const clearAuthNotice = () => setAuthNotice(null);

  const cloudRestoreAccountTrackerRef = useRef(
    createIdentityGenerationTracker(initialUser?.id)
  );
  const [letterheadGenerationTicket, setLetterheadGenerationTicketState] =
    useState<LetterheadGenerationTicket | null>(null);
  const letterheadGenerationTicketRef = useRef<LetterheadGenerationTicket | null>(null);
  const [isExpressSessionValidatedForRestore, setIsExpressSessionValidatedForRestore] =
    useState(false);
  const updateLetterheadGenerationTicket = (ticket: LetterheadGenerationTicket | null) => {
    const previousOwnerId = letterheadGenerationTicketRef.current?.ownerId;
    setActiveLetterheadGenerationTicket(ticket, ticket ? undefined : previousOwnerId);
    letterheadGenerationTicketRef.current = ticket;
    setLetterheadGenerationTicketState(ticket);
  };
  const captureValidatedLetterheadGenerationTicket = async (
    ownerId: string
  ): Promise<LetterheadGenerationTicket | null> => {
    try {
      return await captureLetterheadGenerationTicket(ownerId);
    } catch (error) {
      console.error('[BrandingStorage] Could not capture the authenticated letterhead generation.', error);
      return null;
    }
  };
  const [currentUser, setCurrentUserState] = useState<LabUser | null>(() => initialUser);
  const setCurrentUser = (user: LabUser | null) => {
    if (cloudRestoreAccountTrackerRef.current.getSnapshot().identity !== (user?.id || null)) {
      updateLetterheadGenerationTicket(null);
      setIsExpressSessionValidatedForRestore(false);
    }
    cloudRestoreAccountTrackerRef.current.update(user?.id);
    setCurrentUserState(user);
  };
  const refreshLetterheadGenerationTicket = (ownerId: string) => {
    if (!isExpressSessionValidatedForRestore || currentUser?.id !== ownerId) return;
    const ticket = getActiveLetterheadGenerationTicket(ownerId);
    if (ticket) updateLetterheadGenerationTicket(ticket);
  };
  const getCloudRestoreAccountSnapshot = () =>
    cloudRestoreAccountTrackerRef.current.getSnapshot();
  const isCloudRestoreAccountCurrent = (ownerId: string, generation: number) => {
    const snapshot = getCloudRestoreAccountSnapshot();
    const normalizedOwner = typeof ownerId === 'string' ? ownerId.trim() : '';
    return Boolean(
      normalizedOwner &&
        snapshot.identity === normalizedOwner &&
        snapshot.generation === generation &&
        getAuthenticatedExpressUserId() === normalizedOwner &&
        getStoredPrincipalType() === 'user' &&
        getAuthToken()
    );
  };
  const invalidateCloudRestoreAccountSession = () => {
    cloudRestoreAccountTrackerRef.current.invalidate();
  };

  // Real-Time Cloud Sync State
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'synced' | 'saving' | 'offline' | 'error'>('synced');
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() =>
    getPendingCloudSyncCountConservative(currentUser?.id)
  );
  const [queueKeyReadyVersion, setQueueKeyReadyVersion] = useState<number>(0);
  const [tombstones, setTombstones] = useState<WorkspaceTombstones>({});
  const [reportBillingAmendments, setReportBillingAmendments] = useState<Record<string, ReportBillingAmendment>>({});
  const [userRoleUpdatedAt, setUserRoleUpdatedAt] = useState<string | null>(null);
  const [roleAndOperatorConflicts, setRoleAndOperatorConflicts] = useState<OperatorRoleConflictRecord[]>([]);
  const lastSyncedBaseRef = useRef<MergeableWorkspaceSnapshot | null>(null);
  const syncTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialLoadRef = useRef<boolean>(true);
  const restoredCloudUserIdRef = useRef<string | null>(null);
  const hydrationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastHydratedRef = useRef<{ userId: string; version: number; at: number } | null>(null);
  const cloudVersionRef = useRef<number | null>(null);
  const confirmedCloudPersistenceRef = useRef<ConfirmedCloudPersistence | null>(null);
  const explicitSyncOpRef = useRef<'restore' | 'session_rollover' | null>(null);
  const isSavingToCloudRef = useRef<boolean>(false);
  const activeSavePromiseRef = useRef<Promise<CloudSaveResult> | null>(null);
  const queuedSaveArgsRef = useRef<{
    mobile: string;
    p: Patient[];
    d: Doctor[];
    t: LabTest[];
    r: PathologyReport[];
    s: LabSettings;
    explicitUserId?: string;
    explicitOpOverride?: 'restore' | 'session_rollover';
    preserveWorkspaceOnFailure?: boolean;
  } | null>(null);
  const hasUnsavedChangesRef = useRef<boolean>(false);
  const isLoggingOutRef = useRef<boolean>(false);
  const preserveWorkspaceOnLogoutFailureRef = useRef<boolean>(false);

  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);
  const [otpDeliveryNotice, setOtpDeliveryNotice] = useState<{ email: string; maskedEmail: string; channel: 'email'; purpose?: string; provider?: string; expiresAt: number; message: string } | null>(null);

  const [settings, setSettings] = useState<LabSettings>(() => {
    if (!initialUserId) {
      return {
        ...DEFAULT_SETTINGS,
        detailedPageSetup: getHydratedPageSetup(DEFAULT_SETTINGS),
        detailedReportSettings: getHydratedReportSettings(DEFAULT_SETTINGS),
      };
    }
    try {
      const saved = getUserScopedStorageItem('settings', initialUserId);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          previewColorMode: parsed.previewColorMode || DEFAULT_SETTINGS.previewColorMode,
          hideFlagTitle: parsed.hideFlagTitle !== undefined ? parsed.hideFlagTitle : DEFAULT_SETTINGS.hideFlagTitle,
          showResultArrow: parsed.showResultArrow !== undefined ? parsed.showResultArrow : DEFAULT_SETTINGS.showResultArrow,
          pageSetup: { 
            ...DEFAULT_SETTINGS.pageSetup, 
            ...(parsed.pageSetup || {}),
            previewColorMode: parsed.pageSetup?.previewColorMode || parsed.previewColorMode || DEFAULT_SETTINGS.pageSetup.previewColorMode,
            hideFlagTitle: parsed.pageSetup?.hideFlagTitle !== undefined ? parsed.pageSetup.hideFlagTitle : DEFAULT_SETTINGS.pageSetup.hideFlagTitle,
            showResultArrow: parsed.pageSetup?.showResultArrow !== undefined ? parsed.pageSetup.showResultArrow : DEFAULT_SETTINGS.pageSetup.showResultArrow,
            patientBoxHeight: parsed.pageSetup?.patientBoxHeight || DEFAULT_SETTINGS.pageSetup.patientBoxHeight || 30,
            patientBoxWidth: parsed.pageSetup?.patientBoxWidth || DEFAULT_SETTINGS.pageSetup.patientBoxWidth || 100,
            showQrCode: parsed.pageSetup?.showQrCode !== undefined ? parsed.pageSetup.showQrCode : (DEFAULT_SETTINGS.pageSetup.showQrCode ?? true),
            qrCodeSizeMm: parsed.pageSetup?.qrCodeSizeMm || DEFAULT_SETTINGS.pageSetup.qrCodeSizeMm || 20,
          },
          patientFields: { ...DEFAULT_SETTINGS.patientFields, ...(parsed.patientFields || {}) },
          columns: {
            parameter: { ...DEFAULT_SETTINGS.columns.parameter, ...(parsed.columns?.parameter || {}) },
            result: { ...DEFAULT_SETTINGS.columns.result, ...(parsed.columns?.result || {}) },
            unit: { ...DEFAULT_SETTINGS.columns.unit, ...(parsed.columns?.unit || {}) },
            referenceRange: { ...DEFAULT_SETTINGS.columns.referenceRange, ...(parsed.columns?.referenceRange || {}) },
            flag: { ...DEFAULT_SETTINGS.columns.flag, ...(parsed.columns?.flag || {}) },
          },
          watermark: { ...DEFAULT_SETTINGS.watermark, ...(parsed.watermark || {}) },
          signatures: parsed.signatures?.length ? parsed.signatures : DEFAULT_SETTINGS.signatures,
          templates: parsed.templates?.length ? parsed.templates : DEFAULT_SETTINGS.templates,
          detailedPageSetup: getHydratedPageSetup(parsed),
          detailedReportSettings: getHydratedReportSettings(parsed),
        };
      }
      return {
        ...DEFAULT_SETTINGS,
        detailedPageSetup: getHydratedPageSetup(DEFAULT_SETTINGS),
        detailedReportSettings: getHydratedReportSettings(DEFAULT_SETTINGS),
      };
    } catch {
      return {
        ...DEFAULT_SETTINGS,
        detailedPageSetup: getHydratedPageSetup(DEFAULT_SETTINGS),
        detailedReportSettings: getHydratedReportSettings(DEFAULT_SETTINGS),
      };
    }
  });

  const [userRole, setUserRoleState] = useState<UserRole>(() => {
    if (!initialUserId) return 'Administrator';
    try {
      const saved = getUserScopedStorageItem('role', initialUserId);
      return (saved as UserRole) || 'Administrator';
    } catch {
      return 'Administrator';
    }
  });

  const [language, setLanguageState] = useState<Language>(() => {
    if (!initialUserId) return 'en';
    try {
      const saved = getUserScopedStorageItem('lang', initialUserId);
      return (saved as Language) || 'en';
    } catch {
      return 'en';
    }
  });

  // 12-Digit Product License & Activation State (strictly Express-user-scoped)
  const [license, setLicense] = useState<{
    isActivated: boolean;
    productKey: string | null;
    activatedAt: string | null;
    expiresAt: string | null;
    systemId: string;
    isExpired: boolean;
    daysRemaining: number;
    reportsCount: number;
    trialLimit: number;
    trialRemaining: number;
  }>(() => readScopedLicenseState(initialUserId, getSystemInstallationId()));

  // Persist users strictly to the authenticated Express user's scoped localStorage
  useEffect(() => {
    if (!currentUser?.id || principalType !== 'user' || hydratedStorageOwnerRef.current !== currentUser.id) return;
    setUserScopedStorageItem('users', JSON.stringify(users), currentUser.id);
  }, [users, currentUser?.id, principalType]);

  const enrichTestsCatalog = (rawTests: LabTest[], deletedTestTombstones?: Record<string, string>): LabTest[] => {
    const survivingRaw = filterRecordsByTombstones(rawTests, deletedTestTombstones);
    const initialMap = new Map(INITIAL_TESTS.map((t) => [t.id, t]));
    const nameMap = new Map(INITIAL_TESTS.map((t) => [(t.testName || '').toLowerCase().trim(), t]));
    const existingIds = new Set(survivingRaw.map((t: LabTest) => t.id));
    const existingNames = new Set(survivingRaw.map((t: LabTest) => (t.testName || '').toLowerCase().trim()));
    const missingTests = INITIAL_TESTS.filter(
      (t) =>
        !isRecordTombstoned(t, deletedTestTombstones) &&
        !existingIds.has(t.id) &&
        !existingNames.has((t.testName || '').toLowerCase().trim())
    );
    const updatedDefaultIds = new Set(['t-cbc', 't-lft', 't-kft', 't-lipid']);
    const enriched = survivingRaw.map((t: LabTest) => {
      const initial = initialMap.get(t.id) || nameMap.get((t.testName || '').toLowerCase().trim());
      const isPriorityDefault =
        updatedDefaultIds.has(t.id) ||
        Boolean(
          initial?.comments &&
            (!t.comments ||
              !t.comments.trim() ||
              t.comments.includes('Normocytic normochromic') ||
              t.comments.includes('Hepatic enzymes (SGOT') ||
              t.comments.includes('Serum Urea and Creatinine levels within standard') ||
              t.comments.includes('Lipid parameters and atherogenic risk ratios'))
        );

      if (isPriorityDefault && initial?.comments) {
        return { ...t, comments: initial.comments };
      }
      if (initial?.comments && (!t.comments || !t.comments.trim())) {
        return { ...t, comments: initial.comments };
      }
      return t;
    });
    return missingTests.length > 0 ? [...enriched, ...missingTests] : enriched;
  };

  const hydrateUserLabData = (labData: any, loggedUser: LabUser) => {
    confirmedCloudPersistenceRef.current = null;
    isInitialLoadRef.current = true;
    if (hydrationTimerRef.current) {
      clearTimeout(hydrationTimerRef.current);
      hydrationTimerRef.current = null;
    }
    if (syncTimeoutRef.current) {
      clearTimeout(syncTimeoutRef.current);
      syncTimeoutRef.current = null;
    }
    hasUnsavedChangesRef.current = false;
    queuedSaveArgsRef.current = null;

    const hasPersistedVersion =
      typeof labData?.version === 'number' &&
      Number.isSafeInteger(labData.version) &&
      labData.version >= 0;
    const nextVersion = hasPersistedVersion ? labData.version : 1;
    cloudVersionRef.current = nextVersion;
    lastHydratedRef.current = { userId: loggedUser.id, version: nextVersion, at: Date.now() };

    const nextTombstones: WorkspaceTombstones =
      labData?.tombstones && typeof labData.tombstones === 'object' ? labData.tombstones : {};
    const nextBillingAmendments: Record<string, ReportBillingAmendment> =
      labData?.reportBillingAmendments && typeof labData.reportBillingAmendments === 'object'
        ? labData.reportBillingAmendments
        : {};

    const nextPatients: Patient[] = filterRecordsByTombstones<Patient>(
      Array.isArray(labData?.patients) ? (labData.patients as Patient[]) : [],
      nextTombstones.patients
    );
    const nextDoctors: Doctor[] = filterRecordsByTombstones<Doctor>(
      Array.isArray(labData?.doctors) ? (labData.doctors as Doctor[]) : [],
      nextTombstones.doctors
    );
    const nextReportsRaw: PathologyReport[] = filterRecordsByTombstones<PathologyReport>(
      Array.isArray(labData?.reports) ? (labData.reports.map(ensureUniqueReportParamIds) as PathologyReport[]) : [],
      nextTombstones.reports
    );
    const nextReports = nextReportsRaw.map((r: PathologyReport) => {
      const withBilling = applyBillingAmendmentToReport(r, nextBillingAmendments);
      return withBilling.userId?.trim() ? withBilling : { ...withBilling, userId: loggedUser.id };
    });
    const nextTests =
      Array.isArray(labData?.tests) && labData.tests.length > 0
        ? enrichTestsCatalog(labData.tests, nextTombstones.tests)
        : filterRecordsByTombstones(INITIAL_TESTS, nextTombstones.tests);

    const nextCollectionCentres =
      Array.isArray(labData?.collectionCentres) && labData.collectionCentres.length > 0
        ? filterStringListByTombstones(labData.collectionCentres, nextTombstones.collectionCentres)
        : filterStringListByTombstones(DEFAULT_COLLECTION_CENTRES, nextTombstones.collectionCentres);
    const nextLanguage = (
      typeof labData?.language === 'string' && labData.language
        ? labData.language
        : 'en'
    ) as Language;

    const incomingSettings = labData?.settings && typeof labData.settings === 'object' ? labData.settings : {};
    const mergedSettingsBase: LabSettings = {
      ...DEFAULT_SETTINGS,
      ...incomingSettings,
      labName: incomingSettings.labName || loggedUser.labName || DEFAULT_SETTINGS.labName,
      phone: incomingSettings.phone || loggedUser.mobile || DEFAULT_SETTINGS.phone,
      address: incomingSettings.address !== undefined ? incomingSettings.address : (loggedUser.address || DEFAULT_SETTINGS.address),
      email: incomingSettings.email || loggedUser.email || DEFAULT_SETTINGS.email,
    };
    const finalSettings: LabSettings = {
      ...mergedSettingsBase,
      detailedPageSetup: getHydratedPageSetup(mergedSettingsBase),
      detailedReportSettings: getHydratedReportSettings(mergedSettingsBase),
    };

    // Persist any incoming full letterhead image data URL into this user's IndexedDB on Device B
    // so subsequent reloads or local settings saves never lose the offloaded __INDEXED_DB__ asset.
    const incomingLetterheadCandidates = [
      finalSettings.detailedReportSettings?.header?.letterheadUrl,
      finalSettings.detailedPageSetup?.headerFooter?.letterheadUrl,
      finalSettings.letterheadUrl,
    ];
    for (const candidate of incomingLetterheadCandidates) {
      if (
        typeof candidate === 'string' &&
        candidate.trim().length > 50 &&
        candidate !== '__INDEXED_DB__' &&
        candidate !== '__SAVED_IN_SETTINGS__'
      ) {
        const ticket = letterheadGenerationTicketRef.current;
        if (ticket?.ownerId === loggedUser.id) {
          void setUserLetterheadAsset(loggedUser.id, candidate.trim(), ticket).catch((error) => {
            console.error('[BrandingStorage] Could not persist the restored letterhead.', error);
          });
        }
        break;
      }
    }

    const scopeKey = resolveUserSessionScopeKey(loggedUser);
    const deletedSessionTombstones: Record<string, string> = {
      ...(nextTombstones.sessions || {}),
      ...(nextTombstones.sessionArchives || {}),
    };
    const filteredServerArchives = filterSessionArchivesByTombstones(
      labData?.financialSessionArchives,
      nextTombstones
    );
    let hydratedSessions = getSavedSessions(scopeKey, getCleanUserMobile(loggedUser));
    if (Array.isArray(labData?.financialSessions) || labData?.financialSessionArchives) {
      hydratedSessions = hydrateSessionArchivesFromServer(
        filterRecordsByTombstones(labData.financialSessions, nextTombstones.sessions),
        filteredServerArchives,
        scopeKey,
        deletedSessionTombstones
      );
    }
    setSessions(hydratedSessions);
    const persistedSessionBundle = exportAllSessionArchivesForServer(hydratedSessions, scopeKey);

    // Hydrate account-owned role, operators, and license / used keys from cloud bucket
    const nextUserRole = (
      (typeof labData?.userRole === 'string' && labData.userRole.trim()) ||
      loggedUser.role ||
      getUserScopedStorageItem('role', loggedUser.id) ||
      'Administrator'
    ) as UserRole;
    const nextUserRoleUpdatedAt =
      (typeof labData?.userRoleUpdatedAt === 'string' && labData.userRoleUpdatedAt.trim()) ||
      (typeof labData?.updatedAt === 'string' && labData.updatedAt.trim()) ||
      new Date().toISOString();
    setUserRoleState(nextUserRole);
    setUserRoleUpdatedAt(nextUserRoleUpdatedAt);
    setUserScopedStorageItem('role', nextUserRole, loggedUser.id);

    const rawOperators: LabUser[] =
      Array.isArray(labData?.operators) && labData.operators.length > 0
        ? labData.operators
        : [loggedUser];
    const nextOperators: LabUser[] = filterOperatorsByTombstones(
      rawOperators,
      nextTombstones.operators,
      loggedUser.id
    );
    const EnsureOwnerInOperators = nextOperators.some((op) => op.id === loggedUser.id)
      ? nextOperators
      : [loggedUser, ...nextOperators];
    const nextRoleConflicts: OperatorRoleConflictRecord[] = Array.isArray(labData?.roleAndOperatorConflicts)
      ? labData.roleAndOperatorConflicts
      : [];
    setUsers(EnsureOwnerInOperators);
    setRoleAndOperatorConflicts(nextRoleConflicts);
    setUserScopedStorageItem('users', JSON.stringify(EnsureOwnerInOperators), loggedUser.id);

    if (Array.isArray(labData?.usedKeys) && labData.usedKeys.length > 0) {
      let existingUsedKeys: string[] = [];
      try {
        const rawUsed = getUserScopedStorageItem('used_keys', loggedUser.id);
        if (rawUsed) existingUsedKeys = JSON.parse(rawUsed);
      } catch {}
      const mergedUsedKeys = Array.from(
        new Set([
          ...(Array.isArray(existingUsedKeys) ? existingUsedKeys : []),
          ...labData.usedKeys.map((k: any) => String(k || '').trim()).filter(Boolean),
        ])
      );
      setUserScopedStorageItem('used_keys', JSON.stringify(mergedUsedKeys), loggedUser.id);
    }

    if (
      labData?.license &&
      typeof labData.license === 'object' &&
      (labData.license.isActivated || labData.license.productKey)
    ) {
      const currentScopedLic = readScopedLicenseState(loggedUser.id, getSystemInstallationId());
      const syncedLic = {
        ...currentScopedLic,
        ...labData.license,
        isActivated: Boolean(labData.license.isActivated),
        productKey: labData.license.productKey || currentScopedLic.productKey,
        activatedAt: labData.license.activatedAt || currentScopedLic.activatedAt,
        expiresAt: labData.license.expiresAt || currentScopedLic.expiresAt,
      };
      setUserScopedStorageItem('license', JSON.stringify(syncedLic), loggedUser.id);
    }

    hydratedStorageOwnerRef.current = loggedUser.id;
    restoredCloudUserIdRef.current = loggedUser.id;
    setPatients(nextPatients);
    setDoctors(nextDoctors);
    setReports(nextReports);
    setTests(nextTests);
    setSettings(finalSettings);
    setCollectionCentres(nextCollectionCentres);
    setLanguageState(nextLanguage);
    setTombstones(nextTombstones);
    setReportBillingAmendments(nextBillingAmendments);
    setLicense(readScopedLicenseState(loggedUser.id, getSystemInstallationId()));
    setUserScopedStorageItem('collection_centres', JSON.stringify(nextCollectionCentres), loggedUser.id);
    setUserScopedStorageItem('lang', nextLanguage, loggedUser.id);

    lastSyncedBaseRef.current = {
      patients: nextPatients,
      doctors: nextDoctors,
      tests: nextTests,
      reports: nextReports,
      settings: finalSettings,
      collectionCentres: nextCollectionCentres,
      language: nextLanguage,
      userRole: nextUserRole,
      userRoleUpdatedAt: nextUserRoleUpdatedAt,
      operators: EnsureOwnerInOperators,
      roleAndOperatorConflicts: nextRoleConflicts,
      ownerUserId: loggedUser.id,
      financialSessions: hydratedSessions,
      financialSessionArchives: filteredServerArchives,
      tombstones: nextTombstones,
      reportBillingAmendments: nextBillingAmendments,
    };
    if (hasPersistedVersion) {
      confirmedCloudPersistenceRef.current = {
        ownerUserId: loggedUser.id,
        version: nextVersion,
        snapshot: createWorkspacePersistenceSnapshot({
          patients: nextPatients,
          doctors: nextDoctors,
          tests: nextTests,
          reports: nextReports,
          settings: finalSettings,
          collectionCentres: nextCollectionCentres,
          language: nextLanguage,
          userRole: nextUserRole,
          userRoleUpdatedAt: nextUserRoleUpdatedAt,
          operators: EnsureOwnerInOperators,
          roleAndOperatorConflicts: nextRoleConflicts,
          ownerUserId: loggedUser.id,
          financialSessions: persistedSessionBundle.financialSessions,
          financialSessionArchives: persistedSessionBundle.financialSessionArchives,
          tombstones: nextTombstones,
          reportBillingAmendments: nextBillingAmendments,
        }),
      };
    }
    setPendingSyncCount(getPendingCloudSyncCountConservative(loggedUser.id));

    hydrationTimerRef.current = setTimeout(() => {
      isInitialLoadRef.current = false;
      hydrationTimerRef.current = null;
    }, 180);
  };

  // Validate active session on mount (Owner / Super Admin or Lab User)
  useEffect(() => {
    const token = getAuthToken();
    if (!token && !currentUser && !superAdmin && !principalType) {
      return;
    }
    if (!token && (currentUser || superAdmin || principalType) && !getStoredPrincipalType()) {
      updateLetterheadGenerationTicket(null);
      setIsExpressSessionValidatedForRestore(false);
      clearOfflineQueueEncryptionKey();
      if (currentUser || superAdmin || principalType) {
        hydratedStorageOwnerRef.current = null;
        clearAllAuthStorage();
        setStoredAuthenticatedExpressUser(null);
        setCurrentUser(null);
        setSuperAdmin(null);
        setPrincipalType(null);
        setPatients([]);
        setReports([]);
        setDoctors([]);
        setSessions([]);
        setTombstones({});
        setReportBillingAmendments({});
        setRoleAndOperatorConflicts([]);
        setPendingSyncCount(0);
        setLicense(readScopedLicenseState(null, getSystemInstallationId()));
      }
      return;
    }

    let cancelled = false;
    const sessionSnapshotAtStart = cloudRestoreAccountTrackerRef.current.getSnapshot();
    const sessionSnapshotIsCurrent = () => {
      const current = cloudRestoreAccountTrackerRef.current.getSnapshot();
      return (
        current.identity === sessionSnapshotAtStart.identity &&
        current.generation === sessionSnapshotAtStart.generation
      );
    };
    void (async () => {
      const ticketBeforeValidation = initialUserId
        ? await captureValidatedLetterheadGenerationTicket(initialUserId)
        : null;
      if (cancelled || !sessionSnapshotIsCurrent()) return;

      const { response: res, data } = await validateAuthSession();
      if (cancelled || !sessionSnapshotIsCurrent()) return;
        if (!res.ok || !data.success) {
          updateLetterheadGenerationTicket(null);
          setIsExpressSessionValidatedForRestore(false);
          await purgeWorkspaceCachesSafely({
            status: 'authentication-failure',
            ownerId: initialUserId,
            httpStatus: res.status,
          });
          clearOfflineQueueEncryptionKey();
          hydratedStorageOwnerRef.current = null;
          clearAllAuthStorage();
          setStoredAuthenticatedExpressUser(null);
          setCurrentUser(null);
          setSuperAdmin(null);
          setPrincipalType(null);
          setPatients([]);
          setReports([]);
          setDoctors([]);
          setSessions([]);
          setTombstones({});
          setReportBillingAmendments({});
          setRoleAndOperatorConflicts([]);
          setPendingSyncCount(0);
          setLicense(readScopedLicenseState(null, getSystemInstallationId()));
          if (data?.blocked || res.status === 403) {
            setAuthNotice(data.error || 'Your account has been blocked by the Administrator.');
          }
          return;
        }

        if (data.principalType === 'super_admin' && data.admin) {
          updateLetterheadGenerationTicket(null);
          setIsExpressSessionValidatedForRestore(false);
          clearOfflineQueueEncryptionKey();
          hydratedStorageOwnerRef.current = null;
          setPrincipalType('super_admin');
          setStoredPrincipalType('super_admin');
          setSuperAdmin(data.admin);
          setStoredSuperAdmin(data.admin);
          setCurrentUser(null);
          setStoredAuthenticatedExpressUser(null);
          setPatients([]);
          setReports([]);
          setDoctors([]);
          setSessions([]);
          setTombstones({});
          setReportBillingAmendments({});
          setRoleAndOperatorConflicts([]);
          setPendingSyncCount(0);
          setLicense(readScopedLicenseState(null, getSystemInstallationId()));
        } else if (data.principalType === 'user' && data.user) {
          await setOfflineQueueEncryptionKey(data.user.id, data.offlineQueueKey || null);
          if (cancelled || !sessionSnapshotIsCurrent()) return;
          setQueueKeyReadyVersion((v) => v + 1);
          setPrincipalType('user');
          setStoredPrincipalType('user');
          setSuperAdmin(null);
          setStoredSuperAdmin(null);
          setCurrentUser(data.user);
          updateLetterheadGenerationTicket(
            ticketBeforeValidation?.ownerId === data.user.id ? ticketBeforeValidation : null
          );
          setIsExpressSessionValidatedForRestore(true);
          setUserRoleState((data.user.role || 'Administrator') as UserRole);
          setUserScopedStorageItem('role', data.user.role || 'Administrator', data.user.id);
          setStoredAuthenticatedExpressUser(data.user);
          setUsers([data.user]);
          let restoreVerified = false;
          if (data.labData) {
            const incomingVer = typeof data.labData?.version === 'number' ? data.labData.version : 1;
            const forceHydrateFromTabRecovery = initialTabRecoveryRef.current.scrubbedOnExit;
            initialTabRecoveryRef.current.scrubbedOnExit = false;
            const recentlyHydratedSameUser =
              !forceHydrateFromTabRecovery &&
              lastHydratedRef.current &&
              lastHydratedRef.current.userId === data.user.id &&
              lastHydratedRef.current.version >= incomingVer;
            if (!recentlyHydratedSameUser && !hasUnsavedChangesRef.current) {
              hydrateUserLabData(data.labData, data.user);
              restoreVerified = isCloudRestorePayload(data.labData);
              setCloudSyncStatus('synced');
              setLastSyncTime(new Date().toLocaleTimeString());
            } else {
              hydratedStorageOwnerRef.current = data.user.id;
              setLicense(readScopedLicenseState(data.user.id, getSystemInstallationId()));
              restoreVerified =
                recentlyHydratedSameUser &&
                restoredCloudUserIdRef.current === data.user.id &&
                !hasUnsavedChangesRef.current;
            }
          } else {
            setLicense(readScopedLicenseState(data.user.id, getSystemInstallationId()));
          }
          if (restoreVerified) {
            await releaseLogoutWorkspaceProtection(data.user.id);
            await purgeWorkspaceCachesSafely({
              status: 'verified-restore',
              ownerId: data.user.id,
            });
          }
        }
    })()
      .catch((err) => {
        console.warn('Session verification skipped:', err);
        if (!cancelled) {
          updateLetterheadGenerationTicket(null);
          setIsExpressSessionValidatedForRestore(false);
        }
        if (!cancelled && initialUserId && !hasOfflineQueueEncryptionKey(initialUserId)) {
          setCloudSyncStatus('offline');
          setAuthNotice(
            'Offline reload detected without an active session encryption key. Existing encrypted offline edits remain safely preserved, and new offline edits are locked until you reconnect online to restore session encryption.'
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Track online/offline status
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Save strictly to Express-user-scoped localStorage on change with QuotaExceeded resilience.
  // Fail closed on cold offline reload when the session encryption key has not been restored yet.
  useEffect(() => {
    if (!currentUser?.id || principalType !== 'user' || hydratedStorageOwnerRef.current !== currentUser.id) return;
    if (!isOnline && !hasOfflineQueueEncryptionKey(currentUser.id)) return;
    setUserScopedStorageItem('patients', JSON.stringify(patients), currentUser.id);
  }, [patients, currentUser?.id, principalType, isOnline, queueKeyReadyVersion]);

  useEffect(() => {
    if (!currentUser?.id || principalType !== 'user' || hydratedStorageOwnerRef.current !== currentUser.id) return;
    if (!isOnline && !hasOfflineQueueEncryptionKey(currentUser.id)) return;
    setUserScopedStorageItem('doctors', JSON.stringify(doctors), currentUser.id);
  }, [doctors, currentUser?.id, principalType, isOnline, queueKeyReadyVersion]);

  useEffect(() => {
    if (!currentUser?.id || principalType !== 'user' || hydratedStorageOwnerRef.current !== currentUser.id) return;
    if (!isOnline && !hasOfflineQueueEncryptionKey(currentUser.id)) return;
    setUserScopedStorageItem('tests', JSON.stringify(tests), currentUser.id);
  }, [tests, currentUser?.id, principalType, isOnline, queueKeyReadyVersion]);

  useEffect(() => {
    if (!currentUser?.id || principalType !== 'user' || hydratedStorageOwnerRef.current !== currentUser.id) return;
    if (!isOnline && !hasOfflineQueueEncryptionKey(currentUser.id)) return;
    setUserScopedStorageItem('reports', JSON.stringify(reports), currentUser.id);
  }, [reports, currentUser?.id, principalType, isOnline, queueKeyReadyVersion]);

  useEffect(() => {
    if (!currentUser?.id || principalType !== 'user' || hydratedStorageOwnerRef.current !== currentUser.id) return;
    if (!isOnline && !hasOfflineQueueEncryptionKey(currentUser.id)) return;
    setUserScopedStorageItem('settings', JSON.stringify(settings), currentUser.id);
  }, [settings, currentUser?.id, principalType, isOnline, queueKeyReadyVersion]);

  // Rehydrate large assets from Express-user-scoped IndexedDB if offloaded
  useEffect(() => {
    const activeUserId = currentUser?.id;
    if (!activeUserId) return;
    let cancelled = false;
    getUserLetterheadAsset(activeUserId)
      .then((asset) => {
        if (cancelled) return;
        if (asset && asset.length > 50) {
          setSettings((prev) => {
            const currentUrl = prev.detailedReportSettings?.header?.letterheadUrl || prev.letterheadUrl;
            if (!currentUrl || currentUrl === '__INDEXED_DB__') {
              const dReport = { ...prev.detailedReportSettings! };
              const dPage = { ...prev.detailedPageSetup! };
              if (dReport.header) dReport.header.letterheadUrl = asset;
              if (dPage.headerFooter) dPage.headerFooter.letterheadUrl = asset;
              return {
                ...prev,
                letterheadUrl: asset,
                detailedReportSettings: dReport,
                detailedPageSetup: dPage,
              };
            }
            return prev;
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentUser?.id]);

  // Apply theme styling dynamically across application
  useEffect(() => {
    applyThemeToDOM(settings.theme || 'emerald-teal');
  }, [settings.theme]);

  // Purge any orphaned reports when patients change so deleted patients have their reports deleted everywhere
  useEffect(() => {
    if (reports.length > 0) {
      const activeIds = new Set(patients.filter((p) => p.active).map((p) => p.id));
      const activeRegs = new Set(patients.filter((p) => p.active).map((p) => p.regNo.toLowerCase().trim()));
      const activeNames = new Set(patients.filter((p) => p.active).map((p) => p.name.toLowerCase().trim()));

      const validReports = reports.filter((r) => {
        if (!r.active) return false;
        return (
          activeIds.has(r.patientId) ||
          (r.patientRegNo && activeRegs.has(r.patientRegNo.toLowerCase().trim())) ||
          (r.patientName && activeNames.has(r.patientName.toLowerCase().trim()))
        );
      });

      if (validReports.length !== reports.length) {
        setReports(validReports);
        if (
          currentUser?.id &&
          principalType === 'user' &&
          hydratedStorageOwnerRef.current === currentUser.id &&
          (isOnline || hasOfflineQueueEncryptionKey(currentUser.id))
        ) {
          setUserScopedStorageItem('reports', JSON.stringify(validReports), currentUser.id);
        }
      }
    }
  }, [patients, reports.length]);

  // Helper: extract only clean numeric mobile if present (never send email/username/id in mobile field to avoid IDOR mismatch)
  const getCleanUserMobile = (user?: LabUser | null, fallbackMobile?: string): string => {
    const raw = user?.mobile || fallbackMobile || '';
    // Only accept strings that look like a phone number (digits/spaces/+/-), never emails or usr-* IDs
    if (!raw || /[a-zA-Z@]/.test(raw)) return '';
    return raw.replace(/\D/g, '');
  };

  // Zero-loss 3-way conflict reconciliation on HTTP 409 (preserves offline/concurrent edits and retries up to 3 times)
  const reconcileAndResaveOnConflict = async (
    localSnapshot: MergeableWorkspaceSnapshot,
    serverData: any,
    serverVersion: number,
    targetUser: LabUser,
    queuedTask?: { key: string; operationId?: string },
    attempt: number = 0
  ): Promise<CloudSaveResult> => {
    if (attempt >= 3) {
      setCloudSyncStatus('error');
      return {
        synced: false,
        status: 'error',
        error: 'Conflict retry limit reached; offline changes remain safely preserved locally.',
      };
    }

    const merged = mergeWorkspaceThreeWay(
      lastSyncedBaseRef.current,
      {
        ...localSnapshot,
        ownerUserId: targetUser.id,
      },
      {
        ...(serverData || {}),
        ownerUserId: targetUser.id,
      }
    );
    const mergedTombstones = merged.tombstones || {};
    const mergedPatients = (merged.patients || []) as Patient[];
    const mergedDoctors = (merged.doctors || []) as Doctor[];
    const mergedTests =
      Array.isArray(merged.tests) && merged.tests.length > 0
        ? enrichTestsCatalog(merged.tests as LabTest[], mergedTombstones.tests)
        : filterRecordsByTombstones(INITIAL_TESTS, mergedTombstones.tests);
    const mergedReports = (merged.reports || []).map((r: PathologyReport) => {
      const normalized = ensureUniqueReportParamIds(r);
      return normalized.userId?.trim() ? normalized : { ...normalized, userId: targetUser.id };
    });
    const mergedSettingsBase: LabSettings = {
      ...DEFAULT_SETTINGS,
      ...(merged.settings || {}),
    };
    const mergedSettings: LabSettings = {
      ...mergedSettingsBase,
      detailedPageSetup: getHydratedPageSetup(mergedSettingsBase),
      detailedReportSettings: getHydratedReportSettings(mergedSettingsBase),
    };
    const mergedCentres =
      Array.isArray(merged.collectionCentres) && merged.collectionCentres.length > 0
        ? merged.collectionCentres
        : DEFAULT_COLLECTION_CENTRES;
    const mergedLang = ((merged.language as Language) || 'en');
    const mergedBillingAmendments = merged.reportBillingAmendments || {};
    const snap = latestSyncSnapshotRef.current;
    const mergedUserRole = ((merged.userRole || snap.userRole || 'Administrator') as UserRole);
    const mergedUserRoleUpdatedAt =
      merged.userRoleUpdatedAt || snap.userRoleUpdatedAt || new Date().toISOString();
    const mergedOperators: LabUser[] =
      Array.isArray(merged.operators) && merged.operators.length > 0
        ? (merged.operators as LabUser[])
        : snap.users;
    const mergedRoleConflicts: OperatorRoleConflictRecord[] = Array.isArray(
      merged.roleAndOperatorConflicts
    )
      ? merged.roleAndOperatorConflicts
      : [];
    const scopeKey = resolveUserSessionScopeKey(targetUser);
    const deletedSessionTombstones: Record<string, string> = {
      ...(mergedTombstones.sessions || {}),
      ...(mergedTombstones.sessionArchives || {}),
    };
    const mergedSessions = hydrateSessionArchivesFromServer(
      merged.financialSessions,
      merged.financialSessionArchives,
      scopeKey,
      deletedSessionTombstones
    );

    // Apply merged state silently without triggering duplicate debounce loops
    isInitialLoadRef.current = true;
    restoredCloudUserIdRef.current = targetUser.id;
    setPatients(mergedPatients);
    setDoctors(mergedDoctors);
    setTests(mergedTests);
    setReports(mergedReports);
    setSettings(mergedSettings);
    setCollectionCentres(mergedCentres);
    setLanguageState(mergedLang);
    setUserRoleState(mergedUserRole);
    setUserRoleUpdatedAt(mergedUserRoleUpdatedAt);
    setUsers(mergedOperators);
    setRoleAndOperatorConflicts(mergedRoleConflicts);
    setUserScopedStorageItem('role', mergedUserRole, targetUser.id);
    setUserScopedStorageItem('users', JSON.stringify(mergedOperators), targetUser.id);
    setSessions(mergedSessions);
    setTombstones(mergedTombstones);
    setReportBillingAmendments(mergedBillingAmendments);
    if (serverData?.license && typeof serverData.license === 'object' && serverData.license.isActivated) {
      const currentScopedLic = readScopedLicenseState(targetUser.id, getSystemInstallationId());
      const syncedLic = {
        ...currentScopedLic,
        ...serverData.license,
      };
      setUserScopedStorageItem('license', JSON.stringify(syncedLic), targetUser.id);
      setLicense(readScopedLicenseState(targetUser.id, getSystemInstallationId()));
    }
    cloudVersionRef.current = serverVersion;

    let currentUsedKeys: string[] = [];
    try {
      const rawUsed = getUserScopedStorageItem('used_keys', targetUser.id);
      if (rawUsed) currentUsedKeys = JSON.parse(rawUsed);
    } catch {}

    const retryPayload = {
      userId: targetUser.id,
      mobile: getCleanUserMobile(targetUser),
      patients: mergedPatients,
      doctors: mergedDoctors,
      tests: mergedTests,
      reports: mergedReports,
      settings: mergedSettings,
      collectionCentres: mergedCentres,
      language: mergedLang,
      userRole: mergedUserRole,
      userRoleUpdatedAt: mergedUserRoleUpdatedAt,
      operators: mergedOperators,
      roleAndOperatorConflicts: mergedRoleConflicts,
      license: snap.license,
      usedKeys: currentUsedKeys,
      tombstones: mergedTombstones,
      reportBillingAmendments: mergedBillingAmendments,
      financialSessions: mergedSessions,
      financialSessionArchives: merged.financialSessionArchives || {},
      expectedVersion: serverVersion,
    };

    try {
      const retryRes = await authFetch('/api/lab/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(retryPayload),
      });

      if (retryRes.ok) {
        const retryJson = await retryRes.json().catch(() => ({}));
        if (typeof retryJson?.version === 'number') {
          cloudVersionRef.current = retryJson.version;
        }
        lastSyncedBaseRef.current = {
          ...merged,
          patients: mergedPatients,
          doctors: mergedDoctors,
          tests: mergedTests,
          reports: mergedReports,
          settings: mergedSettings,
          collectionCentres: mergedCentres,
          language: mergedLang,
          userRole: mergedUserRole,
          userRoleUpdatedAt: mergedUserRoleUpdatedAt,
          operators: mergedOperators,
          roleAndOperatorConflicts: mergedRoleConflicts,
          ownerUserId: targetUser.id,
          financialSessions: mergedSessions,
          tombstones: mergedTombstones,
          reportBillingAmendments: mergedBillingAmendments,
        };
        if (queuedTask?.operationId) {
          const remaining = await completeCloudSyncTask(
            queuedTask.key,
            targetUser.id,
            queuedTask.operationId
          );
          setPendingSyncCount(remaining);
        }
        hasUnsavedChangesRef.current = false;
        setCloudSyncStatus('synced');
        setLastSyncTime(new Date().toLocaleTimeString());
        isInitialLoadRef.current = false;
        return { synced: true, status: 'synced' };
      }

      if (retryRes.status === 409) {
        const nextConflict = await retryRes.json().catch(() => ({}));
        if (!nextConflict?.emptyOverwriteBlocked && nextConflict?.serverData) {
          const nextServerVersion =
            typeof nextConflict.currentVersion === 'number'
              ? nextConflict.currentVersion
              : serverVersion + 1;
          return await reconcileAndResaveOnConflict(
            {
              ...merged,
              patients: mergedPatients,
              doctors: mergedDoctors,
              tests: mergedTests,
              reports: mergedReports,
              settings: mergedSettings,
              collectionCentres: mergedCentres,
              language: mergedLang,
              financialSessions: mergedSessions,
              tombstones: mergedTombstones,
              reportBillingAmendments: mergedBillingAmendments,
            },
            nextConflict.serverData,
            nextServerVersion,
            targetUser,
            queuedTask,
            attempt + 1
          );
        }
      }
    } catch {
      // Actual network failure; keep queued task intact in IndexedDB
      isInitialLoadRef.current = false;
      setCloudSyncStatus('offline');
      hasUnsavedChangesRef.current = true;
      return {
        synced: false,
        status: 'offline',
        error: 'Network unavailable; merged changes remain queued locally for automatic retry.',
      };
    }

    isInitialLoadRef.current = false;
    setCloudSyncStatus('error');
    hasUnsavedChangesRef.current = true;
    return {
      synced: false,
      status: 'error',
      error: 'Cloud reconciliation failed; local changes remain preserved.',
    };
  };

  // Internal single-flight backend save runner (strictly serialized to eliminate concurrent 409 version races)
  const executeSingleCloudSave = async (args: {
    mobile: string;
    p: Patient[];
    d: Doctor[];
    t: LabTest[];
    r: PathologyReport[];
    s: LabSettings;
    explicitUserId?: string;
    explicitOpOverride?: 'restore' | 'session_rollover';
    keepalive?: boolean;
    preserveWorkspaceOnFailure?: boolean;
  }): Promise<CloudSaveResult> => {
    const { mobile, p, d, t, r, s, explicitUserId, explicitOpOverride, keepalive } = args;
    const targetUserId = explicitUserId || latestSyncSnapshotRef.current.currentUser?.id || currentUser?.id;
    const activePrincipal = latestSyncSnapshotRef.current.principalType || principalType;
    confirmedCloudPersistenceRef.current = null;
    if (!targetUserId || activePrincipal === 'super_admin' || !getAuthToken()) {
      return { synced: false, status: 'error', error: 'No active lab user session for cloud save.' };
    }

    try {
      setCloudSyncStatus('saving');
      const resolvedSettings = await resolveSettingsWithLetterhead(s);
      const activeUser = latestSyncSnapshotRef.current.currentUser || currentUser;
      const sanitizedMobile = getCleanUserMobile(activeUser, mobile);
      const sessionStorageKey = resolveUserSessionScopeKey(activeUser || { id: targetUserId, mobile: sanitizedMobile });
      const activeSessions =
        latestSyncSnapshotRef.current.sessions.length > 0
          ? latestSyncSnapshotRef.current.sessions
          : getSavedSessions(sessionStorageKey, sanitizedMobile);
      const sessionBundle = exportAllSessionArchivesForServer(activeSessions, sessionStorageKey);
      const activeExplicitOp = explicitOpOverride || explicitSyncOpRef.current || undefined;
      const snap = latestSyncSnapshotRef.current;

      let currentUsedKeys: string[] = [];
      try {
        const rawUsed = getUserScopedStorageItem('used_keys', targetUserId);
        if (rawUsed) currentUsedKeys = JSON.parse(rawUsed);
      } catch {}

      const payload = {
        userId: targetUserId,
        mobile: sanitizedMobile,
        patients: p,
        doctors: d,
        tests: t,
        reports: r,
        settings: resolvedSettings,
        collectionCentres: snap.collectionCentres,
        language: snap.language,
        userRole: snap.userRole,
        userRoleUpdatedAt: snap.userRoleUpdatedAt,
        operators: snap.users,
        roleAndOperatorConflicts: snap.roleAndOperatorConflicts,
        license: snap.license,
        usedKeys: currentUsedKeys,
        tombstones: snap.tombstones,
        reportBillingAmendments: snap.reportBillingAmendments,
        financialSessions: sessionBundle.financialSessions,
        financialSessionArchives: sessionBundle.financialSessionArchives,
        expectedVersion: cloudVersionRef.current,
        explicitOperation: activeExplicitOp,
      };

      // If browser is currently offline, queue strictly encrypted for deterministic replay on reconnect.
      // Fail closed without persisting plaintext if the session encryption key is unavailable.
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        const enqueueRes = await enqueueSameOriginOfflineSaveDetailed(
          `lab-save:${targetUserId}`,
          'lab-save',
          '/api/lab/save',
          payload,
          targetUserId
        );
        setPendingSyncCount(enqueueRes.pendingCount);
        hasUnsavedChangesRef.current = true;
        if (!enqueueRes.queued || !enqueueRes.queueIdentity) {
          const blockedMsg =
            enqueueRes.error ||
            'Offline encryption key is unavailable. Reconnect and sign in online to restore session encryption before saving new offline edits.';
          setCloudSyncStatus('error');
          setAuthNotice(blockedMsg);
          return {
            synced: false,
            status: 'error',
            error: blockedMsg,
          };
        }
        setCloudSyncStatus('offline');
        return {
          synced: false,
          status: 'offline',
          durablyQueued: true,
          queueIdentity: enqueueRes.queueIdentity,
          error: 'You are offline. Changes are encrypted and queued for automatic replay when internet returns.',
        };
      }

      const serializedBody = JSON.stringify(payload);
      const canUseKeepalive = Boolean(keepalive && serializedBody.length < 58000);

      let res: Response;
      try {
        res = await authFetch('/api/lab/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: serializedBody,
          ...(canUseKeepalive ? { keepalive: true } : {}),
        });
      } catch (networkErr: any) {
        const enqueueRes = await enqueueSameOriginOfflineSaveDetailed(
          `lab-save:${targetUserId}`,
          'lab-save',
          '/api/lab/save',
          payload,
          targetUserId
        );
        setPendingSyncCount(enqueueRes.pendingCount);
        hasUnsavedChangesRef.current = true;
        if (!enqueueRes.queued || !enqueueRes.queueIdentity) {
          const blockedMsg =
            enqueueRes.error ||
            'Offline encryption key is unavailable. Reconnect and sign in online to restore session encryption before saving new offline edits.';
          setCloudSyncStatus('error');
          setAuthNotice(blockedMsg);
          return {
            synced: false,
            status: 'error',
            error: blockedMsg,
          };
        }
        setCloudSyncStatus('offline');
        return {
          synced: false,
          status: 'offline',
          durablyQueued: true,
          queueIdentity: enqueueRes.queueIdentity,
          error: networkErr?.message || 'Server unreachable; changes encrypted and queued offline for automatic replay.',
        };
      }

      if (res.status === 401 || res.status === 403) {
        const errJson = await res.json().catch(() => ({}));
        if (errJson?.blocked || res.status === 401) {
          if (
            isLoggingOutRef.current ||
            preserveWorkspaceOnLogoutFailureRef.current ||
            args.preserveWorkspaceOnFailure
          ) {
            setCloudSyncStatus('error');
            return {
              synced: false,
              status: 'error',
              error: errJson.error || 'Session expired before the final workspace save was confirmed.',
            };
          }
          await purgeWorkspaceCachesSafely({
            status: 'authentication-failure',
            ownerId: targetUserId,
            httpStatus: res.status,
          });
          clearOfflineQueueEncryptionKey();
          hydratedStorageOwnerRef.current = null;
          clearAllAuthStorage();
          setStoredAuthenticatedExpressUser(null);
          setCurrentUser(null);
          setPrincipalType(null);
          setPatients([]);
          setReports([]);
          setDoctors([]);
          setSessions([]);
          setTombstones({});
          setReportBillingAmendments({});
          setRoleAndOperatorConflicts([]);
          setPendingSyncCount(0);
          setLicense(readScopedLicenseState(null, getSystemInstallationId()));
          setAuthNotice(errJson.error || 'Session expired or account blocked. Please sign in again.');
          return { synced: false, status: 'error', error: errJson.error || 'Session expired or unauthorized.' };
        }
        setCloudSyncStatus('error');
        return { synced: false, status: 'error', error: errJson.error || 'Authorization rejected by server.' };
      }

      if (res.status === 409) {
        const conflictJson = await res.json().catch(() => ({}));
        console.warn('[Cloud Save Conflict/Guard]:', conflictJson?.error);
        const ownerUser = activeUser || currentUser;

        if (!conflictJson?.emptyOverwriteBlocked && conflictJson?.serverData && ownerUser) {
          const serverVer =
            typeof conflictJson.currentVersion === 'number'
              ? conflictJson.currentVersion
              : (cloudVersionRef.current || 1) + 1;
          return await reconcileAndResaveOnConflict(
            {
              patients: p,
              doctors: d,
              tests: t,
              reports: r,
              settings: resolvedSettings,
              collectionCentres: snap.collectionCentres,
              language: snap.language,
              userRole: snap.userRole,
              userRoleUpdatedAt: snap.userRoleUpdatedAt || undefined,
              operators: snap.users,
              roleAndOperatorConflicts: snap.roleAndOperatorConflicts,
              ownerUserId: ownerUser.id,
              financialSessions: sessionBundle.financialSessions,
              financialSessionArchives: sessionBundle.financialSessionArchives,
              tombstones: snap.tombstones,
              reportBillingAmendments: snap.reportBillingAmendments,
            },
            conflictJson.serverData,
            serverVer,
            ownerUser
          );
        }

        if (conflictJson?.serverData && ownerUser) {
          hydrateUserLabData(conflictJson.serverData, ownerUser);
        } else if (typeof conflictJson?.currentVersion === 'number') {
          cloudVersionRef.current = conflictJson.currentVersion;
        }
        setCloudSyncStatus('error');
        return {
          synced: false,
          status: 'error',
          error: conflictJson?.error || 'Version conflict or empty-overwrite blocked by server.',
        };
      }

      if (res.status >= 500 || res.status === 429 || res.status === 408) {
        const enqueueRes = await enqueueSameOriginOfflineSaveDetailed(
          `lab-save:${targetUserId}`,
          'lab-save',
          '/api/lab/save',
          payload,
          targetUserId
        );
        setPendingSyncCount(enqueueRes.pendingCount);
        hasUnsavedChangesRef.current = true;
        if (!enqueueRes.queued || !enqueueRes.queueIdentity) {
          const blockedMsg =
            enqueueRes.error ||
            'Offline encryption key is unavailable. Reconnect and sign in online before retrying.';
          setCloudSyncStatus('error');
          setAuthNotice(blockedMsg);
          return {
            synced: false,
            status: 'error',
            error: blockedMsg,
          };
        }
        setCloudSyncStatus('offline');
        return {
          synced: false,
          status: 'offline',
          durablyQueued: true,
          queueIdentity: enqueueRes.queueIdentity,
          error: `Backend temporarily busy (HTTP ${res.status}); changes encrypted and queued for automatic retry.`,
        };
      }

      const saveJson = await res.json().catch(() => ({}));
      if (
        res.ok &&
        typeof saveJson?.version === 'number' &&
        Number.isSafeInteger(saveJson.version) &&
        saveJson.version >= 0
      ) {
        cloudVersionRef.current = saveJson.version;
        confirmedCloudPersistenceRef.current = {
          ownerUserId: targetUserId,
          version: saveJson.version,
          snapshot: createWorkspacePersistenceSnapshot({ ...payload, ownerUserId: targetUserId }),
        };
        explicitSyncOpRef.current = null;
        lastSyncedBaseRef.current = {
          patients: p,
          doctors: d,
          tests: t,
          reports: r,
          settings: resolvedSettings,
          collectionCentres: snap.collectionCentres,
          language: snap.language,
          userRole: snap.userRole,
          userRoleUpdatedAt: snap.userRoleUpdatedAt || undefined,
          operators: snap.users,
          roleAndOperatorConflicts: snap.roleAndOperatorConflicts,
          ownerUserId: targetUserId,
          financialSessions: sessionBundle.financialSessions,
          financialSessionArchives: sessionBundle.financialSessionArchives,
          tombstones: snap.tombstones,
          reportBillingAmendments: snap.reportBillingAmendments,
        };
        if (!queuedSaveArgsRef.current) {
          hasUnsavedChangesRef.current = false;
        }
      }

      const remoteRes = await syncPayloadWithRemoteCloud(
        resolvedSettings.cloudServerUrl,
        resolvedSettings.autoCloudSync,
        `lab-save:${targetUserId}`,
        'lab-save',
        '/api/lab/save',
        payload,
        targetUserId
      );
      setPendingSyncCount(remoteRes.pendingCount);
      if (res.ok && !remoteRes.synced) {
        confirmedCloudPersistenceRef.current = null;
        hasUnsavedChangesRef.current = true;
      }

      if (res.ok && remoteRes.synced) {
        setCloudSyncStatus('synced');
        setLastSyncTime(new Date().toLocaleTimeString());
        return { synced: true, status: 'synced' };
      } else if (remoteRes.queued && remoteRes.queueIdentity) {
        setCloudSyncStatus('offline');
        return {
          synced: false,
          status: 'offline',
          durablyQueued: true,
          queueIdentity: remoteRes.queueIdentity,
          error: 'Remote cloud unreachable; changes encrypted and queued offline.',
        };
      } else if (
        remoteRes.blockedReason === 'encryption-key-unavailable' ||
        remoteRes.blockedReason === 'encryption-failed'
      ) {
        const blockedMsg =
          remoteRes.error ||
          'Remote offline queue blocked because session encryption key is unavailable. Please sign in online.';
        setAuthNotice(blockedMsg);
        setCloudSyncStatus(res.ok ? 'synced' : 'error');
        return res.ok
          ? { synced: true, status: 'synced' }
          : { synced: false, status: 'error', error: blockedMsg };
      } else if (res.ok) {
        setCloudSyncStatus('synced');
        setLastSyncTime(new Date().toLocaleTimeString());
        return { synced: true, status: 'synced' };
      } else {
        setCloudSyncStatus('error');
        hasUnsavedChangesRef.current = true;
        return { synced: false, status: 'error', error: saveJson?.error || `Server returned HTTP ${res.status}` };
      }
    } catch (err: any) {
      console.warn('Background cloud save error:', err);
      setCloudSyncStatus('offline');
      hasUnsavedChangesRef.current = true;
      return { synced: false, status: 'offline', error: err?.message || 'Network unavailable during cloud save.' };
    }
  };

  // Cloud Synchronization Handlers (Serialized Single-Flight + Coalesced Latest-Snapshot Queue + Financial Archive Sync)
  const saveToCloud = async (
    mobile: string,
    p: Patient[],
    d: Doctor[],
    t: LabTest[],
    r: PathologyReport[],
    s: LabSettings,
    explicitUserId?: string,
    explicitOpOverride?: 'restore' | 'session_rollover',
    options?: { keepalive?: boolean; preserveWorkspaceOnFailure?: boolean }
  ): Promise<CloudSaveResult> => {
    if (syncTimeoutRef.current) {
      clearTimeout(syncTimeoutRef.current);
      syncTimeoutRef.current = null;
    }

    if (isLoggingOutRef.current && !isSavingToCloudRef.current) {
      queuedSaveArgsRef.current = null;
    }

    // If a save is already in-flight, coalesce into the latest pending snapshot so we NEVER race on expectedVersion
    if (isSavingToCloudRef.current) {
      const mergedOp =
        explicitOpOverride ||
        queuedSaveArgsRef.current?.explicitOpOverride ||
        explicitSyncOpRef.current ||
        undefined;
      queuedSaveArgsRef.current = {
        mobile,
        p,
        d,
        t,
        r,
        s,
        explicitUserId,
        explicitOpOverride: mergedOp,
        preserveWorkspaceOnFailure: Boolean(options?.preserveWorkspaceOnFailure || isLoggingOutRef.current),
      };
      hasUnsavedChangesRef.current = true;
      if (activeSavePromiseRef.current) {
        return await activeSavePromiseRef.current;
      }
    }

    isSavingToCloudRef.current = true;
    const runDrain: Promise<CloudSaveResult> = (async () => {
      let lastResult = await executeSingleCloudSave({
        mobile,
        p,
        d,
        t,
        r,
        s,
        explicitUserId,
        explicitOpOverride,
        keepalive: options?.keepalive,
        preserveWorkspaceOnFailure: Boolean(options?.preserveWorkspaceOnFailure || isLoggingOutRef.current),
      });

      // Immediately drain any newer changes made while the previous POST was in-flight (using updated cloudVersionRef)
      while (queuedSaveArgsRef.current) {
        const nextArgs = queuedSaveArgsRef.current;
        if (!getAuthToken()) break;
        queuedSaveArgsRef.current = null;
        lastResult = await executeSingleCloudSave(nextArgs);
        if (!lastResult.synced && lastResult.status === 'offline') {
          break;
        }
      }
      if (isLoggingOutRef.current && queuedSaveArgsRef.current) {
        return {
          synced: false,
          status: 'error' as const,
          error: 'A newer workspace snapshot is still pending and was not confirmed as saved.',
        };
      }
      return lastResult;
    })().finally(() => {
      isSavingToCloudRef.current = false;
      activeSavePromiseRef.current = null;
      if (!isLoggingOutRef.current) {
        preserveWorkspaceOnLogoutFailureRef.current = false;
      }
    });

    activeSavePromiseRef.current = runDrain;
    return await runDrain;
  };

  const triggerCloudSave = async (): Promise<{ synced: boolean; status: 'synced' | 'offline' | 'error'; error?: string }> => {
    const flushed = await flushCloudSyncQueue(settings.cloudServerUrl, currentUser?.id);
    setPendingSyncCount(flushed.remaining);
    if (typeof flushed.latestVersion === 'number') {
      cloudVersionRef.current = flushed.latestVersion;
    }
    if ((flushed.undecryptableCount || 0) > 0) {
      setAuthNotice(
        'Some encrypted offline edits could not be decrypted with the current server key. They remain safely preserved in browser storage and were not deleted.'
      );
      return {
        synced: false,
        status: 'error',
        error: 'Encrypted offline queue items could not be decrypted with the current session key.',
      };
    }
    if (flushed.blockedReason === 'storage-failed' || flushed.blockedReason === 'payload-missing') {
      const error = flushed.error || 'Offline queue storage could not be read; queued edits remain preserved.';
      setCloudSyncStatus('error');
      setAuthNotice(error);
      return { synced: false, status: 'error', error };
    }
    if (flushed.conflicts.length > 0 && currentUser) {
      for (const conflict of flushed.conflicts) {
        if (!conflict.emptyOverwriteBlocked && conflict.serverData) {
          const localSnap: MergeableWorkspaceSnapshot = (conflict.localPayload || {
            patients,
            doctors,
            tests,
            reports,
            settings,
            collectionCentres,
            language,
            tombstones,
            reportBillingAmendments,
            financialSessions: sessions,
          }) as MergeableWorkspaceSnapshot;
          const serverVer =
            typeof conflict.currentVersion === 'number'
              ? conflict.currentVersion
              : (cloudVersionRef.current || 1) + 1;
          const mergedRes = await reconcileAndResaveOnConflict(
            localSnap,
            conflict.serverData,
            serverVer,
            currentUser,
            { key: conflict.key, operationId: conflict.operationId }
          );
          if (!mergedRes.synced) {
            return mergedRes;
          }
        } else if (conflict.serverData) {
          hydrateUserLabData(conflict.serverData, currentUser);
          if (conflict.operationId) {
            await completeCloudSyncTask(conflict.key, currentUser.id, conflict.operationId);
          }
          setPendingSyncCount(getPendingCloudSyncCountConservative(currentUser.id));
          return {
            synced: false,
            status: 'error',
            error: conflict.error || 'Empty-overwrite safety guard restored authoritative server data.',
          };
        }
      }
      return { synced: true, status: 'synced' };
    }
    if (flushed.replayedLabSave && flushed.flushed > 0 && currentUser && principalType === 'user') {
      try {
        const cleanMobile = getCleanUserMobile(currentUser);
        const mobileParam = cleanMobile ? `&mobile=${encodeURIComponent(cleanMobile)}` : '';
        const freshRes = await authFetch(
          `/api/lab/data?userId=${encodeURIComponent(currentUser.id)}${mobileParam}`
        );
        const freshJson = await freshRes.json().catch(() => null);
        if (freshRes.ok && freshJson?.success && freshJson?.data) {
          hydrateUserLabData(freshJson.data, currentUser);
          setCloudSyncStatus('synced');
          setLastSyncTime(new Date().toLocaleTimeString());
          return { synced: true, status: 'synced' };
        }
      } catch {}
    }
    if (currentUser && principalType === 'user') {
      const cleanMobile = getCleanUserMobile(currentUser);
      return await saveToCloud(cleanMobile, patients, doctors, tests, reports, settings, currentUser.id);
    } else if (flushed.allSynced) {
      setCloudSyncStatus('synced');
      setLastSyncTime(new Date().toLocaleTimeString());
      return { synced: true, status: 'synced' };
    }
    return { synced: false, status: 'offline', error: 'Pending offline queue could not be flushed.' };
  };

  // Financial Year Sessions State (Auto-Save on 31st March, New Session on 1st April)
  const [sessions, setSessions] = useState<LabFinancialSession[]>(() => {
    if (!currentUser) return [];
    return getSavedSessions(resolveUserSessionScopeKey(currentUser), getCleanUserMobile(currentUser));
  });
  const [currentSessionId, setCurrentSessionId] = useState<string>(() => {
    return getFinancialYearInfo().sessionId;
  });
  const [viewingSessionId, setViewingSessionId] = useState<string | null>(null);

  // Always keep a ref to the latest syncable snapshot for reconnect, periodic retry, tab-hide & logout flushes
  const latestSyncSnapshotRef = useRef({
    currentUser,
    principalType,
    patients,
    doctors,
    tests,
    reports,
    settings,
    collectionCentres,
    language,
    userRole,
    userRoleUpdatedAt,
    users,
    roleAndOperatorConflicts,
    license,
    sessions,
    tombstones,
    reportBillingAmendments,
  });
  latestSyncSnapshotRef.current = {
    currentUser,
    principalType,
    patients,
    doctors,
    tests,
    reports,
    settings,
    collectionCentres,
    language,
    userRole,
    userRoleUpdatedAt,
    users,
    roleAndOperatorConflicts,
    license,
    sessions,
    tombstones,
    reportBillingAmendments,
  };

  // Automatically flush queued offline sync tasks AND any unsaved dirty changes when internet reconnects, tab focuses, or periodically
  useEffect(() => {
    if (!isOnline) return;
    let cancelled = false;

    const runFlush = async (isPeriodicTick = false) => {
      const snapshot = latestSyncSnapshotRef.current;
      const activeUserId = snapshot.currentUser?.id;

      // When online after a cold offline reload, automatically restore the in-memory AES-256-GCM key
      // from the authenticated Express session before allowing new offline queueing or replay.
      if (
        activeUserId &&
        snapshot.principalType === 'user' &&
        getAuthToken() &&
        !hasOfflineQueueEncryptionKey(activeUserId)
      ) {
        const restored = await ensureOfflineQueueKeyFromServer(undefined, activeUserId);
        if (cancelled) return;
        if (restored) {
          setQueueKeyReadyVersion((v) => v + 1);
          setAuthNotice((prev) => (prev && prev.includes('encryption key') ? null : prev));
        }
      }

      const hasQueueItems = Boolean(activeUserId && getPendingCloudSyncCountConservative(activeUserId) > 0);
      const needsDirtyRetry =
        hasUnsavedChangesRef.current &&
        !isSavingToCloudRef.current &&
        !isInitialLoadRef.current &&
        Boolean(snapshot.currentUser && snapshot.principalType === 'user' && getAuthToken());

      if (isPeriodicTick && !hasQueueItems && !needsDirtyRetry) {
        return;
      }

      if (hasQueueItems && activeUserId) {
        const res = await flushCloudSyncQueue(snapshot.settings.cloudServerUrl, activeUserId);
        if (cancelled) return;
        setPendingSyncCount(res.remaining);
        if (typeof res.latestVersion === 'number') {
          cloudVersionRef.current = res.latestVersion;
        }
        if (res.blockedReason === 'storage-failed' || res.blockedReason === 'payload-missing') {
          setCloudSyncStatus('error');
          setAuthNotice(res.error || 'Offline queue storage could not be read; queued edits remain preserved.');
          return;
        }
        if ((res.undecryptableCount || 0) > 0) {
          setAuthNotice(
            'Encrypted offline edits could not be decrypted with the active session key and were kept intact in browser storage.'
          );
          return;
        }
        if (res.conflicts.length > 0 && snapshot.currentUser) {
          for (const conflict of res.conflicts) {
            if (!conflict.emptyOverwriteBlocked && conflict.serverData) {
              const localSnap: MergeableWorkspaceSnapshot = (conflict.localPayload || {
                patients: snapshot.patients,
                doctors: snapshot.doctors,
                tests: snapshot.tests,
                reports: snapshot.reports,
                settings: snapshot.settings,
                collectionCentres: snapshot.collectionCentres,
                language: snapshot.language,
                tombstones: snapshot.tombstones,
                reportBillingAmendments: snapshot.reportBillingAmendments,
                financialSessions: snapshot.sessions,
              }) as MergeableWorkspaceSnapshot;
              const serverVer =
                typeof conflict.currentVersion === 'number'
                  ? conflict.currentVersion
                  : (cloudVersionRef.current || 1) + 1;
              await reconcileAndResaveOnConflict(
                localSnap,
                conflict.serverData,
                serverVer,
                snapshot.currentUser,
                { key: conflict.key, operationId: conflict.operationId }
              );
            } else if (conflict.serverData) {
              hydrateUserLabData(conflict.serverData, snapshot.currentUser);
              if (conflict.operationId) {
                await completeCloudSyncTask(conflict.key, activeUserId, conflict.operationId);
              }
              setPendingSyncCount(getPendingCloudSyncCountConservative(activeUserId));
            }
          }
          return;
        }
        if (res.flushed > 0 && res.allSynced) {
          hasUnsavedChangesRef.current = false;
          if (res.replayedLabSave && snapshot.currentUser) {
            try {
              const cleanMobile = getCleanUserMobile(snapshot.currentUser);
              const mobileParam = cleanMobile ? `&mobile=${encodeURIComponent(cleanMobile)}` : '';
              const freshRes = await authFetch(
                `/api/lab/data?userId=${encodeURIComponent(activeUserId)}${mobileParam}`
              );
              const freshJson = await freshRes.json().catch(() => null);
              if (!cancelled && freshRes.ok && freshJson?.success && freshJson?.data) {
                hydrateUserLabData(freshJson.data, snapshot.currentUser);
              }
            } catch {}
          }
          setCloudSyncStatus('synced');
          setLastSyncTime(new Date().toLocaleTimeString());
        }
      }

      // If local state still has unsaved changes (e.g. edited offline before debounce fired or transient failure), push now
      const latest = latestSyncSnapshotRef.current;
      if (
        !cancelled &&
        hasUnsavedChangesRef.current &&
        !isSavingToCloudRef.current &&
        !isInitialLoadRef.current &&
        latest.currentUser &&
        restoredCloudUserIdRef.current === latest.currentUser.id &&
        latest.principalType === 'user' &&
        getAuthToken()
      ) {
        await saveToCloud(
          getCleanUserMobile(latest.currentUser),
          latest.patients,
          latest.doctors,
          latest.tests,
          latest.reports,
          latest.settings,
          latest.currentUser.id
        );
      }

      if (!cancelled && !isPeriodicTick && typeof window !== 'undefined') {
        window.dispatchEvent(new Event('labnexus_online_reconnect'));
      }
    };

    void runFlush(false);
    const handleWindowFocus = () => {
      void runFlush(true);
    };
    window.addEventListener('focus', handleWindowFocus);
    const timer = setInterval(() => {
      void runFlush(true);
    }, 20000);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', handleWindowFocus);
      clearInterval(timer);
    };
  }, [isOnline, settings.cloudServerUrl, settings.autoCloudSync, currentUser?.id, principalType, queueKeyReadyVersion]);

  // 1. Fetch User's Cloud Data upon login (strictly scoped by User ID, deduplicated against session hydration)
  useEffect(() => {
    if (!currentUser || principalType === 'super_admin' || !getAuthToken()) return;

    // Skip duplicate immediate fetch if login/register/session verification just hydrated this exact user
    if (
      lastHydratedRef.current &&
      lastHydratedRef.current.userId === currentUser.id &&
      Date.now() - lastHydratedRef.current.at < 3000
    ) {
      return;
    }

    const cleanMobile = getCleanUserMobile(currentUser);
    let cancelled = false;

    const fetchCloudData = async () => {
      let didHydrate = false;
      try {
        setCloudSyncStatus('saving');
        const mobileParam = cleanMobile ? `&mobile=${encodeURIComponent(cleanMobile)}` : '';
        const res = await authFetch(
          `/api/lab/data?userId=${encodeURIComponent(currentUser.id)}${mobileParam}`
        );
        if (cancelled) return;
        if (res.status === 401 || res.status === 403) {
          const errJson = await res.json().catch(() => ({}));
          await purgeWorkspaceCachesSafely({
            status: 'authentication-failure',
            ownerId: currentUser.id,
            httpStatus: res.status,
          });
          clearOfflineQueueEncryptionKey();
          hydratedStorageOwnerRef.current = null;
          clearAllAuthStorage();
          setStoredAuthenticatedExpressUser(null);
          setCurrentUser(null);
          setPrincipalType(null);
          setPatients([]);
          setReports([]);
          setDoctors([]);
          setSessions([]);
          setTombstones({});
          setReportBillingAmendments({});
          setRoleAndOperatorConflicts([]);
          setPendingSyncCount(0);
          setLicense(readScopedLicenseState(null, getSystemInstallationId()));
          if (errJson?.blocked || errJson?.error) {
            setAuthNotice(errJson.error);
          }
          return;
        }
        if (!res.ok) throw new Error('Cloud fetch failed');
        const json = await res.json();
        if (cancelled) return;

        if (json.success && isCloudRestorePayload(json.data)) {
          hydrateUserLabData(json.data, currentUser);
          didHydrate = true;
          await releaseLogoutWorkspaceProtection(currentUser.id);
          await purgeWorkspaceCachesSafely({
            status: 'verified-restore',
            ownerId: currentUser.id,
          });
          setCloudSyncStatus('synced');
          setLastSyncTime(new Date().toLocaleTimeString());
        } else if (json.isNew) {
          didHydrate = true;
          hydratedStorageOwnerRef.current = currentUser.id;
          restoredCloudUserIdRef.current = currentUser.id;
          setPatients([]);
          setDoctors([]);
          setTests(INITIAL_TESTS);
          setReports([]);
          setLicense(readScopedLicenseState(currentUser.id, getSystemInstallationId()));
          const snap = latestSyncSnapshotRef.current;
          await saveToCloud(cleanMobile, [], [], INITIAL_TESTS, [], snap.settings, currentUser.id);
        }
      } catch (err) {
        console.error('[CLOUD-RESTORE-ERROR]', err);
        await purgeWorkspaceCachesSafely({
          status: 'restore-failure',
          ownerId: currentUser.id,
        });
        if (!cancelled) setCloudSyncStatus('offline');
      } finally {
        if (didHydrate) {
          // Ensure normal upload operations are only enabled AFTER initial cloud restoration succeeded
          restoredCloudUserIdRef.current = currentUser.id;
        }
      }
    };

    void fetchCloudData();
    return () => {
      cancelled = true;
    };
  }, [currentUser?.id, principalType]);

  // 1b. Silent Automatic Multi-Device Synchronization (Device A <-> Device B background polling & focus pull)
  useEffect(() => {
    if (!isOnline || !currentUser?.id || principalType !== 'user' || !getAuthToken()) return;
    let cancelled = false;
    let isPulling = false;

    const pullLatestCloudChanges = async () => {
      if (cancelled || isPulling || isSavingToCloudRef.current || isLoggingOutRef.current) return;
      const activeUser = latestSyncSnapshotRef.current.currentUser;
      if (!activeUser || activeUser.id !== currentUser.id || !getAuthToken()) return;
      if (getPendingCloudSyncCountConservative(activeUser.id) > 0) return;

      isPulling = true;
      try {
        const cleanMobile = getCleanUserMobile(activeUser);
        const mobileParam = cleanMobile ? `&mobile=${encodeURIComponent(cleanMobile)}` : '';
        const res = await authFetch(
          `/api/lab/data?userId=${encodeURIComponent(activeUser.id)}${mobileParam}`
        );
        if (cancelled || !res.ok) return;
        const json = await res.json().catch(() => null);
        if (cancelled || !json?.success || !json?.data) return;

        const serverData = json.data;
        const serverVer = typeof serverData.version === 'number' ? serverData.version : 1;
        const currentVer = cloudVersionRef.current;

        // If this device has not restored cloud data yet, restore immediately
        if (restoredCloudUserIdRef.current !== activeUser.id || currentVer === null) {
          hydrateUserLabData(serverData, activeUser);
          setCloudSyncStatus('synced');
          setLastSyncTime(new Date().toLocaleTimeString());
          return;
        }

        // If another device saved a newer version to the cloud
        if (serverVer > currentVer) {
          const snap = latestSyncSnapshotRef.current;
          if (hasUnsavedChangesRef.current || syncTimeoutRef.current) {
            if (syncTimeoutRef.current) {
              clearTimeout(syncTimeoutRef.current);
              syncTimeoutRef.current = null;
            }
            const resolvedSettings = await resolveSettingsWithLetterhead(snap.settings);
            const sessionStorageKey = resolveUserSessionScopeKey(activeUser);
            const sessionBundle = exportAllSessionArchivesForServer(snap.sessions, sessionStorageKey);
            await reconcileAndResaveOnConflict(
              {
                patients: snap.patients,
                doctors: snap.doctors,
                tests: snap.tests,
                reports: snap.reports,
                settings: resolvedSettings,
                collectionCentres: snap.collectionCentres,
                language: snap.language,
                userRole: snap.userRole,
                userRoleUpdatedAt: snap.userRoleUpdatedAt || undefined,
                operators: snap.users,
                roleAndOperatorConflicts: snap.roleAndOperatorConflicts,
                ownerUserId: activeUser.id,
                financialSessions: sessionBundle.financialSessions,
                financialSessionArchives: sessionBundle.financialSessionArchives,
                tombstones: snap.tombstones,
                reportBillingAmendments: snap.reportBillingAmendments,
              },
              serverData,
              serverVer,
              activeUser
            );
          } else {
            hydrateUserLabData(serverData, activeUser);
            setCloudSyncStatus('synced');
            setLastSyncTime(new Date().toLocaleTimeString());
          }
        }
      } catch {
        // Silent background check; ignore transient network blips
      } finally {
        isPulling = false;
      }
    };

    const handleVisibilityOrFocus = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        void pullLatestCloudChanges();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    const pollInterval = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        void pullLatestCloudChanges();
      }
    }, 8000);

    return () => {
      cancelled = true;
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      clearInterval(pollInterval);
    };
  }, [isOnline, currentUser?.id, principalType]);

  // 2. Automatic debounced backend sync whenever ANY user record or session changes (only after initial cloud restore)
  useEffect(() => {
    if (
      !currentUser ||
      principalType !== 'user' ||
      isInitialLoadRef.current ||
      restoredCloudUserIdRef.current !== currentUser.id ||
      !getAuthToken()
    ) {
      return;
    }
    const cleanMobile = getCleanUserMobile(currentUser);
    hasUnsavedChangesRef.current = true;

    if (syncTimeoutRef.current) {
      clearTimeout(syncTimeoutRef.current);
    }

    syncTimeoutRef.current = setTimeout(() => {
      syncTimeoutRef.current = null;
      void saveToCloud(cleanMobile, patients, doctors, tests, reports, settings, currentUser.id);
    }, 650);

    return () => {
      if (syncTimeoutRef.current) {
        clearTimeout(syncTimeoutRef.current);
        syncTimeoutRef.current = null;
      }
    };
  }, [
    patients,
    doctors,
    tests,
    reports,
    settings,
    collectionCentres,
    language,
    userRole,
    users,
    license.isActivated,
    license.productKey,
    sessions,
    tombstones,
    reportBillingAmendments,
    currentUser?.id,
    principalType,
  ]);

  // 2b. Immediate backend auto-flush on tab hide / refresh / window close + Fix 1 tab closure workspace protection
  useEffect(() => {
    const flushBeforeLeaving = (useKeepalive: boolean) => {
      const snap = latestSyncSnapshotRef.current;
      if (
        !snap.currentUser ||
        snap.principalType !== 'user' ||
        isInitialLoadRef.current ||
        restoredCloudUserIdRef.current !== snap.currentUser.id ||
        !getAuthToken()
      ) {
        return;
      }
      if (!hasUnsavedChangesRef.current && !syncTimeoutRef.current) return;

      if (syncTimeoutRef.current) {
        clearTimeout(syncTimeoutRef.current);
        syncTimeoutRef.current = null;
      }

      void saveToCloud(
        getCleanUserMobile(snap.currentUser),
        snap.patients,
        snap.doctors,
        snap.tests,
        snap.reports,
        snap.settings,
        snap.currentUser.id,
        undefined,
        { keepalive: useKeepalive }
      );
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushBeforeLeaving(true);
      }
    };

    const handlePageHide = () => {
      flushBeforeLeaving(true);
      const ownerId = latestSyncSnapshotRef.current.currentUser?.id || '';
      if (!ownerId) return;
      void runWorkspaceCleanupUnlessLogoutProtected(ownerId, async () => {
        const snap = latestSyncSnapshotRef.current;
        if (snap.currentUser?.id !== ownerId) return;
        const isRememberedSession =
          typeof localStorage !== 'undefined' &&
          Boolean(
            localStorage.getItem('pathoxpert_auth_token_v1') ||
              localStorage.getItem(CURRENT_USER_STORAGE_KEY)
          );
        const isCurrentlyOnline =
          typeof navigator === 'undefined' ? true : navigator.onLine !== false;
        const pendingCount = getPendingCloudSyncCountConservative(ownerId);
        const confirmedPersistence = confirmedCloudPersistenceRef.current;
        const activeSessions = snap.sessions.length > 0
          ? snap.sessions
          : getSavedSessions(
              resolveUserSessionScopeKey(snap.currentUser),
              getCleanUserMobile(snap.currentUser)
            );
        const sessionBundle = exportAllSessionArchivesForServer(
          activeSessions,
          resolveUserSessionScopeKey(snap.currentUser)
        );
        const currentPersistenceSnapshot = createWorkspacePersistenceSnapshot({
          patients: snap.patients,
          doctors: snap.doctors,
          tests: snap.tests,
          reports: snap.reports,
          settings: snap.settings,
          collectionCentres: snap.collectionCentres,
          language: snap.language,
          userRole: snap.userRole,
          userRoleUpdatedAt: snap.userRoleUpdatedAt || undefined,
          operators: snap.users,
          roleAndOperatorConflicts: snap.roleAndOperatorConflicts,
          ownerUserId: ownerId,
          financialSessions: sessionBundle.financialSessions,
          financialSessionArchives: sessionBundle.financialSessionArchives,
          tombstones: snap.tombstones,
          reportBillingAmendments: snap.reportBillingAmendments,
        });
        const snapshotMatches = Boolean(
          confirmedPersistence &&
            persistenceSnapshotsMatch(currentPersistenceSnapshot, confirmedPersistence.snapshot)
        );
        const persistenceConfirmed = canScrubWorkspaceOnTabClose({
          activeUserId: ownerId,
          restoredUserId: restoredCloudUserIdRef.current,
          persistedUserId: confirmedPersistence?.ownerUserId || null,
          isOnline: isCurrentlyOnline,
          initialRecoveryComplete: !isInitialLoadRef.current,
          latestWorkspaceVersion: cloudVersionRef.current,
          persistedSnapshotVersion: confirmedPersistence?.version ?? null,
          snapshotMatches,
          hasPendingSave: Boolean(syncTimeoutRef.current || queuedSaveArgsRef.current),
          isSaveInFlight: isSavingToCloudRef.current,
          hasUnsavedChanges: hasUnsavedChangesRef.current,
          hasUncertainSave: !confirmedPersistence,
          pendingQueueCount: pendingCount,
        });
        handleTabClosureWorkspaceProtection({
          expressUserId: ownerId,
          isOnline: isCurrentlyOnline,
          isRememberedSession,
          persistenceConfirmed,
          cloudVersion: cloudVersionRef.current,
          pendingQueueCount: pendingCount,
        });
      })
        .then((cleanupProtected) => {
          if (!cleanupProtected) {
            console.warn('[Storage] Tab-close cache cleanup was blocked because cross-tab protection could not be verified.');
          }
        })
        .catch((error) => {
          console.error('[Storage] Tab-close cache protection was skipped safely.', error);
        });
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, []);

  // 3. Keep persistent user-specific local backup strictly scoped by authenticated Express userId
  useEffect(() => {
    if (!currentUser?.id || principalType !== 'user' || hydratedStorageOwnerRef.current !== currentUser.id) return;
    if (!isOnline && !hasOfflineQueueEncryptionKey(currentUser.id)) return;
    try {
      // Strip heavy image assets from user backup to prevent storage quota exhaustion
      const leanSettingsForBackup = {
        ...settings,
        letterheadUrl: settings.letterheadUrl ? '__SAVED_IN_SETTINGS__' : '',
        detailedReportSettings: settings.detailedReportSettings ? {
          ...settings.detailedReportSettings,
          header: {
            ...settings.detailedReportSettings.header,
            letterheadUrl: settings.detailedReportSettings.header?.letterheadUrl ? '__SAVED_IN_SETTINGS__' : ''
          }
        } : undefined,
        detailedPageSetup: settings.detailedPageSetup ? {
          ...settings.detailedPageSetup,
          headerFooter: {
            ...settings.detailedPageSetup.headerFooter,
            letterheadUrl: settings.detailedPageSetup.headerFooter?.letterheadUrl ? '__SAVED_IN_SETTINGS__' : ''
          }
        } : undefined,
      };

      setUserScopedStorageItem(
        'user_data',
        JSON.stringify({
          mobile: getCleanUserMobile(currentUser),
          userId: currentUser.id,
          accountId: currentUser.accountId,
          name: currentUser.name,
          patients,
          doctors,
          tests,
          reports,
          collectionCentres,
          language,
          settings: leanSettingsForBackup,
          updatedAt: new Date().toISOString()
        }),
        currentUser.id
      );
    } catch (e) {
      console.warn('Failed to save user backup locally:', e);
    }
  }, [patients, doctors, tests, reports, settings, collectionCentres, language, currentUser?.id, currentUser?.mobile, currentUser?.name, currentUser?.accountId, principalType, isOnline, queueKeyReadyVersion]);

  // 31st March Auto-Save & 1st April New Session Rollover Check (scoped strictly by userId)
  useEffect(() => {
    if (!currentUser || principalType !== 'user') return;
    const scopeKey = resolveUserSessionScopeKey(currentUser);
    const loaded = getSavedSessions(scopeKey, getCleanUserMobile(currentUser));
    const rolloverResult = checkAutoSessionRollover(loaded, patients, reports, scopeKey);
    if (rolloverResult.didRollover) {
      explicitSyncOpRef.current = 'session_rollover';
      setSessions(rolloverResult.updatedSessions);
      setCurrentSessionId(rolloverResult.newCurrentSession.id);
      // Fresh clean patient file for new financial year (archived securely on server + local)
      setPatients([]);
      setReports([]);
      console.log('[SESSION] 31st March Auto-Save & 1st April New Session Rollover executed!');
    } else {
      setSessions(rolloverResult.updatedSessions);
      setCurrentSessionId(rolloverResult.newCurrentSession.id);
    }
  }, [currentUser?.id, currentUser?.mobile, principalType]);

  const openSession = (sessionId: string) => {
    const scopeKey = resolveUserSessionScopeKey(currentUser);
    const target = sessions.find((s) => s.id === sessionId) || null;
    if (sessionId === currentSessionId && !viewingSessionId) {
      return { patients, reports, session: target };
    }
    const data = getSessionData(sessionId, scopeKey);
    return { patients: data.patients, reports: data.reports, session: target };
  };

  const switchActiveViewingSession = (sessionId: string | null) => {
    const scopeKey = resolveUserSessionScopeKey(currentUser);
    if (!sessionId || sessionId === currentSessionId) {
      setViewingSessionId(null);
      // Restore live current session data
      const liveData = getSessionData(currentSessionId, scopeKey);
      if (liveData.patients.length > 0) {
        setPatients(liveData.patients);
        setReports(liveData.reports);
      }
    } else {
      // Save current live data before switching
      saveSessionData(currentSessionId, patients, reports, scopeKey);
      setViewingSessionId(sessionId);
      // Load selected historical session data
      const histData = getSessionData(sessionId, scopeKey);
      setPatients(histData.patients);
      setReports(histData.reports);
    }
  };

  const deleteSession = (sessionId: string) => {
    const scopeKey = resolveUserSessionScopeKey(currentUser);
    const targetSession = sessions.find((s) => s.id === sessionId);
    const deletedAt = createTombstoneTimestamp(targetSession);
    const remaining = deleteSessionArchive(sessionId, sessions, scopeKey);
    setSessions(remaining);
    const nextTombstones = mergeTombstones(latestSyncSnapshotRef.current.tombstones, {
      sessions: { [sessionId]: deletedAt },
      sessionArchives: { [sessionId]: deletedAt },
    });
    latestSyncSnapshotRef.current.tombstones = nextTombstones;
    setTombstones(nextTombstones);
    if (viewingSessionId === sessionId) {
      switchActiveViewingSession(null);
    }
  };

  const exportSession = (sessionId: string, format: 'json' | 'csv') => {
    const scopeKey = resolveUserSessionScopeKey(currentUser);
    const target = sessions.find((s) => s.id === sessionId);
    if (!target) return;
    let sessionPatients: Patient[] = [];
    let sessionReports: PathologyReport[] = [];
    if (sessionId === currentSessionId && !viewingSessionId) {
      sessionPatients = patients;
      sessionReports = reports;
    } else {
      const data = getSessionData(sessionId, scopeKey);
      sessionPatients = data.patients;
      sessionReports = data.reports;
    }
    if (format === 'csv') {
      exportSessionAsCsv(target, sessionPatients, sessionReports, settings.labName);
    } else {
      exportSessionAsJson(target, sessionPatients, sessionReports, settings.labName);
    }
  };

  const archiveAndCreateNewSession = (sessionLabel?: string) => {
    const scopeKey = resolveUserSessionScopeKey(currentUser);
    const result = manualArchiveAndStartNewSession(sessions, patients, reports, sessionLabel || '', scopeKey);
    explicitSyncOpRef.current = 'session_rollover';
    setSessions(result.updatedSessions);
    setCurrentSessionId(result.newSession.id);
    setViewingSessionId(null);
    // Clean slate for new session patients while archive is persisted to server!
    setPatients([]);
    setReports([]);
  };

  // App active view & modal workflows
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [isPatientRegOpen, setIsPatientRegOpen] = useState<boolean>(false);
  const [isTestSelectionOpen, setIsTestSelectionOpen] = useState<boolean>(false);
  const [selectedPatientForTest, setSelectedPatientForTestState] = useState<Patient | null>(null);
  const [activeReportForEditing, setActiveReportForEditing] = useState<PathologyReport | null>(null);
  const [activeReportForPreview, setActiveReportForPreview] = useState<PathologyReport | null>(null);
  const [activePatientForHistory, setActivePatientForHistory] = useState<Patient | null>(null);
  const [isDoctorPatientModalOpen, setIsDoctorPatientModalOpen] = useState<boolean>(false);
  const [selectedDoctorIdForPatientList, setSelectedDoctorIdForPatientList] = useState<string | null>(null);

  const [isActivationModalOpen, setIsActivationModalOpen] = useState<boolean>(false);
  const [isExitModalOpen, setIsExitModalOpen] = useState<boolean>(false);

  // Computed license status
  const isLicenseExpired = Boolean(license.isActivated && license.expiresAt && new Date() > new Date(license.expiresAt));
  const isLicenseActive = Boolean(license.isActivated && !isLicenseExpired);
  const reportsCount = reports.length;
  const canCreateReport = isLicenseActive || reportsCount < TRIAL_REPORT_LIMIT;

  const computedLicense = {
    ...license,
    isActivated: isLicenseActive,
    isExpired: isLicenseExpired,
    reportsCount,
    trialLimit: TRIAL_REPORT_LIMIT,
    trialRemaining: Math.max(0, TRIAL_REPORT_LIMIT - reportsCount),
    daysRemaining: license.expiresAt
      ? Math.max(0, Math.ceil((new Date(license.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
      : 0,
  };

  // Guard setSelectedPatientForTest: If trial limit reached, open activation modal immediately!
  const setSelectedPatientForTest = (patient: Patient | null) => {
    if (patient && !canCreateReport) {
      setIsActivationModalOpen(true);
      return;
    }
    setSelectedPatientForTestState(patient);
  };

  const activateWithProductKey = async (rawKey: string): Promise<{ success: boolean; error?: string }> => {
    const activeUserId = currentUser?.id?.trim();
    if (!activeUserId) {
      return { success: false, error: 'Please sign in before activating a Product Key.' };
    }

    let usedKeys: string[] = [];
    try {
      const savedUsed = getUserScopedStorageItem('used_keys', activeUserId);
      if (savedUsed) usedKeys = JSON.parse(savedUsed);
    } catch {}

    const validation = validateProductKey(rawKey, usedKeys);
    if (!validation.isValid) {
      return { success: false, error: validation.error || 'Invalid Product Key.' };
    }

    const cleanKey = validation.cleanKey;

    try {
      const response = await authFetch('/api/auth/license-activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productKey: cleanKey,
          systemId: license.systemId,
          labName: settings.labName,
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success || result.scopedUserId !== activeUserId) {
        return {
          success: false,
          error: result?.error || 'The Product Key could not be verified by the server.',
        };
      }

      const march31 = getUpcomingMarch31st();
      const updatedUsedKeys = [...usedKeys, cleanKey];
      setUserScopedStorageItem('used_keys', JSON.stringify(updatedUsedKeys), activeUserId);

      const newLic = {
        isActivated: true,
        productKey: cleanKey,
        activatedAt: new Date().toISOString(),
        expiresAt: result.expiresAt || march31.toISOString(),
        systemId: license.systemId,
        isExpired: false,
        daysRemaining: Math.max(0, Math.ceil((new Date(result.expiresAt || march31).getTime() - Date.now()) / (1000 * 60 * 60 * 24))),
        reportsCount: reports.length,
        trialLimit: TRIAL_REPORT_LIMIT,
        trialRemaining: 0,
      };

      setLicense(newLic);
      setUserScopedStorageItem('license', JSON.stringify(newLic), activeUserId);

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Could not verify the Product Key with the server.' };
    }
  };

  const t = (key: keyof typeof translations.en): string => {
    const langDict = translations[language] || translations.en;
    return langDict[key] || translations.en[key] || String(key);
  };

  const setUserRole = (role: UserRole) => {
    const nowIso = new Date().toISOString();
    setUserRoleState(role);
    setUserRoleUpdatedAt(nowIso);
    if (currentUser?.id && principalType === 'user') {
      setUserScopedStorageItem('role', role, currentUser.id);
      setUsers((prev) =>
        prev.map((u) =>
          u.id === currentUser.id
            ? { ...u, role, roleUpdatedAt: nowIso, updatedAt: nowIso }
            : u
        )
      );
    }
  };

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    if (currentUser?.id && principalType === 'user') {
      setUserScopedStorageItem('lang', lang, currentUser.id);
    }
  };

  // Helper sequential generators
  const getNextRegNo = (): string => {
    const year = new Date().getFullYear();
    const count = patients.length + 1;
    const prefix = settings.regPrefix || 'PX-';
    return `${prefix}${year}-${String(count).padStart(6, '0')}`;
  };

  const getNextReportNo = (): string => {
    const year = new Date().getFullYear();
    const count = reports.length + 1;
    const prefix = settings.reportPrefix || 'REP-';
    return `${prefix}${year}-${String(count).padStart(6, '0')}`;
  };

  const getNextBillNo = (): string => {
    const year = new Date().getFullYear();
    const count = reports.length + 1;
    const prefix = settings.billPrefix || 'INV-';
    return `${prefix}${year}-${String(count).padStart(6, '0')}`;
  };

  // Patient Actions (Tagged to active Financial Year Session)
  const addPatient = (data: Omit<Patient, 'id' | 'regNo' | 'createdAt' | 'active'>): Patient => {
    const fyInfo = getFinancialYearInfo();
    const now = new Date();
    const regDateStr = data.registrationDate || now.toISOString().slice(0, 10);
    
    // Construct createdAt timestamp reflecting selected registration date with current time
    let createdAt = now.toISOString();
    if (data.registrationDate) {
      const timePart = now.toTimeString().split(' ')[0] || '10:00:00';
      const parsedDate = new Date(`${data.registrationDate}T${timePart}`);
      if (!isNaN(parsedDate.getTime())) {
        createdAt = parsedDate.toISOString();
      }
    }

    const newPatient: Patient = {
      ...data,
      id: `pt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      regNo: getNextRegNo(),
      registrationDate: regDateStr,
      createdAt,
      active: true,
      sessionId: currentSessionId,
      financialYear: fyInfo.financialYear,
    };
    setPatients((prev) => [newPatient, ...prev]);
    return newPatient;
  };

  const updatePatient = (id: string, data: Partial<Patient>) => {
    setPatients((prev) =>
      prev.map((pt) => (pt.id === id ? { ...pt, ...data } : pt))
    );
  };

  const deletePatient = (id: string) => {
    const deletion = computePatientDeletionUpdate({
      lookupId: id,
      patients,
      reports,
      existingTombstones: latestSyncSnapshotRef.current.tombstones,
    });
    const { targetId, targetRegNo, targetName, updatedPatients, updatedReports, nextTombstones } = deletion;

    // 1. Permanently remove patient and all associated reports (including Verified reports) and record monotonic tombstones
    setPatients(updatedPatients);
    setReports(updatedReports);
    if (currentUser?.id && principalType === 'user') {
      setUserScopedStorageItem('patients', JSON.stringify(updatedPatients), currentUser.id);
      setUserScopedStorageItem('reports', JSON.stringify(updatedReports), currentUser.id);
    }

    latestSyncSnapshotRef.current.tombstones = nextTombstones;
    setTombstones(nextTombstones);

    // 3. Clear active modals/editors if they reference this patient
    if (activePatientForHistory?.id === targetId) {
      setActivePatientForHistory(null);
    }
    if (selectedPatientForTest?.id === targetId) {
      setSelectedPatientForTest(null);
    }
    if (
      activeReportForEditing?.patientId === targetId ||
      (targetRegNo && activeReportForEditing?.patientRegNo === targetRegNo) ||
      (targetName && activeReportForEditing?.patientName?.toLowerCase().trim() === targetName)
    ) {
      setActiveReportForEditing(null);
    }
    if (
      activeReportForPreview?.patientId === targetId ||
      (targetRegNo && activeReportForPreview?.patientRegNo === targetRegNo) ||
      (targetName && activeReportForPreview?.patientName?.toLowerCase().trim() === targetName)
    ) {
      setActiveReportForPreview(null);
    }

    // 4. Immediately trigger cloud sync to delete from backend server
    if (currentUser && principalType === 'user') {
      void saveToCloud(
        getCleanUserMobile(currentUser),
        updatedPatients,
        doctors,
        tests,
        updatedReports,
        settings,
        currentUser.id
      );
    }
  };

  // Doctor Actions
  const addDoctor = (data: Omit<Doctor, 'id' | 'active'>): Doctor => {
    const newDoc: Doctor = {
      ...data,
      id: `doc-${Date.now()}`,
      active: true,
    };
    setDoctors((prev) => [...prev, newDoc]);
    return newDoc;
  };

  const updateDoctor = (id: string, data: Partial<Doctor>) => {
    setDoctors((prev) =>
      prev.map((doc) => (doc.id === id ? { ...doc, ...data } : doc))
    );
  };

  const deleteDoctor = (id: string) => {
    const existingDoc = doctors.find((doc) => doc.id === id);
    setDoctors((prev) =>
      prev.map((doc) => (doc.id === id ? { ...doc, active: false } : doc))
    );
    const nextTombstones = mergeTombstones(latestSyncSnapshotRef.current.tombstones, {
      doctors: { [id]: createTombstoneTimestamp(existingDoc) },
    });
    latestSyncSnapshotRef.current.tombstones = nextTombstones;
    setTombstones(nextTombstones);
  };

  const addCollectionCentre = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setCollectionCentres((prev) => {
      if (prev.some((c) => c.toLowerCase() === trimmed.toLowerCase())) return prev;
      const updated = [...prev, trimmed];
      if (currentUser?.id && principalType === 'user') {
        setUserScopedStorageItem('collection_centres', JSON.stringify(updated), currentUser.id);
      }
      return updated;
    });
  };

  const deleteCollectionCentre = (name: string) => {
    setCollectionCentres((prev) => {
      const updated = prev.filter((c) => c !== name);
      if (currentUser?.id && principalType === 'user') {
        setUserScopedStorageItem('collection_centres', JSON.stringify(updated), currentUser.id);
      }
      return updated;
    });
    const normKey = name.trim();
    if (normKey) {
      const nextTombstones = mergeTombstones(latestSyncSnapshotRef.current.tombstones, {
        collectionCentres: { [normKey]: new Date().toISOString() },
      });
      latestSyncSnapshotRef.current.tombstones = nextTombstones;
      setTombstones(nextTombstones);
    }
  };

  // Test Actions
  const addTest = (test: LabTest) => {
    setTests((prev) => [...prev, test]);
  };

  const updateTest = (id: string, updates: Partial<LabTest>) => {
    setTests((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...updates } : t))
    );
  };

  const deleteTest = (id: string) => {
    const existingTest = tests.find((t) => t.id === id);
    const updatedTests = tests.filter((t) => t.id !== id);
    setTests(updatedTests);
    if (currentUser?.id && principalType === 'user') {
      setUserScopedStorageItem('tests', JSON.stringify(updatedTests), currentUser.id);
    }
    const nextTombstones = mergeTombstones(latestSyncSnapshotRef.current.tombstones, {
      tests: { [id]: createTombstoneTimestamp(existingTest) },
    });
    latestSyncSnapshotRef.current.tombstones = nextTombstones;
    setTombstones(nextTombstones);

    if (currentUser && principalType === 'user') {
      void saveToCloud(
        getCleanUserMobile(currentUser),
        patients,
        doctors,
        updatedTests,
        reports,
        settings,
        currentUser.id
      );
    }
  };

  const importTestsList = (newTests: LabTest[], replace: boolean) => {
    if (replace) {
      setTests(newTests);
    } else {
      // Merge by testName
      setTests((prev) => {
        const map = new Map<string, LabTest>();
        prev.forEach((t) => map.set(t.testName.toLowerCase(), t));
        newTests.forEach((t) => map.set(t.testName.toLowerCase(), t));
        return Array.from(map.values());
      });
    }
  };

  // Workflow: Draft report from selected tests
  const createDraftReport = (
    patient: Patient, 
    selectedTests: LabTest[],
    billingOverrides?: { discount?: number; paidAmount?: number; dueAmount?: number; paymentMode?: PaymentMode }
  ): PathologyReport => {
    // If not activated and 5 reports have been created, block report creation!
    if (!canCreateReport) {
      setIsActivationModalOpen(true);
      throw new Error('Trial Limit Reached (5/5 Reports). Please activate software with a 12-digit Product Key.');
    }

    const now = new Date();
    let reportBaseDate = now;
    if (patient.registrationDate) {
      const timePart = now.toTimeString().split(' ')[0] || '10:00:00';
      const parsed = new Date(`${patient.registrationDate}T${timePart}`);
      if (!isNaN(parsed.getTime())) {
        reportBaseDate = parsed;
      }
    } else if (patient.createdAt) {
      const parsed = new Date(patient.createdAt);
      if (!isNaN(parsed.getTime())) {
        reportBaseDate = parsed;
      }
    }

    const formattedDate = reportBaseDate.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }) + `, ${now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;

    let subtotal = 0;
    const testGroups: ReportTestGroup[] = selectedTests.map((t) => {
      subtotal += t.price;
      const params: ReportParameterResult[] = t.parameters
        .filter((p) => p.active)
        .sort((a, b) => a.parameterOrder - b.parameterOrder)
        .map((p) => {
          const isBaso = p.calculationTarget === 'Basophils' || (/\bbasophil/i.test(p.parameterName) && !/absolute|\babc\b/i.test(p.parameterName));
          const evalRes = evaluateResult('', p.maleRange, p.femaleRange, patient.gender, p.resultType);
          return {
            paramId: p.id,
            paramName: p.parameterName,
            unit: p.unit,
            result: '',
            maleRange: p.maleRange,
            femaleRange: p.femaleRange,
            referenceRange: evalRes.referenceRangeText,
            resultType: p.resultType,
            resultOptions: p.resultOptions,
            status: 'Neutral',
            flag: '',
            calculationMode: isBaso ? 'AUTO' : undefined,
            calculationType: p.calculationType,
          };
        });

      // Ensure Differential Leukocyte Count (DLC) heading is placed above Neutrophils
      const finalParams: ReportParameterResult[] = [];
      const hasHeading = params.some(
        (p) => p.resultType === 'Heading' || p.paramName.trim().toLowerCase().includes('differential leukocyte count')
      );
      for (let pIndex = 0; pIndex < params.length; pIndex++) {
        const p = params[pIndex];
        const isNeut = /\bneutrophil/i.test(p.paramName) && !/absolute|\banc\b/i.test(p.paramName);
        if (isNeut && !hasHeading) {
          finalParams.push({
            paramId: `dlc-heading-${t.id}-${pIndex}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            paramName: 'Differential Leukocyte Count (DLC)',
            unit: '',
            result: '',
            maleRange: '',
            femaleRange: '',
            referenceRange: '',
            resultType: 'Heading',
            status: 'Neutral',
            flag: '',
          });
        }
        finalParams.push(p);
      }

      const clinicalComment = (t.comments && t.comments.trim())
        ? t.comments.trim()
        : `Clinical correlation is recommended for ${t.testName}. Results to be evaluated in clinical context with patient history and other clinical investigations.`;

      return {
        testId: t.id,
        testName: t.testName,
        category: t.category,
        type: t.type,
        price: t.price,
        parameters: finalParams,
        comments: clinicalComment,
        showComments: true,
      };
    });

    const reportNo = getNextReportNo();
    const billNo = getNextBillNo();

    const discount = billingOverrides?.discount !== undefined ? billingOverrides.discount : 0;
    const paidAmount = billingOverrides?.paidAmount !== undefined ? billingOverrides.paidAmount : Math.max(0, subtotal - discount);
    const dueAmount = billingOverrides?.dueAmount !== undefined ? billingOverrides.dueAmount : Math.max(0, subtotal - discount - paidAmount);
    const paymentMode = billingOverrides?.paymentMode || 'Cash';

    const activeOwnerUserId = latestSyncSnapshotRef.current.currentUser?.id || currentUser?.id;
    const newReport: PathologyReport = {
      id: `rep-${Date.now()}`,
      ...(activeOwnerUserId ? { userId: activeOwnerUserId } : {}),
      reportNo,
      patientId: patient.id,
      patientRegNo: patient.regNo,
      patientTitle: patient.title,
      patientName: patient.name,
      patientAge: patient.age,
      patientAgeUnit: patient.ageUnit,
      patientGender: patient.gender,
      patientMobile: patient.mobile,
      refDoctorId: patient.refDoctorId,
      refDoctorName: patient.refDoctorName,
      centre: patient.centre || settings.labName,
      sampleDate: formattedDate,
      reportDate: formattedDate,
      status: 'Draft',
      tests: testGroups,
      totalAmount: subtotal,
      discount,
      paidAmount,
      dueAmount,
      paymentMode,
      billNo,
      technicianName: settings.technicianName,
      pathologistName: settings.pathologistName,
      clinicalNotes: '',
      active: true,
      createdAt: reportBaseDate.toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setReports((prev) => {
      const idx = prev.findIndex((r) => r.id === newReport.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = newReport;
        return copy;
      }
      return [newReport, ...prev];
    });

    publishPublicReport(newReport, settings);

    return newReport;
  };

  const resolveSettingsWithLetterhead = async (baseSettings: LabSettings): Promise<LabSettings> => {
    const rawUrl =
      baseSettings.detailedReportSettings?.header?.letterheadUrl ||
      baseSettings.detailedPageSetup?.headerFooter?.letterheadUrl ||
      baseSettings.letterheadUrl ||
      '';
    if (rawUrl === '__INDEXED_DB__' || rawUrl === '__SAVED_IN_SETTINGS__') {
      try {
        const activeUserId = latestSyncSnapshotRef.current.currentUser?.id || currentUser?.id;
        const asset = activeUserId ? await getUserLetterheadAsset(activeUserId) : null;
        if (asset && asset.length > 50) {
          return {
            ...baseSettings,
            letterheadUrl: asset,
            detailedReportSettings: baseSettings.detailedReportSettings
              ? {
                  ...baseSettings.detailedReportSettings,
                  header: {
                    ...baseSettings.detailedReportSettings.header,
                    letterheadUrl: asset,
                  },
                }
              : baseSettings.detailedReportSettings,
            detailedPageSetup: baseSettings.detailedPageSetup
              ? {
                  ...baseSettings.detailedPageSetup,
                  headerFooter: {
                    ...baseSettings.detailedPageSetup.headerFooter,
                    letterheadUrl: asset,
                  },
                }
              : baseSettings.detailedPageSetup,
          };
        }
      } catch {}
    }
    return baseSettings;
  };

  const publishPublicReport = async (reportPayload: PathologyReport, baseSettings: LabSettings) => {
    try {
      const activeUserId = latestSyncSnapshotRef.current.currentUser?.id || currentUser?.id;
      const stampedReportPayload: PathologyReport =
        !reportPayload.userId?.trim() && activeUserId
          ? { ...reportPayload, userId: activeUserId }
          : reportPayload;
      const resolvedSettings = await resolveSettingsWithLetterhead(baseSettings);
      const bodyPayload = { report: stampedReportPayload, settings: resolvedSettings };
      await authFetch('/api/reports/save-public', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      }).catch(() => {});

      const remoteRes = await syncPayloadWithRemoteCloud(
        resolvedSettings.cloudServerUrl,
        resolvedSettings.autoCloudSync,
        `save-public:${stampedReportPayload.reportNo || stampedReportPayload.id}`,
        'save-public',
        '/api/reports/save-public',
        bodyPayload,
        activeUserId
      );
      setPendingSyncCount(remoteRes.pendingCount);
      if (
        remoteRes.blockedReason === 'encryption-key-unavailable' ||
        remoteRes.blockedReason === 'encryption-failed'
      ) {
        setAuthNotice(
          remoteRes.error ||
            'Offline encryption key is unavailable. Reconnect and sign in online before queueing public report sync.'
        );
      }
    } catch {}
  };

  const saveReport = (report: PathologyReport) => {
    const activeOwnerUserId = latestSyncSnapshotRef.current.currentUser?.id || currentUser?.id;
    const sanitized = ensureUniqueReportParamIds(report);
    const resolvedOwnerUserId = sanitized.userId?.trim() || activeOwnerUserId;
    const updated: PathologyReport = {
      ...sanitized,
      ...(resolvedOwnerUserId ? { userId: resolvedOwnerUserId } : {}),
      updatedAt: new Date().toISOString(),
    };
    setReports((prev) => {
      const idx = prev.findIndex((r) => r.id === report.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = updated;
        return copy;
      }
      return [updated, ...prev];
    });

    // Record billing amendment overlay for Verified reports so post-verification settlements sync cleanly
    // across Express and Firestore while keeping Verified clinical fields immutable
    if (updated.status === 'Verified') {
      const nextAmendment = extractBillingAmendmentFromReport(updated);
      if (nextAmendment) {
        const existingAmendment = latestSyncSnapshotRef.current.reportBillingAmendments[updated.id];
        if (existingAmendment) {
          nextAmendment.version = Math.max(nextAmendment.version, existingAmendment.version + 1);
        }
        const mergedAmendments = mergeReportBillingAmendments(
          latestSyncSnapshotRef.current.reportBillingAmendments,
          { [updated.id]: nextAmendment }
        );
        latestSyncSnapshotRef.current.reportBillingAmendments = mergedAmendments;
        setReportBillingAmendments(mergedAmendments);
      }
    }

    publishPublicReport(updated, settings);
  };

  const deleteReport = (id: string) => {
    const existing = reports.find((r) => r.id === id);
    setReports((prev) =>
      prev.map((r) => (r.id === id ? { ...r, active: false } : r))
    );
    // Record monotonic tombstone for every deleted report (Firestore rules still keep Verified docs non-deleted physically)
    const nextTombstones = mergeTombstones(latestSyncSnapshotRef.current.tombstones, {
      reports: { [id]: createTombstoneTimestamp(existing) },
    });
    latestSyncSnapshotRef.current.tombstones = nextTombstones;
    setTombstones(nextTombstones);
  };

  const updateSettings = (newSettings: Partial<LabSettings>) => {
    setSettings((prev) => {
      const merged = { ...prev, ...newSettings };
      return {
        ...merged,
        detailedPageSetup: getHydratedPageSetup(merged),
        detailedReportSettings: getHydratedReportSettings(merged),
      };
    });
  };

  // Clear OTP delivery status banner
  const clearOtpDeliveryNotice = () => {
    setOtpDeliveryNotice(null);
  };

  // Owner / Super Admin Login (Verified Email ID + Real 6-Digit Email OTP)
  const loginOwner = async (
    email: string,
    otp: string,
    remember: boolean = true
  ): Promise<{ success: boolean; error?: string; needsSetup?: boolean; remainingAttempts?: number; admin?: SuperAdminProfile }> => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanOtp = String(otp || '').replace(/\D/g, '');
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      return { success: false, error: 'Please enter the registered Owner Email ID.' };
    }
    if (cleanOtp.length !== 6) {
      return { success: false, error: 'Please enter the 6-digit Email OTP.' };
    }

    try {
      const res = await fetch('/api/auth/owner/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, otp: cleanOtp, remember }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.admin) {
        prepareForCookieSessionValidation();
        const sessionCheck = await validateAuthSession();
        if (
          !sessionCheck.response.ok ||
          sessionCheck.data?.principalType !== 'super_admin' ||
          sessionCheck.data?.admin?.id !== data.admin.id
        ) {
          return { success: false, error: 'The authenticated Owner session could not be verified.' };
        }
        invalidateCloudRestoreAccountSession();
        const prevUser = latestSyncSnapshotRef.current.currentUser;
        if (prevUser?.id) {
          if (!(await isLogoutWorkspaceProtectedDurably(prevUser.id))) {
            await sealOfflineQueueBeforeWorkspaceCleanup(prevUser.id);
          }
          await clearUserWorkspaceSafely(prevUser.id);
          await clearUserAssetsSafely(prevUser.id);
        } else {
          clearOfflineQueueEncryptionKey();
        }
        hydratedStorageOwnerRef.current = null;
        setStoredPrincipalType('super_admin', remember);
        setStoredSuperAdmin(data.admin, remember);
        setPrincipalType('super_admin');
        setSuperAdmin(data.admin);
        setCurrentUser(null);
        setStoredAuthenticatedExpressUser(null);
        setPatients([]);
        setReports([]);
        setDoctors([]);
        setSessions([]);
        setTombstones({});
        setReportBillingAmendments({});
        setRoleAndOperatorConflicts([]);
        setPendingSyncCount(0);
        setLicense(readScopedLicenseState(null, getSystemInstallationId()));
        setOtpDeliveryNotice(null);
        setAuthNotice(null);
        setIsLoginModalOpen(false);
        return { success: true, admin: data.admin };
      }
      return {
        success: false,
        needsSetup: Boolean(data.needsSetup),
        remainingAttempts: typeof data.remainingAttempts === 'number' ? data.remainingAttempts : undefined,
        error: data.error || 'Owner Email OTP verification failed.',
      };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Unable to connect to authentication server.' };
    }
  };

  // One-Time Secure Owner / Super Admin Setup (Verified Email ID + 6-Digit Email OTP)
  const setupOwner = async (params: {
    name: string;
    email: string;
    otp: string;
  }): Promise<{ success: boolean; error?: string; remainingAttempts?: number; admin?: SuperAdminProfile }> => {
    const cleanEmail = String(params.email || '').trim().toLowerCase();
    const cleanOtp = String(params.otp || '').replace(/\D/g, '');
    if (!params.name.trim()) {
      return { success: false, error: 'Owner full name is required.' };
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      return { success: false, error: 'Please enter a valid Owner Email ID.' };
    }
    if (cleanOtp.length !== 6) {
      return { success: false, error: 'Please enter the 6-digit verification OTP sent to your email.' };
    }

    try {
      const res = await fetch('/api/auth/owner/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: params.name.trim(),
          email: cleanEmail,
          otp: cleanOtp,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.admin) {
        prepareForCookieSessionValidation();
        const sessionCheck = await validateAuthSession();
        if (
          !sessionCheck.response.ok ||
          sessionCheck.data?.principalType !== 'super_admin' ||
          sessionCheck.data?.admin?.id !== data.admin.id
        ) {
          return { success: false, error: 'The authenticated Owner session could not be verified.' };
        }
        invalidateCloudRestoreAccountSession();
        const prevUser = latestSyncSnapshotRef.current.currentUser;
        if (prevUser?.id) {
          if (!(await isLogoutWorkspaceProtectedDurably(prevUser.id))) {
            await sealOfflineQueueBeforeWorkspaceCleanup(prevUser.id);
          }
          await clearUserWorkspaceSafely(prevUser.id);
          await clearUserAssetsSafely(prevUser.id);
        } else {
          clearOfflineQueueEncryptionKey();
        }
        hydratedStorageOwnerRef.current = null;
        setStoredPrincipalType('super_admin', true);
        setStoredSuperAdmin(data.admin, true);
        setPrincipalType('super_admin');
        setSuperAdmin(data.admin);
        setCurrentUser(null);
        setStoredAuthenticatedExpressUser(null);
        setPatients([]);
        setReports([]);
        setDoctors([]);
        setSessions([]);
        setTombstones({});
        setReportBillingAmendments({});
        setRoleAndOperatorConflicts([]);
        setPendingSyncCount(0);
        setLicense(readScopedLicenseState(null, getSystemInstallationId()));
        setOtpDeliveryNotice(null);
        setAuthNotice(null);
        setIsLoginModalOpen(false);
        return { success: true, admin: data.admin };
      }
      return {
        success: false,
        remainingAttempts: typeof data.remainingAttempts === 'number' ? data.remainingAttempts : undefined,
        error: data.error || 'Owner setup failed.',
      };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Unable to connect to authentication server.' };
    }
  };

  // Shared helper to send a real 6-digit Email OTP via Gmail SMTP for any auth purpose
  const sendEmailOtp = async (
    email: string,
    purpose: 'register' | 'login' | 'verify-email' | 'owner-setup' | 'owner-login'
  ) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      return { success: false, error: 'Please enter a valid email address.' };
    }

    try {
      const fetcher = purpose === 'verify-email' ? authFetch : fetch;
      const res = await fetcher('/api/auth/email/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, purpose }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        const masked = data.maskedEmail || cleanEmail;
        const expiresIn = typeof data.expiresInSeconds === 'number' ? data.expiresInSeconds : 600;
        const msg = data.message || `Verification OTP sent to ${masked}.`;
        setOtpDeliveryNotice({
          email: cleanEmail,
          maskedEmail: masked,
          channel: 'email',
          purpose,
          provider: data.provider,
          expiresAt: Date.now() + expiresIn * 1000,
          message: msg,
        });
        return {
          success: true,
          channel: 'email' as const,
          purpose,
          provider: data.provider,
          maskedEmail: masked,
          expiresInSeconds: expiresIn,
          retryAfterSeconds: data.retryAfterSeconds,
          gatewayConfigured: true,
        };
      }
      return {
        success: false,
        blocked: Boolean(data.blocked),
        alreadyRegistered: Boolean(data.alreadyRegistered),
        notRegistered: Boolean(data.notRegistered),
        needsSetup: Boolean(data.needsSetup),
        gatewayConfigured: data.gatewayConfigured,
        retryAfterSeconds: data.retryAfterSeconds,
        error: data.error || 'Failed to dispatch verification OTP email.',
      };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error requesting email OTP.' };
    }
  };

  // One-Time Lab Account Registration (Unique Email ID + Real 6-Digit Email OTP + Optional Firebase UID Binding)
  const registerUserAccount = async (params: {
    email: string;
    otp: string;
    firebaseIdToken?: string;
    mobile?: string;
    name: string;
    labName: string;
    address?: string;
  }): Promise<{
    success: boolean;
    error?: string;
    user?: LabUser;
    accountId?: string;
    alreadyRegistered?: boolean;
    emailOtpRequired?: boolean;
    remainingAttempts?: number;
  }> => {
    const cleanEmail = String(params.email || '').trim().toLowerCase();
    const cleanOtp = String(params.otp || '').replace(/\D/g, '');
    const cleanMobile = String(params.mobile || '').replace(/\D/g, '');
    if (!params.name.trim()) {
      return { success: false, error: 'Owner / Operator full name is required.' };
    }
    if (!params.labName.trim()) {
      return { success: false, error: 'Laboratory Name is required.' };
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      return { success: false, error: 'Please enter a valid official Email ID.' };
    }
    if (cleanOtp.length !== 6) {
      return { success: false, error: 'Please enter the 6-digit verification OTP sent to your email.' };
    }
    if (cleanMobile && cleanMobile.length !== 10) {
      return { success: false, error: 'If provided, contact mobile number must be 10 digits.' };
    }

    try {
      const res = await fetch('/api/auth/user/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          otp: cleanOtp,
          firebaseIdToken: params.firebaseIdToken || undefined,
          mobile: cleanMobile || '',
          name: params.name.trim(),
          labName: params.labName.trim(),
          address: params.address?.trim() || '',
          remember: true,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.user) {
        prepareForCookieSessionValidation();
        const sessionCheck = await validateAuthSession();
        if (
          !sessionCheck.response.ok ||
          sessionCheck.data?.principalType !== 'user' ||
          sessionCheck.data?.user?.id !== data.user.id
        ) {
          return { success: false, error: 'The registered laboratory session could not be verified.' };
        }
        invalidateCloudRestoreAccountSession();
        updateLetterheadGenerationTicket(null);
        setIsExpressSessionValidatedForRestore(false);
        const loggedUser: LabUser = data.user;
        const prevUser = latestSyncSnapshotRef.current.currentUser;
        if (prevUser?.id && prevUser.id !== loggedUser.id) {
          if (!(await isLogoutWorkspaceProtectedDurably(prevUser.id))) {
            await sealOfflineQueueBeforeWorkspaceCleanup(prevUser.id);
          }
          await clearUserWorkspaceSafely(prevUser.id);
          const prevScopeKey = resolveUserSessionScopeKey(prevUser);
          await clearUserSessionsSafely(prevScopeKey, prevUser.id);
          await clearUserAssetsSafely(prevUser.id);
        }
        await setOfflineQueueEncryptionKey(loggedUser.id, data.offlineQueueKey || null);
        setQueueKeyReadyVersion((v) => v + 1);
        setStoredPrincipalType('user');
        setStoredSuperAdmin(null);
        setPrincipalType('user');
        setSuperAdmin(null);
        setCurrentUser(loggedUser);
        const generationTicket = await captureValidatedLetterheadGenerationTicket(loggedUser.id);
        updateLetterheadGenerationTicket(generationTicket);
        setIsExpressSessionValidatedForRestore(true);
        setUsers([loggedUser]);
        setUserRoleState((loggedUser.role || 'Administrator') as UserRole);
        setUserScopedStorageItem('role', loggedUser.role || 'Administrator', loggedUser.id);
        setStoredAuthenticatedExpressUser(loggedUser, true);
        setUserScopedStorageItem('profile_completed', 'true', loggedUser.id);
        hydrateUserLabData(data.labData, loggedUser);
        if (isCloudRestorePayload(data.labData)) {
          await releaseLogoutWorkspaceProtection(loggedUser.id);
          await purgeWorkspaceCachesSafely({
            status: 'verified-restore',
            ownerId: loggedUser.id,
          });
        }
        setOtpDeliveryNotice(null);
        setAuthNotice(null);
        setIsLoginModalOpen(false);
        return {
          success: true,
          user: loggedUser,
          accountId: data.accountId || loggedUser.accountId,
        };
      }
      return {
        success: false,
        error: data.error || 'Registration failed.',
        alreadyRegistered: Boolean(data.alreadyRegistered),
        emailOtpRequired: Boolean(data.emailOtpRequired),
        remainingAttempts: typeof data.remainingAttempts === 'number' ? data.remainingAttempts : undefined,
      };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error during registration.' };
    }
  };

  // Verify Authenticated Profile Email via 6-Digit Email OTP
  const verifyAccountEmail = async (params: { email: string; otp: string }) => {
    const cleanEmail = String(params.email || '').trim().toLowerCase();
    try {
      const res = await authFetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, otp: params.otp.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.user) {
        const updated: LabUser = data.user;
        setCurrentUser(updated);
        setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
        setStoredAuthenticatedExpressUser(updated);
        updateSettings({ email: cleanEmail });
        setOtpDeliveryNotice(null);
        return { success: true, user: updated, message: data.message };
      }
      return { success: false, error: data.error || 'Email verification failed.' };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error verifying email.' };
    }
  };

  // Permanently bind verified Firebase Authentication UID to the signed-in Lab User
  const linkFirebaseIdentity = async (idToken: string) => {
    try {
      const res = await authFetch('/api/auth/link-firebase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.user) {
        const updated: LabUser = data.user;
        setCurrentUser(updated);
        setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
        setStoredAuthenticatedExpressUser(updated);
        if (updated.email) {
          updateSettings({ email: updated.email });
        }
        return {
          success: true,
          user: updated,
          firebaseUid: data.firebaseUid || updated.firebaseUid,
          message: data.message,
        };
      }
      return { success: false, error: data.error || 'Firebase UID linking failed.' };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error linking Firebase UID.' };
    }
  };

  const verifyAccountEmailWithFirebase = linkFirebaseIdentity;

  const sendOtp = async (
    email: string,
    purpose: 'register' | 'login' | 'verify-email' | 'owner-setup' | 'owner-login' = 'login'
  ) => {
    const res = await sendEmailOtp(email, purpose);
    return {
      ...res,
      isNewUser: Boolean(res.notRegistered),
    };
  };

  // Primary Lab User Sign-In: Registered Email ID + Real 6-Digit Email OTP
  const verifyOtpAndLogin = async (email: string, otp: string, remember: boolean = true) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanOtp = String(otp || '').replace(/\D/g, '');

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      return { success: false, error: 'Please enter a valid registered Email ID.' };
    }
    if (cleanOtp.length !== 6) {
      return { success: false, error: 'Please enter the 6-digit verification OTP from your email.' };
    }

    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, otp: cleanOtp, remember }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.user) {
        prepareForCookieSessionValidation();
        const sessionCheck = await validateAuthSession();
        if (
          !sessionCheck.response.ok ||
          sessionCheck.data?.principalType !== 'user' ||
          sessionCheck.data?.user?.id !== data.user.id
        ) {
          return { success: false, error: 'The authenticated laboratory session could not be verified.' };
        }
        invalidateCloudRestoreAccountSession();
        updateLetterheadGenerationTicket(null);
        setIsExpressSessionValidatedForRestore(false);
        const loggedUser: LabUser = data.user;
        const prevUser = latestSyncSnapshotRef.current.currentUser;
        if (prevUser?.id && prevUser.id !== loggedUser.id) {
          if (!(await isLogoutWorkspaceProtectedDurably(prevUser.id))) {
            await sealOfflineQueueBeforeWorkspaceCleanup(prevUser.id);
          }
          await clearUserWorkspaceSafely(prevUser.id);
          const prevScopeKey = resolveUserSessionScopeKey(prevUser);
          await clearUserSessionsSafely(prevScopeKey, prevUser.id);
          await clearUserAssetsSafely(prevUser.id);
        }
        await setOfflineQueueEncryptionKey(loggedUser.id, data.offlineQueueKey || null);
        setQueueKeyReadyVersion((v) => v + 1);
        setStoredPrincipalType('user', remember);
        setStoredSuperAdmin(null);
        setPrincipalType('user');
        setSuperAdmin(null);
        setCurrentUser(loggedUser);
        const generationTicket = await captureValidatedLetterheadGenerationTicket(loggedUser.id);
        updateLetterheadGenerationTicket(generationTicket);
        setIsExpressSessionValidatedForRestore(true);
        setUsers([loggedUser]);
        setUserRoleState((loggedUser.role || 'Administrator') as UserRole);
        setUserScopedStorageItem('role', loggedUser.role || 'Administrator', loggedUser.id);
        setStoredAuthenticatedExpressUser(loggedUser, remember);
        hydrateUserLabData(data.labData, loggedUser);
        if (isCloudRestorePayload(data.labData)) {
          await releaseLogoutWorkspaceProtection(loggedUser.id);
          await purgeWorkspaceCachesSafely({
            status: 'verified-restore',
            ownerId: loggedUser.id,
          });
        }
        setCloudSyncStatus('synced');
        setLastSyncTime(new Date().toLocaleTimeString());
        setOtpDeliveryNotice(null);
        setAuthNotice(null);
        setIsLoginModalOpen(false);
        return { success: true, user: loggedUser };
      } else if (data.isNewUser || data.notRegistered) {
        return {
          success: false,
          notRegistered: true,
          error: data.error || 'No account registered with this email address. Please register first.',
        };
      } else {
        return {
          success: false,
          blocked: Boolean(data.blocked),
          remainingAttempts: typeof data.remainingAttempts === 'number' ? data.remainingAttempts : undefined,
          error: data.error || 'Email OTP verification failed',
        };
      }
    } catch (e: any) {
      return { success: false, error: e?.message || 'Network error verifying OTP' };
    }
  };

  const logout = () => {
    if (isLoggingOutRef.current) return;
    isLoggingOutRef.current = true;
    invalidateCloudRestoreAccountSession();

    const snap = latestSyncSnapshotRef.current;
    const tokenBeforeLogout = getAuthToken();
    const hasPendingWorkspaceChanges = Boolean(
      hasUnsavedChangesRef.current || syncTimeoutRef.current || isSavingToCloudRef.current
    );
    const requiresPreservation =
      hasPendingWorkspaceChanges || isLogoutWorkspaceProtected(snap.currentUser?.id);
    preserveWorkspaceOnLogoutFailureRef.current = requiresPreservation;
    const shouldFinalSave = Boolean(
      requiresPreservation &&
      snap.currentUser &&
      snap.principalType === 'user' &&
      tokenBeforeLogout &&
      !isInitialLoadRef.current
    );
    let letterheadCleanupFailed = false;

    if (syncTimeoutRef.current) {
      clearTimeout(syncTimeoutRef.current);
      syncTimeoutRef.current = null;
    }

    const blockLogout = async (reason: LogoutPreservationFailure) => {
      try {
        await retainLogoutWorkspace(snap.currentUser?.id);
      } catch (error) {
        console.error('[Auth] Could not persist the cross-tab logout protection marker.', error);
      }
      isLoggingOutRef.current = false;
      if (!isSavingToCloudRef.current) {
        preserveWorkspaceOnLogoutFailureRef.current = false;
      }
      setCloudSyncStatus('error');
      const detail =
        reason === 'timeout'
          ? 'The final save timed out.'
          : reason === 'queue-unconfirmed'
            ? 'The encrypted offline queue could not be verified.'
            : reason === 'lock-unavailable'
              ? 'Cross-tab safety locking is unavailable.'
            : 'The final save did not complete successfully.';
      const message = `Logout could not safely finish. ${detail} Your local workspace data has been retained. Reconnect or resolve storage issues, then try again.`;
      setAuthNotice(message);
      if (typeof window !== 'undefined') {
        window.alert(message);
      }
    };

    if (requiresPreservation && !shouldFinalSave) {
      void blockLogout('failed');
      return;
    }

    const finalizeLogoutCore = async () => {
      // 2. Revoke server session token using captured auth header
      updateLetterheadGenerationTicket(null);
      setIsExpressSessionValidatedForRestore(false);
      const logoutResponse = await authFetch('/api/auth/logout', {
        method: 'POST',
      });
      const logoutResult = await logoutResponse.json().catch(() => ({}));
      if (!logoutResponse.ok || logoutResult?.success !== true) {
        throw new Error(logoutResult?.error || 'The Express session could not be revoked.');
      }

      // 3. Exhaustive user-scoped logout cleanup (clears ONLY logged-out user's scoped keys;
      //    leaves other users' scoped keys and pre-existing legacy unscoped v6 keys untouched)
      const loggedOutUser = snap.currentUser;
      const loggedOutUserId = loggedOutUser?.id;
      const loggedOutScopeKey = resolveUserSessionScopeKey(loggedOutUser);
      const loggedOutMobile = getCleanUserMobile(loggedOutUser);

      await completeLogoutWorkspacePreservation(loggedOutUserId);
      hydratedStorageOwnerRef.current = null;
      clearAllAuthStorage();
      setStoredAuthenticatedExpressUser(null);
      if (loggedOutUserId) {
        clearAllUserScopedStorage(loggedOutUserId);
        clearUserSessionStorage(loggedOutScopeKey);
        if (loggedOutMobile && loggedOutMobile !== loggedOutScopeKey) {
          clearUserSessionStorage(loggedOutMobile);
        }
        clearSyncBaseline(loggedOutUserId);
        try {
          await clearUserIndexedDBAssets(loggedOutUserId);
        } catch (error) {
          letterheadCleanupFailed = true;
          console.error('[Auth] Letterhead cache cleanup failed after server logout; the local asset was retained.', error);
        }
      } else {
        clearOfflineQueueEncryptionKey();
      }
      if (loggedOutUserId) {
        void clearCloudSyncQueueForUser(loggedOutUserId, { onlyIfEmpty: true }).catch((error) => {
          console.error('[Sync] Could not verify an empty offline queue during logout; queue data was retained.', error);
        });
      }
      
      isInitialLoadRef.current = true;
      restoredCloudUserIdRef.current = null;
      hasUnsavedChangesRef.current = false;
      queuedSaveArgsRef.current = null;
      lastHydratedRef.current = null;
      lastSyncedBaseRef.current = null;
      cloudVersionRef.current = null;
      confirmedCloudPersistenceRef.current = null;
      setCurrentUser(null);
      setSuperAdmin(null);
      setPrincipalType(null);
      setUsers([]);
      setPatients([]);
      setReports([]);
      setDoctors([]);
      setTests(INITIAL_TESTS);
      setSettings({
        ...DEFAULT_SETTINGS,
        detailedPageSetup: getHydratedPageSetup(DEFAULT_SETTINGS),
        detailedReportSettings: getHydratedReportSettings(DEFAULT_SETTINGS),
      });
      setCollectionCentres(DEFAULT_COLLECTION_CENTRES);
      setLanguageState('en');
      setUserRoleState('Administrator');
      setUserRoleUpdatedAt(null);
      setRoleAndOperatorConflicts([]);
      setLicense(readScopedLicenseState(null, getSystemInstallationId()));
      setSessions([]);
      setViewingSessionId(null);
      setTombstones({});
      setReportBillingAmendments({});
      setPendingSyncCount(0);
      setActiveTab('dashboard');
      preserveWorkspaceOnLogoutFailureRef.current = false;
      isLoggingOutRef.current = false;
      if (letterheadCleanupFailed) {
        setAuthNotice('You are signed out, but the local letterhead cache could not be cleared. It remains scoped to the signed-out account.');
      }
    };

    const finalizeLogout = async (queueSealed: boolean) => {
      const targetUserId = snap.currentUser?.id;
      if (queueSealed || !targetUserId) {
        await finalizeLogoutCore();
        return;
      }
      await sealAndFinalizeOfflineQueueForLogout(targetUserId, finalizeLogoutCore);
    };

    void withWorkspaceProtectionLock(async () => {
      if (
        snap.currentUser?.id &&
        (await isLogoutWorkspaceProtectedDurably(snap.currentUser.id)) &&
        !shouldFinalSave
      ) {
        await blockLogout('failed');
        return;
      }

      if (shouldFinalSave && snap.currentUser) {
        const targetUserId = snap.currentUser.id;
        await beginLogoutWorkspacePreservation(targetUserId);
        await gateLogoutOnPersistence(
          () =>
            saveToCloud(
              getCleanUserMobile(snap.currentUser),
              snap.patients,
              snap.doctors,
              snap.tests,
              snap.reports,
              snap.settings,
              targetUserId,
              undefined,
              { preserveWorkspaceOnFailure: true }
            ),
          verifyQueuedCloudSyncOperationAndFinalize,
          2500,
          finalizeLogout,
          blockLogout
        );
        return;
      }

      try {
        await finalizeLogout(false);
      } catch (error) {
        console.error('[Auth] Logout queue preservation failed; local workspace data was retained.', error);
        blockLogout('failed');
      }
    }).then((result) => {
      if (!result.acquired) blockLogout('lock-unavailable');
    }).catch((error) => {
      console.error('[Auth] Cross-tab logout preservation failed; local workspace data was retained.', error);
      blockLogout('failed');
    });
  };

  const confirmExitApp = () => {
    setIsExitModalOpen(false);
    logout();
  };

  const addUser = async (userData: Omit<LabUser, 'id' | 'createdAt'>) => {
    const cleanEmail = String(userData.email || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      return { success: false, error: 'A valid unique Email ID is required for operator accounts.' };
    }

    try {
      const res = await authFetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...userData, email: cleanEmail }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.user) {
        const nowIso = new Date().toISOString();
        const stampedUser: LabUser = {
          ...data.user,
          updatedAt: data.user.updatedAt || nowIso,
          roleUpdatedAt: data.user.roleUpdatedAt || nowIso,
        };
        setUsers((prev) => [...prev, stampedUser]);
        return { success: true, user: stampedUser };
      }
      return { success: false, error: data.error || 'Failed to create user' };
    } catch (e: any) {
      return { success: false, error: e?.message || 'Network error creating user' };
    }
  };

  const updateUser = async (id: string, updates: Partial<LabUser>) => {
    if (updates.mobile) {
      const cleanMobile = updates.mobile.replace(/\D/g, '');
      const duplicate = users.find((u) => u.id !== id && u.mobile.replace(/\D/g, '') === cleanMobile);
      if (duplicate) {
        return { success: false, error: `Mobile number ${cleanMobile} is already in use by ${duplicate.name}` };
      }
      updates.mobile = cleanMobile;
    }

    const nowIso = new Date().toISOString();
    const stampedUpdates: Partial<LabUser> = {
      ...updates,
      updatedAt: nowIso,
      ...(updates.role !== undefined || updates.permissions !== undefined
        ? { roleUpdatedAt: nowIso }
        : {}),
    };

    try {
      const res = await authFetch(`/api/users/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(stampedUpdates)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { success: false, error: data.error || 'Failed to update user' };
      }
    } catch (e) {
      console.warn('Backend updateUser warning:', e);
    }

    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === id) {
          const updated: LabUser = {
            ...u,
            ...stampedUpdates,
            conflictReconciliationNeeded: false,
            conflictingVersions: undefined,
          };
          if (currentUser && currentUser.id === id) {
            setCurrentUser(updated);
            setStoredAuthenticatedExpressUser(updated);
            if (updated.profileCompleted) {
              setUserScopedStorageItem('profile_completed', 'true', updated.id);
            }
            if (updates.role) {
              setUserRoleState(updates.role);
              setUserRoleUpdatedAt(nowIso);
              setUserScopedStorageItem('role', updates.role, updated.id);
            }
          }
          return updated;
        }
        return u;
      })
    );
    setRoleAndOperatorConflicts((prev) => prev.filter((c) => c.recordId !== id));
    return { success: true };
  };

  const deleteUser = async (id: string) => {
    try {
      const res = await authFetch(`/api/users/${id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { success: false, error: data.error || 'Only Super Admin can delete accounts.' };
      }
    } catch (e: any) {
      return { success: false, error: e?.message || 'Network error' };
    }

    const existingOp = users.find((u) => u.id === id);
    const nextTombstones = mergeTombstones(latestSyncSnapshotRef.current.tombstones, {
      operators: { [id]: createTombstoneTimestamp(existingOp) },
    });
    latestSyncSnapshotRef.current.tombstones = nextTombstones;
    setTombstones(nextTombstones);
    setUsers((prev) => prev.filter((u) => u.id !== id));
    setRoleAndOperatorConflicts((prev) => prev.filter((c) => c.recordId !== id));
    if (currentUser?.id === id) {
      logout();
    }
    return { success: true };
  };

  const resolveRoleAndOperatorConflict = (recordId: string, chosenVersionIndex: number) => {
    const nowIso = new Date().toISOString();
    const reconciled = reconcileOperatorRoleConflict({
      operators: users,
      userRole,
      userRoleUpdatedAt: userRoleUpdatedAt || nowIso,
      roleAndOperatorConflicts,
      recordId,
      chosenVersionIndex,
      resolvedAt: nowIso,
    });
    setUsers(reconciled.operators as LabUser[]);
    if (reconciled.userRole) {
      setUserRoleState(reconciled.userRole as UserRole);
    }
    if (reconciled.userRoleUpdatedAt) {
      setUserRoleUpdatedAt(reconciled.userRoleUpdatedAt);
    }
    setRoleAndOperatorConflicts(reconciled.roleAndOperatorConflicts);
  };

  // Update Own Profile: Operator display name, optional contact mobile, lab name & address
  const updateUserProfile = async (params: {
    name?: string;
    mobile?: string;
    labName?: string;
    address?: string;
  }): Promise<{ success: boolean; error?: string; user?: LabUser }> => {
    if (!currentUser) {
      return { success: false, error: 'User is not logged in.' };
    }

    const cleanMobile = (params.mobile || '').replace(/\D/g, '');
    if (cleanMobile && cleanMobile.length !== 10) {
      return { success: false, error: 'Please enter a valid 10-digit Indian mobile number.' };
    }

    try {
      const res = await authFetch('/api/user/update-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          mobile: cleanMobile || '',
          name: params.name?.trim() || currentUser.name,
          labName: params.labName?.trim() || settings.labName,
          address: params.address?.trim() || settings.address,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        return {
          success: false,
          error: data.error || 'Failed to update profile.',
        };
      }

      const updatedUser: LabUser = data.user || {
        ...currentUser,
        mobile: cleanMobile || currentUser.mobile,
        name: params.name?.trim() || currentUser.name,
        labName: params.labName?.trim() || currentUser.labName,
        address: params.address?.trim() || currentUser.address,
      };

      setCurrentUser(updatedUser);
      setStoredAuthenticatedExpressUser(updatedUser);
      setUsers((prev) =>
        prev.map((u) => (u.id === currentUser.id ? { ...u, ...updatedUser } : u))
      );

      const updatedSettings = {
        ...settings,
        phone: cleanMobile || settings.phone,
        labName: params.labName?.trim() || settings.labName,
        address: params.address?.trim() || settings.address,
        technicianName: params.name?.trim() || settings.technicianName,
        pathologistName: params.name?.trim() || settings.pathologistName,
      };
      setSettings(updatedSettings);

      await saveToCloud(cleanMobile || getCleanUserMobile(updatedUser), patients, doctors, tests, reports, updatedSettings, updatedUser.id);

      return { success: true, user: updatedUser };
    } catch (err: any) {
      console.error('Update profile network error:', err);
      return { success: false, error: err.message || 'Failed to update profile.' };
    }
  };

  // Apply Firebase Firestore Cloud Recovery Payload safely (strictly filtering EVERY entity against merged tombstones)
  const applyCloudRestorePayload = (payload: {
    patients?: Patient[];
    doctors?: Doctor[];
    tests?: LabTest[];
    reports?: PathologyReport[];
    sessions?: LabFinancialSession[];
    financialSessionArchives?: Record<string, ServerSessionArchivePayload>;
    settings?: Partial<LabSettings>;
    collectionCentres?: string[];
    language?: Language;
    tombstones?: WorkspaceTombstones;
    reportBillingAmendments?: Record<string, ReportBillingAmendment>;
  }, guard: CloudRestoreApplyGuard): { success: boolean; restoredCount: number; error?: string } => {
    if (!guard?.session || typeof guard.isCurrent !== 'function') {
      return {
        success: false,
        restoredCount: 0,
        error: 'Cloud restore owner verification is required; payload was not applied.',
      };
    }
    const accountSnapshot = getCloudRestoreAccountSnapshot();
    const session = guard.session;
    const accountStillMatches = Boolean(
      session &&
        accountSnapshot.identity === session.expressUserId &&
        accountSnapshot.generation === session.expressGeneration &&
        isCloudRestoreSessionCurrent(session, {
          expressUserId: accountSnapshot.identity || '',
          firebaseUid: session.firebaseUid,
          expressGeneration: accountSnapshot.generation,
          firebaseGeneration: session.firebaseGeneration,
        })
    );
    if (
      !accountStillMatches ||
      !isCloudRestoreAccountCurrent(session.expressUserId, session.expressGeneration) ||
      !guard.isCurrent()
    ) {
      return {
        success: false,
        restoredCount: 0,
        error: 'Cloud restore session changed; payload was not applied.',
      };
    }

    try {
      const normalizedPayloadReports = Array.isArray(payload.reports)
        ? payload.reports.map(ensureUniqueReportParamIds)
        : undefined;
      const filtered = filterCloudRestorePayloadByTombstones(
        {
          patients: payload.patients,
          doctors: payload.doctors,
          tests: payload.tests,
          reports: normalizedPayloadReports,
          sessions: payload.sessions,
          financialSessionArchives: payload.financialSessionArchives,
          collectionCentres: payload.collectionCentres,
          tombstones: payload.tombstones,
          reportBillingAmendments: payload.reportBillingAmendments,
        },
        latestSyncSnapshotRef.current.tombstones,
        latestSyncSnapshotRef.current.reportBillingAmendments
      );

      const {
        mergedTombstones,
        mergedAmendments,
        patients: nextPatients,
        doctors: nextDoctors,
        tests: nextTests,
        reports: filteredReports,
        sessions: nextSessions,
        financialSessionArchives: nextArchives,
        collectionCentres: nextCollectionCentres,
      } = filtered;

      const activeOwnerUserId = latestSyncSnapshotRef.current.currentUser?.id || currentUser?.id;
      const nextReports = filteredReports.map((r) =>
        r.userId?.trim() || !activeOwnerUserId ? r : { ...r, userId: activeOwnerUserId }
      );

      if (hydrationTimerRef.current) {
        clearTimeout(hydrationTimerRef.current);
        hydrationTimerRef.current = null;
      }
      if (activeOwnerUserId) {
        restoredCloudUserIdRef.current = activeOwnerUserId;
      }
      isInitialLoadRef.current = false;
      hasUnsavedChangesRef.current = true;
      explicitSyncOpRef.current = 'restore';

      if (Array.isArray(payload.patients)) {
        setPatients(nextPatients);
      }

      if (Array.isArray(payload.doctors)) {
        setDoctors(nextDoctors);
      }

      if (Array.isArray(payload.tests)) {
        setTests(enrichTestsCatalog(nextTests, mergedTombstones.tests));
      }

      if (Array.isArray(payload.reports)) {
        setReports(nextReports);
      }

      if (Array.isArray(nextCollectionCentres) && nextCollectionCentres.length > 0) {
        setCollectionCentres(nextCollectionCentres);
        if (currentUser?.id && principalType === 'user') {
          setUserScopedStorageItem('collection_centres', JSON.stringify(nextCollectionCentres), currentUser.id);
        }
      } else if (mergedTombstones.collectionCentres && Object.keys(mergedTombstones.collectionCentres).length > 0) {
        setCollectionCentres((prev) => {
          const pruned = filterStringListByTombstones(prev, mergedTombstones.collectionCentres);
          if (currentUser?.id && principalType === 'user') {
            setUserScopedStorageItem('collection_centres', JSON.stringify(pruned), currentUser.id);
          }
          return pruned;
        });
      }

      if (payload.language) {
        setLanguageState(payload.language);
        if (currentUser?.id && principalType === 'user') {
          setUserScopedStorageItem('lang', payload.language, currentUser.id);
        }
      }

      latestSyncSnapshotRef.current.tombstones = mergedTombstones;
      latestSyncSnapshotRef.current.reportBillingAmendments = mergedAmendments;
      setTombstones(mergedTombstones);
      setReportBillingAmendments(mergedAmendments);

      if (
        nextSessions.length > 0 ||
        Object.keys(nextArchives).length > 0 ||
        (payload.financialSessionArchives && Object.keys(payload.financialSessionArchives).length > 0) ||
        (mergedTombstones.sessions && Object.keys(mergedTombstones.sessions).length > 0) ||
        (mergedTombstones.sessionArchives && Object.keys(mergedTombstones.sessionArchives).length > 0)
      ) {
        const scopeKey = resolveUserSessionScopeKey(currentUser);
        const deletedSessionTombstones: Record<string, string> = {
          ...(mergedTombstones.sessions || {}),
          ...(mergedTombstones.sessionArchives || {}),
        };
        const mergedSessions = hydrateSessionArchivesFromServer(
          nextSessions.length > 0 ? nextSessions : undefined,
          nextArchives,
          scopeKey,
          deletedSessionTombstones
        );
        if (mergedSessions.length > 0) {
          setSessions(mergedSessions);
        }
      }
      if (payload.settings && typeof payload.settings === 'object') {
        setSettings((prev) => {
          const merged: LabSettings = {
            ...prev,
            ...payload.settings,
          };
          return {
            ...merged,
            detailedPageSetup: getHydratedPageSetup(merged),
            detailedReportSettings: getHydratedReportSettings(merged),
          };
        });
      }

      const archivedCount = Object.keys(nextArchives).length;
      const restoredCount =
        nextPatients.length + nextDoctors.length + nextTests.length + nextReports.length + nextSessions.length + archivedCount;
      return { success: true, restoredCount };
    } catch (err: unknown) {
      return {
        success: false,
        restoredCount: 0,
        error: err instanceof Error ? err.message : 'Failed to apply Firestore cloud data.',
      };
    }
  };

  // Full Database Backup & Restore
  const exportDatabaseJSON = () => {
    const databaseSnapshot = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      appName: 'LabNexus Pro',
      data: {
        patients,
        doctors,
        tests,
        reports,
        settings,
        users,
      },
    };

    const blob = new Blob([JSON.stringify(databaseSnapshot, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LabNexusPro_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const restoreDatabaseJSON = (jsonStr: string): { success: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(jsonStr);
      if (!parsed.data) {
        return { success: false, error: 'Invalid backup format: missing data field' };
      }
      const { data } = parsed;
      if (hydrationTimerRef.current) {
        clearTimeout(hydrationTimerRef.current);
        hydrationTimerRef.current = null;
      }
      const activeOwnerUserId = latestSyncSnapshotRef.current.currentUser?.id || currentUser?.id;
      if (activeOwnerUserId) {
        restoredCloudUserIdRef.current = activeOwnerUserId;
      }
      isInitialLoadRef.current = false;
      hasUnsavedChangesRef.current = true;
      explicitSyncOpRef.current = 'restore';
      if (Array.isArray(data.patients)) setPatients(data.patients);
      if (Array.isArray(data.doctors)) setDoctors(data.doctors);
      if (Array.isArray(data.tests)) setTests(data.tests);
      if (Array.isArray(data.reports)) {
        const activeOwnerUserId = latestSyncSnapshotRef.current.currentUser?.id || currentUser?.id;
        setReports(
          data.reports.map((r: PathologyReport) => {
            const normalized = ensureUniqueReportParamIds(r);
            return normalized.userId?.trim() || !activeOwnerUserId
              ? normalized
              : { ...normalized, userId: activeOwnerUserId };
          })
        );
      }
      if (Array.isArray(data.users)) setUsers(data.users);
      if (data.settings && typeof data.settings === 'object') setSettings(data.settings);

      return { success: true };
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : 'JSON parse failure' };
    }
  };

  const applyTemplate = (templateId: string) => {
    const tmpl = settings.templates.find((t) => t.id === templateId);
    if (!tmpl) return;
    setSettings((prev) => ({
      ...prev,
      activeTemplateId: templateId,
      pageSetup: { ...tmpl.pageSetup },
      patientFields: { ...tmpl.patientFields },
      columns: { ...tmpl.columns },
      watermark: { ...tmpl.watermark },
    }));
  };

  const createTemplate = (name: string, description: string) => {
    const newTmpl = {
      id: `tmpl-${Date.now()}`,
      name,
      description,
      isDefault: false,
      type: 'Custom' as const,
      pageSetup: { ...settings.pageSetup },
      patientFields: { ...settings.patientFields },
      columns: { ...settings.columns },
      watermark: { ...settings.watermark },
    };
    setSettings((prev) => ({
      ...prev,
      templates: [...prev.templates, newTmpl],
      activeTemplateId: newTmpl.id,
    }));
  };

  const deleteTemplate = (templateId: string) => {
    if (templateId === 'tmpl-default') return;
    setSettings((prev) => {
      const remaining = prev.templates.filter((t) => t.id !== templateId);
      const nextActive = prev.activeTemplateId === templateId ? 'tmpl-default' : prev.activeTemplateId;
      return {
        ...prev,
        templates: remaining,
        activeTemplateId: nextActive,
      };
    });
  };

  const setDefaultTemplate = (templateId: string) => {
    setSettings((prev) => ({
      ...prev,
      templates: prev.templates.map((t) => ({
        ...t,
        isDefault: t.id === templateId,
      })),
      activeTemplateId: templateId,
    }));
  };

  const resetToDefaultData = () => {
    setPatients(INITIAL_PATIENTS);
    setDoctors(INITIAL_DOCTORS);
    setTests(INITIAL_TESTS);
    setReports(INITIAL_REPORTS);
    setSettings(DEFAULT_SETTINGS);
    setUsers(INITIAL_USERS);
  };

  const loadStandardTests = () => {
    const stdIds = new Set(STANDARD_CLINICAL_TESTS.map(t => t.id));
    const stdNames = new Set(STANDARD_CLINICAL_TESTS.map(t => t.testName.toLowerCase().trim()));
    const customTests = tests.filter(t => !stdIds.has(t.id) && !stdNames.has(t.testName.toLowerCase().trim()));
    const merged = [...STANDARD_CLINICAL_TESTS, ...customTests];
    setTests(merged);
    if (currentUser?.id && principalType === 'user') {
      setUserScopedStorageItem('tests', JSON.stringify(merged), currentUser.id);
    }
  };

  return (
    <LabContext.Provider
      value={{
        patients,
        doctors,
        tests,
        reports,
        settings,
        userRole,
        language,
        t,
        isOnline,
        activeTab,
        setActiveTab,
        isPatientRegOpen,
        setIsPatientRegOpen,
        isTestSelectionOpen,
        setIsTestSelectionOpen,
        selectedPatientForTest,
        setSelectedPatientForTest,
        activeReportForEditing,
        setActiveReportForEditing,
        activeReportForPreview,
        setActiveReportForPreview,
        activePatientForHistory,
        setActivePatientForHistory,
        isDoctorPatientModalOpen,
        setIsDoctorPatientModalOpen,
        selectedDoctorIdForPatientList,
        setSelectedDoctorIdForPatientList,
        addPatient,
        updatePatient,
        deletePatient,
        addDoctor,
        updateDoctor,
        deleteDoctor,
        collectionCentres,
        addCollectionCentre,
        deleteCollectionCentre,
        addTest,
        updateTest,
        deleteTest,
        importTestsList,
        createDraftReport,
        saveReport,
        deleteReport,
        updateSettings,
        setUserRole,
        setLanguage,
        applyTemplate,
        createTemplate,
        deleteTemplate,
        setDefaultTemplate,
        exportDatabaseJSON,
        restoreDatabaseJSON,
        resetToDefaultData,
        loadStandardTests,
        license: computedLicense,
        isActivationModalOpen,
        setIsActivationModalOpen,
        activateWithProductKey,
        canCreateReport,
        isExitModalOpen,
        setIsExitModalOpen,
        confirmExitApp,
        principalType,
        superAdmin,
        setSuperAdmin,
        authNotice,
        clearAuthNotice,
        users,
        currentUser,
        letterheadGenerationTicket,
        isExpressSessionValidatedForRestore,
        refreshLetterheadGenerationTicket,
        getCloudRestoreAccountSnapshot,
        isCloudRestoreAccountCurrent,
        invalidateCloudRestoreAccountSession,
        isLoginModalOpen,
        setIsLoginModalOpen,
        isProfileModalOpen,
        setIsProfileModalOpen,
        loginOwner,
        setupOwner,
        registerUserAccount,
        sendEmailOtp,
        verifyAccountEmail,
        linkFirebaseIdentity,
        verifyAccountEmailWithFirebase,
        updateUserProfile,
        sendOtp,
        verifyOtpAndLogin,
        logout,
        setCurrentUser,
        addUser,
        updateUser,
        deleteUser,
        otpDeliveryNotice,
        clearOtpDeliveryNotice,
        tombstones,
        reportBillingAmendments,
        userRoleUpdatedAt,
        roleAndOperatorConflicts,
        resolveRoleAndOperatorConflict,
        applyCloudRestorePayload,
        cloudSyncStatus,
        lastSyncTime,
        pendingSyncCount,
        triggerCloudSave,
        sessions,
        currentSessionId,
        viewingSessionId,
        openSession,
        switchActiveViewingSession,
        deleteSession,
        exportSession,
        archiveAndCreateNewSession,
      }}
    >
      {children}
    </LabContext.Provider>
  );
};

export const useLab = () => {
  const context = useContext(LabContext);
  if (!context) {
    throw new Error('useLab must be used within a LabProvider');
  }
  return context;
};
