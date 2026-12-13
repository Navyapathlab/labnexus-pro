import crypto from 'crypto';
import nodemailer from 'nodemailer';

export type OtpChannel = 'email';
export type OtpPurpose = 'register' | 'login' | 'verify-email' | 'owner-setup' | 'owner-login';
export type EmailOtpProvider = 'smtp' | 'resend' | 'sendgrid' | 'brevo' | 'webhook';

interface OtpChallengeRecord {
  otpHash: string;
  salt: string;
  email: string;
  purpose: OtpPurpose;
  provider: EmailOtpProvider;
  expiresAt: number;
  createdAt: number;
  resendAvailableAt: number;
  attempts: number;
}

export interface SmtpSecretsPresence {
  SMTP_HOST: boolean;
  SMTP_PORT: boolean;
  SMTP_SECURE: boolean;
  SMTP_USER: boolean;
  SMTP_PASS: boolean;
  OTP_EMAIL_FROM: boolean;
}

export interface SmtpConnectivityStatus {
  checked: boolean;
  verified: boolean;
  checkedAt: string | null;
  errorCode?: string;
  responseCode?: number;
  command?: string;
  error?: string;
}

export interface OtpGatewayStatus {
  configured: boolean;
  channel: OtpChannel;
  provider: EmailOtpProvider | null;
  senderConfigured: boolean;
  providers: {
    smtp: boolean;
    resend: boolean;
    sendgrid: boolean;
    brevo: boolean;
    webhook: boolean;
  };
  smtpSecretsPresent: SmtpSecretsPresence;
}

export interface SendRealEmailOtpResult {
  ok: boolean;
  status: number;
  gatewayConfigured: boolean;
  channel: OtpChannel;
  provider?: EmailOtpProvider;
  maskedEmail?: string;
  expiresInSeconds?: number;
  retryAfterSeconds?: number;
  smtpConfirmed?: boolean;
  smtpResponse?: string;
  messageId?: string;
  error?: string;
}

export interface VerifyOtpResult {
  valid: boolean;
  error?: string;
  remainingAttempts?: number;
}

const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const OTP_RESEND_COOLDOWN_MS = 30 * 1000; // 30 seconds
const OTP_MAX_ATTEMPTS = 5;
const PROVIDER_TIMEOUT_MS = 15000;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Keyed by `${normalizedEmail}::${purpose}` to prevent cross-flow OTP replay
const otpChallenges = new Map<string, OtpChallengeRecord>();

export function normalizeEmail(email: unknown): string {
  return String(email || '').trim().toLowerCase();
}

export function isValidEmail(email: unknown): boolean {
  const clean = normalizeEmail(email);
  return clean.length >= 5 && clean.length <= 180 && EMAIL_REGEX.test(clean);
}

