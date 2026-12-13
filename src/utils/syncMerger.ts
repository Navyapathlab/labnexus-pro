/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Pure, deterministic data-safety & 3-way merge primitives shared across
 * Express backend, LabContext, offline sync replay, and Firestore bridge.
 *
 * Guarantees:
 * 1. Full-category empty-overwrite detection (patients, reports, doctors, custom tests,
 *    branding/settings, collection centres, financial sessions & archives).
 * 2. Zero-loss 3-way record merge on HTTP 409 conflicts (offline edits + concurrent server edits).
 * 3. Monotonic deletion tombstones (deleted items never resurrect across devices).
 * 4. Verified report clinical immutability paired with post-verification billing settlement sync.
 */

export type TombstoneCategory =
  | 'patients'
  | 'doctors'
  | 'tests'
  | 'reports'
  | 'collectionCentres'
  | 'sessions'
  | 'sessionArchives'
  | 'operators';

export interface WorkspaceTombstones {
  patients?: Record<string, string>;
  doctors?: Record<string, string>;
  tests?: Record<string, string>;
  reports?: Record<string, string>;
  collectionCentres?: Record<string, string>;
  sessions?: Record<string, string>;
  sessionArchives?: Record<string, string>;
  operators?: Record<string, string>;
}

export interface OperatorRoleConflictVersion {
  source: 'local' | 'server';
  updatedAt: string;
  role: string;
  active: boolean;
  name?: string;
  email?: string;
  mobile?: string;
  permissions?: Record<string, boolean> | string[];
  snapshot?: any;
}

export interface OperatorRoleConflictRecord {
  id: string;
  conflictType: 'operator_role_permission' | 'workspace_user_role';
  targetId: string;
  recordId: string;
  detectedAt: string;
  resolvedRole: string;
  resolvedVersion: any;
  retainedVersions: OperatorRoleConflictVersion[];
  versions: OperatorRoleConflictVersion[];
}

export interface ReportBillingAmendment {
  reportId: string;
  totalAmount?: number;
  discount: number;
  paidAmount: number;
  dueAmount: number;
  paymentMode: string;
  billNo?: string;
  updatedAt: string;
  version: number;
}

export interface MergeableWorkspaceSnapshot {
  patients?: any[];
  doctors?: any[];
  tests?: any[];
  reports?: any[];
  collectionCentres?: string[];
  language?: string;
  userRole?: string;
  userRoleUpdatedAt?: string;
  operators?: any[];
  roleAndOperatorConflicts?: OperatorRoleConflictRecord[];
  ownerUserId?: string;
  settings?: Record<string, any>;
  financialSessions?: any[];
  financialSessionArchives?: Record<string, { sessionId: string; updatedAt: string; patients: any[]; reports: any[] }>;
  tombstones?: WorkspaceTombstones;
  reportBillingAmendments?: Record<string, ReportBillingAmendment>;
  version?: number;
  updatedAt?: string;
}

const DEFAULT_LAB_NAMES = new Set([
  '',
  'labnexus pro diagnostics',
  'diagnostic & clinical pathology laboratory',
  'clinical pathology lab',
  'pathoxpert diagnostics',
]);

export function parseIsoTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof (val as any)?.toMillis === 'function') {
    try {
      return Number((val as any).toMillis()) || 0;
    } catch {
      return 0;
    }
  }
  if (typeof (val as any)?.toDate === 'function') {
    try {
      return (val as any).toDate().getTime() || 0;
    } catch {
      return 0;
    }
  }
  const parsed = Date.parse(String(val));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function extractRecordUpdatedMs(rec: any): number {
  if (!rec || typeof rec !== 'object') return 0;
  return (
    parseIsoTimestampMs(rec.clientUpdatedAt) ||
    parseIsoTimestampMs(rec.updatedAt) ||
    parseIsoTimestampMs(rec.verifiedAt) ||
    parseIsoTimestampMs(rec.archivedAt) ||
    parseIsoTimestampMs(rec.createdAt) ||
    0
  );
}

export function hasCustomBrandingOrSettings(settings: any): boolean {
  if (!settings || typeof settings !== 'object') return false;
  const labName = String(settings.labName || '').trim().toLowerCase();
  if (labName && !DEFAULT_LAB_NAMES.has(labName)) return true;

  const assetCandidates = [
    settings.letterheadUrl,
    settings.logoUrl,
    settings.letterheadFooterUrl,
    settings.signatureImageBase64,
    settings.signatureUrl,
    settings.detailedReportSettings?.header?.letterheadUrl,
    settings.detailedReportSettings?.header?.logoUrl,
    settings.detailedReportSettings?.header?.letterheadFooterUrl,
    settings.detailedReportSettings?.footer?.letterheadFooterUrl,
    settings.detailedPageSetup?.headerFooter?.letterheadUrl,
    settings.detailedPageSetup?.headerFooter?.letterheadFooterUrl,
  ];

  for (const val of assetCandidates) {
    if (typeof val === 'string' && val.trim().length > 20) return true;
  }

  const sigs = settings.detailedReportSettings?.signatures;
  if (Array.isArray(sigs)) {
    for (const s of sigs) {
      if (typeof s?.signatureImage === 'string' && s.signatureImage.trim().length > 20) {
        return true;
      }
    }
  }

  if (settings.brandingAssets && typeof settings.brandingAssets === 'object' && Object.keys(settings.brandingAssets).length > 0) {
    return true;
  }

  return false;
}

export interface WorkspaceCategoryPresence {
  hasPatients: boolean;
  hasReports: boolean;
  hasDoctors: boolean;
  hasTests: boolean;
  hasCustomSettings: boolean;
  hasCollectionCentres: boolean;
  hasPopulatedSessions: boolean;
  hasSessionArchives: boolean;
  populatedCategories: string[];
  hasAnyMeaningfulData: boolean;
}

/**
 * Evaluates EVERY workspace category so an empty/uninitialized device can NEVER
 * overwrite existing patients, reports, doctors, tests, branding/settings,
 * collection centres, or financial sessions/archives.
 */
export function inspectWorkspacePresence(workspace: MergeableWorkspaceSnapshot | null | undefined): WorkspaceCategoryPresence {
  const patients = Array.isArray(workspace?.patients) ? workspace!.patients.filter((p) => p && p.active !== false) : [];
  const reports = Array.isArray(workspace?.reports) ? workspace!.reports.filter((r) => r && r.active !== false) : [];
  const doctors = Array.isArray(workspace?.doctors) ? workspace!.doctors.filter((d) => d && d.active !== false) : [];
  const tests = Array.isArray(workspace?.tests) ? workspace!.tests.filter((t) => t && t.active !== false) : [];
  const collectionCentres = Array.isArray(workspace?.collectionCentres)
    ? workspace!.collectionCentres.filter((c) => typeof c === 'string' && c.trim().length > 0)
    : [];
  const sessions = Array.isArray(workspace?.financialSessions) ? workspace!.financialSessions : [];
  const archives = workspace?.financialSessionArchives && typeof workspace.financialSessionArchives === 'object'
    ? workspace.financialSessionArchives
    : {};

  const hasPatients = patients.length > 0;
  const hasReports = reports.length > 0;
  const hasDoctors = doctors.length > 0;
  const hasTests = tests.length > 0;
  const hasCustomSettings = hasCustomBrandingOrSettings(workspace?.settings);
  const hasCollectionCentres = collectionCentres.length > 0;
  const hasPopulatedSessions =
    sessions.length > 1 ||
    sessions.some(
      (s) =>
        s &&
        (String(s.status || '').toLowerCase() === 'archived' ||
          String(s.status || '').toLowerCase() === 'closed' ||
          Number(s.patientCount || 0) > 0 ||
          Number(s.reportCount || 0) > 0 ||
          Number(s.totalRevenue || s.totalBilled || 0) > 0)
    );
  const hasSessionArchives = Object.values(archives).some(
    (a) => a && ((Array.isArray(a.patients) && a.patients.length > 0) || (Array.isArray(a.reports) && a.reports.length > 0))
  );

  const populatedCategories: string[] = [];
  if (hasPatients) populatedCategories.push('patients');
  if (hasReports) populatedCategories.push('reports');
  if (hasDoctors) populatedCategories.push('doctors');
  if (hasTests) populatedCategories.push('tests');
  if (hasCustomSettings) populatedCategories.push('settings');
  if (hasCollectionCentres) populatedCategories.push('collectionCentres');
  if (hasPopulatedSessions) populatedCategories.push('financialSessions');
  if (hasSessionArchives) populatedCategories.push('financialSessionArchives');

  return {
    hasPatients,
    hasReports,
    hasDoctors,
    hasTests,
    hasCustomSettings,
    hasCollectionCentres,
    hasPopulatedSessions,
    hasSessionArchives,
    populatedCategories,
    hasAnyMeaningfulData: populatedCategories.length > 0,
  };
}

/**
 * Returns true if an incoming save looks like an accidental empty/uninitialized overwrite
 * against an existing populated cloud bucket.
 *
 * Allows explicit deletions when tombstones explain the removed records, or when
 * explicitOperation is 'restore' or 'session_rollover'.
 */
