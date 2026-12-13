import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { ExtendedServerDatabase, LabBucket } from './superAdminRoutes.ts';
import { sanitizeAdmin, sanitizeUser } from './authSecurity.ts';

export type ServerEnvironmentTag = 'LIVE_PRODUCTION' | 'WORKSPACE' | 'STAGING';

export type StoragePersistenceMode =
  | 'PERSISTENT_LOCAL_DISK'
  | 'EPHEMERAL_CLOUD_CONTAINER'
  | 'EPHEMERAL_TMP_FALLBACK'
  | 'UNWRITABLE';

export interface EnvironmentInfo {
  environmentTag: ServerEnvironmentTag;
  isLiveProduction: boolean;
  isWorkspaceTemplate: boolean;
  isPersistentStorage: boolean;
  usingTmpFallback: boolean;
  storagePersistenceMode: StoragePersistenceMode;
  dataDir: string;
  canonicalPdfsDir: string;
  backupsDir: string;
  rollbacksDir: string;
  stagingDir: string;
  kService: string | null;
  nodeEnv: string;
  warning: string | null;
}

export interface PdfBackupEntry {
  filename: string;
  sizeBytes: number;
  sha256: string;
  contentBase64?: string;
}

export interface BackupRecordCounts {
  users: number;
  activeUsers: number;
  blockedUsers: number;
  patients: number;
  doctors: number;
  tests: number;
  reports: number;
  billingRecords: number;
  totalBilled: number;
  totalPaid: number;
  totalDue: number;
  settingsCount: number;
  financialSessions: number;
  financialSessionArchives: number;
  userSessions: number;
  auditLogs: number;
  canonicalPdfs: number;
  canonicalPdfsTotalBytes: number;
}

export interface BackupManifest {
  manifestVersion: '1.0';
  manifestId: string;
  createdAt: string;
  environmentTag: ServerEnvironmentTag;
  isLiveProduction: boolean;
  isWorkspaceTemplate: boolean;
  dataDir: string;
  dbSha256: string;
  dbRawFileSha256: string | null;
  dbBakFileSha256: string | null;
  bundleSha256: string;
  counts: BackupRecordCounts;
  pdfFiles: PdfBackupEntry[];
}

export interface DownloadableBackupBundle {
  format: 'LabNexusPro_Full_Backup_Bundle_v1';
  exportedAt: string;
  environmentTag: ServerEnvironmentTag;
  isLiveProduction: boolean;
  isWorkspaceTemplate: boolean;
  manifest: BackupManifest;
  database: ExtendedServerDatabase;
  canonicalPdfs: PdfBackupEntry[];
}

export interface StagingRestoreReport {
  success: boolean;
  stagingId: string;
  stagingPath: string;
  testedAt: string;
  sourceEnvironmentTag: ServerEnvironmentTag;
  checksumMatched: boolean;
  countsMatched: boolean;
  pdfsVerified: boolean;
  preRestoreManifest: BackupManifest;
  postRestoreManifest: BackupManifest;
  mismatches: string[];
  warnings: string[];
}

export function computeSha256(input: string | Buffer): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function computeCanonicalJsonSha256(value: unknown): string {
  return computeSha256(JSON.stringify(value));
}

export function ensureDirectory(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true, mode: 0o777 });
  }
}