export function maskEmailAddress(email: string): string {
  const clean = normalizeEmail(email);
  const atIndex = clean.indexOf('@');
  if (atIndex <= 0) return clean;
  const local = clean.slice(0, atIndex);
  const domain = clean.slice(atIndex + 1);
  if (local.length <= 2) {
    return `${local[0] || '*'}***@${domain}`;
  }
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, Math.max(2, local.length - 2)))}@${domain}`;
}

function challengeKey(email: string, purpose: OtpPurpose): string {
  return `${normalizeEmail(email)}::${purpose}`;
}

function hashOtpCode(email: string, purpose: OtpPurpose, salt: string, code: string): string {
  return crypto
    .createHash('sha256')
    .update(`${normalizeEmail(email)}:${purpose}:${salt}:${code}`)
    .digest('hex');
}

function timingSafeHexCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getConfiguredSenderAddress(): string {
  return (
    process.env.OTP_EMAIL_FROM?.trim() ||
    process.env.SMTP_FROM?.trim() ||
    process.env.EMAIL_FROM?.trim() ||
    process.env.SMTP_USER?.trim() ||
    ''
  );
}

function isSmtpConfigured(): boolean {
  const host = process.env.SMTP_HOST?.trim();
  if (!host) return false;
  const hasAuth = Boolean(process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim());
  const allowUnauth = process.env.SMTP_ALLOW_UNAUTHENTICATED === 'true';
  return hasAuth || allowUnauth;
}

function resolveEmailProvider(): EmailOtpProvider | null {
  if (isSmtpConfigured()) return 'smtp';
  if (process.env.RESEND_API_KEY?.trim()) return 'resend';
  if (process.env.SENDGRID_API_KEY?.trim()) return 'sendgrid';
  if (process.env.BREVO_API_KEY?.trim()) return 'brevo';
  if (process.env.OTP_WEBHOOK_URL?.trim()) return 'webhook';
  return null;
}

export function getSmtpSecretsPresence(): SmtpSecretsPresence {
  return {
    SMTP_HOST: Boolean(process.env.SMTP_HOST?.trim()),
    SMTP_PORT: Boolean(process.env.SMTP_PORT?.trim()),
    SMTP_SECURE: Boolean(process.env.SMTP_SECURE?.trim()),
    SMTP_USER: Boolean(process.env.SMTP_USER?.trim()),
    SMTP_PASS: Boolean(process.env.SMTP_PASS?.trim()),
    OTP_EMAIL_FROM: Boolean(process.env.OTP_EMAIL_FROM?.trim()),
  };
}

export function getOtpGatewayStatus(): OtpGatewayStatus {
  const smtp = isSmtpConfigured();
  const resend = Boolean(process.env.RESEND_API_KEY?.trim());
  const sendgrid = Boolean(process.env.SENDGRID_API_KEY?.trim());
  const brevo = Boolean(process.env.BREVO_API_KEY?.trim());
  const webhook = Boolean(process.env.OTP_WEBHOOK_URL?.trim());
  const provider = resolveEmailProvider();
  const senderConfigured = Boolean(getConfiguredSenderAddress());

  return {
    configured: Boolean(provider),
    channel: 'email',
    provider,
    senderConfigured,
    providers: {
      smtp,
      resend,
      sendgrid,
      brevo,
      webhook,
    },
    smtpSecretsPresent: getSmtpSecretsPresence(),
  };
}

let cachedSmtpConnectivity: SmtpConnectivityStatus = {
  checked: false,
  verified: false,
  checkedAt: null,
};

function sanitizeSmtpText(raw: unknown): string {
  const str = String(raw || '').trim();
  if (!str) return '';
  const secrets = [
    process.env.SMTP_PASS?.trim(),
    process.env.SMTP_USER?.trim(),
    process.env.OTP_EMAIL_FROM?.trim(),
  ].filter(Boolean) as string[];
  let safe = str;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      safe = safe.split(secret).join('[REDACTED]');
    }
  }
  return safe.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[REDACTED_EMAIL]');
}

function buildSmtpTransportOptions(): any {
  const host = process.env.SMTP_HOST!.trim();
  const portRaw = process.env.SMTP_PORT?.trim();
  const port = portRaw ? Number(portRaw) : 587;
  const secure =
    process.env.SMTP_SECURE !== undefined && process.env.SMTP_SECURE.trim() !== ''
      ? process.env.SMTP_SECURE.trim().toLowerCase() === 'true'
      : port === 465;
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();

  const transportOptions: any = {
    host,
    port: Number.isFinite(port) && port > 0 ? port : 587,
    secure,
    connectionTimeout: PROVIDER_TIMEOUT_MS,
    greetingTimeout: PROVIDER_TIMEOUT_MS,
    socketTimeout: PROVIDER_TIMEOUT_MS,
  };

  if (user && pass) {
    transportOptions.auth = { user, pass };
  }

  if (process.env.SMTP_REJECT_UNAUTHORIZED === 'false') {
    transportOptions.tls = { rejectUnauthorized: false };
  }

  return transportOptions;
}

export function getCachedSmtpVerification(): SmtpConnectivityStatus {
  return { ...cachedSmtpConnectivity };
}

export async function verifySmtpConnection(): Promise<SmtpConnectivityStatus> {
  if (!isSmtpConfigured()) {
    cachedSmtpConnectivity = {
      checked: true,
      verified: false,
      checkedAt: new Date().toISOString(),
      error: 'SMTP is not configured.',
    };
    return getCachedSmtpVerification();
  }

  const transporter = nodemailer.createTransport(buildSmtpTransportOptions());
  try {
    await transporter.verify();
    cachedSmtpConnectivity = {
      checked: true,
      verified: true,
      checkedAt: new Date().toISOString(),
    };
    console.log('[AUTH] Nodemailer SMTP connectivity verified successfully.');
  } catch (err: any) {
    cachedSmtpConnectivity = {
      checked: true,
      verified: false,
      checkedAt: new Date().toISOString(),
      errorCode: err?.code ? String(err.code) : undefined,
      responseCode: typeof err?.responseCode === 'number' ? err.responseCode : undefined,
      command: err?.command ? String(err.command) : undefined,
      error: sanitizeSmtpText(err?.response || err?.message || 'SMTP verification failed.'),
    };
    console.error(
      `[AUTH] Nodemailer SMTP verification failed (${cachedSmtpConnectivity.errorCode || cachedSmtpConnectivity.responseCode || 'ERROR'}): ${cachedSmtpConnectivity.error}`
    );
  } finally {
    try {
      transporter.close();
    } catch {
      // ignore close errors
    }
  }
  return getCachedSmtpVerification();
}

function buildOtpEmailContent(otpCode: string, purpose: OtpPurpose): {
  subject: string;
  text: string;
  html: string;
} {
  const purposeLabel =
    purpose === 'register'
      ? 'Complete Your One-Time Laboratory Registration'
      : purpose === 'verify-email'
        ? 'Verify Your Official Email Address'
        : purpose === 'owner-setup'
          ? 'Initialize Super Admin / Owner Account'
          : purpose === 'owner-login'
            ? 'Super Admin / Owner Sign-In Verification'
            : 'Laboratory Sign-In Verification';

  const subject = `PathoXpert ERP — ${otpCode} is your verification code`;

  const text = [
    `PathoXpert ERP / LabNexus Pro`,
    `${purposeLabel}`,
    ``,
    `Your 6-digit verification code is: ${otpCode}`,
    ``,
    `This code expires in 10 minutes. For your security, never share this OTP with anyone.`,
    `If you did not request this verification code, you can safely ignore this email.`,
  ].join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background-color: #f8fafc; padding: 28px 16px; color: #0f172a;">
      <div style="max-width: 520px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden;">
        <div style="background: #ecfdf5; border-bottom: 1px solid #a7f3d0; padding: 20px 24px;">
          <div style="font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #00695C;">
            PathoXpert ERP · LabNexus Pro
          </div>
          <h1 style="margin: 6px 0 0; font-size: 18px; font-weight: 800; color: #0f172a;">
            ${purposeLabel}
          </h1>
        </div>
        <div style="padding: 24px;">
          <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #334155;">
            Use the 6-digit one-time verification code below to verify your email address:
          </p>
          <div style="background: #f0fdfa; border: 1px solid #99f6e4; border-radius: 12px; padding: 18px; text-align: center; margin: 0 0 18px;">
            <span style="font-family: 'Courier New', monospace; font-size: 30px; font-weight: 800; letter-spacing: 0.28em; color: #004D40;">
              ${otpCode}
            </span>
          </div>
          <p style="margin: 0 0 8px; font-size: 12px; color: #475569;">
            <strong>Valid for 10 minutes.</strong> Do not share this code with anyone, including support staff.
          </p>
          <p style="margin: 0; font-size: 12px; color: #64748b;">
            If you did not initiate this request, you may safely ignore this email.
          </p>
        </div>
      </div>
    </div>
  `.trim();

  return { subject, text, html };
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function dispatchViaSmtp(
  toEmail: string,
  otpCode: string,
  purpose: OtpPurpose
): Promise<{ ok: boolean; smtpConfirmed?: boolean; smtpResponse?: string; messageId?: string; error?: string }> {
  const fromAddress = getConfiguredSenderAddress() || 'PathoXpert ERP <no-reply@pathoxpert.local>';
  const transporter = nodemailer.createTransport(buildSmtpTransportOptions());
  const { subject, text, html } = buildOtpEmailContent(otpCode, purpose);

  try {
    const info = await transporter.sendMail({
      from: fromAddress,
      to: toEmail,
      subject,
      text,
      html,
    });
    const acceptedCount = Array.isArray(info?.accepted) ? info.accepted.length : 0;
    const rejectedCount = Array.isArray(info?.rejected) ? info.rejected.length : 0;
    const safeResponse = sanitizeSmtpText(info?.response || '');
    const safeMessageId = info?.messageId ? String(info.messageId) : undefined;

    if (acceptedCount === 0 || rejectedCount > 0) {
      return {
        ok: false,
        smtpConfirmed: false,
        smtpResponse: safeResponse || undefined,
        messageId: safeMessageId,
        error: `SMTP did not accept recipient (${safeResponse || 'no accepted recipients'}).`,
      };
    }

    cachedSmtpConnectivity = {
      checked: true,
      verified: true,
      checkedAt: new Date().toISOString(),
    };

    return {
      ok: true,
      smtpConfirmed: true,
      smtpResponse: safeResponse || '250 OK',
      messageId: safeMessageId,
    };
  } catch (err: any) {
    return {
      ok: false,
      smtpConfirmed: false,
      error: sanitizeSmtpText(err?.response || err?.message || 'SMTP server rejected the message.'),
    };
  } finally {
    try {
      transporter.close();
    } catch {
      // ignore close errors
    }
  }
}