export function shouldBlockEmptyOverwrite(
  existing: MergeableWorkspaceSnapshot | null | undefined,
  incoming: MergeableWorkspaceSnapshot | null | undefined,
  explicitOperation?: string
): { blocked: boolean; reason?: string; wipedCategories: string[] } {
  if (explicitOperation === 'restore' || explicitOperation === 'session_rollover') {
    return { blocked: false, wipedCategories: [] };
  }

  const ex = inspectWorkspacePresence(existing);
  if (!ex.hasAnyMeaningfulData) {
    return { blocked: false, wipedCategories: [] };
  }

  const inc = inspectWorkspacePresence(incoming);
  const incomingTombstones = incoming?.tombstones || {};

  const hasTombstonesFor = (cat: TombstoneCategory): boolean => {
    const map = incomingTombstones[cat];
    return Boolean(map && Object.keys(map).length > 0);
  };

  const wipedCategories: string[] = [];
  if (ex.hasPatients && !inc.hasPatients && !hasTombstonesFor('patients')) wipedCategories.push('patients');
  if (ex.hasReports && !inc.hasReports && !hasTombstonesFor('reports')) wipedCategories.push('reports');
  if (ex.hasDoctors && !inc.hasDoctors && !hasTombstonesFor('doctors')) wipedCategories.push('doctors');
  if (ex.hasTests && !inc.hasTests && !hasTombstonesFor('tests')) wipedCategories.push('tests');
  if (ex.hasCustomSettings && !inc.hasCustomSettings) wipedCategories.push('settings');
  if (ex.hasCollectionCentres && !inc.hasCollectionCentres && !hasTombstonesFor('collectionCentres')) {
    wipedCategories.push('collectionCentres');
  }
  if (ex.hasPopulatedSessions && !inc.hasPopulatedSessions && !hasTombstonesFor('sessions')) {
    wipedCategories.push('financialSessions');
  }
  if (ex.hasSessionArchives && !inc.hasSessionArchives && !hasTombstonesFor('sessionArchives')) {
    wipedCategories.push('financialSessionArchives');
  }

  // Block whenever ANY populated workspace category is silently wiped to empty/default
  // without a matching deletion tombstone or explicit restore/session_rollover operation.
  if (wipedCategories.length > 0) {
    return {
      blocked: true,
      wipedCategories,
      reason: `Safety guard blocked empty save that would overwrite existing workspace data (${wipedCategories.join(', ')}).`,
    };
  }

  return { blocked: false, wipedCategories };
}

/**
 * Merges two tombstone maps monotonically (retaining the latest deletion timestamp per ID).
 */
export function mergeTombstones(
  a?: WorkspaceTombstones,
  b?: WorkspaceTombstones
): WorkspaceTombstones {
  const categories: TombstoneCategory[] = [
    'patients',
    'doctors',
    'tests',
    'reports',
    'collectionCentres',
    'sessions',
    'sessionArchives',
    'operators',
  ];
  const merged: WorkspaceTombstones = {};
  for (const cat of categories) {
    const mapA = a?.[cat] || {};
    const mapB = b?.[cat] || {};
    const out: Record<string, string> = {};
    const keys = new Set([...Object.keys(mapA), ...Object.keys(mapB)]);
    for (const id of keys) {
      const tsA = mapA[id];
      const tsB = mapB[id];
      if (!tsA) {
        if (tsB) out[id] = tsB;
      } else if (!tsB) {
        out[id] = tsA;
      } else {
        out[id] = parseIsoTimestampMs(tsB) >= parseIsoTimestampMs(tsA) ? tsB : tsA;
      }
    }
    if (Object.keys(out).length > 0) {
      merged[cat] = out;
    }
  }
  return merged;
}

/**
 * Generates a monotonic ISO tombstone timestamp that is guaranteed to be >= Date.now()
 * and >= the latest timestamp on the deleted record(s) to prevent clock-skew resurrection.
 */
export function createTombstoneTimestamp(...records: any[]): string {
  let maxMs = Date.now();
  for (const rec of records) {
    if (!rec) continue;
    if (Array.isArray(rec)) {
      for (const item of rec) {
        const ms = extractRecordUpdatedMs(item);
        if (ms > maxMs) maxMs = ms;
      }
    } else {
      const ms = extractRecordUpdatedMs(rec);
      if (ms > maxMs) maxMs = ms;
    }
  }
  return new Date(maxMs).toISOString();
}

/**
 * Returns true if the given record is suppressed by an explicit tombstone
 * (tombstone timestamp >= record's latest update timestamp).
 */
export function isRecordTombstoned(
  record: { id?: string } | null | undefined,
  tombstones?: Record<string, string>
): boolean {
  if (!record?.id || !tombstones) return false;
  const tombIso = tombstones[String(record.id)];
  if (!tombIso) return false;
  const tombMs = parseIsoTimestampMs(tombIso);
  if (tombMs <= 0) return false;
  const recMs = extractRecordUpdatedMs(record);
  return tombMs >= recMs;
}

/**
 * Filters an entity array by removing any record suppressed by the category's tombstones.
 */
export function filterRecordsByTombstones<T extends { id?: string }>(
  records: T[] | undefined,
  tombstones?: Record<string, string>
): T[] {
  if (!Array.isArray(records)) return [];
  if (!tombstones || Object.keys(tombstones).length === 0) return records;
  return records.filter((rec) => !isRecordTombstoned(rec, tombstones));
}

/**
 * Filters a string list (e.g., collectionCentres) removing any explicitly tombstoned entries.
 */
export function filterStringListByTombstones(
  items: string[] | undefined,
  tombstones?: Record<string, string>
): string[] {
  if (!Array.isArray(items)) return [];
  if (!tombstones || Object.keys(tombstones).length === 0) return items;
  return items.filter((item) => {
    const key = String(item || '').trim();
    return key.length > 0 && !tombstones[key];
  });
}

/**
 * Filters financialSessionArchives by removing tombstoned sessions/archives
 * and suppressing tombstoned patients/reports inside surviving archives.
 */
export function filterSessionArchivesByTombstones<
  T extends Record<string, { sessionId: string; updatedAt: string; patients: any[]; reports: any[] }>
>(archives: T | undefined, tombstones?: WorkspaceTombstones): T {
  const result = {} as Record<string, { sessionId: string; updatedAt: string; patients: any[]; reports: any[] }>;
  if (!archives || typeof archives !== 'object') return result as T;
  const sessionTombs = tombstones?.sessions || {};
  const archiveTombs = tombstones?.sessionArchives || {};

  for (const [sid, arch] of Object.entries(archives)) {
    if (!arch) continue;
    const tombMs = Math.max(
      parseIsoTimestampMs(archiveTombs[sid]),
      parseIsoTimestampMs(sessionTombs[sid])
    );
    const archMs = parseIsoTimestampMs(arch.updatedAt);
    if (tombMs > 0 && tombMs >= archMs) {
      continue;
    }
    result[sid] = {
      ...arch,
      patients: filterRecordsByTombstones(arch.patients, tombstones?.patients),
      reports: filterRecordsByTombstones(arch.reports, tombstones?.reports),
    };
  }
  return result as T;
}

/**
 * Resolves a stable, deterministic operator ID across devices even when a legacy operator
 * entry only carries email or accountId.
 */
export function resolveStableOperatorId(op: any): string {
  if (!op || typeof op !== 'object') return '';
  const directId = String(op.id || op.userId || '').trim();
  if (directId) return directId;
  const email = String(op.email || '').trim().toLowerCase();
  if (email) return `op-email:${email}`;
  const accountId = String(op.accountId || '').trim();
  if (accountId) return `op-acc:${accountId}`;
  const mobile = String(op.mobile || '').replace(/\D/g, '');
  if (mobile) return `op-mob:${mobile}`;
  return '';
}

export function extractOperatorExplicitUpdateMs(op: any): number {
  if (!op || typeof op !== 'object') return 0;
  return (
    parseIsoTimestampMs(op.roleUpdatedAt) ||
    parseIsoTimestampMs(op.clientUpdatedAt) ||
    parseIsoTimestampMs(op.updatedAt) ||
    0
  );
}

export function extractOperatorEffectiveMs(op: any): number {
  return extractOperatorExplicitUpdateMs(op) || parseIsoTimestampMs(op?.createdAt) || 0;
}

/**
 * Filters operators against deletion tombstones while strictly preserving the primary account
 * owner and ensuring at least one active Administrator remains if any Administrator existed.
 */
export function filterOperatorsByTombstones<T extends Record<string, any>>(
  operators: T[] | undefined,
  tombstones?: Record<string, string>,
  ownerUserId?: string
): T[] {
  if (!Array.isArray(operators)) return [];
  const normalizedOwner = String(ownerUserId || '').trim();
  const normalizedList = operators
    .filter((op) => op && typeof op === 'object')
    .map((op) => {
      const stableId = resolveStableOperatorId(op);
      return stableId && !op.id ? ({ ...op, id: stableId } as T) : op;
    });

  if (!tombstones || Object.keys(tombstones).length === 0) {
    return normalizedList;
  }

  const filtered = normalizedList.filter((op) => {
    const id = resolveStableOperatorId(op);
    if (!id) return false;
    // Never allow a tombstone to delete the primary account owner
    if (normalizedOwner && id === normalizedOwner) return true;
    const tombIso = tombstones[id];
    if (!tombIso) return true;
    const tombMs = parseIsoTimestampMs(tombIso);
    if (tombMs <= 0) return true;
    const recMs = extractOperatorEffectiveMs(op);
    return tombMs < recMs;
  });

  // Never leave the workspace without an active Administrator if one existed before filtering
  const hadAdmin = normalizedList.some((op) => String(op.role || '') === 'Administrator' && op.active !== false);
  const hasSurvivingAdmin = filtered.some((op) => String(op.role || '') === 'Administrator' && op.active !== false);
  if (hadAdmin && !hasSurvivingAdmin) {
    const primaryAdmin =
      normalizedList.find((op) => normalizedOwner && resolveStableOperatorId(op) === normalizedOwner) ||
      normalizedList.find((op) => String(op.role || '') === 'Administrator');
    if (primaryAdmin) {
      return [
        {
          ...primaryAdmin,
          role: 'Administrator',
          active: true,
          status: 'active',
        },
        ...filtered,
      ];
    }
  }

  return filtered;
}

/**
 * Applies the existing WorkspaceTombstones map consistently across every workspace category:
 * patients, doctors, tests, reports, collectionCentres, financialSessions, financialSessionArchives, and operators.
 */
