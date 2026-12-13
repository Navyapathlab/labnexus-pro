import crypto from 'crypto';

export type ServerPrincipalType = 'user' | 'super_admin';

export interface ServerSuperAdmin {
  id: string;
  username: string;
  email: string;
  name: string;
  role: 'SUPER_ADMIN';
  passwordHash: string;
  createdAt: string;
  updatedAt?: string;
  lastLogin?: string;
  lastLoginIp?: string;
}

export interface ServerSessionRecord {
  sessionId: string;
  tokenHash: string;
  principalType: ServerPrincipalType;
  principalId: string;
  userId?: string;
  accountId?: string;
  role: string;
  createdAt: string;
  expiresAt: string;
  lastSeenAt: string;
  ip?: string;
  userAgent?: string;
}

export interface ServerAuditLog {
  id: string;
  timestamp: string;
  actorType: 'super_admin' | 'user' | 'system';
  actorId: string;
  actorName: string;
  action: string;
  targetUserId?: string;
  targetAccountId?: string;
  details: string;
  ip?: string;
}

export function hashSecret(plain: string): string {
  const normalized = String(plain);
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(normalized, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(
  plain: string,
  storedHash?: string | null,
  legacyPlain?: string | null
): boolean {
  const candidate = String(plain || '');
  if (!candidate) return false;

  if (storedHash && storedHash.includes(':')) {
    const [salt, originalHex] = storedHash.split(':');
    if (salt && originalHex) {
      try {
        const derivedBuf = crypto.scryptSync(candidate, salt, 64);
        const originalBuf = Buffer.from(originalHex, 'hex');
        if (derivedBuf.length === originalBuf.length) {
          return crypto.timingSafeEqual(derivedBuf, originalBuf);
        }
      } catch {
        return false;
      }
    }
  }

  if (legacyPlain && String(legacyPlain).length > 0) {
    const a = Buffer.from(candidate);
    const b = Buffer.from(String(legacyPlain));
    if (a.length === b.length) {
      return crypto.timingSafeEqual(a, b);
    }
  }

  return false;
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

export function generateSessionToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString('hex');
  return {
    rawToken,
    tokenHash: hashToken(rawToken),
  };
}

export function generateLoginCode10(): string {
  return crypto.randomInt(1000000000, 9999999999).toString();
}

export function sanitizeUser(user: any) {
  if (!user || typeof user !== 'object') return user;
  const {
    password: _pw,
    passwordHash: _pwh,
    loginCode: _lc,
    loginCodeHash: _lch,
    ...rest
  } = user;
  const status = rest.active === false || rest.status === 'blocked' ? 'blocked' : 'active';
  return {
    ...rest,
    active: status === 'active',
    status,
    registrationDate: rest.registrationDate || rest.createdAt,
    hasLoginCode: Boolean(_lc || _lch || _pw || _pwh || rest.hasLoginCode),
  };
}

export function sanitizeAdmin(admin: ServerSuperAdmin | null | undefined) {
  if (!admin) return null;
  const { passwordHash: _pwh, ...rest } = admin;
  return rest;
}

export function normalizeDigits(val: unknown): string {
  return String(val || '').replace(/\D/g, '');
}

export function getClientIp(req: any): string {
  const forwarded = req?.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req?.ip || req?.socket?.remoteAddress || 'unknown';
}

export interface OfflineQueueKeyBundle {
  keyB64: string;
  keyId: string;
  algorithm: 'AES-256-GCM';
  isEphemeralFallback: boolean;
}

// Process-scoped random fallback used ONLY when OFFLINE_QUEUE_KEY_SECRET is unset in env.
// Never hardcoded and never written to db.json or disk.
let ephemeralOfflineQueueMasterSecret: Buffer | null = null;

function resolveOfflineQueueMasterSecret(): { secret: Buffer; isEphemeralFallback: boolean } {
  const configured = String(process.env.OFFLINE_QUEUE_KEY_SECRET || '').trim();
  if (configured.length > 0) {
    return {
      secret: crypto.createHash('sha256').update(configured, 'utf8').digest(),
      isEphemeralFallback: false,
    };
  }
  if (!ephemeralOfflineQueueMasterSecret) {
    ephemeralOfflineQueueMasterSecret = crypto.randomBytes(32);
  }
  return {
    secret: ephemeralOfflineQueueMasterSecret,
    isEphemeralFallback: true,
  };
}

/**
 * Derives an isolated 256-bit AES-GCM key bound strictly to a single Express user ID
 * via HKDF-SHA256. Distinct users receive cryptographically independent keys, and no
 * database schema changes or plaintext secret files are required.
 */
export function deriveOfflineQueueKeyForUser(userId: string): OfflineQueueKeyBundle {
  const normalizedUserId = String(userId || '').trim();
  if (!normalizedUserId) {
    throw new Error('Cannot derive offline queue key without an authenticated Express user ID.');
  }
  const { secret, isEphemeralFallback } = resolveOfflineQueueMasterSecret();
  const derived = Buffer.from(
    crypto.hkdfSync(
      'sha256',
      secret,
      Buffer.from('labnexus-offline-queue-v1', 'utf8'),
      Buffer.from(`express-user:${normalizedUserId}`, 'utf8'),
      32
    )
  );
  const keyB64 = derived.toString('base64');
  const keyId = crypto.createHash('sha256').update(`kid:${normalizedUserId}:${keyB64}`).digest('hex').slice(0, 16);
  return {
    keyB64,
    keyId,
    algorithm: 'AES-256-GCM',
    isEphemeralFallback,
  };
}

export interface OfflineQueueSecretStatus {
  algorithm: 'AES-256-GCM';
  kdf: 'HKDF-SHA256';
  persistentSecretConfigured: boolean;
  isEphemeralFallback: boolean;
  keyContinuityFingerprint: string;
}

/**
 * Returns non-sensitive status metadata about the server's offline queue master secret.
 * Never exposes, logs, or returns the secret or any user encryption key.
 */
export function getOfflineQueueSecretStatus(): OfflineQueueSecretStatus {
  const { secret, isEphemeralFallback } = resolveOfflineQueueMasterSecret();
  const canaryDerived = Buffer.from(
    crypto.hkdfSync(
      'sha256',
      secret,
      Buffer.from('labnexus-continuity-canary-v1', 'utf8'),
      Buffer.from('canary:server-restart-verification', 'utf8'),
      16
    )
  );
  const keyContinuityFingerprint = crypto
    .createHash('sha256')
    .update(canaryDerived)
    .digest('hex')
    .slice(0, 12);
  return {
    algorithm: 'AES-256-GCM',
    kdf: 'HKDF-SHA256',
    persistentSecretConfigured: !isEphemeralFallback,
    isEphemeralFallback,
    keyContinuityFingerprint,
  };
}

export interface OfflineQueueContinuityCanaryEnvelope {
  v: 1;
  alg: 'AES-256-GCM';
  keyId: string;
  iv: string;
  ciphertext: string;
  tag: string;
  createdAt: string;
}

const CONTINUITY_CANARY_PRINCIPAL = '__labnexus_restart_continuity_canary__';
const CONTINUITY_CANARY_AAD = 'labnexus-offline-queue-restart-canary-v1';

/**
 * Encrypts a synthetic non-sensitive canary in server memory using the derived AES-256-GCM key
 * so controlled server restart continuity can be verified without touching db.json or exposing keys.
 */
export function createOfflineQueueContinuityCanary(): {
  status: OfflineQueueSecretStatus;
  envelope: OfflineQueueContinuityCanaryEnvelope;
} {
  const status = getOfflineQueueSecretStatus();
  const bundle = deriveOfflineQueueKeyForUser(CONTINUITY_CANARY_PRINCIPAL);
  const rawKey = Buffer.from(bundle.keyB64, 'base64');
  const iv = crypto.randomBytes(12);
  const createdAt = new Date().toISOString();
  const cipher = crypto.createCipheriv('aes-256-gcm', rawKey, iv);
  cipher.setAAD(Buffer.from(CONTINUITY_CANARY_AAD, 'utf8'));
  const plaintext = JSON.stringify({
    canary: 'labnexus-restart-continuity-v1',
    principal: CONTINUITY_CANARY_PRINCIPAL,
    createdAt,
  });
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    status,
    envelope: {
      v: 1,
      alg: 'AES-256-GCM',
      keyId: bundle.keyId,
      iv: iv.toString('base64'),
      ciphertext: encrypted.toString('base64'),
      tag: tag.toString('base64'),
      createdAt,
    },
  };
}

/**
 * Verifies that an AES-256-GCM canary envelope created before a server restart
 * decrypts cleanly in the current server process using the same persistent secret.
 */
export function verifyOfflineQueueContinuityCanary(
  envelope: OfflineQueueContinuityCanaryEnvelope | null | undefined
): {
  decryptedSuccessfully: boolean;
  keyIdMatched: boolean;
  status: OfflineQueueSecretStatus;
  error?: string;
} {
  const status = getOfflineQueueSecretStatus();
  if (
    !envelope ||
    typeof envelope !== 'object' ||
    envelope.v !== 1 ||
    envelope.alg !== 'AES-256-GCM' ||
    typeof envelope.iv !== 'string' ||
    typeof envelope.ciphertext !== 'string' ||
    typeof envelope.tag !== 'string'
  ) {
    return {
      decryptedSuccessfully: false,
      keyIdMatched: false,
      status,
      error: 'Invalid continuity canary envelope format.',
    };
  }

  const bundle = deriveOfflineQueueKeyForUser(CONTINUITY_CANARY_PRINCIPAL);
  const keyIdMatched = envelope.keyId === bundle.keyId;
  try {
    const rawKey = Buffer.from(bundle.keyB64, 'base64');
    const iv = Buffer.from(envelope.iv, 'base64');
    const ciphertext = Buffer.from(envelope.ciphertext, 'base64');
    const tag = Buffer.from(envelope.tag, 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', rawKey, iv);
    decipher.setAAD(Buffer.from(CONTINUITY_CANARY_AAD, 'utf8'));
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    const parsed = JSON.parse(decrypted);
    const valid =
      parsed &&
      parsed.canary === 'labnexus-restart-continuity-v1' &&
      parsed.principal === CONTINUITY_CANARY_PRINCIPAL;
    return {
      decryptedSuccessfully: Boolean(valid),
      keyIdMatched,
      status,
      ...(valid ? {} : { error: 'Decrypted payload did not match expected canary marker.' }),
    };
  } catch {
    return {
      decryptedSuccessfully: false,
      keyIdMatched,
      status,
      error: 'AES-256-GCM authentication or decryption failed across restart.',
    };
  }
}