async function dispatchViaResend(
  toEmail: string,
  otpCode: string,
  purpose: OtpPurpose
): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY!.trim();
  const from = getConfiguredSenderAddress();
  if (!from) {
    return {
      ok: false,
      error: 'OTP_EMAIL_FROM (verified sender email) must be configured for Resend.',
    };
  }

  const { subject, text, html } = buildOtpEmailContent(otpCode, purpose);
  const res = await fetchWithTimeout('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [toEmail],
      subject,
      text,
      html,
    }),
  });

  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      ok: false,
      error: data.message || data.error?.message || `Resend returned HTTP ${res.status}`,
    };
  }
  return { ok: true };
}

function parseFromHeader(fromRaw: string): { name: string; email: string } {
  const match = fromRaw.match(/^(.*)<([^>]+)>$/);
  if (match) {
    return {
      name: match[1].trim().replace(/^"|"$/g, '') || 'PathoXpert ERP',
      email: match[2].trim(),
    };
  }
  return { name: 'PathoXpert ERP', email: fromRaw.trim() };
}

async function dispatchViaSendGrid(
  toEmail: string,
  otpCode: string,
  purpose: OtpPurpose
): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.SENDGRID_API_KEY!.trim();
  const fromRaw = getConfiguredSenderAddress();
  if (!fromRaw) {
    return {
      ok: false,
      error: 'OTP_EMAIL_FROM (verified sender email) must be configured for SendGrid.',
    };
  }

  const sender = parseFromHeader(fromRaw);
  const { subject, text, html } = buildOtpEmailContent(otpCode, purpose);

  const res = await fetchWithTimeout('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      personalizations: [{ to: [{ email: toEmail }] }],
      from: { email: sender.email, name: sender.name },
      subject,
      content: [
        { type: 'text/plain', value: text },
        { type: 'text/html', value: html },
      ],
    }),
  });

  if (!res.ok) {
    const data: any = await res.json().catch(() => ({}));
    return {
      ok: false,
      error: data.errors?.[0]?.message || data.message || `SendGrid returned HTTP ${res.status}`,
    };
  }
  return { ok: true };
}