export function filterWorkspaceSnapshotByTombstones<T extends MergeableWorkspaceSnapshot>(
  snapshot: T,
  tombstones?: WorkspaceTombstones
): T {
  const effectiveTombstones = tombstones || snapshot.tombstones;
  if (!effectiveTombstones || Object.keys(effectiveTombstones).length === 0) {
    return snapshot;
  }
  return {
    ...snapshot,
    ...(Array.isArray(snapshot.patients)
      ? { patients: filterRecordsByTombstones(snapshot.patients, effectiveTombstones.patients) }
      : {}),
    ...(Array.isArray(snapshot.doctors)
      ? { doctors: filterRecordsByTombstones(snapshot.doctors, effectiveTombstones.doctors) }
      : {}),
    ...(Array.isArray(snapshot.tests)
      ? { tests: filterRecordsByTombstones(snapshot.tests, effectiveTombstones.tests) }
      : {}),
    ...(Array.isArray(snapshot.reports)
      ? { reports: filterRecordsByTombstones(snapshot.reports, effectiveTombstones.reports) }
      : {}),
    ...(Array.isArray(snapshot.collectionCentres)
      ? { collectionCentres: filterStringListByTombstones(snapshot.collectionCentres, effectiveTombstones.collectionCentres) }
      : {}),
    ...(Array.isArray(snapshot.financialSessions)
      ? { financialSessions: filterRecordsByTombstones(snapshot.financialSessions, effectiveTombstones.sessions) }
      : {}),
    ...(snapshot.financialSessionArchives && typeof snapshot.financialSessionArchives === 'object'
      ? {
          financialSessionArchives: filterSessionArchivesByTombstones(
            snapshot.financialSessionArchives,
            effectiveTombstones
          ),
        }
      : {}),
    ...(Array.isArray(snapshot.operators)
      ? {
          operators: filterOperatorsByTombstones(
            snapshot.operators,
            effectiveTombstones.operators,
            snapshot.ownerUserId
          ),
        }
      : {}),
  };
}

/**
 * Deterministically identifies all reports belonging to a patient without ever matching
 * an unrelated patient who happens to share the same name.
 */
export function findPatientAssociatedReports<T extends Record<string, any>>(
  target: { id: string; regNo?: string; name?: string },
  reports: T[],
  options?: { allowNameFallback?: boolean; rawLookupId?: string }
): T[] {
  const targetId = String(target.id || '').trim();
  const rawLookupId = String(options?.rawLookupId || '').trim();
  const targetRegNorm = String(target.regNo || '').trim().toLowerCase();
  const targetNameNorm = String(target.name || '').trim().toLowerCase();
  const allowNameFallback = options?.allowNameFallback !== false;

  return (Array.isArray(reports) ? reports : []).filter((r) => {
    if (!r) return false;
    const repPatId = String(r.patientId || '').trim();
    const repRegNorm = String(r.patientRegNo || '').trim().toLowerCase();
    const repNameNorm = String(r.patientName || '').trim().toLowerCase();

    const isSameId = Boolean(
      repPatId && ((targetId && repPatId === targetId) || (rawLookupId && repPatId === rawLookupId))
    );
    const hasDifferentId = Boolean(
      repPatId && targetId && repPatId !== targetId && (!rawLookupId || repPatId !== rawLookupId)
    );
    const isSameReg = Boolean(targetRegNorm && repRegNorm && repRegNorm === targetRegNorm);
    const hasDifferentReg = Boolean(targetRegNorm && repRegNorm && repRegNorm !== targetRegNorm);
    const isSameName = Boolean(
      allowNameFallback &&
        !hasDifferentId &&
        !hasDifferentReg &&
        targetNameNorm &&
        repNameNorm &&
        repNameNorm === targetNameNorm
    );

    return isSameId || isSameReg || isSameName;
  });
}

/**
 * Pure patient deletion cascade: removes the target patient and EVERY associated report
 * (including Verified reports), records monotonic tombstones for the patient and all
 * associated reports, and leaves all unrelated patients and reports completely untouched.
 */
export function computePatientDeletionUpdate<
  P extends { id: string; regNo?: string; name?: string },
  R extends { id: string; patientId?: string; patientRegNo?: string; patientName?: string }
>(params: {
  lookupId: string;
  patients: P[];
  reports: R[];
  existingTombstones?: WorkspaceTombstones;
}): {
  targetId: string;
  targetRegNo: string;
  targetName: string;
  updatedPatients: P[];
  updatedReports: R[];
  removedReports: R[];
  nextTombstones: WorkspaceTombstones;
} {
  const { lookupId, patients, reports, existingTombstones } = params;
  const targetPatient = patients.find((pt) => pt.id === lookupId || pt.regNo === lookupId);
  const targetId = targetPatient ? targetPatient.id : lookupId;
  const targetRegNo = targetPatient?.regNo || (targetPatient ? '' : lookupId);
  const targetName = targetPatient?.name ? targetPatient.name.toLowerCase().trim() : '';

  const updatedPatients = patients.filter(
    (pt) => pt.id !== targetId && (!targetRegNo || pt.regNo !== targetRegNo)
  );

  const removedReports = findPatientAssociatedReports(
    { id: targetId, regNo: targetRegNo, name: targetName },
    reports,
    { allowNameFallback: true, rawLookupId: lookupId }
  );
  const removedReportIdSet = new Set(removedReports.map((r) => r.id));
  const updatedReports = reports.filter((r) => !removedReportIdSet.has(r.id));

  const patientDeletedAt = createTombstoneTimestamp(targetPatient);
  const reportTombPatch: Record<string, string> = {};
  for (const rep of removedReports) {
    if (rep?.id) {
      reportTombPatch[rep.id] = createTombstoneTimestamp(rep);
    }
  }

  const nextTombstones = mergeTombstones(existingTombstones, {
    patients: { [targetId]: patientDeletedAt },
    ...(Object.keys(reportTombPatch).length > 0 ? { reports: reportTombPatch } : {}),
  });

  return {
    targetId,
    targetRegNo,
    targetName,
    updatedPatients,
    updatedReports,
    removedReports,
    nextTombstones,
  };
}

/**
 * Pure manual cloud restore filter: merges tombstones and billing amendments first,
 * then filters EVERY entity category (patients, doctors, tests, reports, collectionCentres,
 * sessions, and financialSessionArchives including archived inner records) against
 * mergedTombstones before React state or persistence is updated.
 */
export function filterCloudRestorePayloadByTombstones<
  P extends { id: string },
  D extends { id: string },
  T extends { id: string },
  R extends { id: string; userId?: string },
  S extends { id: string },
  A extends { sessionId: string; updatedAt: string; patients: any[]; reports: any[] }
>(
  payload: {
    patients?: P[];
    doctors?: D[];
    tests?: T[];
    reports?: R[];
    sessions?: S[];
    financialSessionArchives?: Record<string, A>;
    collectionCentres?: string[];
    tombstones?: WorkspaceTombstones;
    reportBillingAmendments?: Record<string, ReportBillingAmendment>;
  },
  existingTombstones?: WorkspaceTombstones,
  existingAmendments?: Record<string, ReportBillingAmendment>
): {
  mergedTombstones: WorkspaceTombstones;
  mergedAmendments: Record<string, ReportBillingAmendment>;
  patients: P[];
  doctors: D[];
  tests: T[];
  reports: R[];
  sessions: S[];
  financialSessionArchives: Record<string, A>;
  collectionCentres?: string[];
} {
  const mergedTombstones = mergeTombstones(existingTombstones, payload.tombstones);
  const mergedAmendments = mergeReportBillingAmendments(
    existingAmendments,
    payload.reportBillingAmendments
  );

  const patients = filterRecordsByTombstones(payload.patients, mergedTombstones.patients);
  const doctors = filterRecordsByTombstones(payload.doctors, mergedTombstones.doctors);
  const tests = filterRecordsByTombstones(payload.tests, mergedTombstones.tests);
  const reports = filterRecordsByTombstones(payload.reports, mergedTombstones.reports).map((r) =>
    applyBillingAmendmentToReport(r as any, mergedAmendments) as R
  );
  const sessions = filterRecordsByTombstones(payload.sessions, mergedTombstones.sessions);
  const financialSessionArchives = filterSessionArchivesByTombstones(
    payload.financialSessionArchives,
    mergedTombstones
  );
  const collectionCentres = Array.isArray(payload.collectionCentres)
    ? filterStringListByTombstones(payload.collectionCentres, mergedTombstones.collectionCentres)
    : undefined;

  return {
    mergedTombstones,
    mergedAmendments,
    patients,
    doctors,
    tests,
    reports,
    sessions,
    financialSessionArchives,
    collectionCentres,
  };
}

/**
 * Extracts a ReportBillingAmendment from a report record.
 */
export function extractBillingAmendmentFromReport(report: any): ReportBillingAmendment | null {
  if (!report || typeof report !== 'object' || !report.id) return null;
  const totalAmount = Math.max(0, Number(report.totalAmount) || 0);
  const discount = Math.max(0, Number(report.discount) || 0);
  const paidAmount = Math.max(0, Number(report.paidAmount) || 0);
  const dueAmount =
    report.dueAmount !== undefined
      ? Math.max(0, Number(report.dueAmount) || 0)
      : Math.max(0, totalAmount - discount - paidAmount);
  return {
    reportId: String(report.id),
    totalAmount,
    discount,
    paidAmount,
    dueAmount,
    paymentMode: String(report.paymentMode || 'Cash'),
    billNo: report.billNo ? String(report.billNo) : undefined,
    updatedAt: String(report.billingUpdatedAt || report.updatedAt || new Date().toISOString()),
    version: Math.max(1, Number(report.billingVersion || report.version || 1)),
  };
}

/**
 * Merges two reportBillingAmendments maps keeping the newest version/timestamp per reportId.
 */
