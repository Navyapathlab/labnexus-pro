import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import os from 'os';
import 'dotenv/config';
import { fileURLToPath } from 'url';
import { processBackendCalculation, processBackendReportCalculation } from './src/server/calculationService.ts';
import { generateBackendReportPdf } from './src/server/pdfReportService.ts';
import { OFFICIAL_PRODUCT_KEYS_SET } from './src/data/productKeysList.ts';
import type {
  ServerAuditLog,
  ServerSessionRecord,
  ServerSuperAdmin,
} from './src/server/authSecurity.ts';
import {
  createOfflineQueueContinuityCanary,
  deriveOfflineQueueKeyForUser,
  generateLoginCode10,
  generateSessionToken,
  getClientIp,
  getOfflineQueueSecretStatus,
  hashSecret,
  hashToken,
  normalizeDigits,
  sanitizeAdmin,
  sanitizeUser,
  verifyOfflineQueueContinuityCanary,
  verifySecret,
} from './src/server/authSecurity.ts';
import type {
  AuthenticatedRequest,
  ExtendedServerDatabase,
  LabBucket,
} from './src/server/superAdminRoutes.ts';
import { registerSuperAdminRoutes } from './src/server/superAdminRoutes.ts';
import {
  buildBackupManifest,
  createVerifiedDiskSnapshot,
  detectEnvironmentInfo,
  verifyBackupPayload,
} from './src/server/dataProtectionService.ts';
import {
  consumeEmailOtpCode,
  getCachedSmtpVerification,
  getOtpGatewayStatus,
  isValidEmail,
  maskEmailAddress,
  normalizeEmail,
  sendRealEmailOtp,
  verifyEmailOtpCode,
  verifySmtpConnection,
} from './src/server/otpService.ts';
import type { OtpPurpose } from './src/server/otpService.ts';
import { verifyFirebaseIdToken } from './src/server/firebaseTokenVerifier.ts';
import {
  isCloudSyncRelayOriginAllowed,
  resolveCloudSyncRelayAllowedOrigins,
} from './src/server/cloudSyncRelayPolicy.ts';
import {
  applyBillingAmendmentToReport,
  filterWorkspaceSnapshotByTombstones,
  mergeOperatorsAndRoleThreeWay,
  mergeReportBillingAmendments,
  mergeTombstones,
  shouldBlockEmptyOverwrite,
} from './src/utils/syncMerger.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Data directory for persistent storage
let DATA_DIR = process.env.PATHOXPERT_DATA_DIR || path.resolve(__dirname, 'server-data');
let DB_FILE = path.resolve(DATA_DIR, 'db.json');
// Canonical PDF storage for unified report delivery across Preview, Download, and Share
let CANONICAL_PDFS_DIR = path.resolve(DATA_DIR, 'canonical-pdfs');

function configureStoragePaths(overrideDataDir?: string) {
  const nextDir = overrideDataDir || process.env.PATHOXPERT_DATA_DIR;
  if (nextDir && nextDir !== DATA_DIR) {
    DATA_DIR = path.resolve(nextDir);
    DB_FILE = path.resolve(DATA_DIR, 'db.json');
    CANONICAL_PDFS_DIR = path.resolve(DATA_DIR, 'canonical-pdfs');
  }
}

// Ensure data directory exists with full permissions; fall back to tmpdir if container path is read-only
function ensureDataDirectories() {
  const tryPrepareDir = (dir: string): boolean => {
    try {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true, mode: 0o777 });
      }
      try { fs.chmodSync(dir, 0o777); } catch {}
      fs.accessSync(dir, fs.constants.W_OK);
      return true;
    } catch {
      return false;
    }
  };

  if (!tryPrepareDir(DATA_DIR)) {
    const fallbackDir = path.join(os.tmpdir(), 'pathoxpert-server-data');
    console.warn(`[Storage] DATA_DIR (${DATA_DIR}) is not writable; falling back to ${fallbackDir}`);
    const previousDbFile = DB_FILE;
    DATA_DIR = fallbackDir;
    DB_FILE = path.resolve(DATA_DIR, 'db.json');
    CANONICAL_PDFS_DIR = path.resolve(DATA_DIR, 'canonical-pdfs');
    tryPrepareDir(DATA_DIR);
    try {
      if (!fs.existsSync(DB_FILE) && fs.existsSync(previousDbFile)) {
        fs.copyFileSync(previousDbFile, DB_FILE);
      }
    } catch {}
  }

  tryPrepareDir(CANONICAL_PDFS_DIR);
}

ensureDataDirectories();

// In-memory + persistent disk store
export interface ServerUser {
  id: string;
  accountId?: string;
  name: string;
  username?: string;
  email?: string;
  emailVerified?: boolean;
  emailVerifiedAt?: string;
  firebaseUid?: string;
  labName?: string;
  address?: string;
  mobile: string;
  loginCode?: string;
  loginCodeHash?: string;
  productKey?: string;
  role: string;
  password?: string;
  passwordHash?: string;
  active?: boolean;
  status?: 'active' | 'blocked';
  blockedAt?: string;
  blockedReason?: string;
  registrationDate?: string;
  createdAt: string;
  lastLogin?: string;
  loginCount?: number;
  lastLoginIp?: string;
  profileCompleted?: boolean;
}

export interface ServerLicense {
  isActivated: boolean;
  productKey: string;
  activatedAt: string;
  expiresAt: string;
  adminPassword?: string;
  usedKeys: Record<string, { key: string; usedAt: string; labName?: string }>;
}

type ServerDatabase = ExtendedServerDatabase;

function generateAccountId(mobile: string): string {
  const prefix = mobile ? mobile.slice(-4) : Math.floor(1000 + Math.random() * 9000).toString();
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `PX-${prefix}-${randomSuffix}`;
}

function appendAuditLog(
  db: ServerDatabase,
  entry: Omit<ServerAuditLog, 'id' | 'timestamp'>
): ServerAuditLog {
  if (!Array.isArray(db.auditLogs)) {
    db.auditLogs = [];
  }
  const log: ServerAuditLog = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  db.auditLogs.unshift(log);
  if (db.auditLogs.length > 1000) {
    db.auditLogs = db.auditLogs.slice(0, 1000);
  }
  return log;
}

function resolveUserBucket(db: ServerDatabase, user: ServerUser): { key: string; bucket: LabBucket } {
  if (!db.userLabData || typeof db.userLabData !== 'object') {
    db.userLabData = {};
  }

  const cleanMobile = normalizeDigits(user.mobile);
  const cleanEmail = normalizeEmail(user.email);
  const isMasterAccount = user.id === 'usr-admin-master';
  const candidateKeys = (
    isMasterAccount
      ? [
          user.id,
          cleanMobile,
          user.accountId,
          user.username ? user.username.toLowerCase() : '',
        ]
      : [user.id, user.accountId]
  ).filter(Boolean) as string[];

  let bucket = db.userLabData[user.id];
  if (!bucket) {
    for (const k of candidateKeys) {
      const candidateBucket = k !== user.id ? db.userLabData[k] : undefined;
      if (
        candidateBucket &&
        (!candidateBucket.userId || candidateBucket.userId === user.id)
      ) {
        bucket = candidateBucket;
        db.userLabData[user.id] = bucket;
        break;
      }
    }
  }

  if (!bucket) {
    bucket = {
      userId: user.id,
      accountId: user.accountId,
      ...(cleanEmail ? { email: cleanEmail } : {}),
      version: 1,
      patients: [],
      doctors: [],
      tests: [],
      reports: [],
      settings: {
        labName: user.labName || 'LabNexus Pro Diagnostics',
        phone: cleanMobile,
        email: cleanEmail || user.email || '',
        address: user.address || '',
      },
      collectionCentres: [],
      language: 'en',
      userRole: user.role || 'Administrator',
      operators: [
        {
          id: user.id,
          name: user.name || 'Administrator',
          email: cleanEmail || user.email || '',
          mobile: cleanMobile,
          role: user.role || 'Administrator',
          active: user.active !== false,
        },
      ],
      financialSessions: [],
      financialSessionArchives: {},
      tombstones: {},
      reportBillingAmendments: {},
      updatedAt: new Date().toISOString(),
    };
    db.userLabData[user.id] = bucket;
  }

  if (typeof bucket.version !== 'number') {
    bucket.version = 1;
  }
  if (!Array.isArray(bucket.financialSessions)) {
    bucket.financialSessions = [];
  }
  if (!bucket.financialSessionArchives || typeof bucket.financialSessionArchives !== 'object') {
    bucket.financialSessionArchives = {};
  }

  bucket.userId = user.id;
  if (user.accountId) bucket.accountId = user.accountId;
  if (cleanEmail) bucket.email = cleanEmail;
  if (!bucket.userRole) {
    bucket.userRole = user.role || 'Administrator';
  }

  // Synchronize account-scoped license state if present in db.userLicenses
  const scopedUserLicense = db.userLicenses?.[user.id];
  if (scopedUserLicense && typeof scopedUserLicense === 'object') {
    bucket.license = {
      isActivated: Boolean(scopedUserLicense.isActivated),
      productKey: scopedUserLicense.productKey || '',
      activatedAt: scopedUserLicense.activatedAt || '',
      expiresAt: scopedUserLicense.expiresAt || '',
      ...(bucket.license && typeof bucket.license === 'object' ? bucket.license : {}),
      ...(scopedUserLicense.productKey
        ? {
            isActivated: Boolean(scopedUserLicense.isActivated),
            productKey: scopedUserLicense.productKey,
            activatedAt: scopedUserLicense.activatedAt || '',
            expiresAt: scopedUserLicense.expiresAt || '',
          }
        : {}),
    };
    const scopedUsedKeys = Object.keys(scopedUserLicense.usedKeys || {});
    if (scopedUsedKeys.length > 0) {
      const existingUsed = Array.isArray(bucket.usedKeys) ? bucket.usedKeys : [];
      bucket.usedKeys = Array.from(new Set([...existingUsed, ...scopedUsedKeys]));
    }
  }

  const stampRecordIdentity = (rec: any) => {
    if (!rec || typeof rec !== 'object') return;
    if (!rec.userId) rec.userId = user.id;
    if (user.accountId && !rec.accountId) rec.accountId = user.accountId;
    if (cleanEmail && !rec.ownerEmail) rec.ownerEmail = cleanEmail;
  };

  if (Array.isArray(bucket.patients)) {
    bucket.patients.forEach(stampRecordIdentity);
  }
  if (Array.isArray(bucket.doctors)) {
    bucket.doctors.forEach(stampRecordIdentity);
  }
  if (Array.isArray(bucket.tests)) {
    bucket.tests.forEach(stampRecordIdentity);
  }
  if (Array.isArray(bucket.reports)) {
    bucket.reports.forEach(stampRecordIdentity);
  }
  if (Array.isArray(bucket.financialSessions)) {
    bucket.financialSessions.forEach(stampRecordIdentity);
  }

  return { key: user.id, bucket };
}

function syncSuperAdminFromEnv(db: ServerDatabase): boolean {
  // Never overwrite or reset an already-configured Owner Setup
  const existingEmail =
    db.admin?.email ||
    (db.admin?.username && isValidEmail(db.admin.username) ? normalizeEmail(db.admin.username) : '');
  if (db.admin && existingEmail) {
    return false;
  }

  const rawEnvEmail = (process.env.SUPER_ADMIN_EMAIL || '').trim();
  const cleanEnvEmail = isValidEmail(rawEnvEmail) ? normalizeEmail(rawEnvEmail) : '';
  const envPass = (process.env.SUPER_ADMIN_PASSWORD || '').trim();

  // Support passwordless Email OTP Owner bootstrap when SUPER_ADMIN_EMAIL is configured,
  // or legacy env bootstrap when SUPER_ADMIN_PASSWORD is also provided.
  if (cleanEnvEmail) {
    const username = (process.env.SUPER_ADMIN_USERNAME || 'owner').trim().toLowerCase();
    const name = (process.env.SUPER_ADMIN_NAME || 'Website Owner').trim();
    const existing = db.admin;
    db.admin = {
      id: existing?.id || 'owner-super-admin',
      username,
      email: cleanEnvEmail,
      name,
      role: 'SUPER_ADMIN',
      passwordHash: envPass.length >= 6 ? hashSecret(envPass) : existing?.passwordHash,
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lastLogin: existing?.lastLogin,
      lastLoginIp: existing?.lastLoginIp,
    };
    return true;
  }
  return false;
}

// Default initial database fallback for brand-new installations.
// Never seeds hardcoded default credentials; existing databases (including usr-admin-master)
// are loaded untouched by loadDatabase().
export function getInitialDatabase(): ServerDatabase {
  const initialDb: ServerDatabase = {
    users: [],
    admin: null,
    userSessions: [],
    auditLogs: [],
    license: {
      isActivated: true,
      productKey: 'PERMANENT-LIFETIME-ACCESS',
      activatedAt: new Date().toISOString(),
      expiresAt: 'Permanent Lifetime Access',
      usedKeys: {},
    },
    userLicenses: {},
    publicReportIndex: {},
    userLabData: {},
  };
  syncSuperAdminFromEnv(initialDb);
  return initialDb;
}