export function canWriteDirectory(dirPath: string): boolean {
  try {
    if (!dirPath || !fs.existsSync(dirPath)) return false;
    if (!fs.statSync(dirPath).isDirectory()) return false;
    fs.accessSync(dirPath, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

export function detectEnvironmentInfo(
  dataDir: string,
  canonicalPdfsDir: string,
  db?: ExtendedServerDatabase,
  requestHost?: string
): EnvironmentInfo {
  const kService = (process.env.K_SERVICE || '').trim() || null;
  const kServiceLower = (kService || '').toLowerCase();
  const explicitEnv = (process.env.PATHOXPERT_ENV || process.env.LABNEXUS_ENV || '').trim().toLowerCase();
  const nodeEnv = (process.env.NODE_ENV || 'development').trim();
  const hostLower = (requestHost || '').toLowerCase();
  const appUrlLower = (process.env.APP_URL || '').toLowerCase();

  let environmentTag: ServerEnvironmentTag = 'WORKSPACE';
  const isLocalOrDevHost =
    hostLower.includes('localhost') ||
    hostLower.includes('127.0.0.1') ||
    hostLower.includes('ais-dev-');

  if (explicitEnv === 'staging' || dataDir.toLowerCase().includes(`${path.sep}staging`)) {
    environmentTag = 'STAGING';
  } else if (explicitEnv === 'production') {
    environmentTag = 'LIVE_PRODUCTION';
  } else if (kServiceLower.startsWith('ais-dev-')) {
    // Cloud Run Dev container always classifies as WORKSPACE even if Host or APP_URL is proxied
    environmentTag = 'WORKSPACE';
  } else if (kServiceLower.startsWith('ais-pre-')) {
    // Cloud Run Published container always classifies as LIVE_PRODUCTION
    environmentTag = 'LIVE_PRODUCTION';
  } else if (isLocalOrDevHost) {
    environmentTag = 'WORKSPACE';
  } else if (hostLower.includes('ais-pre-')) {
    environmentTag = 'LIVE_PRODUCTION';
  } else if (Boolean(kService) && nodeEnv === 'production' && !kServiceLower.includes('dev')) {
    environmentTag = 'LIVE_PRODUCTION';
  } else if (appUrlLower.includes('ais-pre-') && !appUrlLower.includes('ais-dev-')) {
    environmentTag = 'LIVE_PRODUCTION';
  }

  let hasNonDefaultClinicalData = false;
  if (db) {
    const hasExtraUsers = (db.users || []).some((u) => u && u.id !== 'usr-admin-master');
    const hasClinical = Object.values(db.userLabData || {}).some(
      (b) => (b?.patients?.length || 0) > 0 || (b?.reports?.length || 0) > 0
    );
    hasNonDefaultClinicalData = hasExtraUsers || hasClinical;
  }

  const isLiveProduction = environmentTag === 'LIVE_PRODUCTION';
  const isWorkspaceTemplate = environmentTag === 'WORKSPACE' && !hasNonDefaultClinicalData;

  const resolvedTmp = path.resolve(os.tmpdir());
  const resolvedData = path.resolve(dataDir);
  const usingTmpFallback = resolvedData === resolvedTmp || resolvedData.startsWith(`${resolvedTmp}${path.sep}`);
  const writable = canWriteDirectory(resolvedData);
  const hasExternalPersistentVolume = process.env.PATHOXPERT_PERSISTENT_STORAGE === 'true';

  let storagePersistenceMode: StoragePersistenceMode = 'PERSISTENT_LOCAL_DISK';
  let isPersistentStorage = false;
  if (!writable) {
    storagePersistenceMode = 'UNWRITABLE';
    isPersistentStorage = false;
  } else if (usingTmpFallback) {
    storagePersistenceMode = 'EPHEMERAL_TMP_FALLBACK';
    isPersistentStorage = false;
  } else if (isLiveProduction && !hasExternalPersistentVolume) {
    storagePersistenceMode = 'EPHEMERAL_CLOUD_CONTAINER';
    isPersistentStorage = false;
  } else {
    storagePersistenceMode = 'PERSISTENT_LOCAL_DISK';
    isPersistentStorage = true;
  }

  let warning: string | null = null;
  if (!writable) {
    warning = 'STORAGE UNWRITABLE: Server cannot write backup snapshots to disk. Download Full Backup Bundle immediately.';
  } else if (isLiveProduction && !isPersistentStorage) {
    warning =
      'EPHEMERAL CLOUD STORAGE: Container disk snapshots do not survive redeploys or instance restarts. Download Full Backup Bundle locally for permanent backup.';
  } else if (environmentTag === 'WORKSPACE') {
    warning = isWorkspaceTemplate
      ? 'WORKSPACE TEMPLATE ONLY: Do NOT treat this workspace database as Live Production backup.'
      : 'WORKSPACE ENVIRONMENT: Separate from Live Production container database.';
    if (usingTmpFallback) {
      warning += ' (Using temporary /tmp fallback directory.)';
    }
  }

  return {
    environmentTag,
    isLiveProduction,
    isWorkspaceTemplate,
    isPersistentStorage,
    usingTmpFallback,
    storagePersistenceMode,
    dataDir,
    canonicalPdfsDir,
    backupsDir: path.resolve(dataDir, 'backups'),
    rollbacksDir: path.resolve(dataDir, 'rollbacks'),
    stagingDir: path.resolve(dataDir, 'staging'),
    kService,
    nodeEnv,
    warning,
  };
}

export function sanitizeDatabaseForExport(db: ExtendedServerDatabase): ExtendedServerDatabase {
  const cloned = JSON.parse(JSON.stringify(db)) as ExtendedServerDatabase;
  return {
    ...cloned,
    admin: sanitizeAdmin(cloned.admin) as any,
    users: (cloned.users || []).map(sanitizeUser),
    userSessions: [],
  };
}

export function collectCanonicalPdfs(
  canonicalPdfsDir: string,
  includeContentBase64: boolean
): PdfBackupEntry[] {
  if (!canonicalPdfsDir || !fs.existsSync(canonicalPdfsDir)) return [];
  const entries: PdfBackupEntry[] = [];
  const files = fs.readdirSync(canonicalPdfsDir).sort();
  for (const file of files) {
    if (!file.toLowerCase().endsWith('.pdf')) continue;
    const fullPath = path.join(canonicalPdfsDir, file);
    try {
      const stat = fs.statSync(fullPath);
      if (!stat.isFile()) continue;
      const buf = fs.readFileSync(fullPath);
      const entry: PdfBackupEntry = {
        filename: file,
        sizeBytes: stat.size,
        sha256: computeSha256(buf),
      };
      if (includeContentBase64) {
        entry.contentBase64 = buf.toString('base64');
      }
      entries.push(entry);
    } catch {
      // Skip unreadable file without crashing manifest
    }
  }
  return entries;
}

export function computeRecordCounts(
  db: ExtendedServerDatabase,
  pdfFiles: PdfBackupEntry[]
): BackupRecordCounts {
  const users = Array.isArray(db.users) ? db.users : [];
  let activeUsers = 0;
  let blockedUsers = 0;
  for (const u of users) {
    const isBlocked = u?.active === false || u?.status === 'blocked';
    if (isBlocked) blockedUsers++;
    else activeUsers++;
  }

  let patients = 0;
  let doctors = 0;
  let tests = 0;
  let reports = 0;
  let billingRecords = 0;
  let totalBilled = 0;
  let totalPaid = 0;
  let totalDue = 0;
  let settingsCount = 0;
  let financialSessions = 0;
  let financialSessionArchives = 0;

  const buckets = Object.values(db.userLabData || {}) as LabBucket[];
  for (const bucket of buckets) {
    if (!bucket || typeof bucket !== 'object') continue;
    const pList = Array.isArray(bucket.patients) ? bucket.patients : [];
    const dList = Array.isArray(bucket.doctors) ? bucket.doctors : [];
    const tList = Array.isArray(bucket.tests) ? bucket.tests : [];
    const rList = Array.isArray(bucket.reports) ? bucket.reports : [];

    patients += pList.length;
    doctors += dList.length;
    tests += tList.length;
    reports += rList.length;

    for (const r of rList) {
      if (!r || r.active === false) continue;
      billingRecords++;
      const net = Math.max(0, Number(r.totalAmount || 0) - Number(r.discount || 0));
      const paid = Math.max(0, Number(r.paidAmount || 0));
      const due = r.dueAmount !== undefined ? Math.max(0, Number(r.dueAmount)) : Math.max(0, net - paid);
      totalBilled += net;
      totalPaid += paid;
      totalDue += due;
    }

    if (bucket.settings && typeof bucket.settings === 'object' && Object.keys(bucket.settings).length > 0) {
      settingsCount++;
    }
    if (Array.isArray(bucket.financialSessions)) {
      financialSessions += bucket.financialSessions.length;
    }
    if (bucket.financialSessionArchives && typeof bucket.financialSessionArchives === 'object') {
      financialSessionArchives += Object.keys(bucket.financialSessionArchives).length;
    }
  }

  const canonicalPdfsTotalBytes = pdfFiles.reduce((acc, f) => acc + (f.sizeBytes || 0), 0);

  return {
    users: users.length,
    activeUsers,
    blockedUsers,
    patients,
    doctors,
    tests,
    reports,
    billingRecords,
    totalBilled,
    totalPaid,
    totalDue,
    settingsCount,
    financialSessions,
    financialSessionArchives,
    userSessions: Array.isArray(db.userSessions) ? db.userSessions.length : 0,
    auditLogs: Array.isArray(db.auditLogs) ? db.auditLogs.length : 0,
    canonicalPdfs: pdfFiles.length,
    canonicalPdfsTotalBytes,
  };
}

export function buildBackupManifest(params: {
  db: ExtendedServerDatabase;
  dbFile: string;
  canonicalPdfsDir: string;
  dataDir: string;
  environmentTag: ServerEnvironmentTag;
  isWorkspaceTemplate: boolean;
  includePdfContent?: boolean;
}): {
  manifest: BackupManifest;
  exportedDb: ExtendedServerDatabase;
  pdfFiles: PdfBackupEntry[];
} {
  const exportedDb = sanitizeDatabaseForExport(params.db);
  const pdfFiles = collectCanonicalPdfs(params.canonicalPdfsDir, Boolean(params.includePdfContent));
  const pdfMetaOnly = pdfFiles.map(({ contentBase64: _c, ...rest }) => rest);

  let dbRawFileSha256: string | null = null;
  let dbBakFileSha256: string | null = null;
  try {
    if (params.dbFile && fs.existsSync(params.dbFile)) {
      dbRawFileSha256 = computeSha256(fs.readFileSync(params.dbFile));
    }
    const bakPath = `${params.dbFile}.bak`;
    if (params.dbFile && fs.existsSync(bakPath)) {
      dbBakFileSha256 = computeSha256(fs.readFileSync(bakPath));
    }
  } catch {
    // Ignore file read errors when computing optional raw file hashes
  }

  const dbSha256 = computeCanonicalJsonSha256(exportedDb);
  const counts = computeRecordCounts(exportedDb, pdfMetaOnly);
  const bundleSha256 = computeCanonicalJsonSha256({
    dbSha256,
    counts,
    pdfFiles: pdfMetaOnly,
  });

  const nowIso = new Date().toISOString();
  const manifest: BackupManifest = {
    manifestVersion: '1.0',
    manifestId: `bkp-${nowIso.replace(/[:.]/g, '-')}-${crypto.randomBytes(3).toString('hex')}`,
    createdAt: nowIso,
    environmentTag: params.environmentTag,
    isLiveProduction: params.environmentTag === 'LIVE_PRODUCTION',
    isWorkspaceTemplate: params.isWorkspaceTemplate,
    dataDir: params.dataDir,
    dbSha256,
    dbRawFileSha256,
    dbBakFileSha256,
    bundleSha256,
    counts,
    pdfFiles: pdfMetaOnly,
  };

  return { manifest, exportedDb, pdfFiles };
}

export function buildDownloadableBackupBundle(params: {
  db: ExtendedServerDatabase;
  dbFile: string;
  canonicalPdfsDir: string;
  dataDir: string;
  requestHost?: string;
}): DownloadableBackupBundle {
  const envInfo = detectEnvironmentInfo(params.dataDir, params.canonicalPdfsDir, params.db, params.requestHost);
  const { manifest, exportedDb, pdfFiles } = buildBackupManifest({
    db: params.db,
    dbFile: params.dbFile,
    canonicalPdfsDir: params.canonicalPdfsDir,
    dataDir: params.dataDir,
    environmentTag: envInfo.environmentTag,
    isWorkspaceTemplate: envInfo.isWorkspaceTemplate,
    includePdfContent: true,
  });

  return {
    format: 'LabNexusPro_Full_Backup_Bundle_v1',
    exportedAt: manifest.createdAt,
    environmentTag: envInfo.environmentTag,
    isLiveProduction: envInfo.isLiveProduction,
    isWorkspaceTemplate: envInfo.isWorkspaceTemplate,
    manifest,
    database: exportedDb,
    canonicalPdfs: pdfFiles,
  };
}

/**
 * Creates an append-only verified snapshot on disk under backups/ (or rollbacks/).
 * NEVER deletes or overwrites previous snapshots.
 */
export function createVerifiedDiskSnapshot(params: {
  db: ExtendedServerDatabase;
  dbFile: string;
  canonicalPdfsDir: string;
  dataDir: string;
  targetSubdir?: 'backups' | 'rollbacks';
  reason?: string;
  requestHost?: string;
}): {
  snapshotId: string;
  snapshotDir: string;
  manifest: BackupManifest;
  copiedPdfsCount: number;
  environment: EnvironmentInfo;
  persistedPermanently: boolean;
} {
  const envInfo = detectEnvironmentInfo(params.dataDir, params.canonicalPdfsDir, params.db, params.requestHost);
  if (!canWriteDirectory(params.dataDir)) {
    throw new Error(`Storage directory (${params.dataDir}) is not writable; snapshot aborted.`);
  }
  const subdir = params.targetSubdir || 'backups';
  const baseDir = path.resolve(params.dataDir, subdir);
  ensureDirectory(baseDir);

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const snapshotId = `${subdir === 'rollbacks' ? 'rollback' : 'snapshot'}-${stamp}-${crypto.randomBytes(2).toString('hex')}`;
  const snapshotDir = path.resolve(baseDir, snapshotId);
  ensureDirectory(snapshotDir);

  // Copy full verbatim db.json & db.json.bak (preserving hashes/permissions/sessions)
  const snapshotDbPath = path.join(snapshotDir, 'db.json');
  const snapshotBakPath = path.join(snapshotDir, 'db.json.bak');
  const rawDbStr = fs.existsSync(params.dbFile)
    ? fs.readFileSync(params.dbFile, 'utf-8')
    : JSON.stringify(params.db, null, 2);
  fs.writeFileSync(snapshotDbPath, rawDbStr, 'utf-8');

  const sourceBakPath = `${params.dbFile}.bak`;
  const rawBakStr = fs.existsSync(sourceBakPath) ? fs.readFileSync(sourceBakPath, 'utf-8') : rawDbStr;
  fs.writeFileSync(snapshotBakPath, rawBakStr, 'utf-8');

  // Copy all canonical PDFs verbatim (append-only snapshot)
  const snapshotPdfsDir = path.join(snapshotDir, 'canonical-pdfs');
  ensureDirectory(snapshotPdfsDir);
  let copiedPdfsCount = 0;
  if (fs.existsSync(params.canonicalPdfsDir)) {
    for (const file of fs.readdirSync(params.canonicalPdfsDir)) {
      if (!file.toLowerCase().endsWith('.pdf')) continue;
      const src = path.join(params.canonicalPdfsDir, file);
      const dst = path.join(snapshotPdfsDir, file);
      if (fs.statSync(src).isFile()) {
        fs.copyFileSync(src, dst);
        copiedPdfsCount++;
      }
    }
  }

  const { manifest } = buildBackupManifest({
    db: params.db,
    dbFile: snapshotDbPath,
    canonicalPdfsDir: snapshotPdfsDir,
    dataDir: params.dataDir,
    environmentTag: envInfo.environmentTag,
    isWorkspaceTemplate: envInfo.isWorkspaceTemplate,
    includePdfContent: false,
  });

  const manifestPath = path.join(snapshotDir, 'manifest.json');
  fs.writeFileSync(
    manifestPath,
    JSON.stringify(
      {
        ...manifest,
        persistedPermanently: envInfo.isPersistentStorage,
        storagePersistenceMode: envInfo.storagePersistenceMode,
        reason: params.reason || 'Manual/System Verified Snapshot',
      },
      null,
      2
    ),
    'utf-8'
  );

  // Post-write readback integrity verification
  if (!fs.existsSync(snapshotDbPath) || !fs.existsSync(snapshotBakPath) || !fs.existsSync(manifestPath)) {
    throw new Error('Post-write verification failed: snapshot files were not found on disk.');
  }
  const writtenRaw = fs.readFileSync(snapshotDbPath);
  if (writtenRaw.length === 0 || (manifest.dbRawFileSha256 && computeSha256(writtenRaw) !== manifest.dbRawFileSha256)) {
    throw new Error('Post-write verification failed: snapshot db.json SHA-256 mismatch.');
  }

  return {
    snapshotId,
    snapshotDir,
    manifest,
    copiedPdfsCount,
    environment: envInfo,
    persistedPermanently: envInfo.isPersistentStorage,
  };
}

export function listDiskSnapshots(dataDir: string, subdir: 'backups' | 'rollbacks' = 'backups') {
  const baseDir = path.resolve(dataDir, subdir);
  if (!fs.existsSync(baseDir)) return [];
  const items: Array<{
    snapshotId: string;
    snapshotDir: string;
    manifest: BackupManifest | null;
    reason?: string;
    hasDbFile: boolean;
    hasBakFile: boolean;
  }> = [];

  for (const name of fs.readdirSync(baseDir).sort().reverse()) {
    const dir = path.join(baseDir, name);
    try {
      if (!fs.statSync(dir).isDirectory()) continue;
      const manifestPath = path.join(dir, 'manifest.json');
      let parsedManifest: any = null;
      if (fs.existsSync(manifestPath)) {
        parsedManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
      }
      items.push({
        snapshotId: name,
        snapshotDir: dir,
        manifest: parsedManifest,
        reason: parsedManifest?.reason,
        hasDbFile: fs.existsSync(path.join(dir, 'db.json')),
        hasBakFile: fs.existsSync(path.join(dir, 'db.json.bak')),
      });
    } catch {}
  }
  return items;
}

export interface BundleVerificationResult {
  valid: boolean;
  environmentTag: ServerEnvironmentTag | 'UNKNOWN';
  isProductionBackup: boolean;
  isWorkspaceTemplate: boolean;
  checksumMatched: boolean;
  countsMatched: boolean;
  pdfsVerified: boolean;
  computedDbSha256: string;
  expectedDbSha256: string | null;
  computedCounts: BackupRecordCounts;
  expectedCounts: BackupRecordCounts | null;
  mismatches: string[];
  warnings: string[];
}

export function verifyBackupPayload(payload: any): BundleVerificationResult {
  const mismatches: string[] = [];
  const warnings: string[] = [];

  if (!payload || typeof payload !== 'object') {
    throw new Error('Backup payload must be a valid JSON object.');
  }

  const isBundle = payload.format === 'LabNexusPro_Full_Backup_Bundle_v1' && payload.database;
  const dbObj: ExtendedServerDatabase = isBundle ? payload.database : payload;

  if (!Array.isArray(dbObj?.users) || !dbObj?.userLabData || typeof dbObj.userLabData !== 'object') {
    throw new Error('Invalid backup structure: missing users or userLabData.');
  }

  const manifest: BackupManifest | null = isBundle && payload.manifest ? payload.manifest : null;
  const canonicalPdfs: PdfBackupEntry[] = isBundle && Array.isArray(payload.canonicalPdfs) ? payload.canonicalPdfs : [];

  const sanitizedForHash = sanitizeDatabaseForExport(dbObj);
  const computedDbSha256 = computeCanonicalJsonSha256(sanitizedForHash);
  const expectedDbSha256 = manifest?.dbSha256 || null;

  let checksumMatched = true;
  if (expectedDbSha256 && computedDbSha256 !== expectedDbSha256) {
    checksumMatched = false;
    mismatches.push(`DB SHA-256 mismatch (expected ${expectedDbSha256.slice(0, 12)}..., got ${computedDbSha256.slice(0, 12)}...)`);
  }

  let pdfsVerified = true;
  const verifiedPdfEntries: PdfBackupEntry[] = [];
  for (const pdf of canonicalPdfs) {
    if (!pdf?.filename) continue;
    if (pdf.contentBase64) {
      const buf = Buffer.from(pdf.contentBase64, 'base64');
      const actualSha = computeSha256(buf);
      if (pdf.sha256 && actualSha !== pdf.sha256) {
        pdfsVerified = false;
        mismatches.push(`PDF SHA-256 mismatch for ${pdf.filename}`);
      }
      verifiedPdfEntries.push({
        filename: pdf.filename,
        sizeBytes: buf.length,
        sha256: actualSha,
      });
    } else {
      verifiedPdfEntries.push({
        filename: pdf.filename,
        sizeBytes: pdf.sizeBytes || 0,
        sha256: pdf.sha256 || '',
      });
    }
  }

  const computedCounts = computeRecordCounts(sanitizedForHash, verifiedPdfEntries);
  const expectedCounts = manifest?.counts || null;
  let countsMatched = true;
  if (expectedCounts) {
    const keysToCompare: Array<keyof BackupRecordCounts> = [
      'users',
      'patients',
      'doctors',
      'tests',
      'reports',
      'billingRecords',
      'settingsCount',
      'financialSessions',
      'financialSessionArchives',
      'canonicalPdfs',
    ];
    for (const k of keysToCompare) {
      if (Number(computedCounts[k]) !== Number(expectedCounts[k])) {
        countsMatched = false;
        mismatches.push(`Count mismatch for "${k}": manifest=${expectedCounts[k]}, computed=${computedCounts[k]}`);
      }
    }
  } else {
    warnings.push('Raw JSON backup (without full manifest) provided; structural check passed, bundle SHA-256 unavailable.');
  }

  const environmentTag: ServerEnvironmentTag | 'UNKNOWN' =
    (manifest?.environmentTag || payload.environmentTag || 'UNKNOWN') as ServerEnvironmentTag | 'UNKNOWN';
  const isWorkspaceTemplate = Boolean(manifest?.isWorkspaceTemplate ?? payload.isWorkspaceTemplate);
  const isProductionBackup = environmentTag === 'LIVE_PRODUCTION' && !isWorkspaceTemplate;

  if (environmentTag === 'WORKSPACE' || isWorkspaceTemplate) {
    warnings.push('Backup originates from WORKSPACE environment — do NOT mistake it for Live Production data.');
  } else if (environmentTag === 'UNKNOWN') {
    warnings.push('Unknown environment tag in backup; cannot confirm Live Production origin.');
  }

  return {
    valid: mismatches.length === 0,
    environmentTag,
    isProductionBackup,
    isWorkspaceTemplate,
    checksumMatched,
    countsMatched,
    pdfsVerified,
    computedDbSha256,
    expectedDbSha256,
    computedCounts,
    expectedCounts,
    mismatches,
    warnings,
  };
}

/**
 * Performs an isolated restore test in server-data/staging/<stagingId>/
 * NEVER modifies live server-data/db.json, db.json.bak, or live canonical-pdfs/.
 */
export function testRestoreInStaging(params: {
  payload: any;
  stagingBaseDir: string;
}): StagingRestoreReport {
  const preVerification = verifyBackupPayload(params.payload);
  const isBundle = params.payload?.format === 'LabNexusPro_Full_Backup_Bundle_v1' && params.payload?.database;
  const sourceDb: ExtendedServerDatabase = isBundle ? params.payload.database : params.payload;
  const sourcePdfs: PdfBackupEntry[] = isBundle && Array.isArray(params.payload.canonicalPdfs)
    ? params.payload.canonicalPdfs
    : [];

  ensureDirectory(params.stagingBaseDir);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const stagingId = `staging-test-${stamp}-${crypto.randomBytes(2).toString('hex')}`;
  const stagingDir = path.resolve(params.stagingBaseDir, stagingId);
  const stagingPdfsDir = path.join(stagingDir, 'canonical-pdfs');
  ensureDirectory(stagingDir);
  ensureDirectory(stagingPdfsDir);

  const stagingDbFile = path.join(stagingDir, 'db.json');
  const stagingBakFile = path.join(stagingDir, 'db.json.bak');
  const sanitizedSource = sanitizeDatabaseForExport(sourceDb);
  const serialized = JSON.stringify(sanitizedSource, null, 2);
  fs.writeFileSync(stagingDbFile, serialized, 'utf-8');
  fs.writeFileSync(stagingBakFile, serialized, 'utf-8');

  for (const pdf of sourcePdfs) {
    if (!pdf?.filename || !pdf.contentBase64) continue;
    const safeName = path.basename(pdf.filename);
    fs.writeFileSync(path.join(stagingPdfsDir, safeName), Buffer.from(pdf.contentBase64, 'base64'));
  }

  // Re-read back from isolated staging disk to prove persistence & integrity
  const restoredDb = JSON.parse(fs.readFileSync(stagingDbFile, 'utf-8')) as ExtendedServerDatabase;
  const { manifest: postManifest } = buildBackupManifest({
    db: restoredDb,
    dbFile: stagingDbFile,
    canonicalPdfsDir: stagingPdfsDir,
    dataDir: stagingDir,
    environmentTag: 'STAGING',
    isWorkspaceTemplate: preVerification.isWorkspaceTemplate,
    includePdfContent: false,
  });

  const preManifest: BackupManifest = isBundle && params.payload.manifest
    ? params.payload.manifest
    : {
        manifestVersion: '1.0',
        manifestId: `pre-${stagingId}`,
        createdAt: new Date().toISOString(),
        environmentTag: preVerification.environmentTag === 'UNKNOWN' ? 'STAGING' : preVerification.environmentTag,
        isLiveProduction: preVerification.environmentTag === 'LIVE_PRODUCTION',
        isWorkspaceTemplate: preVerification.isWorkspaceTemplate,
        dataDir: stagingDir,
        dbSha256: preVerification.computedDbSha256,
        dbRawFileSha256: null,
        dbBakFileSha256: null,
        bundleSha256: preVerification.computedDbSha256,
        counts: preVerification.computedCounts,
        pdfFiles: [],
      };

  const mismatches = [...preVerification.mismatches];
  const checksumMatched = preVerification.checksumMatched && postManifest.dbSha256 === preVerification.computedDbSha256;
  if (!checksumMatched && postManifest.dbSha256 !== preVerification.computedDbSha256) {
    mismatches.push('Post-restore staging DB SHA-256 did not match pre-restore DB SHA-256.');
  }

  const countKeys: Array<keyof BackupRecordCounts> = [
    'users',
    'patients',
    'doctors',
    'tests',
    'reports',
    'billingRecords',
    'settingsCount',
    'financialSessions',
    'financialSessionArchives',
  ];
  let countsMatched = preVerification.countsMatched;
  for (const k of countKeys) {
    if (Number(postManifest.counts[k]) !== Number(preVerification.computedCounts[k])) {
      countsMatched = false;
      mismatches.push(`Post-restore staging count mismatch on "${k}"`);
    }
  }

  // If PDFs carried base64 contents, compare restored PDF count & hashes
  const withContentCount = sourcePdfs.filter((p) => Boolean(p?.contentBase64)).length;
  let pdfsVerified = preVerification.pdfsVerified;
  if (withContentCount > 0 && postManifest.counts.canonicalPdfs !== withContentCount) {
    pdfsVerified = false;
    mismatches.push(`Staging restored PDF count (${postManifest.counts.canonicalPdfs}) != bundle PDFs (${withContentCount})`);
  }

  fs.writeFileSync(
    path.join(stagingDir, 'staging-report.json'),
    JSON.stringify(
      {
        testedAt: new Date().toISOString(),
        sourceEnvironmentTag: preVerification.environmentTag,
        checksumMatched,
        countsMatched,
        pdfsVerified,
        mismatches,
        warnings: preVerification.warnings,
      },
      null,
      2
    ),
    'utf-8'
  );

  return {
    success: mismatches.length === 0 && checksumMatched && countsMatched && pdfsVerified,
    stagingId,
    stagingPath: stagingDir,
    testedAt: new Date().toISOString(),
    sourceEnvironmentTag: preVerification.environmentTag === 'UNKNOWN' ? 'WORKSPACE' : preVerification.environmentTag,
    checksumMatched,
    countsMatched,
    pdfsVerified,
    preRestoreManifest: preManifest,
    postRestoreManifest: postManifest,
    mismatches,
    warnings: preVerification.warnings,
  };
}