export function mergeReportBillingAmendments(
  a?: Record<string, ReportBillingAmendment>,
  b?: Record<string, ReportBillingAmendment>
): Record<string, ReportBillingAmendment> {
  const out: Record<string, ReportBillingAmendment> = {};
  const mapA = a && typeof a === 'object' ? a : {};
  const mapB = b && typeof b === 'object' ? b : {};
  const ids = new Set([...Object.keys(mapA), ...Object.keys(mapB)]);

  for (const id of ids) {
    const amA = mapA[id];
    const amB = mapB[id];
    if (!amA) {
      if (amB) out[id] = amB;
      continue;
    }
    if (!amB) {
      out[id] = amA;
      continue;
    }
    const tsA = parseIsoTimestampMs(amA.updatedAt);
    const tsB = parseIsoTimestampMs(amB.updatedAt);
    const verA = Number(amA.version || 1);
    const verB = Number(amB.version || 1);
    if (verB > verA || (verB === verA && tsB >= tsA)) {
      out[id] = amB;
    } else {
      out[id] = amA;
    }
  }
  return out;
}

/**
 * Overlays newer post-verification billing settlement fields onto a Verified report
 * WITHOUT ever mutating clinical fields (tests, results, status, verifiedBy, verifiedAt).
 */
export function applyBillingAmendmentToReport<T extends Record<string, any>>(
  report: T,
  amendments?: Record<string, ReportBillingAmendment>
): T {
  if (!report || !report.id || !amendments) return report;
  const amendment = amendments[String(report.id)];
  if (!amendment) return report;

  const reportBillingMs = parseIsoTimestampMs(report.billingUpdatedAt || report.updatedAt);
  const amendmentMs = parseIsoTimestampMs(amendment.updatedAt);
  const reportBillingVer = Number(report.billingVersion || 0);
  const amendmentVer = Number(amendment.version || 1);

  const shouldApply =
    amendmentVer > reportBillingVer ||
    amendmentMs > reportBillingMs ||
    (report.status === 'Verified' &&
      (Number(report.paidAmount || 0) !== Number(amendment.paidAmount || 0) ||
        Number(report.dueAmount || 0) !== Number(amendment.dueAmount || 0) ||
        Number(report.discount || 0) !== Number(amendment.discount || 0) ||
        String(report.paymentMode || 'Cash') !== String(amendment.paymentMode || 'Cash')) &&
      amendmentMs >= reportBillingMs);

  if (!shouldApply) return report;

  return {
    ...report,
    discount: amendment.discount,
    paidAmount: amendment.paidAmount,
    dueAmount: amendment.dueAmount,
    paymentMode: amendment.paymentMode,
    ...(amendment.billNo !== undefined ? { billNo: amendment.billNo } : {}),
    billingUpdatedAt: amendment.updatedAt,
    billingVersion: amendment.version,
  };
}

/**
 * Merges a Verified report from two sources: clinical fields come from the locked Verified
 * source, while billing settlement fields (paidAmount, dueAmount, discount, paymentMode, billNo)
 * take the newest settlement update.
 */
export function mergeVerifiedReportPair(verifiedCanonical: any, otherRecord: any, amendments?: Record<string, ReportBillingAmendment>): any {
  const verMs = parseIsoTimestampMs(verifiedCanonical.billingUpdatedAt || verifiedCanonical.updatedAt);
  const othMs = parseIsoTimestampMs(otherRecord?.billingUpdatedAt || otherRecord?.updatedAt);
  const verBillVer = Number(verifiedCanonical.billingVersion || 0);
  const othBillVer = Number(otherRecord?.billingVersion || 0);

  let merged = { ...verifiedCanonical };
  if (
    otherRecord &&
    (othBillVer > verBillVer ||
      (othBillVer === verBillVer && othMs > verMs) ||
      (Number(otherRecord.paidAmount || 0) > Number(verifiedCanonical.paidAmount || 0) && othMs >= verMs))
  ) {
    merged = {
      ...merged,
      discount: otherRecord.discount ?? merged.discount,
      paidAmount: otherRecord.paidAmount ?? merged.paidAmount,
      dueAmount: otherRecord.dueAmount ?? merged.dueAmount,
      paymentMode: otherRecord.paymentMode ?? merged.paymentMode,
      billNo: otherRecord.billNo ?? merged.billNo,
      billingUpdatedAt: otherRecord.billingUpdatedAt || otherRecord.updatedAt || merged.updatedAt,
      billingVersion: Math.max(verBillVer, othBillVer, 1),
    };
  }
  return applyBillingAmendmentToReport(merged, amendments);
}

function stableRecordFingerprint(record: any): string {
  if (!record || typeof record !== 'object') return String(record ?? '');
  const ignored = new Set(['updatedAt', 'createdAt', 'clientUpdatedAt', 'version', 'uid', 'userId']);
  const walk = (v: any): any => {
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') {
      const out: Record<string, any> = {};
      for (const k of Object.keys(v).sort()) {
        if (!ignored.has(k) && v[k] !== undefined) out[k] = walk(v[k]);
      }
      return out;
    }
    return v;
  };
  return JSON.stringify(walk(record));
}

/**
 * 3-way collection merge with tombstone awareness & terminal lock preservation.
 * Guarantees offline creations & edits on Device A are NEVER wiped when Device B
 * bumped server version concurrently.
 */
export function mergeCollectionThreeWay<T extends { id: string }>(params: {
  category: 'patients' | 'doctors' | 'tests' | 'reports' | 'sessions';
  baseRecords?: T[];
  localRecords: T[];
  serverRecords: T[];
  tombstones?: Record<string, string>;
  billingAmendments?: Record<string, ReportBillingAmendment>;
}): T[] {
  const { category, baseRecords = [], localRecords, serverRecords, tombstones = {}, billingAmendments } = params;

  const baseMap = new Map<string, T>();
  for (const b of baseRecords) if (b?.id) baseMap.set(b.id, b);

  const localMap = new Map<string, T>();
  for (const l of localRecords) if (l?.id) localMap.set(l.id, l);

  const serverMap = new Map<string, T>();
  for (const s of serverRecords) if (s?.id) serverMap.set(s.id, s);

  const allIds = new Set<string>([...serverMap.keys(), ...localMap.keys()]);
  const result: T[] = [];

  for (const id of allIds) {
    const sRec = serverMap.get(id);
    const lRec = localMap.get(id);
    const bRec = baseMap.get(id);
    const tombTs = parseIsoTimestampMs(tombstones[id]);

    // Terminal lock check: protects non-deleted Verified reports & CLOSED sessions from implicit omission
    const isTerminalLocked =
      (category === 'reports' && ((sRec as any)?.status === 'Verified' || (lRec as any)?.status === 'Verified')) ||
      (category === 'sessions' &&
        (String((sRec as any)?.status || '').toUpperCase() === 'CLOSED' ||
          String((lRec as any)?.status || '').toUpperCase() === 'CLOSED'));

    // Explicit deletion tombstones ALWAYS suppress stale records across all categories
    // (including Verified reports deleted via deletePatient() or Super Admin DELETE)
    if (tombTs > 0) {
      const latestRecordMs = Math.max(extractRecordUpdatedMs(sRec), extractRecordUpdatedMs(lRec));
      if (tombTs >= latestRecordMs) {
        // Tombstone wins — record stays deleted and will NOT resurrect
        continue;
      }
    }

    if (sRec && !lRec) {
      // Existed on server, absent locally: if it was in base, local deleted it; otherwise server added it concurrently!
      if (bRec && !isTerminalLocked) {
        // Local deleted this record (even if tombstone wasn't passed explicitly)
        continue;
      }
      result.push(category === 'reports' ? applyBillingAmendmentToReport(sRec as any, billingAmendments) : sRec);
      continue;
    }

    if (lRec && !sRec) {
      // Exists locally, absent on server: if it was in base, server deleted it; otherwise local created it offline!
      if (bRec && !isTerminalLocked) {
        continue;
      }
      result.push(category === 'reports' ? applyBillingAmendmentToReport(lRec as any, billingAmendments) : lRec);
      continue;
    }

    if (sRec && lRec) {
      if (category === 'reports') {
        const sVerified = (sRec as any).status === 'Verified';
        const lVerified = (lRec as any).status === 'Verified';
        if (sVerified || lVerified) {
          const canonical = sVerified ? sRec : lRec;
          const other = sVerified ? lRec : sRec;
          result.push(mergeVerifiedReportPair(canonical, other, billingAmendments));
          continue;
        }
      }

      if (category === 'sessions') {
        const sClosed = String((sRec as any).status || '').toUpperCase() === 'CLOSED';
        const lClosed = String((lRec as any).status || '').toUpperCase() === 'CLOSED';
        if (sClosed) {
          result.push(sRec);
          continue;
        }
        if (lClosed) {
          result.push(lRec);
          continue;
        }
      }

      const lFp = stableRecordFingerprint(lRec);
      const sFp = stableRecordFingerprint(sRec);
      if (lFp === sFp) {
        result.push(sRec);
        continue;
      }

      const bFp = bRec ? stableRecordFingerprint(bRec) : null;
      const localEdited = bFp !== null ? lFp !== bFp : true;
      const serverEdited = bFp !== null ? sFp !== bFp : true;

      if (localEdited && !serverEdited) {
        result.push(lRec);
      } else if (serverEdited && !localEdited) {
        result.push(sRec);
      } else {
        // Both modified (or no base): prefer strictly newer version/timestamp, favoring local offline edits when newer
        const lVer = Number((lRec as any).version || 1);
        const sVer = Number((sRec as any).version || 1);
        const lMs = extractRecordUpdatedMs(lRec);
        const sMs = extractRecordUpdatedMs(sRec);
        if (lMs > sMs || (lMs === sMs && lVer > sVer)) {
          result.push(lRec);
        } else {
          result.push(sRec);
        }
      }
    }
  }

  return result;
}

/**
 * Merges string lists (such as collectionCentres) with tombstone support.
 */
