import type { Express, Request, Response, NextFunction } from 'express';
import type {
  ServerAuditLog,
  ServerSessionRecord,
  ServerSuperAdmin,
} from './authSecurity.ts';
import {
  getClientIp,
  normalizeDigits,
  sanitizeAdmin,
  sanitizeUser,
} from './authSecurity.ts';

import fs from 'fs';
import path from 'path';
import {
  buildBackupManifest,
  buildDownloadableBackupBundle,
  createVerifiedDiskSnapshot,
  detectEnvironmentInfo,
  listDiskSnapshots,
  testRestoreInStaging,
  verifyBackupPayload,
} from './dataProtectionService.ts';
import {
  consumeEmailOtpCode,
  isValidEmail,
  maskEmailAddress,
  normalizeEmail,
  verifyEmailOtpCode,
} from './otpService.ts';
import { verifyFirebaseIdToken } from './firebaseTokenVerifier.ts';
import {
  createTombstoneTimestamp,
  findPatientAssociatedReports,
  mergeTombstones,
  type ReportBillingAmendment,
  type WorkspaceTombstones,
} from '../utils/syncMerger.ts';

export interface PublicReportIndexEntry {
  userId: string;
  accountId?: string;
  reportId: string;
  reportNo: string;
  publishedAt: string;
}

export interface LabBucket {
  userId?: string;
  accountId?: string;
  email?: string;
  version?: number;
  patients: any[];
  doctors: any[];
  tests: any[];
  reports: any[];
  settings: any;
  collectionCentres?: string[];
  language?: string;
  userRole?: string;
  userRoleUpdatedAt?: string;
  operators?: any[];
  roleAndOperatorConflicts?: any[];
  license?: any;
  usedKeys?: string[];
  tombstones?: WorkspaceTombstones;
  reportBillingAmendments?: Record<string, ReportBillingAmendment>;
  financialSessions?: any[];
  financialSessionArchives?: Record<string, { sessionId: string; updatedAt: string; patients: any[]; reports: any[] }>;
  updatedAt: string;
}

export interface ExtendedServerDatabase {
  users: any[];
  admin?: ServerSuperAdmin | null;
  userSessions?: ServerSessionRecord[];
  auditLogs?: ServerAuditLog[];
  license?: any;
  userLicenses?: Record<string, any>;
  publicReportIndex?: Record<string, PublicReportIndexEntry>;
  userLabData: Record<string, LabBucket>;
}

export interface AuthenticatedRequest extends Request {
  auth?: {
    session: ServerSessionRecord;
    principalType: 'user' | 'super_admin';
    principalId: string;
    userId?: string;
    role: string;
    user?: any;
    admin?: ServerSuperAdmin;
  };
}

export interface SuperAdminRouteDeps {
  app: Express;
  getDb: () => ExtendedServerDatabase;
  saveDb: (db: ExtendedServerDatabase) => void;
  requireSuperAdmin: (req: AuthenticatedRequest, res: Response, next: NextFunction) => void;
  appendAuditLog: (
    db: ExtendedServerDatabase,
    entry: Omit<ServerAuditLog, 'id' | 'timestamp'>
  ) => ServerAuditLog;
  resolveUserBucket: (db: ExtendedServerDatabase, user: any) => { key: string; bucket: LabBucket };
  invalidateReportPdf?: (reportNo?: string) => void;
  getStorageContext?: () => { dataDir: string; dbFile: string; canonicalPdfsDir: string };
  replaceDbInMemory?: (nextDb: ExtendedServerDatabase) => void;
}

const PATIENT_PUT_FIELDS = [
  'regNo', 'title', 'name', 'age', 'ageUnit', 'gender', 'mobile', 'email', 'address',
  'patientType', 'refDoctorId', 'refDoctorName', 'centre', 'registrationDate',
  'createdAt', 'active', 'sessionId', 'financialYear',
] as const;

const TEST_PARAMETER_PUT_FIELDS = [
  'id', 'testId', 'parameterName', 'unit', 'maleRange', 'femaleRange', 'resultType',
  'resultOptions', 'parameterOrder', 'active', 'parameterType', 'calculationType',
  'calculationFormula', 'calculationTarget', 'calculationSources', 'validationRule',
  'allowManualOverride',
] as const;

const TEST_PUT_FIELDS = [
  'type', 'category', 'subCategory', 'testName', 'price', 'parameters', 'active', 'comments',
] as const;

const REPORT_TEST_PARAMETER_PUT_FIELDS = [
  'paramId', 'paramName', 'unit', 'result', 'maleRange', 'femaleRange', 'referenceRange',
  'resultType', 'resultOptions', 'status', 'flag', 'notes', 'parameterType',
  'calculationFormula', 'calculationMode', 'calculationType', 'isCalculated', 'isOverridden',
] as const;

const REPORT_TEST_GROUP_PUT_FIELDS = [
  'testId', 'testName', 'category', 'type', 'price', 'parameters', 'comments', 'showComments',
] as const;

const REPORT_PUT_FIELDS = [
  'reportNo', 'patientId', 'patientRegNo', 'patientTitle', 'patientName', 'patientAge',
  'patientAgeUnit', 'patientGender', 'patientMobile', 'refDoctorId', 'refDoctorName',
  'centre', 'sampleDate', 'reportDate', 'status', 'tests', 'clinicalNotes',
  'technicianName', 'pathologistName', 'verifiedBy', 'verifiedAt', 'totalAmount',
  'discount', 'paidAmount', 'dueAmount', 'paymentMode', 'billNo', 'active', 'createdAt',
] as const;

function pickAllowedFields(
  source: unknown,
  allowedFields: readonly string[]
): Record<string, unknown> {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return {};
  const picked: Record<string, unknown> = {};
  for (const field of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(source, field)) {
      picked[field] = (source as Record<string, unknown>)[field];
    }
  }
  return picked;
}

function sanitizeTestParameters(
  incoming: unknown,
  existing: unknown
): unknown[] | undefined {
  if (!Array.isArray(incoming)) return undefined;
  const existingParameters = Array.isArray(existing) ? existing : [];
  return incoming.map((parameter: any, index: number) => {
    const existingParameter =
      existingParameters.find((item: any) =>
        item?.id && parameter?.id && item.id === parameter.id
      ) || existingParameters[index];
    return {
      ...(existingParameter && typeof existingParameter === 'object' ? existingParameter : {}),
      ...pickAllowedFields(parameter, TEST_PARAMETER_PUT_FIELDS),
      ...(existingParameter?.id ? { id: existingParameter.id } : {}),
      ...(existingParameter?.testId ? { testId: existingParameter.testId } : {}),
    };
  });
}

function sanitizeReportTestGroups(
  incoming: unknown,
  existing: unknown
): unknown[] | undefined {
  if (!Array.isArray(incoming)) return undefined;
  const existingGroups = Array.isArray(existing) ? existing : [];
  return incoming.map((group: any, index: number) => {
    const existingGroup =
      existingGroups.find((item: any) =>
        item?.testId && group?.testId && item.testId === group.testId
      ) || existingGroups[index];
    const base = {
      ...(existingGroup && typeof existingGroup === 'object' ? existingGroup : {}),
      ...pickAllowedFields(group, REPORT_TEST_GROUP_PUT_FIELDS),
      ...(existingGroup?.testId ? { testId: existingGroup.testId } : {}),
    };
    if (Array.isArray(group?.parameters)) {
      const existingParameters = existingGroup?.parameters;
      base.parameters = sanitizeReportTestParameters(group.parameters, existingParameters);
    }
    return base;
  });
}