async function dispatchViaBrevo(
  toEmail: string,
  otpCode: string,
  purpose: OtpPurpose
): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.BREVO_API_KEY!.trim();
  const fromRaw = getConfiguredSenderAddress();
  if (!fromRaw) {
    return {
      ok: false,
      error: 'OTP_EMAIL_FROM (verified sender email) must be configured for Brevo.',
    };
  }

  const sender = parseFromHeader(fromRaw);
  const { subject, text, html } = buildOtpEmailContent(otpCode, purpose);

  const res = await fetchWithTimeout('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: sender.name, email: sender.email },
      to: [{ email: toEmail }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
  });

  if (!res.ok) {
    const data: any = await res.json().catch(() => ({}));
    return {
      ok: false,
      error: data.message || `Brevo returned HTTP ${res.status}`,
    };
  }
  return { ok: true };
}

async function dispatchViaWebhook(
  toEmail: string,
  otpCode: string,
  purpose: OtpPurpose
): Promise<{ ok: boolean; error?: string }> {
  const webhookUrl = process.env.OTP_WEBHOOK_URL!.trim();
  const webhookToken = process.env.OTP_WEBHOOK_TOKEN?.trim();
  const { subject, text } = buildOtpEmailContent(otpCode, purpose);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (webhookToken) {
    headers.Authorization = `Bearer ${webhookToken}`;
  }

  const res = await fetchWithTimeout(webhookUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      email: toEmail,
      channel: 'email',
      otp: otpCode,
      purpose,
      subject,
      text,
      expiresInMinutes: 10,
    }),
  });

  if (!res.ok) {
    const data: any = await res.json().catch(() => ({}));
    return {
      ok: false,
      error: data.error || data.message || `OTP email webhook returned HTTP ${res.status}`,
    };
  }
  return { ok: true };
}