export function mergeStringListThreeWay(
  baseList: string[] = [],
  localList: string[] = [],
  serverList: string[] = [],
  tombstones: Record<string, string> = {}
): string[] {
  const baseSet = new Set(baseList.map((s) => s.trim()).filter(Boolean));
  const localSet = new Set(localList.map((s) => s.trim()).filter(Boolean));
  const serverSet = new Set(serverList.map((s) => s.trim()).filter(Boolean));
  const merged = new Set<string>();

  for (const item of new Set([...serverSet, ...localSet])) {
    if (tombstones[item]) continue;
    if (serverSet.has(item) && !localSet.has(item) && baseSet.has(item)) continue;
    if (localSet.has(item) && !serverSet.has(item) && baseSet.has(item)) continue;
    merged.add(item);
  }

  return Array.from(merged);
}

/**
 * Complete 3-way workspace merge used on HTTP 409 conflicts and multi-device reconciliation.
 */
export function mergeWorkspaceThreeWay(
  base: MergeableWorkspaceSnapshot | null | undefined,
  local: MergeableWorkspaceSnapshot,
  server: MergeableWorkspaceSnapshot
): MergeableWorkspaceSnapshot {
  const mergedTombstones = mergeTombstones(server.tombstones, local.tombstones);
  const mergedAmendments = mergeReportBillingAmendments(
    server.reportBillingAmendments,
    local.reportBillingAmendments
  );

  // Also synthesize billing amendments for any Verified reports whose payment fields changed locally
  for (const rep of local.reports || []) {
    if (rep?.status === 'Verified' && rep?.id) {
      const sRep = (server.reports || []).find((r: any) => r?.id === rep.id);
      if (
        sRep &&
        (Number(rep.paidAmount || 0) !== Number(sRep.paidAmount || 0) ||
          Number(rep.dueAmount || 0) !== Number(sRep.dueAmount || 0) ||
          Number(rep.discount || 0) !== Number(sRep.discount || 0) ||
          String(rep.paymentMode || 'Cash') !== String(sRep.paymentMode || 'Cash'))
      ) {
        const localMs = parseIsoTimestampMs(rep.billingUpdatedAt || rep.updatedAt);
        const srvMs = parseIsoTimestampMs(sRep.billingUpdatedAt || sRep.updatedAt);
        if (localMs >= srvMs) {
          const am = extractBillingAmendmentFromReport(rep);
          if (am) {
            mergedAmendments[rep.id] = mergeReportBillingAmendments(mergedAmendments, { [rep.id]: am })[rep.id];
          }
        }
      }
    }
  }

  const patients = mergeCollectionThreeWay({
    category: 'patients',
    baseRecords: base?.patients,
    localRecords: Array.isArray(local.patients) ? local.patients : [],
    serverRecords: Array.isArray(server.patients) ? server.patients : [],
    tombstones: mergedTombstones.patients,
  });

  const doctors = mergeCollectionThreeWay({
    category: 'doctors',
    baseRecords: base?.doctors,
    localRecords: Array.isArray(local.doctors) ? local.doctors : [],
    serverRecords: Array.isArray(server.doctors) ? server.doctors : [],
    tombstones: mergedTombstones.doctors,
  });

  const tests = mergeCollectionThreeWay({
    category: 'tests',
    baseRecords: base?.tests,
    localRecords: Array.isArray(local.tests) ? local.tests : [],
    serverRecords: Array.isArray(server.tests) ? server.tests : [],
    tombstones: mergedTombstones.tests,
  });

  const reports = mergeCollectionThreeWay({
    category: 'reports',
    baseRecords: base?.reports,
    localRecords: Array.isArray(local.reports) ? local.reports : [],
    serverRecords: Array.isArray(server.reports) ? server.reports : [],
    tombstones: mergedTombstones.reports,
    billingAmendments: mergedAmendments,
  });

  const financialSessions = mergeCollectionThreeWay({
    category: 'sessions',
    baseRecords: base?.financialSessions,
    localRecords: Array.isArray(local.financialSessions) ? local.financialSessions : [],
    serverRecords: Array.isArray(server.financialSessions) ? server.financialSessions : [],
    tombstones: mergedTombstones.sessions,
  });

  const collectionCentres = mergeStringListThreeWay(
    base?.collectionCentres,
    local.collectionCentres,
    server.collectionCentres,
    mergedTombstones.collectionCentres
  );

  // Merge financialSessionArchives respecting tombstones
  const mergedArchives: Record<string, { sessionId: string; updatedAt: string; patients: any[]; reports: any[] }> = {};
  const archiveIds = new Set<string>([
    ...Object.keys(server.financialSessionArchives || {}),
    ...Object.keys(local.financialSessionArchives || {}),
  ]);
  for (const sid of archiveIds) {
    if (mergedTombstones.sessionArchives?.[sid] || mergedTombstones.sessions?.[sid]) {
      continue;
    }
    const sArch = server.financialSessionArchives?.[sid];
    const lArch = local.financialSessionArchives?.[sid];
    if (sArch && !lArch) {
      mergedArchives[sid] = sArch;
    } else if (lArch && !sArch) {
      mergedArchives[sid] = lArch;
    } else if (sArch && lArch) {
      mergedArchives[sid] = {
        sessionId: sid,
        updatedAt:
          parseIsoTimestampMs(lArch.updatedAt) >= parseIsoTimestampMs(sArch.updatedAt)
            ? lArch.updatedAt
            : sArch.updatedAt,
        patients: mergeCollectionThreeWay({
          category: 'patients',
          localRecords: Array.isArray(lArch.patients) ? lArch.patients : [],
          serverRecords: Array.isArray(sArch.patients) ? sArch.patients : [],
          tombstones: mergedTombstones.patients,
        }),
        reports: mergeCollectionThreeWay({
          category: 'reports',
          localRecords: Array.isArray(lArch.reports) ? lArch.reports : [],
          serverRecords: Array.isArray(sArch.reports) ? sArch.reports : [],
          tombstones: mergedTombstones.reports,
          billingAmendments: mergedAmendments,
        }),
      };
    }
  }

  // Merge settings without letting an uninitialized/placeholder local setting clobber real cloud branding
  const sSettings = server.settings && typeof server.settings === 'object' ? server.settings : {};
  const lSettings = local.settings && typeof local.settings === 'object' ? local.settings : {};
  const baseSettings = base?.settings && typeof base.settings === 'object' ? base.settings : {};
  const localSettingsChanged = JSON.stringify(lSettings) !== JSON.stringify(baseSettings);
  const serverSettingsChanged = JSON.stringify(sSettings) !== JSON.stringify(baseSettings);

  let mergedSettings: Record<string, any>;
  if (localSettingsChanged && !serverSettingsChanged) {
    mergedSettings = { ...sSettings, ...lSettings };
  } else if (serverSettingsChanged && !localSettingsChanged) {
    mergedSettings = { ...lSettings, ...sSettings };
  } else {
    const localMs = parseIsoTimestampMs(local.updatedAt);
    const serverMs = parseIsoTimestampMs(server.updatedAt);
    mergedSettings = localMs > serverMs ? { ...sSettings, ...lSettings } : { ...lSettings, ...sSettings };
  }

  // Never overwrite a real letterhead/logo with an empty string or placeholder when server has one and local didn't customize
  if (
    (!mergedSettings.letterheadUrl || mergedSettings.letterheadUrl === '__INDEXED_DB__') &&
    sSettings.letterheadUrl &&
    sSettings.letterheadUrl !== '__INDEXED_DB__' &&
    !localSettingsChanged
  ) {
    mergedSettings.letterheadUrl = sSettings.letterheadUrl;
  }

  const effectiveOwnerUserId =
    String(server.ownerUserId || local.ownerUserId || base?.ownerUserId || '').trim() || undefined;

  const operatorsAndRoleMerged = mergeOperatorsAndRoleThreeWay({
    baseUserRole: base?.userRole,
    baseUserRoleUpdatedAt: base?.userRoleUpdatedAt,
    localUserRole: local.userRole,
    localUserRoleUpdatedAt: local.userRoleUpdatedAt,
    serverUserRole: server.userRole,
    serverUserRoleUpdatedAt: server.userRoleUpdatedAt,
    baseOperators: base?.operators,
    localOperators: local.operators,
    serverOperators: server.operators,
    operatorTombstones: mergedTombstones.operators,
    ownerUserId: effectiveOwnerUserId,
    existingConflicts: [
      ...(Array.isArray(server.roleAndOperatorConflicts) ? server.roleAndOperatorConflicts : []),
      ...(Array.isArray(local.roleAndOperatorConflicts) ? local.roleAndOperatorConflicts : []),
    ],
  });

  return {
    patients,
    doctors,
    tests,
    reports,
    collectionCentres,
    language: local.language || server.language || 'en',
    userRole: operatorsAndRoleMerged.userRole,
    userRoleUpdatedAt: operatorsAndRoleMerged.userRoleUpdatedAt,
    ...(operatorsAndRoleMerged.operators.length > 0 ||
    Array.isArray(local.operators) ||
    Array.isArray(server.operators)
      ? { operators: operatorsAndRoleMerged.operators }
      : {}),
    ...(operatorsAndRoleMerged.roleAndOperatorConflicts.length > 0
      ? { roleAndOperatorConflicts: operatorsAndRoleMerged.roleAndOperatorConflicts }
      : {}),
    ...(effectiveOwnerUserId ? { ownerUserId: effectiveOwnerUserId } : {}),
    settings: mergedSettings,
    financialSessions,
    financialSessionArchives: mergedArchives,
    tombstones: mergedTombstones,
    reportBillingAmendments: mergedAmendments,
    version: Math.max(Number(server.version || 1), Number(local.version || 1)),
    updatedAt: new Date().toISOString(),
  };
}