function sanitizeReportTestParameters(
  incoming: unknown[],
  existing: unknown
): unknown[] {
  const existingParameters = Array.isArray(existing) ? existing : [];
  return incoming.map((parameter: any, index: number) => {
    const existingParameter =
      existingParameters.find((item: any) =>
        item?.paramId && parameter?.paramId && item.paramId === parameter.paramId
      ) || existingParameters[index];
    return {
      ...(existingParameter && typeof existingParameter === 'object' ? existingParameter : {}),
      ...pickAllowedFields(parameter, REPORT_TEST_PARAMETER_PUT_FIELDS),
      ...(existingParameter?.paramId ? { paramId: existingParameter.paramId } : {}),
    };
  });
}

function computeUserStats(db: ExtendedServerDatabase, user: any, bucket: LabBucket) {
  const patients = Array.isArray(bucket?.patients) ? bucket.patients.filter((p) => p && p.active !== false) : [];
  const reports = Array.isArray(bucket?.reports) ? bucket.reports.filter((r) => r && r.active !== false) : [];
  const tests = Array.isArray(bucket?.tests) ? bucket.tests.filter((t) => t && t.active !== false) : [];

  let totalBilled = 0;
  let totalPaid = 0;
  let totalDue = 0;
  for (const r of reports) {
    const net = Math.max(0, Number(r.totalAmount || 0) - Number(r.discount || 0));
    const paid = Math.max(0, Number(r.paidAmount || 0));
    const due = r.dueAmount !== undefined ? Math.max(0, Number(r.dueAmount)) : Math.max(0, net - paid);
    totalBilled += net;
    totalPaid += paid;
    totalDue += due;
  }

  const nowMs = Date.now();
  const activeSessionsCount = (db.userSessions || []).filter(
    (s) => s.principalType === 'user' && s.principalId === user.id && new Date(s.expiresAt).getTime() > nowMs
  ).length;

  const status = user.active === false || user.status === 'blocked' ? 'blocked' : 'active';
  const labName = bucket?.settings?.labName || user.labName || 'Clinical Pathology Lab';

  return {
    ...sanitizeUser(user),
    labName,
    status,
    patientCount: patients.length,
    reportCount: reports.length,
    testCount: tests.length,
    billingCount: reports.length,
    totalBilled,
    totalPaid,
    totalDue,
    activeSessionsCount,
    needsLegacyEmailMigration: Boolean(!user.email && (user.passwordHash || user.loginCodeHash)),
  };
}