export async function sendRealEmailOtp(params: {
  email: string;
  purpose: OtpPurpose;
}): Promise<SendRealEmailOtpResult> {
  const cleanEmail = normalizeEmail(params.email);
  const purpose = params.purpose;

  if (!isValidEmail(cleanEmail)) {
    return {
      ok: false,
      status: 400,
      gatewayConfigured: getOtpGatewayStatus().configured,
      channel: 'email',
      error: 'Please enter a valid email address.',
    };
  }

  const provider = resolveEmailProvider();
  if (!provider) {
    return {
      ok: false,
      status: 503,
      gatewayConfigured: false,
      channel: 'email',
      error:
        'Real Email OTP service is not configured on the server. Configure SMTP (SMTP_HOST, SMTP_USER, SMTP_PASS) or RESEND_API_KEY / SENDGRID_API_KEY / BREVO_API_KEY + OTP_EMAIL_FROM in server Secrets.',
    };
  }

  const key = challengeKey(cleanEmail, purpose);
  const existing = otpChallenges.get(key);
  const now = Date.now();
  if (existing && existing.resendAvailableAt > now && existing.expiresAt > now) {
    const waitSeconds = Math.max(1, Math.ceil((existing.resendAvailableAt - now) / 1000));
    return {
      ok: false,
      status: 429,
      gatewayConfigured: true,
      channel: 'email',
      provider,
      retryAfterSeconds: waitSeconds,
      error: `Please wait ${waitSeconds}s before requesting another verification email.`,
    };
  }

  const otpCode = crypto.randomInt(100000, 1000000).toString();

  let deliveryResult: {
    ok: boolean;
    smtpConfirmed?: boolean;
    smtpResponse?: string;
    messageId?: string;
    error?: string;
  };
  try {
    if (provider === 'smtp') {
      deliveryResult = await dispatchViaSmtp(cleanEmail, otpCode, purpose);
    } else if (provider === 'resend') {
      deliveryResult = await dispatchViaResend(cleanEmail, otpCode, purpose);
    } else if (provider === 'sendgrid') {
      deliveryResult = await dispatchViaSendGrid(cleanEmail, otpCode, purpose);
    } else if (provider === 'brevo') {
      deliveryResult = await dispatchViaBrevo(cleanEmail, otpCode, purpose);
    } else {
      deliveryResult = await dispatchViaWebhook(cleanEmail, otpCode, purpose);
    }
  } catch (err: any) {
    return {
      ok: false,
      status: 502,
      gatewayConfigured: true,
      channel: 'email',
      provider,
      error: `Failed to reach ${provider} email provider: ${sanitizeSmtpText(err?.message || 'Network timeout')}`,
    };
  }

  if (!deliveryResult.ok) {
    return {
      ok: false,
      status: 502,
      gatewayConfigured: true,
      channel: 'email',
      provider,
      error: `Email OTP delivery failed via ${provider}: ${deliveryResult.error || 'Provider rejected request'}`,
    };
  }

  const salt = crypto.randomBytes(16).toString('hex');
  otpChallenges.set(key, {
    otpHash: hashOtpCode(cleanEmail, purpose, salt, otpCode),
    salt,
    email: cleanEmail,
    purpose,
    provider,
    expiresAt: now + OTP_EXPIRY_MS,
    createdAt: now,
    resendAvailableAt: now + OTP_RESEND_COOLDOWN_MS,
    attempts: 0,
  });

  const maskedEmail = maskEmailAddress(cleanEmail);
  console.log(
    `[AUTH] Real Email OTP dispatched via ${provider.toUpperCase()} (${purpose}) to ${maskedEmail}${deliveryResult.messageId ? ` [messageId=${deliveryResult.messageId}]` : ''}`
  );

  return {
    ok: true,
    status: 200,
    gatewayConfigured: true,
    channel: 'email',
    provider,
    maskedEmail,
    expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000),
    retryAfterSeconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
    smtpConfirmed: deliveryResult.smtpConfirmed,
    smtpResponse: deliveryResult.smtpResponse,
    messageId: deliveryResult.messageId,
  };
}