function stableOperatorSecurityFingerprint(op: any): string {
  if (!op || typeof op !== 'object') return '';
  return JSON.stringify({
    role: String(op.role || 'Administrator'),
    active: op.active !== false && op.status !== 'blocked',
    permissions: op.permissions && typeof op.permissions === 'object' ? stableRecordFingerprint(op.permissions) : null,
  });
}

function stableOperatorProfileFingerprint(op: any): string {
  if (!op || typeof op !== 'object') return '';
  return JSON.stringify({
    name: String(op.name || ''),
    email: String(op.email || '').toLowerCase(),
    mobile: String(op.mobile || ''),
    labName: String(op.labName || ''),
    address: String(op.address || ''),
    emailVerified: Boolean(op.emailVerified),
    firebaseUid: String(op.firebaseUid || ''),
    profileCompleted: Boolean(op.profileCompleted),
  });
}

function mergePermissionsThreeWay(
  basePerms: Record<string, boolean> | string[] | undefined,
  localPerms: Record<string, boolean> | string[] | undefined,
  serverPerms: Record<string, boolean> | string[] | undefined,
  preferLocalOnTie: boolean
): {
  merged: Record<string, boolean> | string[] | undefined;
  hasAmbiguousConflict: boolean;
} {
  if (!localPerms && !serverPerms) {
    return { merged: undefined, hasAmbiguousConflict: false };
  }

  // Handle string[] permission lists (union of additions minus explicit removals relative to base)
  if (Array.isArray(localPerms) || Array.isArray(serverPerms) || Array.isArray(basePerms)) {
    const bSet = new Set(Array.isArray(basePerms) ? basePerms.map(String) : []);
    const lArr = Array.isArray(localPerms) ? localPerms.map(String) : null;
    const sArr = Array.isArray(serverPerms) ? serverPerms.map(String) : null;
    if (lArr && !sArr) return { merged: Array.from(new Set(lArr)), hasAmbiguousConflict: false };
    if (sArr && !lArr) return { merged: Array.from(new Set(sArr)), hasAmbiguousConflict: false };
    const lSet = new Set(lArr || []);
    const sSet = new Set(sArr || []);
    const allPerms = new Set([...bSet, ...lSet, ...sSet]);
    const mergedList: string[] = [];
    for (const p of allPerms) {
      const inB = bSet.has(p);
      const inL = lSet.has(p);
      const inS = sSet.has(p);
      if (inL && inS) {
        mergedList.push(p);
      } else if (!inB && (inL || inS)) {
        // Added on at least one device
        mergedList.push(p);
      } else if (inB && (inL || inS)) {
        // Removed on one device; if base existed and only one removed it, honour the removal unless unchanged on the other
        // If one side added other permissions while keeping p, keep union so permissions from both devices are preserved
        mergedList.push(p);
      }
    }
    return { merged: mergedList, hasAmbiguousConflict: false };
  }

  const b = basePerms && typeof basePerms === 'object' ? basePerms : {};
  const l = localPerms && typeof localPerms === 'object' ? localPerms : {};
  const s = serverPerms && typeof serverPerms === 'object' ? serverPerms : {};
  const keys = new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(s)]);
  if (keys.size === 0) {
    return { merged: undefined, hasAmbiguousConflict: false };
  }

  const out: Record<string, boolean> = {};
  let hasAmbiguousConflict = false;

  for (const k of keys) {
    const hasL = Object.prototype.hasOwnProperty.call(l, k);
    const hasS = Object.prototype.hasOwnProperty.call(s, k);
    const hasB = Object.prototype.hasOwnProperty.call(b, k);

    if (hasL && !hasS) {
      out[k] = Boolean(l[k]);
    } else if (hasS && !hasL) {
      out[k] = Boolean(s[k]);
    } else if (hasL && hasS) {
      const lv = Boolean(l[k]);
      const sv = Boolean(s[k]);
      if (lv === sv) {
        out[k] = lv;
      } else if (hasB) {
        const bv = Boolean(b[k]);
        const lChanged = lv !== bv;
        const sChanged = sv !== bv;
        if (lChanged && !sChanged) {
          out[k] = lv;
        } else if (sChanged && !lChanged) {
          out[k] = sv;
        } else {
          hasAmbiguousConflict = true;
          out[k] = preferLocalOnTie ? lv : sv;
        }
      } else {
        hasAmbiguousConflict = true;
        // Preserve granted permission when one side grants and timestamps are ambiguous
        out[k] = lv || sv;
      }
    }
  }

  return { merged: out, hasAmbiguousConflict };
}

/**
 * Deterministic 3-way per-record conflict resolution for `userRole` and `operators` (Fix 3).
 *
 * Guarantees:
 * - Uses stable operator record IDs, explicit `updatedAt`/`roleUpdatedAt` timestamps, and `tombstones.operators`.
 * - Preserves orthogonal role, permission, and profile edits from both devices.
 * - Prevents stale snapshots (missing `updatedAt` or older timestamp, or single-user `[currentUser]` array)
 *   from silently overwriting newer changes or wiping existing operators added on another device.
 * - Preserves Administrator permissions for the primary account owner and ensures at least one active
 *   Administrator always remains.
 * - When two devices make concurrent incompatible changes to the same operator's role/permissions or
 *   workspace `userRole` and safe automatic merging is impossible, retains BOTH versions in
 *   `operator.conflictingVersions` and `roleAndOperatorConflicts` for controlled reconciliation.
 */