export function registerSuperAdminRoutes({
  app,
  getDb,
  saveDb,
  requireSuperAdmin,
  appendAuditLog,
  resolveUserBucket,
  invalidateReportPdf,
  getStorageContext,
  replaceDbInMemory,
}: SuperAdminRouteDeps) {
  // 1. Dashboard Overview Stats
  app.get('/api/superadmin/dashboard', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    let totalPatients = 0;
    let totalReports = 0;
    let totalBillingRecords = 0;
    let totalRevenue = 0;
    let totalCollected = 0;
    let totalDue = 0;
    const distinctLabs = new Set<string>();

    const userSummaries = (db.users || []).map((u) => {
      const { bucket } = resolveUserBucket(db, u);
      const summary = computeUserStats(db, u, bucket);
      totalPatients += summary.patientCount;
      totalReports += summary.reportCount;
      totalBillingRecords += summary.billingCount;
      totalRevenue += summary.totalBilled;
      totalCollected += summary.totalPaid;
      totalDue += summary.totalDue;
      const normalizedLab = String(summary.labName || '').trim().toLowerCase();
      if (normalizedLab) distinctLabs.add(normalizedLab);
      return summary;
    });

    const totalUsers = userSummaries.length;
    const activeUsers = userSummaries.filter((u) => u.status === 'active').length;
    const blockedUsers = userSummaries.filter((u) => u.status === 'blocked').length;

    const recentUsers = [...userSummaries]
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
      .slice(0, 8);

    const recentAuditLogs = [...(db.auditLogs || [])]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 12);

    return res.json({
      success: true,
      stats: {
        totalUsers,
        activeUsers,
        blockedUsers,
        totalPatients,
        totalReports,
        totalLabs: Math.max(distinctLabs.size, totalUsers),
        totalBillingRecords,
        totalRevenue,
        totalCollected,
        totalDue,
      },
      recentUsers,
      recentAuditLogs,
    });
  });

  // 2. User Management List (Searchable & Filterable)
  app.get('/api/superadmin/users', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const search = String(req.query.search || '').trim().toLowerCase();
    const statusFilter = String(req.query.status || 'all').trim().toLowerCase();

    const list = (db.users || [])
      .map((u) => {
        const { bucket } = resolveUserBucket(db, u);
        return computeUserStats(db, u, bucket);
      })
      .filter((u) => {
        if (statusFilter === 'active' && u.status !== 'active') return false;
        if (statusFilter === 'blocked' && u.status !== 'blocked') return false;
        if (search) {
          const haystack = [
            u.id,
            u.accountId,
            u.name,
            u.labName,
            u.mobile,
            u.username,
            u.email,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return haystack.includes(search);
        }
        return true;
      })
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

    return res.json({ success: true, users: list });
  });

  // 3. Individual User Details & Isolated Data (Filtered strictly by :userId)
  app.get('/api/superadmin/users/:userId', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const { userId } = req.params;
    const targetUser = (db.users || []).find((u) => u.id === userId || u.accountId === userId);
    if (!targetUser) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    const { bucket } = resolveUserBucket(db, targetUser);
    const summary = computeUserStats(db, targetUser, bucket);
    const sessions = (db.userSessions || [])
      .filter((s) => s.principalType === 'user' && s.principalId === targetUser.id)
      .map(({ tokenHash: _th, ...rest }) => rest)
      .sort((a, b) => new Date(b.lastSeenAt).getTime() - new Date(a.lastSeenAt).getTime());

    const activityLogs = (db.auditLogs || [])
      .filter((log) => log.targetUserId === targetUser.id || log.actorId === targetUser.id)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 50);

    return res.json({
      success: true,
      user: summary,
      data: {
        userId: targetUser.id,
        patients: bucket.patients || [],
        doctors: bucket.doctors || [],
        tests: bucket.tests || [],
        reports: bucket.reports || [],
        settings: bucket.settings || {},
        updatedAt: bucket.updatedAt,
      },
      sessions,
      activityLogs,
    });
  });

  // 4. Edit User Profile Information (Never permits elevating to SUPER_ADMIN)
  app.put('/api/superadmin/users/:userId', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const { userId } = req.params;
    const targetUser = (db.users || []).find((u) => u.id === userId);
    if (!targetUser) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    const { name, labName, mobile, address, email, role } = req.body || {};
    if (role && String(role).toUpperCase() === 'SUPER_ADMIN') {
      return res.status(403).json({ success: false, error: 'Cannot assign SUPER_ADMIN role to a lab user.' });
    }

    if (mobile !== undefined) {
      const cleanMobile = normalizeDigits(mobile);
      if (cleanMobile && cleanMobile.length !== 10) {
        return res.status(400).json({ success: false, error: 'Mobile number must be 10 digits.' });
      }
      if (cleanMobile) {
        const dup = db.users.find((u) => u.id !== targetUser.id && normalizeDigits(u.mobile) === cleanMobile);
        if (dup) {
          return res.status(400).json({ success: false, error: `Mobile number already registered to ${dup.name}` });
        }
      }
      targetUser.mobile = cleanMobile;
    }

    if (name !== undefined && String(name).trim()) targetUser.name = String(name).trim();
    if (labName !== undefined) targetUser.labName = String(labName).trim();
    if (address !== undefined) targetUser.address = String(address).trim();
    if (email !== undefined) targetUser.email = String(email).trim();
    if (role && ['Administrator', 'Technician', 'Receptionist', 'Doctor/Reviewer'].includes(String(role))) {
      targetUser.role = String(role);
    }

    const { bucket } = resolveUserBucket(db, targetUser);
    if (labName !== undefined && bucket.settings) {
      bucket.settings.labName = targetUser.labName;
    }
    if (address !== undefined && bucket.settings) {
      bucket.settings.address = targetUser.address;
    }
    if (mobile !== undefined && bucket.settings) {
      bucket.settings.phone = targetUser.mobile;
    }
    bucket.updatedAt = new Date().toISOString();

    appendAuditLog(db, {
      actorType: 'super_admin',
      actorId: req.auth!.principalId,
      actorName: req.auth?.admin?.name || 'Website Owner',
      action: 'USER_UPDATED',
      targetUserId: targetUser.id,
      targetAccountId: targetUser.accountId,
      details: `Updated profile for ${targetUser.name} (${targetUser.accountId || targetUser.id})`,
      ip: getClientIp(req),
    });

    saveDb(db);
    return res.json({ success: true, user: computeUserStats(db, targetUser, bucket) });
  });

  // 5. Block User Account (Preserves all data; revokes sessions)
  app.post('/api/superadmin/users/:userId/block', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const { userId } = req.params;
    const { reason } = req.body || {};
    const targetUser = (db.users || []).find((u) => u.id === userId);
    if (!targetUser) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    targetUser.active = false;
    targetUser.status = 'blocked';
    targetUser.blockedAt = new Date().toISOString();
    targetUser.blockedReason = String(reason || 'Temporarily suspended by Owner / Super Admin').trim();

    // Immediately terminate active sessions for this user
    db.userSessions = (db.userSessions || []).filter(
      (s) => !(s.principalType === 'user' && s.principalId === targetUser.id)
    );

    appendAuditLog(db, {
      actorType: 'super_admin',
      actorId: req.auth!.principalId,
      actorName: req.auth?.admin?.name || 'Website Owner',
      action: 'USER_BLOCKED',
      targetUserId: targetUser.id,
      targetAccountId: targetUser.accountId,
      details: `Blocked account ${targetUser.name} (${targetUser.mobile || targetUser.username || targetUser.id}). Reason: ${targetUser.blockedReason}`,
      ip: getClientIp(req),
    });

    saveDb(db);
    const { bucket } = resolveUserBucket(db, targetUser);
    return res.json({
      success: true,
      message: `Account ${targetUser.name} blocked. All lab records preserved.`,
      user: computeUserStats(db, targetUser, bucket),
    });
  });

  // 6. Activate / Unblock User Account
  app.post('/api/superadmin/users/:userId/activate', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const { userId } = req.params;
    const targetUser = (db.users || []).find((u) => u.id === userId);
    if (!targetUser) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    targetUser.active = true;
    targetUser.status = 'active';
    delete targetUser.blockedAt;
    delete targetUser.blockedReason;

    appendAuditLog(db, {
      actorType: 'super_admin',
      actorId: req.auth!.principalId,
      actorName: req.auth?.admin?.name || 'Website Owner',
      action: 'USER_ACTIVATED',
      targetUserId: targetUser.id,
      targetAccountId: targetUser.accountId,
      details: `Activated account ${targetUser.name} (${targetUser.accountId || targetUser.id})`,
      ip: getClientIp(req),
    });

    saveDb(db);
    const { bucket } = resolveUserBucket(db, targetUser);
    return res.json({
      success: true,
      message: `Account ${targetUser.name} is now active.`,
      user: computeUserStats(db, targetUser, bucket),
    });
  });

  // 7a. Secure Legacy Account Email Association (e.g., migrating usr-admin-master without deleting/resetting data)
  app.post('/api/superadmin/users/:userId/associate-email', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const { userId } = req.params;
    const targetUser = (db.users || []).find((u) => u.id === userId);
    if (!targetUser) {
      return res.status(404).json({ success: false, error: 'User account not found.' });
    }

    const cleanEmail = normalizeEmail(req.body?.email);
    const cleanOtp = String(req.body?.otp || '').trim();
    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
    }

    const duplicateEmail = (db.users || []).find(
      (u) => u.id !== targetUser.id && normalizeEmail(u.email) === cleanEmail
    );
    if (duplicateEmail) {
      return res.status(400).json({
        success: false,
        error: `Email ${cleanEmail} is already assigned to another laboratory account (${duplicateEmail.name}).`,
      });
    }

    const verification = verifyEmailOtpCode(cleanEmail, cleanOtp, 'verify-email');
    if (!verification.valid) {
      return res.status(400).json({
        success: false,
        remainingAttempts: verification.remainingAttempts,
        error: verification.error || 'Please verify the 6-digit OTP sent to this email address first.',
      });
    }

    // Create an automatic verified pre-migration rollback snapshot before modifying the account
    const ctx = getStorageContext?.();
    if (!ctx) {
      return res.status(500).json({
        success: false,
        error: 'Storage context unavailable; pre-migration backup could not be created and account was not modified.',
      });
    }
    let rollbackSnapshotId: string | undefined;
    try {
      const snap = createVerifiedDiskSnapshot({
        db,
        dataDir: ctx.dataDir,
        dbFile: ctx.dbFile,
        canonicalPdfsDir: ctx.canonicalPdfsDir,
        targetSubdir: 'rollbacks',
        reason: `Pre-Migration Rollback Snapshot before associating verified email to ${targetUser.id}`,
      });
      rollbackSnapshotId = snap.snapshotId;
    } catch (snapErr: any) {
      return res.status(500).json({
        success: false,
        error: `Pre-migration backup failed; account was not modified: ${snapErr?.message || 'Snapshot error'}`,
      });
    }

    const nowIso = new Date().toISOString();
    const previousEmail = targetUser.email ? maskEmailAddress(targetUser.email) : 'none';
    const hadLegacyCredentials = Boolean(targetUser.passwordHash || targetUser.loginCodeHash);
    targetUser.email = cleanEmail;
    targetUser.emailVerified = true;
    targetUser.emailVerifiedAt = nowIso;
    if (hadLegacyCredentials) {
      delete targetUser.passwordHash;
      delete targetUser.loginCodeHash;
      delete targetUser.password;
      delete targetUser.loginCode;
      targetUser.migratedFromLegacyPasswordAt = nowIso;
    }
    consumeEmailOtpCode(cleanEmail, 'verify-email');

    // Preserve all existing permissions, accountId, lab buckets, and clinical records untouched
    const { bucket } = resolveUserBucket(db, targetUser);
    bucket.settings = {
      ...(bucket.settings || {}),
      email: cleanEmail,
    };
    bucket.updatedAt = nowIso;

    appendAuditLog(db, {
      actorType: 'super_admin',
      actorId: req.auth!.principalId,
      actorName: req.auth?.admin?.name || 'Website Owner',
      action: 'SUPER_ADMIN_LEGACY_EMAIL_MIGRATION',
      targetUserId: targetUser.id,
      targetAccountId: targetUser.accountId,
      details: `Associated verified email ${maskEmailAddress(cleanEmail)} (previous: ${previousEmail}) for ${targetUser.id} preserving role=${targetUser.role} and all clinical data (Rollback: ${rollbackSnapshotId})`,
      ip: getClientIp(req),
    });

    saveDb(db);
    return res.json({
      success: true,
      rollbackSnapshotId,
      user: computeUserStats(db, targetUser, bucket),
      message: `Verified email ${cleanEmail} associated with ${targetUser.name} (${targetUser.role}). All permissions and laboratory records preserved.`,
    });
  });

  // 7b. Exceptional Verified Firebase UID Recovery Migration (immutable UID override only with Super Admin audit + rollback snapshot)
  app.post('/api/superadmin/users/:userId/migrate-firebase-uid', requireSuperAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const { userId } = req.params;
    const targetUser = (db.users || []).find((u) => u.id === userId);
    if (!targetUser) {
      return res.status(404).json({ success: false, error: 'User account not found.' });
    }

    const reason = String(req.body?.reason || '').trim();
    const confirmCurrentUid = String(req.body?.confirmCurrentUid || '').trim();
    const firebaseIdToken = String(req.body?.firebaseIdToken || '').trim();

    if (reason.length < 10) {
      return res.status(400).json({
        success: false,
        error: 'A detailed migration reason (at least 10 characters) is required for audited UID recovery.',
      });
    }
    if (targetUser.firebaseUid && confirmCurrentUid !== targetUser.firebaseUid) {
      return res.status(400).json({
        success: false,
        error: 'confirmCurrentUid must exactly match the user’s currently bound Firebase UID.',
      });
    }
    if (!firebaseIdToken) {
      return res.status(400).json({
        success: false,
        error: 'A fresh verified Firebase ID token for the replacement Firebase identity is required.',
      });
    }

    const verified = await verifyFirebaseIdToken(firebaseIdToken);
    if (verified.valid === false) {
      return res.status(401).json({ success: false, error: verified.error });
    }
    if (verified.claims.emailVerified !== true) {
      return res.status(401).json({
        success: false,
        error: 'Replacement Firebase email address is not verified.',
      });
    }

    const targetEmail = normalizeEmail(targetUser.email);
    const tokenEmail = normalizeEmail(verified.claims.email);
    if (!targetEmail || tokenEmail !== targetEmail) {
      return res.status(400).json({
        success: false,
        error: `Replacement Firebase token email (${tokenEmail}) must match the user’s verified account email (${targetEmail || 'unset'}).`,
      });
    }

    const duplicateUid = (db.users || []).find(
      (u) => u.id !== targetUser.id && u.firebaseUid === verified.claims.uid
    );
    if (duplicateUid) {
      return res.status(400).json({
        success: false,
        error: 'The replacement Firebase UID is already bound to another laboratory account.',
      });
    }

    const ctx = getStorageContext?.();
    if (!ctx) {
      return res.status(500).json({
        success: false,
        error: 'Storage context unavailable; pre-migration backup could not be created and UID was not changed.',
      });
    }
    let rollbackSnapshotId: string | undefined;
    try {
      const snap = createVerifiedDiskSnapshot({
        db,
        dataDir: ctx.dataDir,
        dbFile: ctx.dbFile,
        canonicalPdfsDir: ctx.canonicalPdfsDir,
        targetSubdir: 'rollbacks',
        reason: `Pre-UID-Migration Rollback Snapshot for ${targetUser.id}: ${reason}`,
      });
      rollbackSnapshotId = snap.snapshotId;
    } catch (snapErr: any) {
      return res.status(500).json({
        success: false,
        error: `Pre-migration backup failed; UID was not changed: ${snapErr?.message || 'Snapshot error'}`,
      });
    }

    const previousUidValue = targetUser.firebaseUid;
    const previousMigratedAt = targetUser.firebaseUidMigratedAt;
    const previousAuditLogCount = (db.auditLogs || []).length;
    const previousUid = previousUidValue || 'unbound';
    targetUser.firebaseUid = verified.claims.uid;
    targetUser.firebaseUidMigratedAt = new Date().toISOString();

    appendAuditLog(db, {
      actorType: 'super_admin',
      actorId: req.auth!.principalId,
      actorName: req.auth?.admin?.name || 'Website Owner',
      action: 'SUPER_ADMIN_FIREBASE_UID_MIGRATED',
      targetUserId: targetUser.id,
      targetAccountId: targetUser.accountId,
      details: `Migrated Firebase UID from ${previousUid} to ${verified.claims.uid}. Reason: ${reason} (Rollback: ${rollbackSnapshotId})`,
      ip: getClientIp(req),
    });

    try {
      saveDb(db);
    } catch (error) {
      targetUser.firebaseUid = previousUidValue;
      targetUser.firebaseUidMigratedAt = previousMigratedAt;
      if (Array.isArray(db.auditLogs)) {
        db.auditLogs.splice(previousAuditLogCount);
      }
      console.error('[SuperAdmin] Failed to persist Firebase UID migration:', error);
      return res.status(500).json({ success: false, error: 'Database persistence failed.' });
    }
    const { bucket } = resolveUserBucket(db, targetUser);
    return res.json({
      success: true,
      rollbackSnapshotId,
      previousUid,
      firebaseUid: verified.claims.uid,
      user: computeUserStats(db, targetUser, bucket),
      message: `Firebase UID safely migrated to ${verified.claims.uid} with pre-migration rollback snapshot ${rollbackSnapshotId}.`,
    });
  });

  // 8. Scoped User Data Management: Patients (strictly scoped to :userId)
  app.post('/api/superadmin/users/:userId/patients', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const targetUser = (db.users || []).find((u) => u.id === req.params.userId);
    if (!targetUser) return res.status(404).json({ success: false, error: 'User not found' });

    const { bucket } = resolveUserBucket(db, targetUser);
    const body = req.body || {};
    if (!body.name || !String(body.name).trim()) {
      return res.status(400).json({ success: false, error: 'Patient name is required.' });
    }

    const now = new Date();
    const newPatient = {
      id: `pt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: targetUser.id,
      regNo: body.regNo || `PX-${now.getFullYear()}-${String((bucket.patients?.length || 0) + 1).padStart(6, '0')}`,
      registrationDate: body.registrationDate || now.toISOString().slice(0, 10),
      title: body.title || 'Mr.',
      name: String(body.name).trim(),
      age: Number(body.age || 30),
      ageUnit: body.ageUnit || 'Years',
      gender: body.gender || 'Male',
      mobile: String(body.mobile || '').replace(/\D/g, ''),
      address: String(body.address || '').trim(),
      patientType: body.patientType || 'OPD',
      refDoctorId: body.refDoctorId || '',
      refDoctorName: body.refDoctorName || 'Self',
      centre: body.centre || bucket.settings?.labName || 'Main Lab',
      createdAt: now.toISOString(),
      active: true,
    };

    bucket.patients = [newPatient, ...(bucket.patients || [])];
    bucket.updatedAt = now.toISOString();

    appendAuditLog(db, {
      actorType: 'super_admin',
      actorId: req.auth!.principalId,
      actorName: req.auth?.admin?.name || 'Website Owner',
      action: 'ADMIN_PATIENT_CREATED',
      targetUserId: targetUser.id,
      targetAccountId: targetUser.accountId,
      details: `Added patient ${newPatient.name} (${newPatient.regNo}) inside ${targetUser.name}'s account`,
      ip: getClientIp(req),
    });

    saveDb(db);
    return res.json({ success: true, patient: newPatient });
  });

  app.put('/api/superadmin/users/:userId/patients/:patientId', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const targetUser = (db.users || []).find((u) => u.id === req.params.userId);
    if (!targetUser) return res.status(404).json({ success: false, error: 'User not found' });

    const { bucket } = resolveUserBucket(db, targetUser);
    const idx = (bucket.patients || []).findIndex((p) => p.id === req.params.patientId);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Patient record not found for this user' });

    const allowedBody = pickAllowedFields(req.body, PATIENT_PUT_FIELDS);
    const updated = { ...bucket.patients[idx], ...allowedBody, id: bucket.patients[idx].id, userId: targetUser.id };
    bucket.patients[idx] = updated;
    bucket.updatedAt = new Date().toISOString();

    appendAuditLog(db, {
      actorType: 'super_admin',
      actorId: req.auth!.principalId,
      actorName: req.auth?.admin?.name || 'Website Owner',
      action: 'ADMIN_PATIENT_UPDATED',
      targetUserId: targetUser.id,
      targetAccountId: targetUser.accountId,
      details: `Updated patient ${updated.name} (${updated.regNo}) in ${targetUser.name}'s account`,
      ip: getClientIp(req),
    });

    saveDb(db);
    return res.json({ success: true, patient: updated });
  });

  app.delete('/api/superadmin/users/:userId/patients/:patientId', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const targetUser = (db.users || []).find((u) => u.id === req.params.userId);
    if (!targetUser) return res.status(404).json({ success: false, error: 'User not found' });

    const { bucket } = resolveUserBucket(db, targetUser);
    const target = (bucket.patients || []).find((p) => p.id === req.params.patientId);
    if (!target) return res.status(404).json({ success: false, error: 'Patient record not found for this user' });

    const associatedReports = findPatientAssociatedReports(
      { id: target.id, regNo: target.regNo },
      bucket.reports || [],
      { allowNameFallback: false, rawLookupId: req.params.patientId }
    );
    const associatedReportIds = new Set(associatedReports.map((r) => r.id));

    bucket.patients = (bucket.patients || []).filter((p) => p.id !== target.id);
    bucket.reports = (bucket.reports || []).filter((r) => !associatedReportIds.has(r.id));

    const patientDeletedAt = createTombstoneTimestamp(target);
    const reportTombstones: Record<string, string> = {};
    for (const rep of associatedReports) {
      if (rep?.id) {
        reportTombstones[rep.id] = createTombstoneTimestamp(rep);
        invalidateReportPdf?.(rep.reportNo);
      }
    }
    bucket.tombstones = mergeTombstones(bucket.tombstones, {
      patients: { [target.id]: patientDeletedAt },
      ...(Object.keys(reportTombstones).length > 0 ? { reports: reportTombstones } : {}),
    });
    bucket.version = (typeof bucket.version === 'number' ? bucket.version : 1) + 1;
    bucket.updatedAt = new Date().toISOString();

    appendAuditLog(db, {
      actorType: 'super_admin',
      actorId: req.auth!.principalId,
      actorName: req.auth?.admin?.name || 'Website Owner',
      action: 'ADMIN_PATIENT_DELETED',
      targetUserId: targetUser.id,
      targetAccountId: targetUser.accountId,
      details: `Deleted patient ${target.name} (${target.regNo}) and ${associatedReports.length} associated report(s) from ${targetUser.name}'s account`,
      ip: getClientIp(req),
    });

    saveDb(db);
    return res.json({
      success: true,
      version: bucket.version,
      deletedReportIds: Array.from(associatedReportIds),
      tombstones: bucket.tombstones,
    });
  });

  // 9. Scoped User Data Management: Tests & Profiles
  app.post('/api/superadmin/users/:userId/tests', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const targetUser = (db.users || []).find((u) => u.id === req.params.userId);
    if (!targetUser) return res.status(404).json({ success: false, error: 'User not found' });

    const { bucket } = resolveUserBucket(db, targetUser);
    const body = req.body || {};
    if (!body.testName || !String(body.testName).trim()) {
      return res.status(400).json({ success: false, error: 'Test name is required.' });
    }

    const newTest = {
      id: `t-admin-${Date.now()}`,
      userId: targetUser.id,
      type: body.type === 'PROFILE' ? 'PROFILE' : 'TEST',
      category: String(body.category || 'Biochemistry').trim(),
      testName: String(body.testName).trim(),
      price: Number(body.price || 0),
      parameters: Array.isArray(body.parameters) ? body.parameters : [],
      active: body.active !== false,
      comments: body.comments || '',
    };

    bucket.tests = [newTest, ...(bucket.tests || [])];
    bucket.updatedAt = new Date().toISOString();

    appendAuditLog(db, {
      actorType: 'super_admin',
      actorId: req.auth!.principalId,
      actorName: req.auth?.admin?.name || 'Website Owner',
      action: 'ADMIN_TEST_CREATED',
      targetUserId: targetUser.id,
      targetAccountId: targetUser.accountId,
      details: `Added test "${newTest.testName}" to ${targetUser.name}'s inventory`,
      ip: getClientIp(req),
    });

    saveDb(db);
    return res.json({ success: true, test: newTest });
  });

  app.put('/api/superadmin/users/:userId/tests/:testId', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const targetUser = (db.users || []).find((u) => u.id === req.params.userId);
    if (!targetUser) return res.status(404).json({ success: false, error: 'User not found' });

    const { bucket } = resolveUserBucket(db, targetUser);
    const idx = (bucket.tests || []).findIndex((t) => t.id === req.params.testId);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Test not found for this user' });

    const allowedBody = pickAllowedFields(req.body, TEST_PUT_FIELDS);
    if (Array.isArray((req.body as any)?.parameters)) {
      allowedBody.parameters = sanitizeTestParameters(
        (req.body as any).parameters,
        bucket.tests[idx].parameters
      );
    }
    const updated = { ...bucket.tests[idx], ...allowedBody, id: bucket.tests[idx].id, userId: targetUser.id };
    bucket.tests[idx] = updated;
    bucket.updatedAt = new Date().toISOString();

    appendAuditLog(db, {
      actorType: 'super_admin',
      actorId: req.auth!.principalId,
      actorName: req.auth?.admin?.name || 'Website Owner',
      action: 'ADMIN_TEST_UPDATED',
      targetUserId: targetUser.id,
      targetAccountId: targetUser.accountId,
      details: `Updated test "${updated.testName}" (₹${updated.price}) in ${targetUser.name}'s inventory`,
      ip: getClientIp(req),
    });

    saveDb(db);
    return res.json({ success: true, test: updated });
  });

  app.delete('/api/superadmin/users/:userId/tests/:testId', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const targetUser = (db.users || []).find((u) => u.id === req.params.userId);
    if (!targetUser) return res.status(404).json({ success: false, error: 'User not found' });

    const { bucket } = resolveUserBucket(db, targetUser);
    const target = (bucket.tests || []).find((t) => t.id === req.params.testId);
    if (!target) return res.status(404).json({ success: false, error: 'Test not found for this user' });

    bucket.tests = (bucket.tests || []).filter((t) => t.id !== target.id);
    bucket.tombstones = mergeTombstones(bucket.tombstones, {
      tests: { [target.id]: createTombstoneTimestamp(target) },
    });
    bucket.version = (typeof bucket.version === 'number' ? bucket.version : 1) + 1;
    bucket.updatedAt = new Date().toISOString();

    appendAuditLog(db, {
      actorType: 'super_admin',
      actorId: req.auth!.principalId,
      actorName: req.auth?.admin?.name || 'Website Owner',
      action: 'ADMIN_TEST_DELETED',
      targetUserId: targetUser.id,
      targetAccountId: targetUser.accountId,
      details: `Deleted test "${target.testName}" from ${targetUser.name}'s inventory`,
      ip: getClientIp(req),
    });

    saveDb(db);
    return res.json({ success: true, version: bucket.version, tombstones: bucket.tombstones });
  });

  // 10. Scoped User Data Management: Reports, Results & Billing
  app.put('/api/superadmin/users/:userId/reports/:reportId', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const targetUser = (db.users || []).find((u) => u.id === req.params.userId);
    if (!targetUser) return res.status(404).json({ success: false, error: 'User not found' });

    const { bucket } = resolveUserBucket(db, targetUser);
    const idx = (bucket.reports || []).findIndex((r) => r.id === req.params.reportId);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Report not found for this user' });

    const allowedBody = pickAllowedFields(req.body, REPORT_PUT_FIELDS);
    if (Array.isArray((req.body as any)?.tests)) {
      allowedBody.tests = sanitizeReportTestGroups(
        (req.body as any).tests,
        bucket.reports[idx].tests
      );
    }
    const updated = {
      ...bucket.reports[idx],
      ...allowedBody,
      id: bucket.reports[idx].id,
      userId: targetUser.id,
      updatedAt: new Date().toISOString(),
    };
    bucket.reports[idx] = updated;
    bucket.updatedAt = new Date().toISOString();
    invalidateReportPdf?.(updated.reportNo);

    appendAuditLog(db, {
      actorType: 'super_admin',
      actorId: req.auth!.principalId,
      actorName: req.auth?.admin?.name || 'Website Owner',
      action: 'ADMIN_REPORT_UPDATED',
      targetUserId: targetUser.id,
      targetAccountId: targetUser.accountId,
      details: `Updated report/billing ${updated.reportNo} (${updated.patientName}) in ${targetUser.name}'s account`,
      ip: getClientIp(req),
    });

    saveDb(db);
    return res.json({ success: true, report: updated });
  });

  app.delete('/api/superadmin/users/:userId/reports/:reportId', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const targetUser = (db.users || []).find((u) => u.id === req.params.userId);
    if (!targetUser) return res.status(404).json({ success: false, error: 'User not found' });

    const { bucket } = resolveUserBucket(db, targetUser);
    const target = (bucket.reports || []).find((r) => r.id === req.params.reportId);
    if (!target) return res.status(404).json({ success: false, error: 'Report not found for this user' });

    bucket.reports = (bucket.reports || []).filter((r) => r.id !== target.id);
    bucket.tombstones = mergeTombstones(bucket.tombstones, {
      reports: { [target.id]: createTombstoneTimestamp(target) },
    });
    bucket.version = (typeof bucket.version === 'number' ? bucket.version : 1) + 1;
    bucket.updatedAt = new Date().toISOString();
    invalidateReportPdf?.(target.reportNo);

    appendAuditLog(db, {
      actorType: 'super_admin',
      actorId: req.auth!.principalId,
      actorName: req.auth?.admin?.name || 'Website Owner',
      action: 'ADMIN_REPORT_DELETED',
      targetUserId: targetUser.id,
      targetAccountId: targetUser.accountId,
      details: `Deleted report ${target.reportNo} from ${targetUser.name}'s account`,
      ip: getClientIp(req),
    });

    saveDb(db);
    return res.json({ success: true, version: bucket.version, tombstones: bucket.tombstones });
  });

  // 11. Scoped User Data Management: Lab Settings
  app.put('/api/superadmin/users/:userId/settings', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const targetUser = (db.users || []).find((u) => u.id === req.params.userId);
    if (!targetUser) return res.status(404).json({ success: false, error: 'User not found' });

    const { bucket } = resolveUserBucket(db, targetUser);
    bucket.settings = {
      ...(bucket.settings || {}),
      ...(req.body || {}),
    };
    if (req.body?.labName) targetUser.labName = String(req.body.labName).trim();
    if (req.body?.address !== undefined) targetUser.address = String(req.body.address).trim();
    bucket.updatedAt = new Date().toISOString();

    appendAuditLog(db, {
      actorType: 'super_admin',
      actorId: req.auth!.principalId,
      actorName: req.auth?.admin?.name || 'Website Owner',
      action: 'ADMIN_LAB_SETTINGS_UPDATED',
      targetUserId: targetUser.id,
      targetAccountId: targetUser.accountId,
      details: `Updated lab settings for ${targetUser.name} (${targetUser.labName || targetUser.id})`,
      ip: getClientIp(req),
    });

    saveDb(db);
    return res.json({ success: true, settings: bucket.settings });
  });

  // 12. Global Patient Overview
  app.get('/api/superadmin/patients', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const userIdFilter = String(req.query.userId || '').trim();
    const search = String(req.query.search || '').trim().toLowerCase();

    const rows: any[] = [];
    for (const u of db.users || []) {
      if (userIdFilter && u.id !== userIdFilter) continue;
      const { bucket } = resolveUserBucket(db, u);
      const labName = bucket.settings?.labName || u.labName || 'Clinical Lab';
      for (const p of bucket.patients || []) {
        if (!p || p.active === false) continue;
        if (search) {
          const hay = [p.name, p.regNo, p.mobile, u.name, labName, u.accountId].filter(Boolean).join(' ').toLowerCase();
          if (!hay.includes(search)) continue;
        }
        rows.push({
          ...p,
          ownerUserId: u.id,
          ownerAccountId: u.accountId,
          ownerName: u.name,
          labName,
        });
      }
    }

    rows.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    return res.json({ success: true, patients: rows });
  });

  // 13. Global Reports Overview
  app.get('/api/superadmin/reports', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const userIdFilter = String(req.query.userId || '').trim();
    const statusFilter = String(req.query.status || 'all').trim().toLowerCase();
    const search = String(req.query.search || '').trim().toLowerCase();

    const rows: any[] = [];
    for (const u of db.users || []) {
      if (userIdFilter && u.id !== userIdFilter) continue;
      const { bucket } = resolveUserBucket(db, u);
      const labName = bucket.settings?.labName || u.labName || 'Clinical Lab';
      for (const r of bucket.reports || []) {
        if (!r || r.active === false) continue;
        if (statusFilter !== 'all' && String(r.status || '').toLowerCase() !== statusFilter) continue;
        if (search) {
          const hay = [r.reportNo, r.patientName, r.patientRegNo, r.billNo, u.name, labName, u.accountId]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(search)) continue;
        }
        rows.push({
          ...r,
          ownerUserId: u.id,
          ownerAccountId: u.accountId,
          ownerName: u.name,
          labName,
        });
      }
    }

    rows.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    return res.json({ success: true, reports: rows });
  });

  // 14. Global Billing Overview
  app.get('/api/superadmin/billing', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const userIdFilter = String(req.query.userId || '').trim();
    const search = String(req.query.search || '').trim().toLowerCase();

    let totalBilled = 0;
    let totalCollected = 0;
    let totalDue = 0;
    const records: any[] = [];

    for (const u of db.users || []) {
      if (userIdFilter && u.id !== userIdFilter) continue;
      const { bucket } = resolveUserBucket(db, u);
      const labName = bucket.settings?.labName || u.labName || 'Clinical Lab';
      for (const r of bucket.reports || []) {
        if (!r || r.active === false) continue;
        const net = Math.max(0, Number(r.totalAmount || 0) - Number(r.discount || 0));
        const paid = Math.max(0, Number(r.paidAmount || 0));
        const due = r.dueAmount !== undefined ? Math.max(0, Number(r.dueAmount)) : Math.max(0, net - paid);
        totalBilled += net;
        totalCollected += paid;
        totalDue += due;

        if (search) {
          const hay = [r.billNo, r.reportNo, r.patientName, u.name, labName, u.accountId].filter(Boolean).join(' ').toLowerCase();
          if (!hay.includes(search)) continue;
        }

        records.push({
          id: r.id,
          billNo: r.billNo || `INV-${r.reportNo}`,
          reportNo: r.reportNo,
          patientName: r.patientName,
          patientMobile: r.patientMobile,
          totalAmount: Number(r.totalAmount || 0),
          discount: Number(r.discount || 0),
          netAmount: net,
          paidAmount: paid,
          dueAmount: due,
          paymentMode: r.paymentMode || 'Cash',
          createdAt: r.createdAt,
          ownerUserId: u.id,
          ownerAccountId: u.accountId,
          ownerName: u.name,
          labName,
        });
      }
    }

    records.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    return res.json({
      success: true,
      totals: { totalBilled, totalCollected, totalDue, recordCount: records.length },
      records,
    });
  });

  // 15. Audit Logs
  app.get('/api/superadmin/audit-logs', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const search = String(req.query.search || '').trim().toLowerCase();
    const actionFilter = String(req.query.action || 'all').trim().toUpperCase();

    const logs = [...(db.auditLogs || [])]
      .filter((log) => {
        if (actionFilter !== 'ALL' && log.action !== actionFilter) return false;
        if (search) {
          const hay = [log.actorName, log.action, log.details, log.targetUserId, log.targetAccountId, log.ip]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return hay.includes(search);
        }
        return true;
      })
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    return res.json({ success: true, logs });
  });

  // 16. Super Admin Settings & Password Change
  app.put('/api/superadmin/settings', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    if (!db.admin) return res.status(404).json({ success: false, error: 'Super Admin not initialized' });

    const { name, username, email } = req.body || {};
    if (name && String(name).trim()) db.admin.name = String(name).trim();
    if (username && String(username).trim()) db.admin.username = String(username).trim().toLowerCase();
    if (email && String(email).trim()) db.admin.email = String(email).trim().toLowerCase();
    db.admin.updatedAt = new Date().toISOString();

    appendAuditLog(db, {
      actorType: 'super_admin',
      actorId: db.admin.id,
      actorName: db.admin.name,
      action: 'ADMIN_PROFILE_UPDATED',
      details: `Updated Owner profile (${db.admin.username} / ${db.admin.email})`,
      ip: getClientIp(req),
    });

    saveDb(db);
    return res.json({ success: true, admin: sanitizeAdmin(db.admin) });
  });

  // Legacy Super Admin password-change route removed — Owner authentication uses Email OTP exclusively.

  // 17. Data Protection: Environment Status, SHA-256 Manifest & Backup Snapshots (Super Admin Only)
  app.get('/api/superadmin/backups/manifest', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const ctx = getStorageContext?.();
    if (!ctx) {
      return res.status(500).json({ success: false, error: 'Storage context unavailable' });
    }
    const envInfo = detectEnvironmentInfo(ctx.dataDir, ctx.canonicalPdfsDir, db, req.headers.host);
    const { manifest } = buildBackupManifest({
      db,
      dbFile: ctx.dbFile,
      canonicalPdfsDir: ctx.canonicalPdfsDir,
      dataDir: ctx.dataDir,
      environmentTag: envInfo.environmentTag,
      isWorkspaceTemplate: envInfo.isWorkspaceTemplate,
      includePdfContent: false,
    });
    const snapshots = listDiskSnapshots(ctx.dataDir, 'backups');
    const rollbacks = listDiskSnapshots(ctx.dataDir, 'rollbacks');

    return res.json({
      success: true,
      environment: envInfo,
      manifest,
      snapshots,
      rollbacks,
    });
  });

  app.post('/api/superadmin/backups/create', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const ctx = getStorageContext?.();
    if (!ctx) {
      return res.status(500).json({ success: false, persistedPermanently: false, error: 'Storage context unavailable' });
    }
    const reason = String(req.body?.reason || 'Owner Verified Snapshot Backup').trim();
    const targetSubdir = req.body?.type === 'rollback' ? 'rollbacks' : 'backups';

    try {
      const result = createVerifiedDiskSnapshot({
        db,
        dbFile: ctx.dbFile,
        canonicalPdfsDir: ctx.canonicalPdfsDir,
        dataDir: ctx.dataDir,
        targetSubdir,
        reason,
        requestHost: req.headers.host,
      });

      const ephemeralOnly = !result.persistedPermanently;
      appendAuditLog(db, {
        actorType: 'super_admin',
        actorId: req.auth!.principalId,
        actorName: req.auth?.admin?.name || 'Website Owner',
        action: targetSubdir === 'rollbacks' ? 'ROLLBACK_SNAPSHOT_CREATED' : 'BACKUP_SNAPSHOT_CREATED',
        details: `Created verified ${targetSubdir} snapshot ${result.snapshotId} (${result.manifest.environmentTag}, persistence=${result.environment.storagePersistenceMode}, SHA-256: ${result.manifest.dbSha256.slice(0, 12)}..., Users: ${result.manifest.counts.users}, Patients: ${result.manifest.counts.patients}, Reports: ${result.manifest.counts.reports}, PDFs: ${result.copiedPdfsCount})`,
        ip: getClientIp(req),
      });
      saveDb(db);

      return res.json({
        success: true,
        snapshotId: result.snapshotId,
        snapshotDir: result.snapshotDir,
        manifest: result.manifest,
        copiedPdfsCount: result.copiedPdfsCount,
        environmentTag: result.environment.environmentTag,
        persistedPermanently: result.persistedPermanently,
        ephemeralOnly,
        storagePersistenceMode: result.environment.storagePersistenceMode,
        warning: ephemeralOnly
          ? result.environment.warning ||
            'Ephemeral disk snapshot only: container restart or redeploy will erase server disk files. Download Full Backup Bundle locally.'
          : null,
      });
    } catch (err: any) {
      appendAuditLog(db, {
        actorType: 'super_admin',
        actorId: req.auth!.principalId,
        actorName: req.auth?.admin?.name || 'Website Owner',
        action: 'BACKUP_SNAPSHOT_FAILED',
        details: `Verified snapshot failed (${targetSubdir}): ${err?.message || 'Unknown error'}`,
        ip: getClientIp(req),
      });
      try {
        saveDb(db);
      } catch {}
      return res.status(500).json({
        success: false,
        persistedPermanently: false,
        ephemeralOnly: true,
        error: err?.message || 'Backup snapshot write/verification failed.',
      });
    }
  });

  app.get('/api/superadmin/backups/download-bundle', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const ctx = getStorageContext?.();
    if (!ctx) {
      return res.status(500).json({ success: false, error: 'Storage context unavailable' });
    }

    const bundle = buildDownloadableBackupBundle({
      db,
      dbFile: ctx.dbFile,
      canonicalPdfsDir: ctx.canonicalPdfsDir,
      dataDir: ctx.dataDir,
      requestHost: req.headers.host,
    });

    appendAuditLog(db, {
      actorType: 'super_admin',
      actorId: req.auth!.principalId,
      actorName: req.auth?.admin?.name || 'Website Owner',
      action: 'BACKUP_BUNDLE_DOWNLOADED',
      details: `Downloaded full backup bundle [${bundle.environmentTag}] (SHA-256: ${bundle.manifest.dbSha256.slice(0, 12)}..., Users: ${bundle.manifest.counts.users}, Patients: ${bundle.manifest.counts.patients}, Reports: ${bundle.manifest.counts.reports}, PDFs: ${bundle.manifest.counts.canonicalPdfs})`,
      ip: getClientIp(req),
    });
    saveDb(db);

    const fileName = `LabNexusPro_${bundle.environmentTag}_BackupBundle_${new Date().toISOString().slice(0, 10)}.json`;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    return res.send(JSON.stringify(bundle, null, 2));
  });

  app.post('/api/superadmin/backups/verify', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    try {
      const verification = verifyBackupPayload(req.body?.bundle || req.body);
      appendAuditLog(db, {
        actorType: 'super_admin',
        actorId: req.auth!.principalId,
        actorName: req.auth?.admin?.name || 'Website Owner',
        action: 'BACKUP_VERIFIED',
        details: `Verified backup payload [${verification.environmentTag}] valid=${verification.valid}, checksumMatched=${verification.checksumMatched}, countsMatched=${verification.countsMatched}, SHA-256=${verification.computedDbSha256.slice(0, 12)}...`,
        ip: getClientIp(req),
      });
      saveDb(db);
      return res.json({ success: true, verification });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Backup verification failed' });
    }
  });

  app.post('/api/superadmin/staging/test-restore', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const ctx = getStorageContext?.();
    if (!ctx) {
      return res.status(500).json({ success: false, error: 'Storage context unavailable' });
    }
    try {
      const payload = req.body?.bundle || req.body;
      const report = testRestoreInStaging({
        payload,
        stagingBaseDir: path.resolve(ctx.dataDir, 'staging'),
      });
      appendAuditLog(db, {
        actorType: 'super_admin',
        actorId: req.auth!.principalId,
        actorName: req.auth?.admin?.name || 'Website Owner',
        action: 'STAGING_RESTORE_TESTED',
        details: `Staging restore test ${report.stagingId} (${report.sourceEnvironmentTag}): success=${report.success}, checksum=${report.checksumMatched}, counts=${report.countsMatched}, pdfs=${report.pdfsVerified}`,
        ip: getClientIp(req),
      });
      saveDb(db);
      return res.json({ success: true, report });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Staging restore test failed' });
    }
  });

  app.post('/api/superadmin/backups/rollback', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const ctx = getStorageContext?.();
    if (!ctx || !replaceDbInMemory) {
      return res.status(500).json({ success: false, error: 'Rollback context unavailable' });
    }

    const snapshotId = path.basename(String(req.body?.snapshotId || '').trim());
    if (!snapshotId) {
      return res.status(400).json({ success: false, error: 'Missing snapshotId for rollback.' });
    }

    const candidatePaths = [
      path.join(ctx.dataDir, 'rollbacks', snapshotId),
      path.join(ctx.dataDir, 'backups', snapshotId),
    ];
    const snapshotDir = candidatePaths.find((p) => fs.existsSync(path.join(p, 'db.json')));
    if (!snapshotDir) {
      return res.status(404).json({ success: false, error: `Snapshot "${snapshotId}" not found.` });
    }

    try {
      // Safety first: capture current state as a pre-rollback snapshot before rolling back
      const safetySnap = createVerifiedDiskSnapshot({
        db,
        dbFile: ctx.dbFile,
        canonicalPdfsDir: ctx.canonicalPdfsDir,
        dataDir: ctx.dataDir,
        targetSubdir: 'rollbacks',
        reason: `Pre-Rollback Safety Snapshot (before rolling back to ${snapshotId})`,
        requestHost: req.headers.host,
      });

      const restoredRaw = fs.readFileSync(path.join(snapshotDir, 'db.json'), 'utf-8');
      const restoredDb = JSON.parse(restoredRaw) as ExtendedServerDatabase;

      // Preserve unbroken audit log continuity across rollback
      const seenAuditIds = new Set<string>();
      const mergedAuditLogs = [...(db.auditLogs || []), ...(restoredDb.auditLogs || [])].filter((log) => {
        if (!log?.id || seenAuditIds.has(log.id)) return false;
        seenAuditIds.add(log.id);
        return true;
      });
      restoredDb.auditLogs = mergedAuditLogs.slice(0, 1000);

      // Restore canonical PDFs non-destructively (add/restore missing or snapshot PDFs without deleting existing ones)
      const snapPdfsDir = path.join(snapshotDir, 'canonical-pdfs');
      let restoredPdfsCount = 0;
      if (fs.existsSync(snapPdfsDir)) {
        if (!fs.existsSync(ctx.canonicalPdfsDir)) {
          fs.mkdirSync(ctx.canonicalPdfsDir, { recursive: true, mode: 0o777 });
        }
        for (const file of fs.readdirSync(snapPdfsDir)) {
          if (!file.toLowerCase().endsWith('.pdf')) continue;
          const destinationPath = path.join(ctx.canonicalPdfsDir, file);
          try {
            fs.copyFileSync(
              path.join(snapPdfsDir, file),
              destinationPath,
              fs.constants.COPYFILE_EXCL
            );
            restoredPdfsCount++;
          } catch (error: any) {
            if (error?.code !== 'EEXIST') throw error;
          }
        }
      }

      appendAuditLog(restoredDb, {
        actorType: 'super_admin',
        actorId: req.auth!.principalId,
        actorName: req.auth?.admin?.name || 'Website Owner',
        action: 'DATABASE_ROLLED_BACK',
        details: `Rolled back database to snapshot ${snapshotId} (Safety backup saved as ${safetySnap.snapshotId}, PDFs restored: ${restoredPdfsCount})`,
        ip: getClientIp(req),
      });

      replaceDbInMemory(restoredDb);
      saveDb(restoredDb);

      return res.json({
        success: true,
        message: `Database rolled back to ${snapshotId}. Previous state preserved in ${safetySnap.snapshotId}.`,
        safetySnapshotId: safetySnap.snapshotId,
        restoredPdfsCount,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Rollback failed' });
    }
  });
}
