import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { STAGING_FIREBASE_PROJECT_ID } from '../firebase/firebaseConfig.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: Record<string, string> | null = null;
let cachedCertsExpiry = 0;

const ACTIVE_FIREBASE_PROJECT_ID = 'labnexus-pro-3d74f';

export function resolveFirebaseProjectId(
  environment: Record<string, string | undefined> = process.env
): string | null {
  const pathoxpertEnvironment = environment.PATHOXPERT_ENV?.trim().toLowerCase();
  const configuredProjectId = environment.FIREBASE_PROJECT_ID?.trim();

  if (pathoxpertEnvironment === 'staging') {
    return configuredProjectId === STAGING_FIREBASE_PROJECT_ID ? configuredProjectId : null;
  }
  if (pathoxpertEnvironment && pathoxpertEnvironment !== 'production') {
    return null;
  }
  if (configuredProjectId === STAGING_FIREBASE_PROJECT_ID) {
    return null;
  }
  if (configuredProjectId) {
    return configuredProjectId;
  }
  if (ACTIVE_FIREBASE_PROJECT_ID) {
    return ACTIVE_FIREBASE_PROJECT_ID;
  }
  const candidates = [
    path.resolve(__dirname, '../../firebase-applet-config.json'),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
  ];
  for (const file of candidates) {
    try {
      if (fs.existsSync(file)) {
        const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (parsed?.projectId) return String(parsed.projectId).trim();
      }
    } catch {
      // try next path
    }
  }
  return null;
}

function base64UrlToBuffer(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && now < cachedCertsExpiry) {
    return cachedCerts;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(GOOGLE_CERTS_URL, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`Failed to fetch Firebase public certificates (HTTP ${res.status})`);
    }
    const certs = (await res.json()) as Record<string, string>;
    const cacheControl = res.headers.get('cache-control') || '';
    const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
    const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
    cachedCerts = certs;
    cachedCertsExpiry = now + Math.max(60, maxAgeSec) * 1000;
    return certs;
  } finally {
    clearTimeout(timer);
  }
}

export interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  signInProvider?: string;
}

/**
 * Cryptographically verifies a Firebase Auth ID token using Google's public x509 certificates.
 * Works on any Firebase project (including Starter Tier) with zero IAM or firebase-admin requirement.
 */
export async function verifyFirebaseIdToken(
  idToken: string
): Promise<{ valid: true; claims: VerifiedFirebaseToken } | { valid: false; error: string }> {
  const projectId = resolveFirebaseProjectId();
  if (!projectId) {
    return { valid: false, error: 'Firebase project configuration is missing on the server.' };
  }

  const raw = String(idToken || '').trim();
  const parts = raw.split('.');
  if (parts.length !== 3) {
    return { valid: false, error: 'Malformed Firebase ID token.' };
  }

  const [headerB64, payloadB64, sigB64] = parts;
  let header: any;
  let payload: any;
  try {
    header = JSON.parse(base64UrlToBuffer(headerB64).toString('utf8'));
    payload = JSON.parse(base64UrlToBuffer(payloadB64).toString('utf8'));
  } catch {
    return { valid: false, error: 'Unable to parse Firebase ID token.' };
  }

  if (header?.alg !== 'RS256' || typeof header?.kid !== 'string') {
    return { valid: false, error: 'Unsupported Firebase token signature algorithm.' };
  }

  let certs: Record<string, string>;
  try {
    certs = await fetchGooglePublicCerts();
  } catch (err: any) {
    return { valid: false, error: err?.message || 'Unable to verify Firebase token signature right now.' };
  }

  const certPem = certs[header.kid];
  if (!certPem) {
    return { valid: false, error: 'Firebase token signing key not recognized.' };
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const isSignatureValid = verifier.verify(certPem, base64UrlToBuffer(sigB64));
  if (!isSignatureValid) {
    return { valid: false, error: 'Invalid Firebase ID token signature.' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  if (payload.aud !== projectId) {
    return { valid: false, error: 'Firebase token audience mismatch.' };
  }
  if (payload.iss !== expectedIssuer) {
    return { valid: false, error: 'Firebase token issuer mismatch.' };
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    return { valid: false, error: 'Firebase session token has expired. Please sign in again.' };
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    return { valid: false, error: 'Invalid Firebase token issue timestamp.' };
  }
  if (typeof payload.sub !== 'string' || !payload.sub.trim()) {
    return { valid: false, error: 'Firebase token missing user UID.' };
  }
  if (typeof payload.email !== 'string' || !payload.email.includes('@')) {
    return { valid: false, error: 'Firebase account does not contain an email address.' };
  }
  if (payload.email_verified !== true) {
    return {
      valid: false,
      error: 'Your Firebase email address is not verified yet. Please verify your email link first.',
    };
  }

  return {
    valid: true,
    claims: {
      uid: payload.sub.trim(),
      email: payload.email.trim().toLowerCase(),
      emailVerified: true,
      name: typeof payload.name === 'string' ? payload.name.trim() : undefined,
      signInProvider: payload.firebase?.sign_in_provider,
    },
  };
}