export function mergeOperatorsAndRoleThreeWay(params: {
  baseUserRole?: string;
  baseUserRoleUpdatedAt?: string;
  localUserRole?: string;
  localUserRoleUpdatedAt?: string;
  serverUserRole?: string;
  serverUserRoleUpdatedAt?: string;
  baseOperators?: any[];
  localOperators?: any[];
  serverOperators?: any[];
  baseline?: {
    userRole?: string;
    userRoleUpdatedAt?: string;
    operators?: any[];
    roleAndOperatorConflicts?: OperatorRoleConflictRecord[];
  } | null;
  local?: {
    userRole?: string;
    userRoleUpdatedAt?: string;
    operators?: any[];
    roleAndOperatorConflicts?: OperatorRoleConflictRecord[];
  } | null;
  remote?: {
    userRole?: string;
    userRoleUpdatedAt?: string;
    operators?: any[];
    roleAndOperatorConflicts?: OperatorRoleConflictRecord[];
  } | null;
  operatorTombstones?: Record<string, string>;
  ownerUserId?: string;
  existingConflicts?: OperatorRoleConflictRecord[];
}): {
  userRole: string;
  userRoleUpdatedAt: string;
  operators: any[];
  roleAndOperatorConflicts: OperatorRoleConflictRecord[];
} {
  const baseUserRole = params.baseUserRole ?? params.baseline?.userRole;
  const baseUserRoleUpdatedAt = params.baseUserRoleUpdatedAt ?? params.baseline?.userRoleUpdatedAt;
  const localUserRole = params.localUserRole ?? params.local?.userRole;
  const localUserRoleUpdatedAt = params.localUserRoleUpdatedAt ?? params.local?.userRoleUpdatedAt;
  const serverUserRole = params.serverUserRole ?? params.remote?.userRole;
  const serverUserRoleUpdatedAt = params.serverUserRoleUpdatedAt ?? params.remote?.userRoleUpdatedAt;
  const baseOperators = params.baseOperators ?? params.baseline?.operators ?? [];
  const localOperators = params.localOperators ?? params.local?.operators ?? [];
  const serverOperators = params.serverOperators ?? params.remote?.operators ?? [];
  const operatorTombstones = params.operatorTombstones ?? {};
  const ownerUserId = params.ownerUserId;
  const existingConflicts = [
    ...(Array.isArray(params.existingConflicts) ? params.existingConflicts : []),
    ...(Array.isArray(params.remote?.roleAndOperatorConflicts)
      ? params.remote!.roleAndOperatorConflicts!
      : []),
    ...(Array.isArray(params.local?.roleAndOperatorConflicts)
      ? params.local!.roleAndOperatorConflicts!
      : []),
  ];

  const normalizedOwnerId = String(ownerUserId || '').trim();
  const conflictMap = new Map<string, OperatorRoleConflictRecord>();
  for (const c of existingConflicts) {
    if (c?.id) conflictMap.set(c.id, c);
  }

  const baseMap = new Map<string, any>();
  for (const op of Array.isArray(baseOperators) ? baseOperators : []) {
    const id = resolveStableOperatorId(op);
    if (id) baseMap.set(id, { ...op, id });
  }

  const localMap = new Map<string, any>();
  for (const op of Array.isArray(localOperators) ? localOperators : []) {
    const id = resolveStableOperatorId(op);
    if (id) localMap.set(id, { ...op, id });
  }

  const serverMap = new Map<string, any>();
  for (const op of Array.isArray(serverOperators) ? serverOperators : []) {
    const id = resolveStableOperatorId(op);
    if (id) serverMap.set(id, { ...op, id });
  }

  const allIds = new Set<string>([...serverMap.keys(), ...localMap.keys()]);
  const mergedOperators: any[] = [];

  for (const id of allIds) {
    const sOp = serverMap.get(id);
    const lOp = localMap.get(id);
    const bOp = baseMap.get(id);
    const isOwnerRecord = Boolean(normalizedOwnerId && id === normalizedOwnerId);
    const tombIso = operatorTombstones[id];
    const tombMs = parseIsoTimestampMs(tombIso);

    // 1. Tombstone suppression check (never suppresses the primary account owner)
    if (!isOwnerRecord && tombMs > 0) {
      const latestOpMs = Math.max(extractOperatorEffectiveMs(sOp), extractOperatorEffectiveMs(lOp));
      if (tombMs >= latestOpMs) {
        conflictMap.delete(`conflict:operator:${id}`);
        continue;
      }
    }

    // 2. Operator exists only on Server or only on Local
    // Never allow a partial/stale operator list without an explicit tombstone to wipe an existing operator account.
    if (sOp && !lOp) {
      const preserved = isOwnerRecord
        ? { ...sOp, role: 'Administrator', active: true, status: 'active' }
        : sOp;
      mergedOperators.push(preserved);
      continue;
    }

    if (lOp && !sOp) {
      const preserved = isOwnerRecord
        ? { ...lOp, role: 'Administrator', active: true, status: 'active' }
        : lOp;
      mergedOperators.push(preserved);
      continue;
    }

    // 3. Operator exists on both Local and Server
    if (sOp && lOp) {
      const lExplicitMs = extractOperatorExplicitUpdateMs(lOp);
      const sExplicitMs = extractOperatorExplicitUpdateMs(sOp);
      const lEffMs = extractOperatorEffectiveMs(lOp);
      const sEffMs = extractOperatorEffectiveMs(sOp);

      const lSecFp = stableOperatorSecurityFingerprint(lOp);
      const sSecFp = stableOperatorSecurityFingerprint(sOp);
      const bSecFp = bOp ? stableOperatorSecurityFingerprint(bOp) : null;

      const lProfFp = stableOperatorProfileFingerprint(lOp);
      const sProfFp = stableOperatorProfileFingerprint(sOp);
      const bProfFp = bOp ? stableOperatorProfileFingerprint(bOp) : null;

      // Merge profile fields (name, email, mobile, labName, address) independently from role/permissions
      let profileWinner = sOp;
      if (lProfFp !== sProfFp) {
        if (bProfFp !== null) {
          const lProfChanged = lProfFp !== bProfFp;
          const sProfChanged = sProfFp !== bProfFp;
          if (lProfChanged && !sProfChanged) {
            profileWinner = lOp;
          } else if (sProfChanged && !lProfChanged) {
            profileWinner = sOp;
          } else {
            profileWinner = lEffMs >= sEffMs ? lOp : sOp;
          }
        } else {
          profileWinner = lEffMs >= sEffMs ? lOp : sOp;
        }
      }

      // Merge security fields (role, active, permissions) orthogonally
      let securityWinner = sOp;
      let activeWinner = sOp;
      let hasUnresolvableSecurityConflict = false;

      const lRoleStr = String(lOp.role || 'Administrator');
      const sRoleStr = String(sOp.role || 'Administrator');
      const lActive = lOp.active !== false && lOp.status !== 'blocked';
      const sActive = sOp.active !== false && sOp.status !== 'blocked';
      const lRoleMs = parseIsoTimestampMs(lOp.roleUpdatedAt) || lExplicitMs;
      const sRoleMs = parseIsoTimestampMs(sOp.roleUpdatedAt) || sExplicitMs;

      if (lSecFp === sSecFp) {
        securityWinner = lEffMs >= sEffMs ? lOp : sOp;
        activeWinner = securityWinner;
      } else if (bOp) {
        const bRoleStr = String(bOp.role || 'Administrator');
        const bActive = bOp.active !== false && bOp.status !== 'blocked';
        const lRoleChanged = lRoleStr !== bRoleStr;
        const sRoleChanged = sRoleStr !== bRoleStr;
        const lActiveChanged = lActive !== bActive;
        const sActiveChanged = sActive !== bActive;

        // 3-way resolution for role
        if (lRoleStr === sRoleStr) {
          securityWinner = lEffMs >= sEffMs ? lOp : sOp;
        } else if (lRoleChanged && !sRoleChanged) {
          // Stale check: if local timestamp is older than server's explicit roleUpdatedAt, keep server
          if (sRoleMs > 0 && lRoleMs > 0 && sRoleMs > lRoleMs) {
            securityWinner = sOp;
          } else {
            securityWinner = lOp;
          }
        } else if (sRoleChanged && !lRoleChanged) {
          if (lRoleMs > 0 && sRoleMs > 0 && lRoleMs > sRoleMs) {
            securityWinner = lOp;
          } else {
            securityWinner = sOp;
          }
        } else if (lRoleChanged && sRoleChanged) {
          // Both devices diverged from baseline role to two DIFFERENT roles!
          if (!isOwnerRecord) {
            hasUnresolvableSecurityConflict = true;
          }
          if (lRoleMs > 0 && sRoleMs > 0 && lRoleMs !== sRoleMs) {
            securityWinner = lRoleMs > sRoleMs ? lOp : sOp;
          } else {
            securityWinner = lEffMs >= sEffMs ? lOp : sOp;
          }
        }

        // 3-way resolution for active status
        if (lActive === sActive) {
          activeWinner = securityWinner;
        } else if (lActiveChanged && !sActiveChanged) {
          activeWinner = lOp;
        } else if (sActiveChanged && !lActiveChanged) {
          activeWinner = sOp;
        } else {
          if (!isOwnerRecord) {
            hasUnresolvableSecurityConflict = true;
          }
          activeWinner = securityWinner;
        }
      } else {
        // No base record available
        if (lExplicitMs > 0 && sExplicitMs === 0) {
          securityWinner = lOp;
        } else if (sExplicitMs > 0 && lExplicitMs === 0) {
          securityWinner = sOp;
        } else if (lExplicitMs > 0 && sExplicitMs > 0 && lExplicitMs !== sExplicitMs) {
          securityWinner = lExplicitMs > sExplicitMs ? lOp : sOp;
        } else {
          if (lRoleStr !== sRoleStr || lActive !== sActive) {
            if (!isOwnerRecord) {
              hasUnresolvableSecurityConflict = true;
            }
          }
          if (lRoleStr === 'Administrator' && sRoleStr !== 'Administrator') {
            securityWinner = lOp;
          } else if (sRoleStr === 'Administrator' && lRoleStr !== 'Administrator') {
            securityWinner = sOp;
          } else {
            securityWinner = lEffMs >= sEffMs ? lOp : sOp;
          }
        }
        activeWinner = securityWinner;
      }

      const preferLocalPerms = securityWinner === lOp;
      const permMerge = mergePermissionsThreeWay(
        bOp?.permissions,
        lOp.permissions,
        sOp.permissions,
        preferLocalPerms
      );
      if (permMerge.hasAmbiguousConflict && lExplicitMs === sExplicitMs && !isOwnerRecord) {
        hasUnresolvableSecurityConflict = true;
      }

      const latestIso =
        Math.max(lEffMs, sEffMs) > 0
          ? new Date(Math.max(lEffMs, sEffMs)).toISOString()
          : new Date().toISOString();

      const resolvedRole = isOwnerRecord
        ? 'Administrator'
        : String(securityWinner.role || 'Administrator');
      const resolvedActive = isOwnerRecord
        ? true
        : activeWinner.active !== false && activeWinner.status !== 'blocked';

      const localVerSummary: OperatorRoleConflictVersion = {
        source: 'local',
        updatedAt:
          lOp.roleUpdatedAt || lOp.clientUpdatedAt || lOp.updatedAt || lOp.createdAt || latestIso,
        role: String(lOp.role || 'Administrator'),
        active: lOp.active !== false && lOp.status !== 'blocked',
        name: lOp.name,
        email: lOp.email,
        mobile: lOp.mobile,
        ...(lOp.permissions ? { permissions: lOp.permissions } : {}),
      };
      const serverVerSummary: OperatorRoleConflictVersion = {
        source: 'server',
        updatedAt:
          sOp.roleUpdatedAt || sOp.clientUpdatedAt || sOp.updatedAt || sOp.createdAt || latestIso,
        role: String(sOp.role || 'Administrator'),
        active: sOp.active !== false && sOp.status !== 'blocked',
        name: sOp.name,
        email: sOp.email,
        mobile: sOp.mobile,
        ...(sOp.permissions ? { permissions: sOp.permissions } : {}),
      };

      const mergedOp: any = {
        ...sOp,
        ...lOp,
        ...profileWinner,
        id,
        role: resolvedRole,
        active: resolvedActive,
        status: resolvedActive ? 'active' : 'blocked',
        ...(permMerge.merged ? { permissions: permMerge.merged } : {}),
        updatedAt: latestIso,
        roleUpdatedAt:
          securityWinner.roleUpdatedAt ||
          securityWinner.updatedAt ||
          latestIso,
      };

      if (hasUnresolvableSecurityConflict) {
        mergedOp.conflictReconciliationNeeded = true;
        mergedOp.conflictingVersions = [localVerSummary, serverVerSummary];
        const conflictId = `conflict:operator:${id}`;
        conflictMap.set(conflictId, {
          id: conflictId,
          conflictType: 'operator_role_permission',
          targetId: id,
          recordId: id,
          detectedAt: new Date().toISOString(),
          resolvedRole,
          resolvedVersion: {
            id,
            role: resolvedRole,
            active: resolvedActive,
            permissions: permMerge.merged,
            updatedAt: latestIso,
          },
          retainedVersions: [localVerSummary, serverVerSummary],
          versions: [localVerSummary, serverVerSummary],
        });
      } else {
        delete mergedOp.conflictReconciliationNeeded;
        delete mergedOp.conflictingVersions;
        conflictMap.delete(`conflict:operator:${id}`);
      }

      mergedOperators.push(mergedOp);
    }
  }

  // 4. Guarantee Administrator preservation across the workspace
  if (mergedOperators.length > 0) {
    const hasActiveAdmin = mergedOperators.some(
      (op) => String(op.role || '') === 'Administrator' && op.active !== false
    );
    if (!hasActiveAdmin) {
      const ownerIdx = normalizedOwnerId
        ? mergedOperators.findIndex((op) => resolveStableOperatorId(op) === normalizedOwnerId)
        : -1;
      const promoteIdx = ownerIdx >= 0 ? ownerIdx : 0;
      mergedOperators[promoteIdx] = {
        ...mergedOperators[promoteIdx],
        role: 'Administrator',
        active: true,
        status: 'active',
      };
    }
  }

  // 5. Deterministic 3-way resolution for workspace-level `userRole`
  const bRole = typeof baseUserRole === 'string' && baseUserRole.trim() ? baseUserRole.trim() : '';
  const lRole = typeof localUserRole === 'string' && localUserRole.trim() ? localUserRole.trim() : '';
  const sRole = typeof serverUserRole === 'string' && serverUserRole.trim() ? serverUserRole.trim() : '';

  const bRoleMs = parseIsoTimestampMs(baseUserRoleUpdatedAt);
  const lRoleMs = parseIsoTimestampMs(localUserRoleUpdatedAt);
  const sRoleMs = parseIsoTimestampMs(serverUserRoleUpdatedAt);

  let resolvedUserRole = sRole || lRole || bRole || 'Administrator';
  let resolvedUserRoleMs = Math.max(lRoleMs, sRoleMs, bRoleMs);
  let hasWorkspaceRoleConflict = false;

  if (lRole && !sRole) {
    resolvedUserRole = lRole;
    resolvedUserRoleMs = lRoleMs;
  } else if (sRole && !lRole) {
    resolvedUserRole = sRole;
    resolvedUserRoleMs = sRoleMs;
  } else if (lRole && sRole) {
    if (lRole === sRole) {
      resolvedUserRole = sRole;
      resolvedUserRoleMs = Math.max(lRoleMs, sRoleMs);
      conflictMap.delete('conflict:workspace:userRole');
    } else if (bRole) {
      const lRoleChanged = lRole !== bRole;
      const sRoleChanged = sRole !== bRole;
      if (lRoleChanged && !sRoleChanged) {
        // Prevent a stale local snapshot (older than server's userRoleUpdatedAt) from reverting server
        if (sRoleMs > 0 && lRoleMs > 0 && sRoleMs > lRoleMs) {
          resolvedUserRole = sRole;
          resolvedUserRoleMs = sRoleMs;
        } else if (sRoleMs > 0 && lRoleMs === 0) {
          resolvedUserRole = sRole;
          resolvedUserRoleMs = sRoleMs;
        } else {
          resolvedUserRole = lRole;
          resolvedUserRoleMs = lRoleMs || Date.now();
        }
      } else if (sRoleChanged && !lRoleChanged) {
        if (lRoleMs > 0 && sRoleMs > 0 && lRoleMs > sRoleMs) {
          resolvedUserRole = lRole;
          resolvedUserRoleMs = lRoleMs;
        } else if (lRoleMs > 0 && sRoleMs === 0) {
          resolvedUserRole = lRole;
          resolvedUserRoleMs = lRoleMs;
        } else {
          resolvedUserRole = sRole;
          resolvedUserRoleMs = sRoleMs || Date.now();
        }
      } else {
        // Both changed userRole away from baseRole to different values!
        if (lRoleMs > 0 && sRoleMs > 0 && lRoleMs !== sRoleMs) {
          resolvedUserRole = lRoleMs > sRoleMs ? lRole : sRole;
          resolvedUserRoleMs = Math.max(lRoleMs, sRoleMs);
        } else {
          // Equal or missing timestamps -> preserve Administrator if either side is Administrator
          resolvedUserRole =
            lRole === 'Administrator' || sRole === 'Administrator' ? 'Administrator' : sRole;
          resolvedUserRoleMs = Math.max(lRoleMs, sRoleMs, Date.now());
        }
        hasWorkspaceRoleConflict = true;
      }
    } else {
      // No baseRole
      if (lRoleMs > 0 && sRoleMs === 0) {
        resolvedUserRole = lRole;
        resolvedUserRoleMs = lRoleMs;
      } else if (sRoleMs > 0 && lRoleMs === 0) {
        resolvedUserRole = sRole;
        resolvedUserRoleMs = sRoleMs;
      } else if (lRoleMs > 0 && sRoleMs > 0 && lRoleMs !== sRoleMs) {
        resolvedUserRole = lRoleMs > sRoleMs ? lRole : sRole;
        resolvedUserRoleMs = Math.max(lRoleMs, sRoleMs);
      } else {
        // Both lack explicit timestamps or have identical timestamps while disagreeing on role
        resolvedUserRole =
          lRole === 'Administrator' || sRole === 'Administrator' ? 'Administrator' : sRole;
        resolvedUserRoleMs = Math.max(lRoleMs, sRoleMs);
        hasWorkspaceRoleConflict = true;
      }
    }
  }

  const resolvedUserRoleUpdatedAt =
    resolvedUserRoleMs > 0
      ? new Date(resolvedUserRoleMs).toISOString()
      : serverUserRoleUpdatedAt || localUserRoleUpdatedAt || new Date().toISOString();

  if (hasWorkspaceRoleConflict && lRole && sRole && lRole !== sRole) {
    const conflictId = 'conflict:workspace:userRole';
    const retained: OperatorRoleConflictVersion[] = [
      {
        source: 'local',
        updatedAt: localUserRoleUpdatedAt || resolvedUserRoleUpdatedAt,
        role: lRole,
        active: true,
      },
      {
        source: 'server',
        updatedAt: serverUserRoleUpdatedAt || resolvedUserRoleUpdatedAt,
        role: sRole,
        active: true,
      },
    ];
    conflictMap.set(conflictId, {
      id: conflictId,
      conflictType: 'workspace_user_role',
      targetId: normalizedOwnerId || 'workspace',
      recordId: 'workspace:userRole',
      detectedAt: new Date().toISOString(),
      resolvedRole: resolvedUserRole,
      resolvedVersion: {
        userRole: resolvedUserRole,
        userRoleUpdatedAt: resolvedUserRoleUpdatedAt,
      },
      retainedVersions: retained,
      versions: retained,
    });
  }

  return {
    userRole: resolvedUserRole,
    userRoleUpdatedAt: resolvedUserRoleUpdatedAt,
    operators: mergedOperators,
    roleAndOperatorConflicts: Array.from(conflictMap.values()),
  };
}