function loadDatabase(): ServerDatabase {
  ensureDataDirectories();
  const readDatabaseFile = (file: string): { exists: false } | { exists: true; parsed: any } => {
    let rawContent: string;
    try {
      rawContent = fs.readFileSync(file, 'utf-8');
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') {
        return { exists: false };
      }
      const detail = err instanceof Error ? err.message : String(err);
      throw new Error(`[Database] Could not read existing ${path.basename(file)}; startup aborted to preserve data. ${detail}`);
    }

    let parsed: any;
    try {
      parsed = JSON.parse(rawContent);
    } catch (err) {
      if (file === DB_FILE) {
        const corruptCopy = `${DB_FILE}.corrupt.${Date.now()}`;
        try {
          fs.copyFileSync(DB_FILE, corruptCopy);
          console.warn(`[Database] Preserved unreadable DB file at ${corruptCopy}`);
        } catch (copyErr) {
          console.warn('[Database] Could not preserve a forensic copy of the unreadable DB file:', copyErr);
        }
      }
      const detail = err instanceof Error ? err.message : String(err);
      throw new Error(`[Database] Existing ${path.basename(file)} is invalid; startup aborted to preserve data. ${detail}`);
    }

    const isRecord = (value: unknown) =>
      value !== null && typeof value === 'object' && !Array.isArray(value);
    if (
      !isRecord(parsed) ||
      !Array.isArray(parsed.users) ||
      (parsed.userSessions !== undefined && !Array.isArray(parsed.userSessions)) ||
      (parsed.auditLogs !== undefined && !Array.isArray(parsed.auditLogs)) ||
      (parsed.admin !== undefined && parsed.admin !== null && !isRecord(parsed.admin)) ||
      (parsed.license !== undefined && parsed.license !== null && !isRecord(parsed.license)) ||
      (parsed.userLicenses !== undefined && !isRecord(parsed.userLicenses)) ||
      (parsed.publicReportIndex !== undefined && !isRecord(parsed.publicReportIndex)) ||
      (parsed.userLabData !== undefined && !isRecord(parsed.userLabData))
    ) {
      throw new Error(`[Database] Existing ${path.basename(file)} has an invalid structure; startup aborted to preserve data.`);
    }

    return { exists: true, parsed };
  };

  const primary = readDatabaseFile(DB_FILE);
  let parsed: any;
  if (primary.exists) {
    parsed = primary.parsed;
  } else {
    const backup = readDatabaseFile(`${DB_FILE}.bak`);
    if (backup.exists) {
      parsed = backup.parsed;
      console.log('[Database] Restored database from db.json.bak because the primary file is missing.');
    } else {
      const initialDb = getInitialDatabase();
      saveDatabase(initialDb);
      return initialDb;
    }
  }

  const users: ServerUser[] = parsed.users;
  let hasChanges = false;

  users.forEach((u) => {
    if (!u.id) {
      u.id = `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      hasChanges = true;
    }
    if (!u.accountId) {
      u.accountId = generateAccountId(u.mobile || u.username || '1000');
      hasChanges = true;
    }
    if (!u.registrationDate) {
      u.registrationDate = u.createdAt || new Date().toISOString();
      hasChanges = true;
    }
    const computedStatus = u.active === false || u.status === 'blocked' ? 'blocked' : 'active';
    if (u.status !== computedStatus || u.active !== (computedStatus === 'active')) {
      u.status = computedStatus;
      u.active = computedStatus === 'active';
      hasChanges = true;
    }
    if (u.role === 'SUPER_ADMIN') {
      // Enforce strict separation: lab users cannot hold SUPER_ADMIN role
      u.role = 'Administrator';
      hasChanges = true;
    }
    if (u.password && !u.passwordHash) {
      u.passwordHash = hashSecret(u.password);
      delete u.password;
      hasChanges = true;
    } else if (u.password && u.passwordHash) {
      delete u.password;
      hasChanges = true;
    }
    if (u.loginCode && !u.loginCodeHash) {
      u.loginCodeHash = hashSecret(u.loginCode);
      delete u.loginCode;
      hasChanges = true;
    } else if (u.loginCode && u.loginCodeHash) {
      delete u.loginCode;
      hasChanges = true;
    }
  });

  const nowMs = Date.now();
  const validSessions: ServerSessionRecord[] = Array.isArray(parsed.userSessions)
    ? parsed.userSessions.filter((s: any) => s && s.tokenHash && new Date(s.expiresAt).getTime() > nowMs)
    : [];
  if (Array.isArray(parsed.userSessions) && validSessions.length !== parsed.userSessions.length) {
    hasChanges = true;
  }

  const dbObj: ServerDatabase = {
    users,
    admin: parsed.admin && typeof parsed.admin === 'object' ? parsed.admin : null,
    userSessions: validSessions,
    auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    license: parsed.license && typeof parsed.license === 'object' ? parsed.license : undefined,
    ...(parsed.userLicenses && typeof parsed.userLicenses === 'object'
      ? { userLicenses: parsed.userLicenses }
      : {}),
    ...(parsed.publicReportIndex && typeof parsed.publicReportIndex === 'object'
      ? { publicReportIndex: parsed.publicReportIndex }
      : {}),
    userLabData: parsed.userLabData && typeof parsed.userLabData === 'object' ? parsed.userLabData : {}
  };

  if (syncSuperAdminFromEnv(dbObj)) {
    hasChanges = true;
  }

  // Link/migrate user lab data buckets to canonical user.id while preserving old data
  users.forEach((u) => {
    const beforeHasCanonical = Boolean(dbObj.userLabData[u.id]);
    resolveUserBucket(dbObj, u);
    if (!beforeHasCanonical) hasChanges = true;
  });

  // Note: Existing patient, report, and canonical PDF records are preserved untouched.
  // Name-based auto-deletion filters have been removed to prevent data loss.

  if (hasChanges) saveDatabase(dbObj);
  return dbObj;
}

function saveDatabase(db: ServerDatabase) {
  ensureDataDirectories();
  try {
    const jsonStr = JSON.stringify(db, null, 2);
    const tmpFile = `${DB_FILE}.tmp.${Date.now()}`;

    // Step 1: Write to unique temp file
    fs.writeFileSync(tmpFile, jsonStr, { encoding: 'utf-8', mode: 0o666 });

    // Step 2: Atomic rename (guarantees file is never half-written or corrupted)
    fs.renameSync(tmpFile, DB_FILE);
    try { fs.chmodSync(DB_FILE, 0o666); } catch {}

    // Step 3: Keep mirror backup for instant self-healing
    const bakFile = `${DB_FILE}.bak`;
    try {
      fs.copyFileSync(DB_FILE, bakFile);
      try { fs.chmodSync(bakFile, 0o666); } catch {}
    } catch {}
  } catch (err) {
    console.error('[Storage] Atomic write failed, attempting direct write fallback:', err);
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), { encoding: 'utf-8', mode: 0o666 });
      try { fs.chmodSync(DB_FILE, 0o666); } catch {}
    } catch (fallbackErr) {
      console.error('[Storage] Critical: Direct write to DB_FILE also failed:', fallbackErr);
      throw new Error('Database persistence failed after atomic and direct-write attempts.');
    }
  }
}

function saveDatabaseForResponse(db: ServerDatabase, res: Response): boolean {
  try {
    saveDatabase(db);
    return true;
  } catch (error) {
    console.error('[Storage] Database persistence failed before responding:', error);
    res.status(500).json({ success: false, error: 'Database persistence failed.' });
    return false;
  }
}

export interface StartServerOptions {
  port?: number;
  host?: string;
  dataDir?: string;
  distDir?: string;
}

async function startServer(options: StartServerOptions = {}) {
  configureStoragePaths(options.dataDir);
  ensureDataDirectories();

  const app = express();
  app.use((req: Request, res: Response, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    next();
  });
  app.use(express.json({ limit: '50mb' }));

  let db = loadDatabase();
  const AUTH_SESSION_COOKIE = 'pathoxpert_auth_session_v1';

  const readAuthCookie = (req: Request): string | null => {
    const cookieHeader = String(req.headers.cookie || '');
    for (const part of cookieHeader.split(';')) {
      const separator = part.indexOf('=');
      if (separator < 0 || part.slice(0, separator).trim() !== AUTH_SESSION_COOKIE) continue;
      try {
        return decodeURIComponent(part.slice(separator + 1).trim());
      } catch {
        return null;
      }
    }
    return null;
  };

  const setAuthSessionCookie = (
    req: Request,
    res: Response,
    token: string,
    persistent: boolean,
    expiresAt?: string
  ): void => {
    const secure = req.secure ? '; Secure' : '';
    const expiryMs = expiresAt ? new Date(expiresAt).getTime() - Date.now() : 0;
    const maxAge = persistent && Number.isFinite(expiryMs) && expiryMs > 0
      ? `; Max-Age=${Math.floor(expiryMs / 1000)}`
      : '';
    res.append(
      'Set-Cookie',
      `${AUTH_SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict${maxAge}${secure}`
    );
  };

  const clearAuthSessionCookie = (req: Request, res: Response): void => {
    const secure = req.secure ? '; Secure' : '';
    res.append(
      'Set-Cookie',
      `${AUTH_SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT${secure}`
    );
  };

  const extractBearerToken = (req: Request): string => {
    const authHeader = String(req.headers.authorization || '').trim();
    if (authHeader.toLowerCase().startsWith('bearer ')) {
      return authHeader.slice(7).trim();
    }
    const headerToken = String(req.headers['x-auth-token'] || '').trim();
    return headerToken || readAuthCookie(req) || '';
  };

  const createSessionRecord = (
    principalType: 'user' | 'super_admin',
    principalId: string,
    role: string,
    req: Request,
    accountId?: string
  ): string => {
    const { rawToken, tokenHash } = generateSessionToken();
    const now = Date.now();
    const expiresMs = principalType === 'super_admin'
      ? 24 * 60 * 60 * 1000
      : 7 * 24 * 60 * 60 * 1000;
    const record: ServerSessionRecord = {
      sessionId: `sess-${now}-${Math.random().toString(36).slice(2, 7)}`,
      tokenHash,
      principalType,
      principalId,
      userId: principalType === 'user' ? principalId : undefined,
      accountId,
      role,
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + expiresMs).toISOString(),
      lastSeenAt: new Date(now).toISOString(),
      ip: getClientIp(req),
      userAgent: String(req.headers['user-agent'] || '').slice(0, 160),
    };
    if (!Array.isArray(db.userSessions)) db.userSessions = [];
    db.userSessions = db.userSessions
      .filter((s) => new Date(s.expiresAt).getTime() > now)
      .slice(0, 500);
    db.userSessions.unshift(record);
    return rawToken;
  };

  const resolveAuthContext = (
    req: AuthenticatedRequest
  ): { ok: true; auth: NonNullable<AuthenticatedRequest['auth']> } | { ok: false; status: number; error: string; blocked?: boolean } => {
    const rawToken = extractBearerToken(req);
    if (!rawToken) {
      return { ok: false, status: 401, error: 'Authentication required. Please log in.' };
    }
    const tokenHash = hashToken(rawToken);
    const nowMs = Date.now();
    const session = (db.userSessions || []).find(
      (s) => s.tokenHash === tokenHash && new Date(s.expiresAt).getTime() > nowMs
    );
    if (!session) {
      return { ok: false, status: 401, error: 'Session expired or invalid. Please log in again.' };
    }

    if (session.principalType === 'super_admin') {
      if (!db.admin || db.admin.id !== session.principalId) {
        return { ok: false, status: 401, error: 'Super Admin session invalid.' };
      }
      session.lastSeenAt = new Date().toISOString();
      return {
        ok: true,
        auth: {
          session,
          principalType: 'super_admin',
          principalId: db.admin.id,
          role: 'SUPER_ADMIN',
          admin: db.admin,
        },
      };
    }

    const user = (db.users || []).find((u) => u.id === session.principalId);
    if (!user) {
      return { ok: false, status: 401, error: 'Account not found.' };
    }
    if (user.active === false || user.status === 'blocked') {
      db.userSessions = (db.userSessions || []).filter((s) => s.tokenHash !== tokenHash);
      saveDatabase(db);
      return {
        ok: false,
        status: 403,
        blocked: true,
        error: 'Your account has been blocked by the Administrator. Please contact support.',
      };
    }

    session.lastSeenAt = new Date().toISOString();
    return {
      ok: true,
      auth: {
        session,
        principalType: 'user',
        principalId: user.id,
        userId: user.id,
        role: user.role || 'Administrator',
        user,
      },
    };
  };

  const requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const result = resolveAuthContext(req);
    if ('error' in result) {
      return res.status(result.status).json({
        success: false,
        error: result.error,
        blocked: result.blocked || false,
      });
    }
    req.auth = result.auth;
    next();
  };

  const requireSuperAdmin = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const result = resolveAuthContext(req);
    if ('error' in result) {
      return res.status(result.status).json({
        success: false,
        error: result.error,
      });
    }
    if (result.auth.principalType !== 'super_admin' || result.auth.role !== 'SUPER_ADMIN') {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Owner / Super Admin authorization required.',
      });
    }
    req.auth = result.auth;
    next();
  };

  app.get(['/health', '/api/health'], (req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  // Read-only, zero-secret-exposure in-memory offline queue restart continuity diagnostic endpoints
  app.get('/api/health/offline-queue-continuity', async (_req: Request, res: Response) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const canary = await createOfflineQueueContinuityCanary();
      return res.json({
        success: true,
        ...canary,
      });
    } catch {
      return res.status(500).json({
        success: false,
        error: 'Failed to generate offline queue continuity canary.',
      });
    }
  });

  app.post('/api/health/offline-queue-continuity', async (req: Request, res: Response) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const envelope = req.body?.envelope || req.body;
      const result = await verifyOfflineQueueContinuityCanary(envelope);
      return res.json({
        success: true,
        ...result,
      });
    } catch {
      return res.status(500).json({
        success: false,
        error: 'Failed to verify offline queue continuity canary.',
      });
    }
  });

  // ==========================================
  // API: Database Export, Backup & Direct File Download
  // ==========================================
  // Health and Storage Diagnostic for server-data folder (Super Admin Protected + Environment Tagged)
  app.get(['/api/server-data/health', '/api/server-data/status'], requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    try {
      ensureDataDirectories();
      const dataDirExists = fs.existsSync(DATA_DIR);
      const dbFileExists = fs.existsSync(DB_FILE);
      const bakFileExists = fs.existsSync(`${DB_FILE}.bak`);
      const canonicalDirExists = fs.existsSync(CANONICAL_PDFS_DIR);
      const envInfo = detectEnvironmentInfo(DATA_DIR, CANONICAL_PDFS_DIR, db, req.headers.host);

      let dbStat = null;
      if (dbFileExists) {
        const s = fs.statSync(DB_FILE);
        dbStat = { sizeBytes: s.size, mtime: s.mtime.toISOString() };
      }

      // Test active write capability
      let writeOk = false;
      try {
        const testFile = path.resolve(DATA_DIR, `.write_check_${Date.now()}`);
        fs.writeFileSync(testFile, 'LabNexus Pro Storage Healthy', 'utf-8');
        fs.unlinkSync(testFile);
        writeOk = true;
      } catch (wErr: any) {
        console.warn('[Storage Check] Write check failed:', wErr);
        writeOk = false;
      }

      return res.json({
        success: true,
        healthy: dataDirExists && dbFileExists && writeOk,
        environment: envInfo,
        storagePath: DATA_DIR,
        dbFilePath: DB_FILE,
        isWritable: writeOk,
        dbFile: dbStat,
        backupFileExists: bakFileExists,
        canonicalPdfs: {
          exists: canonicalDirExists,
          path: CANONICAL_PDFS_DIR,
          fileCount: canonicalDirExists ? fs.readdirSync(CANONICAL_PDFS_DIR).length : 0
        },
        memoryDatabase: {
          usersCount: db.users?.length || 0,
          userLabDataKeys: Object.keys(db.userLabData || {}),
          licenseActive: !!db.license?.isActivated
        }
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Storage check error' });
    }
  });

  // ==========================================
  // API: Database Export, Backup & Direct File Download (Super Admin Protected + Audit Logged + SHA-256)
  // ==========================================
  app.get([
    '/server-data/db.json',
    '/api/server-data/db.json',
    '/api/database/db.json',
    '/api/database/download',
    '/api/database/backup',
    '/api/backup/download'
  ], requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    try {
      const currentDb = (db && Array.isArray(db.users) && db.users.length > 0) ? db : loadDatabase();
      const envInfo = detectEnvironmentInfo(DATA_DIR, CANONICAL_PDFS_DIR, currentDb, req.headers.host);
      const { manifest, exportedDb } = buildBackupManifest({
        db: currentDb,
        dbFile: DB_FILE,
        canonicalPdfsDir: CANONICAL_PDFS_DIR,
        dataDir: DATA_DIR,
        environmentTag: envInfo.environmentTag,
        isWorkspaceTemplate: envInfo.isWorkspaceTemplate,
        includePdfContent: false,
      });

      appendAuditLog(currentDb, {
        actorType: 'super_admin',
        actorId: req.auth!.principalId,
        actorName: req.auth?.admin?.name || 'Website Owner',
        action: 'DATABASE_BACKUP_DOWNLOADED',
        details: `Exported DB JSON [${envInfo.environmentTag}] SHA-256=${manifest.dbSha256.slice(0, 12)}... (Users: ${manifest.counts.users}, Patients: ${manifest.counts.patients}, Reports: ${manifest.counts.reports})`,
        ip: getClientIp(req),
      });
      saveDatabase(currentDb);

      const jsonContent = JSON.stringify(exportedDb, null, 2);

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="LabNexusPro_${envInfo.environmentTag}_db.json"`);
      res.setHeader('X-Backup-SHA256', manifest.dbSha256);
      res.setHeader('X-Backup-Environment', envInfo.environmentTag);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, X-Backup-SHA256, X-Backup-Environment');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      return res.send(jsonContent);
    } catch (err: any) {
      console.error('[API Database Download] Error:', err);
      return res.status(500).json({ success: false, error: err?.message || 'Failed to export database' });
    }
  });

  // Restore/Import database into server-data/db.json (Strictly Super Admin Protected + Pre-Restore Rollback Snapshot + Audit Logged)
  app.post(['/api/database/restore', '/api/server-data/restore'], requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    try {
      const incomingData = req.body;
      if (!incomingData || typeof incomingData !== 'object') {
        return res.status(400).json({ success: false, error: 'Invalid database payload' });
      }

      // Mandatory Pre-Restore Rollback Snapshot so existing state is NEVER lost
      const rollbackSnap = createVerifiedDiskSnapshot({
        db,
        dbFile: DB_FILE,
        canonicalPdfsDir: CANONICAL_PDFS_DIR,
        dataDir: DATA_DIR,
        targetSubdir: 'rollbacks',
        reason: 'Automatic Pre-Restore Rollback Snapshot',
        requestHost: req.headers.host,
      });

      if (incomingData.data && typeof incomingData.data === 'object') {
        const clientData = incomingData.data;
        const targetKey = String(incomingData.targetUserId || 'usr-admin-master');
        const existingBucket = db.userLabData[targetKey];
        const nextVersion = (typeof existingBucket?.version === 'number' ? existingBucket.version : 1) + 1;
        db.userLabData[targetKey] = {
          userId: targetKey,
          version: nextVersion,
          patients: Array.isArray(clientData.patients) ? clientData.patients : [],
          doctors: Array.isArray(clientData.doctors) ? clientData.doctors : [],
          tests: Array.isArray(clientData.tests) ? clientData.tests : [],
          reports: Array.isArray(clientData.reports) ? clientData.reports : [],
          settings: clientData.settings || {},
          financialSessions: Array.isArray(clientData.financialSessions)
            ? clientData.financialSessions
            : (existingBucket?.financialSessions || []),
          financialSessionArchives:
            clientData.financialSessionArchives && typeof clientData.financialSessionArchives === 'object'
              ? { ...(existingBucket?.financialSessionArchives || {}), ...clientData.financialSessionArchives }
              : (existingBucket?.financialSessionArchives || {}),
          updatedAt: new Date().toISOString()
        };

        appendAuditLog(db, {
          actorType: 'super_admin',
          actorId: req.auth!.principalId,
          actorName: req.auth?.admin?.name || 'Website Owner',
          action: 'USER_BUCKET_RESTORED',
          targetUserId: targetKey,
          details: `Restored lab bucket for ${targetKey} (Rollback snapshot: ${rollbackSnap.snapshotId})`,
          ip: getClientIp(req),
        });
      } else {
        const verification = verifyBackupPayload(incomingData);
        if (!verification.valid) {
          return res.status(400).json({
            success: false,
            error: 'Backup checksum/count verification failed.',
            verification,
          });
        }

        const sourceDb =
          incomingData.format === 'LabNexusPro_Full_Backup_Bundle_v1' && incomingData.database
            ? incomingData.database
            : incomingData;

        if (Array.isArray(sourceDb.users)) {
          // Preserve existing passwordHash / loginCodeHash if restored JSON was sanitized
          const existingById = new Map((db.users || []).map((u) => [u.id, u]));
          db.users = sourceDb.users.map((incomingUser: any) => {
            const prev = existingById.get(incomingUser.id);
            return {
              ...incomingUser,
              passwordHash: incomingUser.passwordHash || prev?.passwordHash,
              loginCodeHash: incomingUser.loginCodeHash || prev?.loginCodeHash,
            };
          });
        }
        if (sourceDb.license) db.license = sourceDb.license;
        if (sourceDb.userLabData && typeof sourceDb.userLabData === 'object') {
          db.userLabData = sourceDb.userLabData;
        }

        if (incomingData.format === 'LabNexusPro_Full_Backup_Bundle_v1' && Array.isArray(incomingData.canonicalPdfs)) {
          ensureDataDirectories();
          for (const pdf of incomingData.canonicalPdfs) {
            if (!pdf?.filename || !pdf?.contentBase64) continue;
            const safeName = path.basename(pdf.filename);
            fs.writeFileSync(path.join(CANONICAL_PDFS_DIR, safeName), Buffer.from(pdf.contentBase64, 'base64'));
          }
        }

        appendAuditLog(db, {
          actorType: 'super_admin',
          actorId: req.auth!.principalId,
          actorName: req.auth?.admin?.name || 'Website Owner',
          action: 'FULL_DATABASE_RESTORED',
          details: `Restored full snapshot [${verification.environmentTag}] SHA-256=${verification.computedDbSha256.slice(0, 12)}... (Rollback snapshot: ${rollbackSnap.snapshotId})`,
          ip: getClientIp(req),
        });
      }

      saveDatabase(db);
      return res.json({
        success: true,
        message: 'Database restored safely with rollback snapshot.',
        rollbackSnapshotId: rollbackSnap.snapshotId,
        updatedAt: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error('[API Database Restore] Error:', err);
      return res.status(500).json({ success: false, error: err?.message || 'Failed to restore database' });
    }
  });

  // ==========================================
  // API: Two-Way Authentication (USER + OWNER / SUPER ADMIN) & Session Management
  // ==========================================

  // Owner / Super Admin Setup Status (Never exposes credentials, never mutates existing setup)
  app.get('/api/auth/owner/status', (_req: Request, res: Response) => {
    const ownerEmail =
      db.admin?.email ||
      (db.admin?.username && isValidEmail(db.admin.username) ? normalizeEmail(db.admin.username) : '');
    const configured = Boolean(ownerEmail);
    return res.json({
      success: true,
      isConfigured: configured,
      ownerEmailMasked: configured ? maskEmailAddress(ownerEmail) : null,
    });
  });

  // One-Time Secure Owner / Super Admin Setup via Real 6-Digit Email OTP
  app.post('/api/auth/owner/setup', (req: Request, res: Response) => {
    if (db.admin && db.admin.email) {
      return res.status(403).json({
        success: false,
        error: 'Super Admin is already configured. Please use Owner Email OTP Login.',
      });
    }

    const { name, email, otp } = req.body || {};
    const cleanEmail = normalizeEmail(email);
    const cleanOtp = String(otp || '').trim();
    const cleanName = String(name || 'Website Owner').trim();

    if (!cleanName || cleanName.length < 2) {
      return res.status(400).json({ success: false, error: 'Owner full name is required.' });
    }
    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ success: false, error: 'Please enter a valid Owner email address.' });
    }

    const verification = verifyEmailOtpCode(cleanEmail, cleanOtp, 'owner-setup');
    if (!verification.valid) {
      return res.status(400).json({
        success: false,
        remainingAttempts: verification.remainingAttempts,
        error: verification.error || 'Please verify the 6-digit OTP sent to your Owner email address.',
      });
    }

    const nowIso = new Date().toISOString();
    const adminRecord: ServerSuperAdmin = {
      id: 'owner-super-admin',
      username: cleanEmail,
      email: cleanEmail,
      name: cleanName,
      role: 'SUPER_ADMIN',
      passwordHash: '',
      createdAt: nowIso,
      updatedAt: nowIso,
      lastLogin: nowIso,
      lastLoginIp: getClientIp(req),
    };
    db.admin = adminRecord;
    consumeEmailOtpCode(cleanEmail, 'owner-setup');

    const token = createSessionRecord('super_admin', adminRecord.id, 'SUPER_ADMIN', req);
    const adminSession = db.userSessions[0];
    setAuthSessionCookie(
      req,
      res,
      token,
      req.body?.remember !== false,
      adminSession?.expiresAt
    );
    appendAuditLog(db, {
      actorType: 'super_admin',
      actorId: adminRecord.id,
      actorName: adminRecord.name,
      action: 'SUPER_ADMIN_INITIAL_SETUP',
      details: `Configured initial Owner / Super Admin account via Email OTP (${maskEmailAddress(cleanEmail)})`,
      ip: getClientIp(req),
    });
    saveDatabase(db);

    return res.json({
      success: true,
      principalType: 'super_admin',
      admin: sanitizeAdmin(adminRecord),
      message: 'Super Admin account initialized securely via verified Email OTP!',
    });
  });

  // Owner / Super Admin Login via Registered Email ID + Real 6-Digit Email OTP
  app.post('/api/auth/owner/login', (req: Request, res: Response) => {
    if (!db.admin || !db.admin.email) {
      return res.status(403).json({
        success: false,
        needsSetup: true,
        error: 'Super Admin account is not configured yet. Please complete one-time Owner Email OTP Setup.',
      });
    }

    const { email, otp } = req.body || {};
    const cleanEmail = normalizeEmail(email);
    const cleanOtp = String(otp || '').trim();

    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ success: false, error: 'Please enter your registered Owner email address.' });
    }

    if (cleanEmail !== normalizeEmail(db.admin.email)) {
      appendAuditLog(db, {
        actorType: 'system',
        actorId: 'security',
        actorName: maskEmailAddress(cleanEmail),
        action: 'OWNER_LOGIN_FAILED',
        details: `Unauthorized Owner Email OTP login attempt (${maskEmailAddress(cleanEmail)})`,
        ip: getClientIp(req),
      });
      saveDatabase(db);
      return res.status(401).json({ success: false, error: 'This email is not authorized for Owner / Super Admin access.' });
    }

    const verification = verifyEmailOtpCode(cleanEmail, cleanOtp, 'owner-login');
    if (!verification.valid) {
      return res.status(400).json({
        success: false,
        remainingAttempts: verification.remainingAttempts,
        error: verification.error || 'Invalid or expired Owner Email OTP.',
      });
    }

    db.admin.lastLogin = new Date().toISOString();
    db.admin.lastLoginIp = getClientIp(req);
    consumeEmailOtpCode(cleanEmail, 'owner-login');
    const token = createSessionRecord('super_admin', db.admin.id, 'SUPER_ADMIN', req);
    const adminSession = db.userSessions[0];
    setAuthSessionCookie(
      req,
      res,
      token,
      req.body?.remember !== false,
      adminSession?.expiresAt
    );

    appendAuditLog(db, {
      actorType: 'super_admin',
      actorId: db.admin.id,
      actorName: db.admin.name,
      action: 'OWNER_LOGIN_SUCCESS',
      details: `Owner logged into Super Admin Console via Email OTP (${maskEmailAddress(cleanEmail)})`,
      ip: getClientIp(req),
    });
    saveDatabase(db);

    return res.json({
      success: true,
      principalType: 'super_admin',
      admin: sanitizeAdmin(db.admin),
      message: `Welcome back, ${db.admin.name}!`,
    });
  });

  // Session Introspection
  app.get('/api/auth/session', (req: AuthenticatedRequest, res: Response) => {
    const authRes = resolveAuthContext(req);
    if ('error' in authRes) {
      const authHeader = String(req.headers.authorization || '').trim();
      const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
        ? authHeader.slice(7).trim()
        : String(req.headers['x-auth-token'] || '').trim();
      if (!bearerToken || bearerToken === readAuthCookie(req)) {
        clearAuthSessionCookie(req, res);
      }
      return res.status(authRes.status).json({
        success: false,
        error: authRes.error,
        blocked: authRes.blocked || false,
      });
    }

    if (authRes.auth.principalType === 'super_admin') {
      res.setHeader('Cache-Control', 'no-store');
      const bearerToken = String(req.headers.authorization || '').trim();
      if (
        bearerToken.toLowerCase().startsWith('bearer ') &&
        req.headers['x-session-persistent'] !== undefined
      ) {
        setAuthSessionCookie(
          req,
          res,
          bearerToken.slice(7).trim(),
          String(req.headers['x-session-persistent'] || '').toLowerCase() === 'true',
          authRes.auth.session.expiresAt
        );
      }
      return res.json({
        success: true,
        principalType: 'super_admin',
        sessionId: authRes.auth.session.sessionId,
        admin: sanitizeAdmin(authRes.auth.admin),
      });
    }

    const { bucket } = resolveUserBucket(db, authRes.auth.user);
    res.setHeader('Cache-Control', 'no-store');
    const bearerToken = String(req.headers.authorization || '').trim();
    if (
      bearerToken.toLowerCase().startsWith('bearer ') &&
      req.headers['x-session-persistent'] !== undefined
    ) {
      setAuthSessionCookie(
        req,
        res,
        bearerToken.slice(7).trim(),
        String(req.headers['x-session-persistent'] || '').toLowerCase() === 'true',
        authRes.auth.session.expiresAt
      );
    }
    return res.json({
      success: true,
      principalType: 'user',
      sessionId: authRes.auth.session.sessionId,
      user: sanitizeUser(authRes.auth.user),
      labData: bucket,
      offlineQueueKey: deriveOfflineQueueKeyForUser(authRes.auth.user.id),
    });
  });

  // Authenticated Per-User Offline Queue Encryption Key Endpoint (strictly bound to req.auth.user.id)
  app.get('/api/auth/offline-queue-key', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (req.auth!.principalType !== 'user' || !req.auth!.user?.id) {
      return res.status(403).json({
        success: false,
        error: 'Offline queue encryption keys are issued only to authenticated laboratory user sessions.',
      });
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      success: true,
      userId: req.auth!.user.id,
      offlineQueueKey: deriveOfflineQueueKeyForUser(req.auth!.user.id),
    });
  });

  app.all('/api/cloud-sync/relay', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.auth?.principalType !== 'user' || !req.auth.user?.id) {
      return res.status(403).json({ success: false, error: 'Cloud sync relay requires an authenticated laboratory user.' });
    }
    if (
      req.method === 'POST' &&
      (!req.is('application/json') || !req.body || typeof req.body !== 'object' || Array.isArray(req.body))
    ) {
      return res.status(400).json({ success: false, error: 'Cloud sync relay requires a JSON object payload.' });
    }

    const targetHeader = String(req.headers['x-cloud-target-url'] || '').trim();
    let target: URL;
    let allowedOrigins: Set<string>;
    try {
      target = new URL(targetHeader);
      allowedOrigins = resolveCloudSyncRelayAllowedOrigins(process.env);
    } catch (error) {
      console.error('[CloudSyncRelay] Invalid relay target or origin configuration.');
      return res.status(500).json({ success: false, error: 'Cloud sync relay configuration is invalid.' });
    }

    const allowedPath =
      (req.method === 'GET' && target.pathname === '/api/auth/offline-queue-key') ||
      (req.method === 'POST' &&
        (target.pathname === '/api/lab/save' ||
          target.pathname === '/api/reports/save-public' ||
          /^\/api\/reports\/[^/]+\/canonical-pdf$/.test(target.pathname)));
    if (
      target.protocol !== 'https:' ||
      target.username ||
      target.password ||
      target.search ||
      target.hash ||
      !isCloudSyncRelayOriginAllowed(target, allowedOrigins) ||
      !allowedPath
    ) {
      return res.status(403).json({ success: false, error: 'Cloud sync relay target is not allowed.' });
    }

    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ success: false, error: 'An authenticated session is required for cloud sync.' });
    }

    const headers = new Headers({ Authorization: `Bearer ${token}` });
    if (req.method === 'POST') {
      headers.set('Content-Type', String(req.headers['content-type'] || 'application/json'));
      const idempotencyKey = String(req.headers['x-idempotency-key'] || '').trim();
      if (idempotencyKey && idempotencyKey.length <= 200) {
        headers.set('X-Idempotency-Key', idempotencyKey);
      }
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const upstream = await fetch(target, {
        method: req.method,
        headers,
        ...(req.method === 'POST' ? { body: JSON.stringify(req.body ?? {}) } : {}),
        redirect: 'error',
        signal: controller.signal,
      });
      const contentLength = Number(upstream.headers.get('content-length') || 0);
      if (contentLength > 2 * 1024 * 1024) {
        return res.status(502).json({ success: false, error: 'Cloud sync response exceeded the relay limit.' });
      }

      const chunks: Buffer[] = [];
      let totalBytes = 0;
      if (upstream.body) {
        const reader = upstream.body.getReader();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = Buffer.from(value);
          totalBytes += chunk.length;
          if (totalBytes > 2 * 1024 * 1024) {
            await reader.cancel();
            return res.status(502).json({ success: false, error: 'Cloud sync response exceeded the relay limit.' });
          }
          chunks.push(chunk);
        }
      }

      res.setHeader('Cache-Control', 'no-store');
      const contentType = upstream.headers.get('content-type');
      if (contentType) res.setHeader('Content-Type', contentType);
      if (upstream.status === 204 || upstream.status === 304) {
        return res.status(upstream.status).end();
      }
      return res.status(upstream.status).send(Buffer.concat(chunks));
    } catch (error) {
      console.warn('[CloudSyncRelay] Upstream request failed.', error);
      return res.status(502).json({ success: false, error: 'Remote cloud sync is temporarily unavailable.' });
    } finally {
      clearTimeout(timeout);
    }
  });

  // Logout (Invalidates Server Session)
  app.post('/api/auth/logout', (req: AuthenticatedRequest, res: Response) => {
    const cookieToken = readAuthCookie(req);
    const rawToken = extractBearerToken(req);
    if (rawToken) {
      const tokenHash = hashToken(rawToken);
      const sess = (db.userSessions || []).find((s) => s.tokenHash === tokenHash);
      db.userSessions = (db.userSessions || []).filter((s) => s.tokenHash !== tokenHash);
      if (sess) {
        appendAuditLog(db, {
          actorType: sess.principalType === 'super_admin' ? 'super_admin' : 'user',
          actorId: sess.principalId,
          actorName: sess.principalType === 'super_admin'
            ? db.admin?.name || 'Website Owner'
            : db.users.find((u) => u.id === sess.principalId)?.name || sess.principalId,
          action: 'LOGOUT',
          targetUserId: sess.userId,
          details: 'Signed out and terminated session token',
          ip: getClientIp(req),
        });
      }
      saveDatabase(db);
    }
    if (!rawToken || rawToken === cookieToken) clearAuthSessionCookie(req, res);
    return res.json({ success: true });
  });

  // 0. Check Real Email OTP Gateway Availability (No secrets returned)
  app.get('/api/auth/otp-status', (_req: Request, res: Response) => {
    return res.json({
      success: true,
      ...getOtpGatewayStatus(),
      smtpConnectivity: getCachedSmtpVerification(),
    });
  });

  // 1. Send Real 6-Digit Email OTP (Gmail SMTP / Transactional Email — NEVER returns OTP in response)
  app.post('/api/auth/email/send-otp', async (req: Request, res: Response) => {
    const rawEmail = req.body?.email;
    const cleanEmail = normalizeEmail(rawEmail);
    const requestedPurpose = String(req.body?.purpose || 'login').trim();
    const allowedPurposes: OtpPurpose[] = ['register', 'login', 'verify-email', 'owner-setup', 'owner-login'];
    const purpose: OtpPurpose = allowedPurposes.includes(requestedPurpose as OtpPurpose)
      ? (requestedPurpose as OtpPurpose)
      : 'login';

    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
    }

    const existingUser = db.users.find((u) => normalizeEmail(u.email) === cleanEmail);

    if (purpose === 'register') {
      if (existingUser) {
        return res.status(400).json({
          success: false,
          alreadyRegistered: true,
          error: `An account is already registered with ${cleanEmail}. Duplicate accounts are not allowed — please sign in with Email OTP.`,
        });
      }
    } else if (purpose === 'login') {
      if (!existingUser) {
        return res.status(404).json({
          success: false,
          notRegistered: true,
          error: `No laboratory account found for ${cleanEmail}. Please complete One-Time Registration first.`,
        });
      }
      if (existingUser.active === false || existingUser.status === 'blocked') {
        return res.status(403).json({
          success: false,
          blocked: true,
          error: 'Your account has been blocked by the Administrator. Please contact support.',
        });
      }
    } else if (purpose === 'verify-email') {
      const authCheck = resolveAuthContext(req);
      if ('error' in authCheck) {
        return res.status(authCheck.status || 401).json({
          success: false,
          error: authCheck.error || 'Authentication required to verify profile email.',
        });
      }
      const targetUserId =
        authCheck.auth.principalType === 'super_admin'
          ? String(req.body?.targetUserId || '').trim()
          : authCheck.auth.userId;
      if (existingUser && existingUser.id !== targetUserId) {
        return res.status(400).json({
          success: false,
          error: 'This email address is already linked to another laboratory account.',
        });
      }
    } else if (purpose === 'owner-setup') {
      if (db.admin && db.admin.email) {
        return res.status(403).json({
          success: false,
          error: 'Super Admin is already configured. Please use Owner Email OTP Login.',
        });
      }
    } else if (purpose === 'owner-login') {
      if (!db.admin || !db.admin.email) {
        return res.status(403).json({
          success: false,
          needsSetup: true,
          error: 'Super Admin is not configured yet. Please complete one-time Owner Setup.',
        });
      }
      if (cleanEmail !== normalizeEmail(db.admin.email)) {
        return res.status(403).json({
          success: false,
          error: 'This email address is not authorized for Owner / Super Admin login.',
        });
      }
    }

    const dispatch = await sendRealEmailOtp({
      email: cleanEmail,
      purpose,
    });

    if (!dispatch.ok) {
      return res.status(dispatch.status).json({
        success: false,
        gatewayConfigured: dispatch.gatewayConfigured,
        retryAfterSeconds: dispatch.retryAfterSeconds,
        error: dispatch.error || 'Failed to send verification OTP email.',
      });
    }

    const auditAction =
      purpose === 'register'
        ? 'REGISTER_EMAIL_OTP_SENT'
        : purpose === 'verify-email'
          ? 'PROFILE_EMAIL_OTP_SENT'
          : purpose === 'owner-setup'
            ? 'OWNER_SETUP_EMAIL_OTP_SENT'
            : purpose === 'owner-login'
              ? 'OWNER_LOGIN_EMAIL_OTP_SENT'
              : 'LOGIN_EMAIL_OTP_SENT';

    appendAuditLog(db, {
      actorType: purpose.startsWith('owner-') ? 'super_admin' : existingUser ? 'user' : 'system',
      actorId: existingUser?.id || 'email-otp-gateway',
      actorName: existingUser?.name || dispatch.maskedEmail || maskEmailAddress(cleanEmail),
      action: auditAction,
      targetUserId: existingUser?.id,
      targetAccountId: existingUser?.accountId,
      details: `Dispatched real Email OTP (${purpose}) via ${dispatch.provider} to ${dispatch.maskedEmail}`,
      ip: getClientIp(req),
    });
    if (!saveDatabaseForResponse(db, res)) return;

    return res.json({
      success: true,
      gatewayConfigured: true,
      channel: 'email',
      purpose,
      provider: dispatch.provider,
      maskedEmail: dispatch.maskedEmail,
      expiresInSeconds: dispatch.expiresInSeconds,
      retryAfterSeconds: dispatch.retryAfterSeconds,
      smtpConfirmed: dispatch.smtpConfirmed,
      smtpResponse: dispatch.smtpResponse,
      messageId: dispatch.messageId,
      isRegistered: !!existingUser,
      message: `Verification OTP sent to ${dispatch.maskedEmail}`,
    });
  });

  // 2. Verify Email OTP & Sign In (The ONLY user login method — recovers full laboratory data)
  app.post('/api/auth/verify-otp', (req: Request, res: Response) => {
    const { email, otp } = req.body || {};
    const cleanEmail = normalizeEmail(email);
    const cleanOtp = String(otp || '').trim();

    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ success: false, error: 'Please enter a valid registered email address.' });
    }

    const verification = verifyEmailOtpCode(cleanEmail, cleanOtp, 'login');
    if (!verification.valid) {
      return res.status(400).json({
        success: false,
        remainingAttempts: verification.remainingAttempts,
        error: verification.error || 'Invalid or expired email OTP code.',
      });
    }

    const user = db.users.find((u) => normalizeEmail(u.email) === cleanEmail);
    if (!user) {
      return res.status(404).json({
        success: false,
        isNewUser: true,
        error: 'No account registered with this email address. Please complete One-Time Registration first.',
      });
    }
    if (user.active === false || user.status === 'blocked') {
      return res.status(403).json({
        success: false,
        blocked: true,
        error: 'Your account has been blocked by the Administrator. Please contact support.',
      });
    }

    const nowIso = new Date().toISOString();
    user.lastLogin = nowIso;
    user.loginCount = (user.loginCount || 0) + 1;
    user.lastLoginIp = getClientIp(req);
    user.emailVerified = true;
    if (!user.emailVerifiedAt) user.emailVerifiedAt = nowIso;
    const token = createSessionRecord('user', user.id, user.role || 'Administrator', req, user.accountId);
    const userSession = db.userSessions[0];
    setAuthSessionCookie(
      req,
      res,
      token,
      req.body?.remember !== false,
      userSession?.expiresAt
    );
    const { bucket } = resolveUserBucket(db, user);

    appendAuditLog(db, {
      actorType: 'user',
      actorId: user.id,
      actorName: user.name,
      action: 'USER_LOGIN_EMAIL_OTP',
      targetUserId: user.id,
      targetAccountId: user.accountId,
      details: `User logged in via Email OTP (${maskEmailAddress(cleanEmail)})`,
      ip: getClientIp(req),
    });
    saveDatabase(db);
    consumeEmailOtpCode(cleanEmail, 'login');

    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      success: true,
      principalType: 'user',
      user: sanitizeUser(user),
      labData: bucket,
      offlineQueueKey: deriveOfflineQueueKeyForUser(user.id),
      message: `Welcome back, ${user.name}!`,
    });
  });

  // 2b. Verify & Update Official Email on Authenticated Profile via 6-Digit Email OTP
  app.post('/api/auth/verify-email', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (req.auth!.principalType !== 'user' || !req.auth!.user) {
      return res.status(403).json({ success: false, error: 'Only laboratory user accounts can verify profile emails.' });
    }
    const cleanEmail = normalizeEmail(req.body?.email);
    const cleanOtp = String(req.body?.otp || '').trim();

    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
    }

    const verification = verifyEmailOtpCode(cleanEmail, cleanOtp, 'verify-email');
    if (!verification.valid) {
      return res.status(400).json({
        success: false,
        remainingAttempts: verification.remainingAttempts,
        error: verification.error || 'Invalid or expired email OTP code.',
      });
    }

    const user = req.auth!.user;
    const duplicate = db.users.find((u) => u.id !== user.id && normalizeEmail(u.email) === cleanEmail);
    if (duplicate) {
      return res.status(400).json({
        success: false,
        error: 'This email address is already registered to another laboratory account.',
      });
    }

    const nowIso = new Date().toISOString();
    user.email = cleanEmail;
    user.emailVerified = true;
    user.emailVerifiedAt = nowIso;

    const { bucket } = resolveUserBucket(db, user);
    bucket.settings = {
      ...(bucket.settings || {}),
      email: cleanEmail,
    };
    bucket.updatedAt = nowIso;

    consumeEmailOtpCode(cleanEmail, 'verify-email');
    appendAuditLog(db, {
      actorType: 'user',
      actorId: user.id,
      actorName: user.name,
      action: 'USER_EMAIL_VERIFIED',
      targetUserId: user.id,
      targetAccountId: user.accountId,
      details: `Verified official email via 6-digit Email OTP (${maskEmailAddress(cleanEmail)})`,
      ip: getClientIp(req),
    });
    saveDatabase(db);

    return res.json({
      success: true,
      user: sanitizeUser(user),
      message: `Email ${cleanEmail} verified and saved to your laboratory profile.`,
    });
  });

  // 2c. Permanently Bind Verified Firebase Auth UID to Authenticated Account (Cloud Storage & Recovery)
  app.post(
    ['/api/auth/link-firebase', '/api/auth/verify-email-firebase'],
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      if (req.auth!.principalType !== 'user' || !req.auth!.user) {
        return res.status(403).json({ success: false, error: 'Only laboratory user accounts can link a Firebase Cloud UID.' });
      }
      const idToken = String(req.body?.idToken || '').trim();
      if (!idToken) {
        return res.status(400).json({ success: false, error: 'Firebase ID token is required.' });
      }

      const verified = await verifyFirebaseIdToken(idToken);
      if (verified.valid === false) {
        return res.status(401).json({ success: false, error: verified.error });
      }

      const user = req.auth!.user;
      const cleanFirebaseEmail = normalizeEmail(verified.claims.email);
      const userEmail = normalizeEmail(user.email);

      // Enforce 1-to-1 email & permanent immutable UID ownership so accounts can never cross-link or be reassigned
      if (userEmail && cleanFirebaseEmail !== userEmail) {
        return res.status(400).json({
          success: false,
          error: `Firebase account email (${cleanFirebaseEmail}) must match your registered LabNexus email (${userEmail}).`,
        });
      }

      if (user.firebaseUid && user.firebaseUid !== verified.claims.uid) {
        appendAuditLog(db, {
          actorType: 'user',
          actorId: user.id,
          actorName: user.name,
          action: 'USER_FIREBASE_UID_CHANGE_BLOCKED',
          targetUserId: user.id,
          targetAccountId: user.accountId,
          details: `Blocked attempt to overwrite immutable Firebase UID (${user.firebaseUid}) with (${verified.claims.uid})`,
          ip: getClientIp(req),
        });
        if (!saveDatabaseForResponse(db, res)) return;
        return res.status(409).json({
          success: false,
          uidImmutable: true,
          boundFirebaseUid: user.firebaseUid,
          error:
            'Your permanent Firebase UID is already bound and immutable. For exceptional account recovery, please request a verified Super Admin UID migration.',
        });
      }

      if (user.firebaseUid === verified.claims.uid) {
        return res.json({
          success: true,
          alreadyBound: true,
          user: sanitizeUser(user),
          firebaseUid: user.firebaseUid,
          message: `Permanent Firebase Cloud identity (${user.firebaseUid}) is already verified and active.`,
        });
      }

      const duplicateUid = db.users.find((u) => u.id !== user.id && u.firebaseUid === verified.claims.uid);
      if (duplicateUid) {
        return res.status(400).json({
          success: false,
          error: 'This Firebase UID is already bound to another laboratory account.',
        });
      }

      const duplicateEmail = db.users.find((u) => u.id !== user.id && normalizeEmail(u.email) === cleanFirebaseEmail);
      if (duplicateEmail) {
        return res.status(400).json({
          success: false,
          error: 'This email address is already linked to another laboratory account.',
        });
      }

      const nowIso = new Date().toISOString();
      user.email = cleanFirebaseEmail;
      user.emailVerified = true;
      if (!user.emailVerifiedAt) user.emailVerifiedAt = nowIso;
      user.firebaseUid = verified.claims.uid;
      (user as any).firebaseUidBoundAt = nowIso;

      const { bucket } = resolveUserBucket(db, user);
      bucket.settings = {
        ...(bucket.settings || {}),
        email: cleanFirebaseEmail,
      };
      bucket.updatedAt = nowIso;

      appendAuditLog(db, {
        actorType: 'user',
        actorId: user.id,
        actorName: user.name,
        action: 'USER_FIREBASE_UID_LINKED',
        targetUserId: user.id,
        targetAccountId: user.accountId,
        details: `Bound permanent Firebase Auth UID (${verified.claims.uid}) for ${maskEmailAddress(cleanFirebaseEmail)}`,
        ip: getClientIp(req),
      });
      if (!saveDatabaseForResponse(db, res)) return;

      return res.json({
        success: true,
        user: sanitizeUser(user),
        firebaseUid: verified.claims.uid,
        message: `Permanent Firebase Cloud identity (${verified.claims.uid}) linked to ${cleanFirebaseEmail}.`,
      });
    }
  );

  // ==========================================
  // API: PRODUCT KEY ACTIVATION & EXPIRATION
  // ==========================================

  function getUpcomingMarch31stServer(fromDate: Date = new Date()): Date {
    const year = fromDate.getFullYear();
    const month = fromDate.getMonth();
    const day = fromDate.getDate();
    let targetYear = year;
    if (month > 2 || (month === 2 && day > 31)) {
      targetYear = year + 1;
    }
    return new Date(targetYear, 2, 31, 23, 59, 59, 999);
  }

  app.get('/api/auth/license-status', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (req.auth!.principalType !== 'user' || !req.auth!.user?.id) {
      return res.status(403).json({
        success: false,
        error: 'License status is available only to authenticated laboratory accounts.',
      });
    }
    const scopedUserId = req.auth!.user!.id;

    const scopedLic = scopedUserId ? db.userLicenses?.[scopedUserId] : undefined;
    // Grandfather fallback to global db.license so existing activated installations are never locked out
    const lic = scopedLic || db.license || {
      isActivated: false,
      productKey: '',
      activatedAt: '',
      expiresAt: '',
      usedKeys: {}
    };

    const isPermanent = typeof lic.expiresAt === 'string' && /permanent/i.test(lic.expiresAt);
    const parsedExpiry = !isPermanent && lic.expiresAt ? new Date(lic.expiresAt) : null;
    const hasValidExpiryDate = Boolean(parsedExpiry && !Number.isNaN(parsedExpiry.getTime()));
    const isExpired = Boolean(lic.isActivated && hasValidExpiryDate && Date.now() > parsedExpiry!.getTime());
    const daysRemaining = isPermanent
      ? 36500
      : hasValidExpiryDate
        ? Math.max(0, Math.ceil((parsedExpiry!.getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
        : 0;

    return res.json({
      isActivated: Boolean(lic.isActivated && !isExpired),
      isExpired,
      productKey: lic.productKey || '',
      activatedAt: lic.activatedAt || '',
      expiresAt: lic.expiresAt || '',
      daysRemaining,
      scopedUserId: scopedUserId || null,
      usedKeys: Object.keys(lic.usedKeys || {})
    });
  });

  app.post('/api/auth/license-activate', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (req.auth!.principalType !== 'user' || !req.auth!.user?.id) {
      return res.status(403).json({
        success: false,
        error: 'Product keys can only be activated by an authenticated laboratory account.',
      });
    }
    const { productKey, labName } = req.body || {};
    const cleanKey = String(productKey || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

    if (cleanKey.length !== 12) {
      return res.status(400).json({
        success: false,
        error: 'Product Key must be exactly 12 characters (e.g. XXXX-XXXX-XXXX).'
      });
    }

    if (!db.license) {
      db.license = { isActivated: false, productKey: '', activatedAt: '', expiresAt: '', usedKeys: {} };
    }
    if (!db.license.usedKeys) db.license.usedKeys = {};
    if (!db.userLicenses || typeof db.userLicenses !== 'object') {
      db.userLicenses = {};
    }

    const alreadyUsedGlobally = Boolean(db.license.usedKeys[cleanKey]);
    const alreadyUsedByAnyUser = Object.values(db.userLicenses).some(
      (uLic: any) => Boolean(uLic?.usedKeys?.[cleanKey])
    );

    if (alreadyUsedGlobally || alreadyUsedByAnyUser) {
      return res.status(400).json({
        success: false,
        error: 'This Product Key has already been used. Each product key is valid for single use only.'
      });
    }

    if (!OFFICIAL_PRODUCT_KEYS_SET.has(cleanKey)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid Product Key! Please enter the official 12-digit key provided by Software Owner.'
      });
    }

    const scopedUserId = req.auth!.user!.id;

    const march31 = getUpcomingMarch31stServer();
    const nowIso = new Date().toISOString();
    const keyUsageRecord = {
      key: cleanKey,
      usedAt: nowIso,
      labName: String(labName || 'Laboratory'),
      userId: scopedUserId || undefined,
    };

    db.license.usedKeys[cleanKey] = keyUsageRecord;

    if (scopedUserId) {
      const existingUserLic = db.userLicenses[scopedUserId] || { usedKeys: {} };
      const updatedUserLic = {
        ...existingUserLic,
        isActivated: true,
        productKey: cleanKey,
        activatedAt: nowIso,
        expiresAt: march31.toISOString(),
        usedKeys: {
          ...(existingUserLic.usedKeys || {}),
          [cleanKey]: keyUsageRecord,
        },
      };
      db.userLicenses[scopedUserId] = updatedUserLic;

      const scopedUser = (db.users || []).find((u) => u.id === scopedUserId);
      if (scopedUser) {
        const { bucket } = resolveUserBucket(db, scopedUser);
        bucket.license = {
          ...(bucket.license && typeof bucket.license === 'object' ? bucket.license : {}),
          isActivated: true,
          productKey: cleanKey,
          activatedAt: nowIso,
          expiresAt: march31.toISOString(),
        };
        const prevKeys = Array.isArray(bucket.usedKeys) ? bucket.usedKeys : [];
        bucket.usedKeys = Array.from(
          new Set([...prevKeys, ...Object.keys(updatedUserLic.usedKeys || {}), cleanKey])
        );
        bucket.version = (typeof bucket.version === 'number' ? bucket.version : 1) + 1;
        bucket.updatedAt = nowIso;
      }
    }

    saveDatabase(db);

    return res.json({
      success: true,
      message: 'Software successfully activated until upcoming 31st March!',
      productKey: cleanKey,
      expiresAt: march31.toISOString(),
      scopedUserId,
    });
  });

  // One-Time Laboratory Registration (Unique Email ID + Verified 6-Digit Email OTP + Optional Firebase UID Binding)
  app.post('/api/auth/user/register', async (req: Request, res: Response) => {
    const { mobile, name, labName, address, email, otp, firebaseIdToken } = req.body || {};
    const cleanMobile = normalizeDigits(mobile);
    const cleanName = String(name || '').trim();
    const cleanLabName = String(labName || '').trim();
    const cleanEmail = normalizeEmail(email);
    const cleanOtp = String(otp || '').trim();

    if (!cleanName) {
      return res.status(400).json({ success: false, error: 'Owner / Operator name is required.' });
    }
    if (!cleanLabName) {
      return res.status(400).json({ success: false, error: 'Laboratory Name is required.' });
    }
    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ success: false, error: 'A valid unique Email ID is required for one-time registration.' });
    }
    if (cleanMobile && cleanMobile.length !== 10) {
      return res.status(400).json({ success: false, error: 'If provided, contact mobile number must be 10 digits.' });
    }

    // Strict uniqueness: never create duplicate accounts for an already registered email
    const existingEmailUser = db.users.find((u) => normalizeEmail(u.email) === cleanEmail);
    if (existingEmailUser) {
      return res.status(400).json({
        success: false,
        alreadyRegistered: true,
        error: `An account already exists for ${cleanEmail}. Please sign in with Email OTP.`,
      });
    }

    // Always require real 6-digit Email OTP verification
    const otpCheck = verifyEmailOtpCode(cleanEmail, cleanOtp, 'register');
    if (!otpCheck.valid) {
      return res.status(400).json({
        success: false,
        emailOtpRequired: true,
        remainingAttempts: otpCheck.remainingAttempts,
        error: otpCheck.error || 'Please verify the 6-digit OTP sent to your email address before registering.',
      });
    }

    // Optional permanent Firebase Auth UID verification & binding during registration
    let verifiedFirebaseUid: string | undefined;
    if (firebaseIdToken) {
      const fbCheck = await verifyFirebaseIdToken(String(firebaseIdToken));
      if (fbCheck.valid === false) {
        return res.status(401).json({ success: false, error: fbCheck.error });
      }
      if (normalizeEmail(fbCheck.claims.email) !== cleanEmail) {
        return res.status(400).json({
          success: false,
          error: 'Connected Firebase email must match your registration email address.',
        });
      }
      const dupUid = db.users.find((u) => u.firebaseUid === fbCheck.claims.uid);
      if (dupUid) {
        return res.status(400).json({
          success: false,
          error: 'This Firebase UID is already bound to another laboratory account.',
        });
      }
      verifiedFirebaseUid = fbCheck.claims.uid;
    }

    const nowIso = new Date().toISOString();
    const userId = `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const accountId = generateAccountId(cleanMobile || '2026');

    const newUser: ServerUser = {
      id: userId,
      accountId,
      name: cleanName,
      labName: cleanLabName,
      email: cleanEmail,
      emailVerified: true,
      emailVerifiedAt: nowIso,
      firebaseUid: verifiedFirebaseUid,
      username: cleanEmail,
      address: String(address || '').trim(),
      mobile: cleanMobile || '',
      role: 'Administrator',
      active: true,
      status: 'active',
      registrationDate: nowIso,
      createdAt: nowIso,
      lastLogin: nowIso,
      loginCount: 1,
      lastLoginIp: getClientIp(req),
      profileCompleted: true,
    };

    db.users.push(newUser);
    const { bucket } = resolveUserBucket(db, newUser);
    bucket.settings = {
      ...(bucket.settings || {}),
      labName: cleanLabName,
      tagline: 'Precision Clinical Pathology Diagnostics',
      phone: cleanMobile || '',
      email: cleanEmail,
      address: String(address || '').trim(),
      technicianName: cleanName,
      pathologistName: cleanName,
    };
    bucket.updatedAt = nowIso;

    consumeEmailOtpCode(cleanEmail, 'register');

    const token = createSessionRecord('user', newUser.id, newUser.role, req, newUser.accountId);
    const userSession = db.userSessions[0];
    setAuthSessionCookie(
      req,
      res,
      token,
      req.body?.remember !== false,
      userSession?.expiresAt
    );
    appendAuditLog(db, {
      actorType: 'user',
      actorId: newUser.id,
      actorName: newUser.name,
      action: 'USER_REGISTERED',
      targetUserId: newUser.id,
      targetAccountId: newUser.accountId,
      details: `One-time lab registration completed with verified Email OTP: ${cleanLabName} (${maskEmailAddress(cleanEmail)})`,
      ip: getClientIp(req),
    });
    if (!saveDatabaseForResponse(db, res)) return;

    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      success: true,
      principalType: 'user',
      user: sanitizeUser(newUser),
      accountId,
      labData: bucket,
      offlineQueueKey: deriveOfflineQueueKeyForUser(newUser.id),
      message: `Laboratory registered and email verified! Account ID: ${accountId}.`,
    });
  });

  // Super Admin only: Reset fresh site
  app.post('/api/admin/reset-fresh-site', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    db.users = [];
    db.userLabData = {};
    appendAuditLog(db, {
      actorType: 'super_admin',
      actorId: req.auth!.principalId,
      actorName: req.auth?.admin?.name || 'Website Owner',
      action: 'SITE_RESET_FRESH',
      details: 'Super Admin reset all lab user accounts and lab data',
      ip: getClientIp(req),
    });
    saveDatabase(db);
    return res.json({
      success: true,
      message: 'All old patient records, reports, and logins cleared.'
    });
  });

  // 5. Get Users List (Strictly isolated: User sees only self; Super Admin uses /api/superadmin/users)
  app.get('/api/users', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (req.auth!.principalType === 'super_admin') {
      return res.json({ success: true, users: (db.users || []).map(sanitizeUser) });
    }
    const self = req.auth!.user;
    return res.json({ success: true, users: self ? [sanitizeUser(self)] : [] });
  });

  // 6. Add User (Protected: Super Admin only for multi-tenant accounts; prevents role escalation)
  app.post('/api/users', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const { name, mobile, role, labName, address, email, active } = req.body || {};
    const cleanEmail = normalizeEmail(email);
    const cleanMobile = normalizeDigits(mobile);

    if (!cleanEmail || !isValidEmail(cleanEmail)) {
      return res.status(400).json({ success: false, error: 'A valid unique Email ID is required.' });
    }
    if (cleanMobile && cleanMobile.length !== 10) {
      return res.status(400).json({ success: false, error: 'If provided, mobile must be 10 digits.' });
    }
    if (role && String(role).toUpperCase() === 'SUPER_ADMIN') {
      return res.status(403).json({ success: false, error: 'Cannot create SUPER_ADMIN via user endpoint' });
    }

    const existingEmail = db.users.find((u) => normalizeEmail(u.email) === cleanEmail);
    if (existingEmail) {
      return res.status(400).json({ success: false, error: 'Email address already in use by ' + existingEmail.name });
    }
    if (cleanMobile) {
      const existingMob = db.users.find((u) => normalizeDigits(u.mobile) === cleanMobile);
      if (existingMob) {
        return res.status(400).json({ success: false, error: 'Mobile number already in use by ' + existingMob.name });
      }
    }

    const nowIso = new Date().toISOString();
    const newUser: ServerUser = {
      id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      accountId: generateAccountId(cleanEmail),
      name: String(name || 'Lab Operator').trim(),
      labName: String(labName || 'LabNexus Pro Laboratory').trim(),
      address: String(address || '').trim(),
      email: cleanEmail,
      emailVerified: true,
      emailVerifiedAt: nowIso,
      mobile: cleanMobile || '',
      role: role || 'Administrator',
      active: active !== false,
      status: active !== false ? 'active' : 'blocked',
      registrationDate: nowIso,
      createdAt: nowIso,
    };

    db.users.push(newUser);
    resolveUserBucket(db, newUser);
    appendAuditLog(db, {
      actorType: 'super_admin',
      actorId: req.auth!.principalId,
      actorName: req.auth?.admin?.name || 'Website Owner',
      action: 'USER_CREATED_BY_ADMIN',
      targetUserId: newUser.id,
      targetAccountId: newUser.accountId,
      details: `Created user account ${newUser.name} (${cleanEmail})`,
      ip: getClientIp(req),
    });
    saveDatabase(db);

    return res.json({ success: true, user: sanitizeUser(newUser) });
  });

  // 7. Update User (Strict Ownership Validation: normal users can only edit self & cannot escalate role)
  app.put('/api/users/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;
    const isSuper = req.auth!.principalType === 'super_admin';
    if (!isSuper && req.auth!.userId !== id) {
      return res.status(403).json({ success: false, error: 'Forbidden: cannot modify another user account.' });
    }

    const { name, mobile, role, active, labName, address, email, password, loginCode, profileCompleted } = req.body || {};
    if (role && String(role).toUpperCase() === 'SUPER_ADMIN') {
      return res.status(403).json({ success: false, error: 'Forbidden: cannot assign SUPER_ADMIN role.' });
    }

    const user = db.users.find((u) => u.id === id);
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    if (mobile !== undefined) {
      const cleanMobile = normalizeDigits(mobile);
      if (cleanMobile) {
        const duplicate = db.users.find((u) => u.id !== id && normalizeDigits(u.mobile) === cleanMobile);
        if (duplicate) {
          return res.status(400).json({ success: false, error: `Mobile already in use by ${duplicate.name}` });
        }
        user.mobile = cleanMobile;
      } else if (isSuper) {
        user.mobile = '';
      }
    }

    if (name) user.name = String(name).trim();
    if (labName !== undefined) user.labName = String(labName).trim();
    if (address !== undefined) user.address = String(address).trim();
    if (email !== undefined) {
      const nextEmail = normalizeEmail(email);
      const prevEmail = normalizeEmail(user.email);
      if (nextEmail !== prevEmail) {
        if (nextEmail) {
          if (!isValidEmail(nextEmail)) {
            return res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
          }
          const dupEmail = db.users.find((u) => u.id !== id && normalizeEmail(u.email) === nextEmail);
          if (dupEmail) {
            return res.status(400).json({ success: false, error: `Email already in use by ${dupEmail.name}` });
          }
          user.email = nextEmail;
          user.emailVerified = false;
          delete user.emailVerifiedAt;
        } else if (isSuper) {
          user.email = undefined;
          user.emailVerified = false;
          delete user.emailVerifiedAt;
        }
      }
    }
    if (profileCompleted !== undefined) user.profileCompleted = Boolean(profileCompleted);

    // Only Super Admin can alter active/blocked state or change user role
    if (isSuper) {
      if (role && ['Administrator', 'Technician', 'Receptionist', 'Doctor/Reviewer'].includes(String(role))) {
        user.role = role;
      }
      if (typeof active === 'boolean') {
        user.active = active;
        user.status = active ? 'active' : 'blocked';
      }
    }

    saveDatabase(db);
    return res.json({ success: true, user: sanitizeUser(user) });
  });

  // 8. Delete User (Super Admin only)
  app.delete('/api/users/:id', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;
    const userIndex = db.users.findIndex((u) => u.id === id);
    if (userIndex === -1) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    const removed = db.users[userIndex];
    db.users.splice(userIndex, 1);
    db.userSessions = (db.userSessions || []).filter((s) => s.principalId !== id);
    appendAuditLog(db, {
      actorType: 'super_admin',
      actorId: req.auth!.principalId,
      actorName: req.auth?.admin?.name || 'Website Owner',
      action: 'USER_DELETED',
      targetUserId: removed.id,
      targetAccountId: removed.accountId,
      details: `Deleted user account ${removed.name}`,
      ip: getClientIp(req),
    });
    saveDatabase(db);
    return res.json({ success: true, message: 'User deleted successfully' });
  });

  // Legacy password/login-code reset endpoint removed — all auth uses verified Email OTP.

  // 10. Update Own Profile (Strict Ownership Validation)
  app.post('/api/user/update-profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (req.auth!.principalType !== 'user' || !req.auth!.user) {
      return res.status(403).json({ success: false, error: 'Use Super Admin settings endpoint for owner profile.' });
    }

    const user = req.auth!.user;
    const { name, labName, address, mobile } = req.body || {};

    if (mobile !== undefined) {
      const cleanMobile = normalizeDigits(mobile);
      if (cleanMobile && cleanMobile.length !== 10) {
        return res.status(400).json({ success: false, error: 'Mobile must be 10 digits.' });
      }
      if (cleanMobile) {
        const dup = db.users.find((u) => u.id !== user.id && normalizeDigits(u.mobile) === cleanMobile);
        if (dup) {
          return res.status(400).json({ success: false, error: `Mobile number already in use by another account.` });
        }
        user.mobile = cleanMobile;
      } else {
        user.mobile = '';
      }
    }

    if (name && String(name).trim()) user.name = String(name).trim();
    if (labName && String(labName).trim()) user.labName = String(labName).trim();
    if (address !== undefined) user.address = String(address).trim();

    const { bucket } = resolveUserBucket(db, user);
    if (bucket.settings) {
      if (user.labName) bucket.settings.labName = user.labName;
      if (user.address !== undefined) bucket.settings.address = user.address;
      if (user.mobile) bucket.settings.phone = user.mobile;
    }

    saveDatabase(db);
    return res.json({
      success: true,
      user: sanitizeUser(user),
      message: 'Profile and laboratory details updated successfully!'
    });
  });

  // ==========================================
  // API: Online Data Storage & Real-Time Sync (IDOR Protected)
  // ==========================================

  // Pull Authenticated User's Lab Data from Cloud
  app.get('/api/lab/data', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    let targetUser = req.auth!.user;

    if (req.auth!.principalType === 'super_admin') {
      const requestedId = String(req.query.userId || '').trim();
      if (!requestedId) {
        return res.status(400).json({ success: false, error: 'Missing userId parameter for Super Admin lookup' });
      }
      targetUser = db.users.find((u) => u.id === requestedId || u.accountId === requestedId);
      if (!targetUser) {
        return res.status(404).json({ success: false, error: 'Target user not found' });
      }
    } else {
      // IDOR Protection: reject attempts by a user to query another user's ID or mobile
      const requestedUserId = String(req.query.userId || '').trim();
      const requestedMobile = normalizeDigits(req.query.mobile);
      if (requestedUserId && requestedUserId !== targetUser.id && requestedUserId !== targetUser.accountId) {
        return res.status(403).json({ success: false, error: 'Access denied: cannot access another user’s data.' });
      }
      if (requestedMobile && targetUser.mobile && requestedMobile !== normalizeDigits(targetUser.mobile)) {
        return res.status(403).json({ success: false, error: 'Access denied: mobile mismatch.' });
      }
    }

    const { bucket } = resolveUserBucket(db, targetUser);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      success: true,
      data: {
        ...bucket,
        userId: targetUser.id,
        accountId: targetUser.accountId,
        ...(normalizeEmail(targetUser.email) ? { email: normalizeEmail(targetUser.email) } : {}),
        collectionCentres: Array.isArray(bucket.collectionCentres) ? bucket.collectionCentres : [],
        language: typeof bucket.language === 'string' && bucket.language ? bucket.language : 'en',
        userRole: bucket.userRole || targetUser.role || 'Administrator',
        userRoleUpdatedAt: bucket.userRoleUpdatedAt,
        operators: Array.isArray(bucket.operators) ? bucket.operators : undefined,
        roleAndOperatorConflicts: Array.isArray(bucket.roleAndOperatorConflicts)
          ? bucket.roleAndOperatorConflicts
          : undefined,
        license: bucket.license,
        usedKeys: Array.isArray(bucket.usedKeys) ? bucket.usedKeys : undefined,
        tombstones: bucket.tombstones || {},
        reportBillingAmendments: bucket.reportBillingAmendments || {},
      },
      isNew: false,
    });
  });

  // Auto-deletion of all canonical PDFs disabled for data safety;
  // Individual PDFs are only regenerated/updated when explicitly saved for that specific report.
  const clearCanonicalPdfs = () => {
    // Non-destructive no-op: preserve existing canonical PDFs on disk
  };

  const invalidateReportCanonicalPdfs = (_reportNo?: string) => {
    // Non-destructive: keep historical PDF files intact until explicitly regenerated
  };

  const isPlaceholderAsset = (val: unknown): boolean =>
    val === '__INDEXED_DB__' || val === '__SAVED_IN_SETTINGS__';

  const extractCleanLetterheadUrl = (s: any): string => {
    if (!s || typeof s !== 'object') return '';
    const candidates = [
      s?.detailedReportSettings?.header?.letterheadUrl,
      s?.detailedPageSetup?.headerFooter?.letterheadUrl,
      s?.letterheadUrl,
      s?.letterhead,
    ];
    for (const c of candidates) {
      if (typeof c === 'string' && c.trim().length > 0 && !isPlaceholderAsset(c)) {
        return c.trim();
      }
    }
    return '';
  };

  const hasPlaceholderLetterhead = (s: any): boolean => {
    if (!s || typeof s !== 'object') return false;
    return [
      s?.detailedReportSettings?.header?.letterheadUrl,
      s?.detailedPageSetup?.headerFooter?.letterheadUrl,
      s?.letterheadUrl,
    ].some(isPlaceholderAsset);
  };

  // Strictly tenant-isolated letterhead resolution: NEVER scans other users' buckets.
  const buildQrLetterheadOnlySettings = (baseSettings: any, ownerSettings?: any) => {
    const cloned = JSON.parse(JSON.stringify(baseSettings || {}));
    let cleanLh = extractCleanLetterheadUrl(cloned);
    if (!cleanLh && ownerSettings && (!baseSettings || Object.keys(baseSettings).length === 0 || hasPlaceholderLetterhead(cloned))) {
      cleanLh = extractCleanLetterheadUrl(ownerSettings);
    }

    const useLh = Boolean(cleanLh);
    const letterheadHeight = Number(
      cloned?.detailedReportSettings?.header?.letterheadHeight ||
        cloned?.detailedPageSetup?.headerFooter?.headerHeight ||
        cloned?.pageSetup?.headerHeight ||
        35
    );
    const wasTextHeaderEnabled = Boolean(
      (cloned?.detailedReportSettings?.header?.printLabHeader ?? false) &&
        cloned?.pageSetup?.showHeader !== false
    );

    cloned.useLetterhead = useLh;
    cloned.letterheadUrl = cleanLh;
    cloned.pageSetup = {
      ...(cloned.pageSetup || {}),
      showHeader: false,
      useLetterhead: useLh,
    };
    cloned.detailedReportSettings = {
      ...(cloned.detailedReportSettings || {}),
      header: {
        ...(cloned.detailedReportSettings?.header || {}),
        printLabHeader: false,
        useLetterhead: useLh,
        letterheadUrl: cleanLh,
        letterheadMode: useLh ? 'digital' : 'none',
      },
    };
    if (cloned.detailedPageSetup?.headerFooter) {
      cloned.detailedPageSetup.headerFooter = {
        ...cloned.detailedPageSetup.headerFooter,
        useLetterhead: useLh,
        letterheadUrl: cleanLh,
      };
    }

    if (wasTextHeaderEnabled && !useLh) {
      const currentTop = Number(cloned?.detailedPageSetup?.margins?.top ?? cloned.pageSetup?.marginTop ?? 30);
      const blankTop = Math.max(currentTop, Math.min(letterheadHeight, 35));
      cloned.pageSetup.marginTop = blankTop;
      if (cloned.detailedPageSetup?.margins) {
        cloned.detailedPageSetup.margins.top = blankTop;
      }
    }

    return cloned;
  };

  // Safe tenant-scoped canonical PDF path resolution with strict traversal confinement
  const sanitizeTenantSegment = (rawId: string): string => {
    const cleaned = String(rawId || '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '_');
    return cleaned && cleaned !== '.' && cleaned !== '..' ? cleaned.slice(0, 80) : '';
  };

  const sanitizeReportFileKey = (rawReportNo: string): string | null => {
    const trimmed = String(rawReportNo || '').trim();
    if (
      !trimmed ||
      trimmed.includes('..') ||
      trimmed.includes('/') ||
      trimmed.includes('\\') ||
      trimmed.includes('\0')
    ) {
      return null;
    }
    const lower = trimmed.toLowerCase();
    if (!/^[a-z0-9._-]{1,120}$/.test(lower)) {
      return null;
    }
    return lower;
  };

  const resolveScopedCanonicalPdfPath = (
    ownerUserId: string | undefined,
    reportKey: string,
    variant: '' | '-qr' = ''
  ): string | null => {
    const safeReportKey = sanitizeReportFileKey(reportKey);
    if (!safeReportKey) return null;
    const safeTenant = ownerUserId ? sanitizeTenantSegment(ownerUserId) : '';
    // Strict tenant isolation: never resolve an unscoped flat canonical PDF path
    if (!safeTenant) return null;
    const rootDir = path.resolve(CANONICAL_PDFS_DIR);
    const baseDir = path.resolve(rootDir, safeTenant);
    if (!baseDir.startsWith(rootDir + path.sep)) {
      return null;
    }
    const targetPath = path.resolve(baseDir, `${safeReportKey}${variant}.pdf`);
    if (!targetPath.startsWith(baseDir + path.sep)) {
      return null;
    }
    return targetPath;
  };

  const resolvePublicReportAndOwner = (
    rawSearch: string,
    tenantHintRaw?: string
  ): { report: any; settings: any; ownerUserId: string } | null => {
    const cleanSearch = String(rawSearch || '').trim().toLowerCase();
    if (!cleanSearch) return null;

    // Strict fail-closed tenant ownership: require an explicit ?u= / ?accountId= tenant identifier.
    // Never perform an unscoped global scan, publicReportIndex global fallback, mobile lookup, or 'default' bucket fallback.
    const tenantHint = String(tenantHintRaw || '').trim();
    if (!tenantHint) return null;

    const hintUser = (db.users || []).find(
      (u) => u.id === tenantHint || (Boolean(u.accountId) && u.accountId === tenantHint)
    );
    if (!hintUser) return null;

    const bucket = db.userLabData?.[hintUser.id];
    if (!bucket || !Array.isArray(bucket.reports)) return null;

    const found = bucket.reports.find((r: any) => {
      const reportOwner = typeof r?.userId === 'string' ? r.userId.trim() : '';
      if (reportOwner && reportOwner !== hintUser.id) return false;
      return (
        String(r.reportNo || '').trim().toLowerCase() === cleanSearch ||
        String(r.id || '').trim().toLowerCase() === cleanSearch ||
        String(r.patientRegNo || '').trim().toLowerCase() === cleanSearch
      );
    });
    if (!found) return null;

    return {
      report: found,
      settings: bucket.settings || {},
      ownerUserId: hintUser.id,
    };
  };

  // Push / Save User's Lab Data to Cloud in Real Time (IDOR + Concurrency Version Conflict + Full-Category Empty-Overwrite Protected)
  app.post('/api/lab/save', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const {
      mobile,
      userId,
      accountId,
      patients,
      doctors,
      tests,
      reports,
      settings,
      collectionCentres,
      language,
      userRole,
      userRoleUpdatedAt,
      operators,
      users,
      roleAndOperatorConflicts,
      license,
      usedKeys,
      tombstones,
      reportBillingAmendments,
      financialSessions,
      financialSessionArchives,
      expectedVersion,
      explicitOperation,
    } = req.body || {};

    let targetUser = req.auth!.user;
    if (req.auth!.principalType === 'super_admin') {
      const requestedId = String(userId || accountId || '').trim();
      targetUser = db.users.find((u) => u.id === requestedId || u.accountId === requestedId);
      if (!targetUser) {
        return res.status(404).json({ success: false, error: 'Target user not found for Super Admin save.' });
      }
    } else {
      const reqId = String(userId || '').trim();
      const reqMobile = normalizeDigits(mobile);
      if (reqId && reqId !== targetUser.id) {
        return res.status(403).json({ success: false, error: 'Access denied: cannot overwrite another user’s data.' });
      }
      if (reqMobile && targetUser.mobile && reqMobile !== normalizeDigits(targetUser.mobile)) {
        return res.status(403).json({ success: false, error: 'Access denied: mobile mismatch.' });
      }
    }

    const { key: userKey, bucket: existingBucket } = resolveUserBucket(db, targetUser);
    const currentVersion = typeof existingBucket?.version === 'number' ? existingBucket.version : 1;

    // 1. Concurrency Version Conflict Check (prevents stale tab/user from overwriting newer saves)
    if (
      expectedVersion !== undefined &&
      expectedVersion !== null &&
      Number.isFinite(Number(expectedVersion)) &&
      Number(expectedVersion) !== currentVersion &&
      explicitOperation !== 'restore'
    ) {
      return res.status(409).json({
        success: false,
        conflict: true,
        error: `Version conflict: server is at v${currentVersion}, client sent expected v${expectedVersion}.`,
        currentVersion,
        serverData: existingBucket,
      });
    }

    const nextPatients = Array.isArray(patients) ? patients : [];
    const nextDoctors = Array.isArray(doctors) ? doctors : [];
    const nextTests = Array.isArray(tests) ? tests : [];
    const nextReportsRaw = Array.isArray(reports) ? reports : [];
    const nextCollectionCentres = Array.isArray(collectionCentres)
      ? collectionCentres
      : (existingBucket?.collectionCentres || []);
    const nextLanguage = typeof language === 'string' && language.trim()
      ? language.trim()
      : (existingBucket?.language || 'en');
    const incomingOperators = Array.isArray(operators)
      ? operators
      : Array.isArray(users)
        ? users
        : undefined;
    const nextLicense = license && typeof license === 'object'
      ? { ...(existingBucket?.license || {}), ...license }
      : existingBucket?.license;
    const nextUsedKeys = Array.isArray(usedKeys)
      ? Array.from(
          new Set([
            ...(Array.isArray(existingBucket?.usedKeys) ? existingBucket.usedKeys : []),
            ...usedKeys.map((k: any) => String(k || '').trim()).filter(Boolean),
          ])
        )
      : existingBucket?.usedKeys;

    const mergedTombstones = mergeTombstones(existingBucket?.tombstones, tombstones);
    const mergedBillingAmendments = mergeReportBillingAmendments(
      existingBucket?.reportBillingAmendments,
      reportBillingAmendments
    );

    // Deterministic per-record conflict resolution for userRole and operators (Fix 3):
    // Preserves role/permission changes from both devices, honours deletion tombstones,
    // prevents stale snapshots from overwriting newer changes, preserves Administrator
    // accounts, and retains conflicting versions when safe auto-merging is impossible.
    const mergedRoleAndOperators = mergeOperatorsAndRoleThreeWay({
      baseline: existingBucket
        ? {
            userRole: existingBucket.userRole || targetUser.role || 'Administrator',
            userRoleUpdatedAt: existingBucket.userRoleUpdatedAt || existingBucket.updatedAt,
            operators: existingBucket.operators,
            roleAndOperatorConflicts: existingBucket.roleAndOperatorConflicts,
          }
        : null,
      local: {
        userRole: typeof userRole === 'string' && userRole.trim() ? userRole.trim() : undefined,
        userRoleUpdatedAt:
          typeof userRoleUpdatedAt === 'string' && userRoleUpdatedAt.trim()
            ? userRoleUpdatedAt.trim()
            : undefined,
        operators: incomingOperators,
        roleAndOperatorConflicts: Array.isArray(roleAndOperatorConflicts)
          ? roleAndOperatorConflicts
          : undefined,
      },
      remote: existingBucket
        ? {
            userRole: existingBucket.userRole || targetUser.role || 'Administrator',
            userRoleUpdatedAt: existingBucket.userRoleUpdatedAt || existingBucket.updatedAt,
            operators: existingBucket.operators,
            roleAndOperatorConflicts: existingBucket.roleAndOperatorConflicts,
          }
        : null,
      operatorTombstones: mergedTombstones.operators,
      ownerUserId: targetUser.id,
    });
    const nextUserRole =
      mergedRoleAndOperators.userRole ||
      existingBucket?.userRole ||
      targetUser.role ||
      'Administrator';
    const nextUserRoleUpdatedAt =
      mergedRoleAndOperators.userRoleUpdatedAt ||
      existingBucket?.userRoleUpdatedAt ||
      new Date().toISOString();
    const nextOperators =
      incomingOperators !== undefined || Array.isArray(existingBucket?.operators)
        ? mergedRoleAndOperators.operators
        : existingBucket?.operators;
    const nextRoleAndOperatorConflicts = mergedRoleAndOperators.roleAndOperatorConflicts;

    const mergedFinancialSessionsRaw = Array.isArray(financialSessions)
      ? financialSessions
      : (existingBucket?.financialSessions || []);
    const mergedFinancialArchivesRaw: Record<string, any> = {
      ...(existingBucket?.financialSessionArchives || {}),
      ...(financialSessionArchives && typeof financialSessionArchives === 'object' ? financialSessionArchives : {}),
    };

    // Apply merged tombstones consistently across ALL entity categories (patients, doctors, tests, reports,
    // collectionCentres, financialSessions, and financialSessionArchives) so stale offline devices or restores
    // can never resurrect records deleted by a user or Super Admin.
    const filteredCandidate = filterWorkspaceSnapshotByTombstones(
      {
        patients: nextPatients,
        doctors: nextDoctors,
        tests: nextTests,
        reports: nextReportsRaw,
        settings: settings || {},
        collectionCentres: nextCollectionCentres,
        financialSessions: mergedFinancialSessionsRaw,
        financialSessionArchives: mergedFinancialArchivesRaw,
        tombstones: mergedTombstones,
      },
      mergedTombstones
    );

    const filteredPatients = filteredCandidate.patients || [];
    const filteredDoctors = filteredCandidate.doctors || [];
    const filteredTests = filteredCandidate.tests || [];
    const filteredReportsRaw = filteredCandidate.reports || [];
    const filteredCollectionCentres = filteredCandidate.collectionCentres || [];
    const filteredFinancialSessions = filteredCandidate.financialSessions || [];
    const filteredFinancialArchives = filteredCandidate.financialSessionArchives || {};

    // 2. Full-Category Empty-Overwrite Guard (protects patients, reports, doctors, tests, settings/branding,
    // collectionCentres, financialSessions, and financialSessionArchives)
    const emptyGuard = shouldBlockEmptyOverwrite(
      existingBucket,
      filteredCandidate,
      explicitOperation
    );
    if (emptyGuard.blocked) {
      return res.status(409).json({
        success: false,
        emptyOverwriteBlocked: true,
        blockedCategories: emptyGuard.wipedCategories,
        error: emptyGuard.reason || 'Safety guard blocked empty save that would overwrite existing workspace records.',
        currentVersion,
        serverData: existingBucket,
      });
    }

    const prevSettingsJson = JSON.stringify(existingBucket?.settings || {});
    const nextSettingsJson = JSON.stringify(settings || {});
    if (prevSettingsJson !== nextSettingsJson) {
      clearCanonicalPdfs();
    }

    // Apply merged billing amendments onto Verified reports so billing settlements never diverge
    const nextReports = filteredReportsRaw.map((r: any) =>
      applyBillingAmendmentToReport(r, mergedBillingAmendments)
    );

    const ownerId = targetUser.id;
    const ownerAccountId = targetUser.accountId;
    const ownerEmail = normalizeEmail(targetUser.email);
    const stampRecordOwner = (item: any) => ({
      ...item,
      userId: ownerId,
      ...(ownerAccountId ? { accountId: ownerAccountId } : {}),
      ...(ownerEmail ? { ownerEmail } : {}),
    });

    const nextVersion = currentVersion + 1;
    db.userLabData[userKey] = {
      userId: ownerId,
      accountId: ownerAccountId,
      ...(ownerEmail ? { email: ownerEmail } : {}),
      version: nextVersion,
      patients: filteredPatients.map(stampRecordOwner),
      doctors: filteredDoctors.map(stampRecordOwner),
      tests: filteredTests.map(stampRecordOwner),
      reports: nextReports.map(stampRecordOwner),
      settings: settings || {},
      collectionCentres: filteredCollectionCentres,
      language: nextLanguage,
      userRole: nextUserRole,
      userRoleUpdatedAt: nextUserRoleUpdatedAt,
      ...(nextOperators !== undefined ? { operators: nextOperators } : {}),
      ...(nextRoleAndOperatorConflicts && nextRoleAndOperatorConflicts.length > 0
        ? { roleAndOperatorConflicts: nextRoleAndOperatorConflicts }
        : {}),
      ...(nextLicense !== undefined ? { license: nextLicense } : {}),
      ...(nextUsedKeys !== undefined ? { usedKeys: nextUsedKeys } : {}),
      tombstones: mergedTombstones,
      reportBillingAmendments: mergedBillingAmendments,
      financialSessions: filteredFinancialSessions.map(stampRecordOwner),
      financialSessionArchives: filteredFinancialArchives,
      updatedAt: new Date().toISOString()
    };

    if (settings?.labName && typeof settings.labName === 'string' && settings.labName.trim()) {
      targetUser.labName = settings.labName.trim();
    }

    if (!saveDatabaseForResponse(db, res)) return;

    return res.json({
      success: true,
      version: nextVersion,
      savedAt: db.userLabData[userKey].updatedAt,
      message: 'Cloud synchronized successfully'
    });
  });

  // Register Protected Owner / Super Admin API Routes
  registerSuperAdminRoutes({
    app,
    getDb: () => db,
    saveDb: saveDatabase,
    requireSuperAdmin,
    appendAuditLog,
    resolveUserBucket,
    invalidateReportPdf: invalidateReportCanonicalPdfs,
    getStorageContext: () => ({
      dataDir: DATA_DIR,
      dbFile: DB_FILE,
      canonicalPdfsDir: CANONICAL_PDFS_DIR,
    }),
    replaceDbInMemory: (nextDb) => {
      db = nextDb;
    },
  });

  // Endpoint to publish reports for direct download (Authenticated & Tenant-Scoped)
  app.post('/api/reports/save-public', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    try {
      const { report, settings, userId } = req.body || {};
      if (!report || (!report.id && !report.reportNo)) {
        return res.status(400).json({ success: false, error: 'Missing report payload' });
      }

      let targetUser = req.auth!.user;
      if (req.auth!.principalType === 'super_admin') {
        const requestedId = String(userId || report.userId || '').trim();
        targetUser = db.users.find((u) => u.id === requestedId || u.accountId === requestedId);
        if (!targetUser) {
          return res.status(404).json({ success: false, error: 'Target user not found for report publish.' });
        }
      } else if (userId && String(userId).trim() !== targetUser.id) {
        return res.status(403).json({ success: false, error: 'Access denied: cannot publish report into another tenant.' });
      }

      const { bucket: ownerBucket } = resolveUserBucket(db, targetUser);
      const stampedReport = { ...report, userId: targetUser.id };

      const existingIndex = ownerBucket.reports.findIndex(
        (r: any) => r.id === stampedReport.id || (stampedReport.reportNo && r.reportNo === stampedReport.reportNo)
      );
      if (existingIndex >= 0) {
        ownerBucket.reports[existingIndex] = stampedReport;
      } else {
        ownerBucket.reports.unshift(stampedReport);
      }

      if (settings) {
        const nextSettings = JSON.parse(JSON.stringify(settings));
        if (hasPlaceholderLetterhead(nextSettings)) {
          // Strictly fall back ONLY to this exact tenant's stored letterhead
          const existingLh = extractCleanLetterheadUrl(ownerBucket.settings);
          if (existingLh) {
            nextSettings.letterheadUrl = existingLh;
            if (nextSettings.detailedReportSettings?.header) {
              nextSettings.detailedReportSettings.header.letterheadUrl = existingLh;
            }
            if (nextSettings.detailedPageSetup?.headerFooter) {
              nextSettings.detailedPageSetup.headerFooter.letterheadUrl = existingLh;
            }
          }
        }
        ownerBucket.settings = nextSettings;
      }
      ownerBucket.updatedAt = new Date().toISOString();

      // Update tenant-scoped publicReportIndex without overwriting another tenant's report number
      if (!db.publicReportIndex || typeof db.publicReportIndex !== 'object') {
        db.publicReportIndex = {};
      }
      const cleanReportNo = String(stampedReport.reportNo || stampedReport.id).trim().toLowerCase();
      const indexRecord = {
        userId: targetUser.id,
        accountId: targetUser.accountId,
        reportId: String(stampedReport.id || cleanReportNo),
        reportNo: String(stampedReport.reportNo || cleanReportNo),
        publishedAt: ownerBucket.updatedAt,
      };
      db.publicReportIndex[`${targetUser.id}:${cleanReportNo}`] = indexRecord;
      if (targetUser.accountId) {
        db.publicReportIndex[`${targetUser.accountId}:${cleanReportNo}`] = indexRecord;
      }

      invalidateReportCanonicalPdfs(stampedReport.reportNo);
      saveDatabase(db);
      return res.json({
        success: true,
        ownerAccountId: targetUser.accountId || targetUser.id,
        message: 'Report published for instant download',
      });
    } catch (err: any) {
      console.error('[API /api/reports/save-public] Error:', err);
      return res.status(500).json({ success: false, error: err?.message || 'Server error' });
    }
  });

  // Store / Cache canonical PDF uploaded from unified client rendering engine (Authenticated, Tenant-Scoped & Traversal-Safe)
  app.post('/api/reports/:reportNo/canonical-pdf', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    try {
      const { reportNo } = req.params;
      const safeReportKey = sanitizeReportFileKey(reportNo);
      if (!safeReportKey) {
        return res.status(400).json({ success: false, error: 'Invalid report number format.' });
      }

      let targetUser = req.auth!.user;
      if (req.auth!.principalType === 'super_admin') {
        const requestedId = String(req.body?.userId || '').trim();
        targetUser = db.users.find((u) => u.id === requestedId || u.accountId === requestedId);
        if (!targetUser) {
          return res.status(404).json({ success: false, error: 'Target user not found for canonical PDF upload.' });
        }
      } else if (req.body?.userId && String(req.body.userId).trim() !== targetUser.id) {
        return res.status(403).json({ success: false, error: 'Access denied: cannot upload canonical PDF into another tenant.' });
      }

      const variant: '' | '-qr' = req.body?.variant === 'qr' ? '-qr' : '';
      let buffer: Buffer | null = null;

      if (req.body && req.body.base64) {
        buffer = Buffer.from(req.body.base64, 'base64');
      } else if (Buffer.isBuffer(req.body)) {
        buffer = req.body;
      }

      if (!buffer || buffer.length < 5000) {
        return res.status(400).json({ success: false, error: 'Empty or invalid PDF payload (< 5KB)' });
      }

      const filePath = resolveScopedCanonicalPdfPath(targetUser.id, safeReportKey, variant);
      if (!filePath) {
        return res.status(400).json({ success: false, error: 'Invalid canonical PDF path.' });
      }

      ensureDataDirectories();
      const tenantDir = path.dirname(filePath);
      if (!fs.existsSync(tenantDir)) {
        fs.mkdirSync(tenantDir, { recursive: true, mode: 0o777 });
      }
      fs.writeFileSync(filePath, buffer, { mode: 0o666 });
      try { fs.chmodSync(filePath, 0o666); } catch {}

      return res.json({
        success: true,
        message: `Canonical PDF cached for ${reportNo}`,
        size: buffer.length,
        tenantScoped: true,
      });
    } catch (err: any) {
      console.error('[API /api/reports/:reportNo/canonical-pdf] Error:', err);
      return res.status(500).json({ success: false, error: err?.message || 'Server error saving canonical PDF' });
    }
  });

  // Public endpoint to fetch report & settings (strictly tenant-isolated via required ?u=<userId|accountId>)
  app.get('/api/reports/public/:reportNo', (req: Request, res: Response) => {
    const { reportNo } = req.params;
    const tenantHint = String(req.query.u || req.query.accountId || '').trim() || undefined;
    const resolved = resolvePublicReportAndOwner(reportNo, tenantHint);
    if (!resolved) {
      return res.status(404).json({ success: false, error: 'Report not found.' });
    }
    return res.json({
      success: true,
      report: { ...resolved.report, userId: resolved.ownerUserId },
      settings: resolved.settings || {},
    });
  });

  // Direct PDF binary download endpoint for scanned QR codes (never opens an HTML page)
  // Always enforces strict tenant ownership, letterhead-only/blank space, and tenant-scoped canonical PDF cache only
  app.get([
    '/api/reports/public/:reportNo/pdf',
    '/api/reports/public/:reportNo/download',
    '/download-report/:reportNo'
  ], async (req: Request, res: Response) => {
    try {
      const { reportNo } = req.params;
      const tenantHint = String(req.query.u || req.query.accountId || '').trim() || undefined;
      const resolved = resolvePublicReportAndOwner(reportNo, tenantHint);

      if (!resolved) {
        return res.status(404).json({ success: false, error: 'Report not found.' });
      }

      const { report: foundReport, settings: foundSettings, ownerUserId } = resolved;
      const rawSettings = foundSettings || {};
      const qrSettings = buildQrLetterheadOnlySettings(rawSettings, foundSettings);

      const previewUsesTextHeader = Boolean(
        (rawSettings?.detailedReportSettings?.header?.printLabHeader ?? false) &&
          rawSettings?.pageSetup?.showHeader !== false
      );
      const cacheKey = String(foundReport?.reportNo || reportNo).trim().toLowerCase();
      const variant: '' | '-qr' = previewUsesTextHeader ? '-qr' : '';
      const scopedCachePath = resolveScopedCanonicalPdfPath(ownerUserId, cacheKey, variant);

      const cleanPatient = (foundReport?.patientName || 'Patient').replace(/[^a-zA-Z0-9]/g, '_');
      const filename = `${cleanPatient}_Report_${foundReport?.reportNo || reportNo}.pdf`;

      // 1. Serve strictly from this owning tenant's scoped canonical PDF directory (never fall back to flat directory)
      if (scopedCachePath && fs.existsSync(scopedCachePath)) {
        const stat = fs.statSync(scopedCachePath);
        if (stat.size > 5000) {
          res.setHeader('Content-Type', 'application/pdf');
          res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
          res.setHeader('Cache-Control', 'no-store');
          res.setHeader('Content-Length', stat.size);
          return fs.createReadStream(scopedCachePath).pipe(res);
        }
      }

      // 2. Otherwise generate immediately on server enforcing QR letterhead-only + owning tenant's settings & tenant QR URL
      const proto = req.get('x-forwarded-proto')?.split(',')[0]?.trim() || req.protocol || 'http';
      const originUrl = `${proto}://${req.get('host')}`;
      const pdfBuffer = await generateBackendReportPdf(foundReport, qrSettings, originUrl, {
        qrLetterheadOnly: true,
        ownerUserId,
      });

      if (scopedCachePath) {
        try {
          ensureDataDirectories();
          const tenantDir = path.dirname(scopedCachePath);
          if (!fs.existsSync(tenantDir)) {
            fs.mkdirSync(tenantDir, { recursive: true, mode: 0o777 });
          }
          fs.writeFileSync(scopedCachePath, pdfBuffer);
        } catch (e) {
          console.warn('Could not cache PDF to disk:', e);
        }
      }

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Length', pdfBuffer.length);
      return res.send(pdfBuffer);
    } catch (err: any) {
      console.error('[API /download-report/:reportNo] Error:', err);
      return res.status(500).send('Error generating or downloading report PDF.');
    }
  });

  // ==========================================
  // API: Backend Clinical Auto-Calculation
  // ==========================================

  // Calculate single parameter group on backend
  app.post('/api/calculate', (req: Request, res: Response) => {
    try {
      const { parameters, patientGender = 'Male', forceOverride = false } = req.body;
      const result = processBackendCalculation(parameters, patientGender, forceOverride);
      return res.json(result);
    } catch (err: any) {
      console.error('[API /api/calculate] Error:', err);
      return res.status(500).json({ success: false, error: err?.message || 'Server calculation failed' });
    }
  });

  // Calculate entire pathology report across all profiles on backend
  app.post('/api/calculate/report', (req: Request, res: Response) => {
    try {
      const { report } = req.body;
      if (!report) {
        return res.status(400).json({ success: false, error: 'Missing report in request body' });
      }
      const result = processBackendReportCalculation(report);
      return res.json(result);
    } catch (err: any) {
      console.error('[API /api/calculate/report] Error:', err);
      return res.status(500).json({ success: false, error: err?.message || 'Server report calculation failed' });
    }
  });

  // ==========================================
  // API: Backend High-Resolution Vector PDF Generation
  // ==========================================

  // Generate & Stream or Return Base64 PDF directly from server
  app.post('/api/reports/generate-pdf', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { report, settings, format = 'binary', filename } = req.body || {};
      if (!report) {
        return res.status(400).json({ success: false, error: 'Missing report payload' });
      }

      const safeFilename = String(filename || `Report_${report.reportNo || report.id?.slice(-6) || 'Report'}.pdf`)
        .replace(/[^a-zA-Z0-9._-]/g, '_');
      const reportKey = String(report.reportNo || report.id || '').trim();

      const proto = req.get('x-forwarded-proto')?.split(',')[0]?.trim() || req.protocol || 'http';
      const originUrl = `${proto}://${req.get('host')}`;
      const authResult = resolveAuthContext(req);
      const authenticatedOwnerId =
        authResult.ok && authResult.auth.principalType === 'user' && authResult.auth.user?.id
          ? authResult.auth.user.id
          : undefined;
      const pdfOwnerUserId =
        authenticatedOwnerId || (typeof report.userId === 'string' && report.userId.trim() ? report.userId.trim() : undefined);
      const pdfBuffer = await generateBackendReportPdf(report, settings, originUrl, {
        ownerUserId: pdfOwnerUserId,
      });

      // Only cache canonical PDF to disk under the authenticated tenant's own directory
      if (authenticatedOwnerId) {
        const canonicalPath = resolveScopedCanonicalPdfPath(authenticatedOwnerId, reportKey);
        if (canonicalPath) {
          try {
            ensureDataDirectories();
            const tenantDir = path.dirname(canonicalPath);
            if (!fs.existsSync(tenantDir)) {
              fs.mkdirSync(tenantDir, { recursive: true, mode: 0o777 });
            }
            fs.writeFileSync(canonicalPath, pdfBuffer);
          } catch {}
        }
      }

      if (format === 'base64') {
        return res.json({
          success: true,
          filename: safeFilename,
          contentType: 'application/pdf',
          size: pdfBuffer.length,
          base64: pdfBuffer.toString('base64'),
        });
      }

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
      res.setHeader('Content-Length', pdfBuffer.length);
      return res.send(pdfBuffer);
    } catch (err: any) {
      console.error('[API /api/reports/generate-pdf] Error:', err);
      return res.status(500).json({ success: false, error: err?.message || 'Failed to generate PDF on server' });
    }
  });

  // Direct Report PDF download by ID from stored cloud records (strictly tenant-isolated via required ?u=<userId|accountId>)
  app.get(['/api/reports/:id/pdf', '/api/reports/download-pdf/:id'], async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const tenantHint = String(req.query.u || req.query.accountId || '').trim() || undefined;
      const resolved = resolvePublicReportAndOwner(id, tenantHint);

      if (!resolved) {
        return res.status(404).json({ success: false, error: 'Report not found.' });
      }

      const { report: foundReport, settings: foundSettings, ownerUserId } = resolved;
      const cacheKey = String(foundReport.reportNo || id).trim().toLowerCase();
      const scopedPath = resolveScopedCanonicalPdfPath(ownerUserId, cacheKey);
      const filename = `Report_${foundReport.reportNo || foundReport.id}.pdf`;

      if (scopedPath && fs.existsSync(scopedPath)) {
        const stat = fs.statSync(scopedPath);
        if (stat.size > 5000) {
          res.setHeader('Content-Type', 'application/pdf');
          res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
          res.setHeader('Cache-Control', 'no-store');
          res.setHeader('Content-Length', stat.size);
          return fs.createReadStream(scopedPath).pipe(res);
        }
      }

      const proto = req.get('x-forwarded-proto')?.split(',')[0]?.trim() || req.protocol || 'http';
      const originUrl = `${proto}://${req.get('host')}`;
      const pdfBuffer = await generateBackendReportPdf(foundReport, foundSettings, originUrl, {
        ownerUserId,
      });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Length', pdfBuffer.length);
      return res.send(pdfBuffer);
    } catch (err: any) {
      console.error('[API /api/reports/:id/pdf] Error:', err);
      return res.status(500).json({ success: false, error: err?.message || 'Failed to generate PDF' });
    }
  });

  // ==========================================
  // Mount Vite middleware in Development, or serve static dist in Production
  // ==========================================
  const directDist = path.resolve(__dirname, 'dist');
  const parentDist = path.resolve(__dirname, '..', 'dist');
  const resolvedDefaultDist = fs.existsSync(path.resolve(directDist, 'index.html'))
    ? directDist
    : fs.existsSync(path.resolve(parentDist, 'index.html'))
      ? parentDist
      : directDist;
  const distPath = options.distDir || process.env.PATHOXPERT_DIST_DIR || resolvedDefaultDist;
  const distExists = fs.existsSync(path.resolve(distPath, 'index.html'));
  const isProduction = process.env.NODE_ENV === 'production' || (distExists && process.env.npm_lifecycle_event !== 'dev');
  let viteInstance: { close: () => Promise<void> } | null = null;

  if (!isProduction) {
    const viteModule = 'vite';
    const { createServer: createViteServer } = await import(viteModule);
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : undefined,
      },
      appType: 'spa',
    });
    viteInstance = vite;
    app.use(vite.middlewares);
  } else {
    // In production, serve built dist files
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  const portArgIndex = process.argv.indexOf('--port');
  const cliPort = portArgIndex !== -1 && process.argv[portArgIndex + 1] ? Number(process.argv[portArgIndex + 1]) : null;
  const hostArgIndex = process.argv.indexOf('--host');
  const cliHost = hostArgIndex !== -1 && process.argv[hostArgIndex + 1] ? String(process.argv[hostArgIndex + 1]).trim() : null;
  const envPort = process.env.PORT !== undefined && process.env.PORT !== '' ? Number(process.env.PORT) : null;
  const PORT = options.port ?? (cliPort && Number.isFinite(cliPort) ? cliPort : null) ?? envPort ?? 3000;
  const HOST = options.host || cliHost || process.env.PATHOXPERT_HOST || '0.0.0.0';

  const listenWithRetry = async (maxAttempts = 6, retryDelayMs = 400): Promise<import('http').Server> => {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await new Promise<import('http').Server>((resolve, reject) => {
          const instance = app.listen(PORT, HOST, () => {
            resolve(instance);
          });
          instance.once('error', reject);
        });
      } catch (err: any) {
        if (err?.code === 'EADDRINUSE' && attempt < maxAttempts) {
          console.warn(`[Server] Port ${PORT} busy (attempt ${attempt}/${maxAttempts}), retrying in ${retryDelayMs}ms...`);
          await new Promise((r) => setTimeout(r, retryDelayMs));
          continue;
        }
        throw err;
      }
    }
    throw new Error(`Failed to bind ${HOST}:${PORT} after ${maxAttempts} attempts`);
  };

  const server = await listenWithRetry();

  let shuttingDown = false;
  const gracefulShutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[Server] Received ${signal}, shutting down cleanly...`);
    const forceTimer = setTimeout(() => process.exit(0), 2000);
    forceTimer.unref?.();
    Promise.resolve()
      .then(() => new Promise<void>((resolve) => server.close(() => resolve())))
      .then(() => (viteInstance ? viteInstance.close().catch(() => {}) : undefined))
      .finally(() => process.exit(0));
  };

  process.once('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.once('SIGINT', () => gracefulShutdown('SIGINT'));

  const addr = server.address();
  const actualPort = typeof addr === 'object' && addr && typeof addr.port === 'number' ? addr.port : PORT;
  console.log(`LabNexus Pro Full Online Server listening on http://${HOST}:${actualPort}`);

  if (getOtpGatewayStatus().providers.smtp) {
    verifySmtpConnection().catch((err) => {
      console.warn('[AUTH] Background SMTP verification error:', err?.message || err);
    });
  }

  return { app, server, port: actualPort, dataDir: DATA_DIR };
}

export { startServer };

if (process.env.PATHOXPERT_NO_AUTO_START !== '1') {
  process.on('unhandledRejection', (reason) => {
    console.error('[Server] Unhandled promise rejection (non-fatal):', reason);
  });

  startServer().catch((err) => {
    console.error('Server startup error:', err);
    process.exit(1);
  });
}