export function verifyEmailOtpCode(
  email: string,
  candidateOtp: string,
  purpose: OtpPurpose
): VerifyOtpResult {
  const cleanEmail = normalizeEmail(email);
  const cleanOtp = String(candidateOtp || '').trim();

  if (!isValidEmail(cleanEmail) || !/^\d{6}$/.test(cleanOtp)) {
    return { valid: false, error: 'Please enter a valid 6-digit OTP sent to your email.' };
  }

  const key = challengeKey(cleanEmail, purpose);
  const record = otpChallenges.get(key);
  if (!record) {
    return { valid: false, error: 'No active email OTP found. Please request a new verification code.' };
  }

  if (record.expiresAt < Date.now()) {
    otpChallenges.delete(key);
    return { valid: false, error: 'This OTP has expired. Please request a new 6-digit code.' };
  }

  const expectedHash = record.otpHash;
  const actualHash = hashOtpCode(cleanEmail, purpose, record.salt, cleanOtp);
  if (!timingSafeHexCompare(actualHash, expectedHash)) {
    record.attempts += 1;
    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      otpChallenges.delete(key);
      return {
        valid: false,
        remainingAttempts: 0,
        error: 'Too many invalid OTP attempts. Please request a new verification code.',
      };
    }
    const remaining = OTP_MAX_ATTEMPTS - record.attempts;
    return {
      valid: false,
      remainingAttempts: remaining,
      error: `Invalid OTP code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
    };
  }

  return { valid: true };
}

export function consumeEmailOtpCode(email: string, purpose: OtpPurpose): void {
  otpChallenges.delete(challengeKey(email, purpose));
}