/**
 * Controlled reconciliation helper: resolves a retained operator or workspace role conflict
 * by selecting either a version index (`chosenVersionIndex`) or source (`chooseSource`: 'local' | 'server'),
 * or an explicit role/permissions override, while enforcing Administrator preservation rules.
 */
export function reconcileOperatorRoleConflict(params: {
  operators: any[];
  userRole: string;
  userRoleUpdatedAt?: string;
  roleAndOperatorConflicts?: OperatorRoleConflictRecord[];
  conflictIdOrTargetId?: string;
  recordId?: string;
  chosenVersionIndex?: number;
  chooseSource?: 'local' | 'server';
  explicitRole?: string;
  explicitPermissions?: Record<string, boolean> | string[];
  ownerUserId?: string;
  resolvedAt?: string;
}): {
  operators: any[];
  userRole: string;
  userRoleUpdatedAt: string;
  roleAndOperatorConflicts: OperatorRoleConflictRecord[];
} {
  const {
    operators = [],
    userRole,
    roleAndOperatorConflicts = [],
    conflictIdOrTargetId,
    recordId,
    chosenVersionIndex,
    chooseSource = 'server',
    explicitRole,
    explicitPermissions,
    ownerUserId,
    resolvedAt,
  } = params;

  const lookupKey = String(recordId || conflictIdOrTargetId || '').trim();
  const nowIso = resolvedAt || new Date().toISOString();
  const normalizedOwner = String(ownerUserId || '').trim();
  const targetConflict = roleAndOperatorConflicts.find(
    (c) => c.id === lookupKey || c.targetId === lookupKey || c.recordId === lookupKey
  );

  let nextUserRole = userRole;
  let nextOperators = operators.map((op) => ({ ...op }));

  if (
    targetConflict?.conflictType === 'workspace_user_role' ||
    lookupKey === 'conflict:workspace:userRole' ||
    lookupKey === 'workspace:userRole'
  ) {
    const versions = targetConflict?.versions || targetConflict?.retainedVersions || [];
    const chosenVer =
      typeof chosenVersionIndex === 'number' && versions[chosenVersionIndex]
        ? versions[chosenVersionIndex]
        : versions.find((v) => v.source === chooseSource);
    nextUserRole = explicitRole || chosenVer?.role || userRole || 'Administrator';
  } else {
    const targetOpId =
      targetConflict?.targetId ||
      targetConflict?.recordId ||
      lookupKey.replace(/^conflict:operator:/, '');
    nextOperators = nextOperators.map((op) => {
      const id = resolveStableOperatorId(op);
      if (id !== targetOpId) return op;
      const versions: OperatorRoleConflictVersion[] =
        (Array.isArray(op.conflictingVersions)
          ? op.conflictingVersions
          : targetConflict?.versions || targetConflict?.retainedVersions) || [];
      const chosen =
        typeof chosenVersionIndex === 'number' && versions[chosenVersionIndex]
          ? versions[chosenVersionIndex]
          : versions.find((v) => v.source === chooseSource);
      const isOwner = Boolean(normalizedOwner && id === normalizedOwner);
      const finalRole = isOwner
        ? 'Administrator'
        : explicitRole || chosen?.role || op.role || 'Administrator';
      const finalActive = isOwner
        ? true
        : chosen
          ? chosen.active !== false
          : op.active !== false;
      const finalPerms = explicitPermissions || chosen?.permissions || op.permissions;
      const cleaned: any = {
        ...op,
        role: finalRole,
        active: finalActive,
        status: finalActive ? 'active' : 'blocked',
        ...(finalPerms ? { permissions: finalPerms } : {}),
        conflictReconciliationNeeded: false,
        conflictingVersions: undefined,
        updatedAt: nowIso,
        roleUpdatedAt: nowIso,
      };
      return cleaned;
    });
  }

  const remainingConflicts = roleAndOperatorConflicts.filter(
    (c) => c.id !== lookupKey && c.targetId !== lookupKey && c.recordId !== lookupKey
  );

  return {
    operators: nextOperators,
    userRole: nextUserRole,
    userRoleUpdatedAt: nowIso,
    roleAndOperatorConflicts: remainingConflicts,
  };
}

