/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useLab } from '../../context/LabContext';
import { useFirebase } from '../../firebase/FirebaseContext';
import { OtpCodeInput } from './OtpCodeInput';
import {
  Mail,
  User,
  Building2,
  MapPin,
  Phone,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Crown,
  Send,
  Cloud,
  ArrowRight,
  RefreshCw,
  X,
  BadgeCheck,
  Microscope,
  Sun,
  Moon,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Lock,
  ArrowLeft,
} from 'lucide-react';

interface LoginViewProps {
  isModal?: boolean;
  onClose?: () => void;
}

type PortalTab = 'user' | 'owner';
type UserSubMode = 'login' | 'register';
type AuthThemeMode = 'light' | 'dark';

interface ToastItem {
  id: number;
  tone: 'success' | 'error' | 'info';
  title: string;
  message: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;
const AUTH_THEME_STORAGE_KEY = 'labnexus_auth_theme_v1';

function readInitialAuthTheme(): AuthThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = localStorage.getItem(AUTH_THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (document.documentElement.classList.contains('dark-theme')) return 'dark';
  } catch {}
  return 'light';
}

export const LoginView: React.FC<LoginViewProps> = ({ isModal = false, onClose }) => {
  const {
    sendEmailOtp,
    verifyOtpAndLogin,
    registerUserAccount,
    loginOwner,
    setupOwner,
    authNotice,
    clearAuthNotice,
    otpDeliveryNotice,
    clearOtpDeliveryNotice,
  } = useLab();

  const { signInWithGoogle } = useFirebase();

  // Theme & Navigation State
  const [authTheme, setAuthTheme] = useState<AuthThemeMode>(readInitialAuthTheme);
  const [portalTab, setPortalTab] = useState<PortalTab>('user');
  const [userMode, setUserMode] = useState<UserSubMode>('login');
  const [showRecoveryHelp, setShowRecoveryHelp] = useState(false);

  // Shared UI & Notification State
  const [loading, setLoading] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [checkingGateway, setCheckingGateway] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [rememberMe, setRememberMe] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // User Sign-In (Registered Email ID + Real 6-Digit Email OTP)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginOtp, setLoginOtp] = useState('');
  const [loginOtpSent, setLoginOtpSent] = useState(false);
  const [loginMaskedEmail, setLoginMaskedEmail] = useState('');
  const [loginCooldown, setLoginCooldown] = useState(0);
  const [loginExpirySeconds, setLoginExpirySeconds] = useState<number | undefined>(undefined);
  const [loginRemainingAttempts, setLoginRemainingAttempts] = useState<number | null>(null);

  // One-Time User Registration (Unique Email ID + 6-Digit Email OTP + Optional Firebase UID Binding)
  const [regName, setRegName] = useState('');
  const [regLabName, setRegLabName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regOtp, setRegOtp] = useState('');
  const [regOtpSent, setRegOtpSent] = useState(false);
  const [regMaskedEmail, setRegMaskedEmail] = useState('');
  const [regCooldown, setRegCooldown] = useState(0);
  const [regExpirySeconds, setRegExpirySeconds] = useState<number | undefined>(undefined);
  const [regRemainingAttempts, setRegRemainingAttempts] = useState<number | null>(null);
  const [regFirebaseIdToken, setRegFirebaseIdToken] = useState<string | null>(null);
  const [regFirebaseUid, setRegFirebaseUid] = useState<string | null>(null);
  const [regFirebaseEmail, setRegFirebaseEmail] = useState<string | null>(null);
  const [firebaseBinding, setFirebaseBinding] = useState(false);

  // Owner / Super Admin Portal (Pure Email ID + Real 6-Digit Email OTP)
  const [ownerStatusLoading, setOwnerStatusLoading] = useState(true);
  const [ownerConfigured, setOwnerConfigured] = useState<boolean>(false);
  const [ownerEmailMasked, setOwnerEmailMasked] = useState<string | null>(null);
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerOtp, setOwnerOtp] = useState('');
  const [ownerOtpSent, setOwnerOtpSent] = useState(false);
  const [ownerMaskedSent, setOwnerMaskedSent] = useState('');
  const [ownerCooldown, setOwnerCooldown] = useState(0);
  const [ownerExpirySeconds, setOwnerExpirySeconds] = useState<number | undefined>(undefined);
  const [ownerRemainingAttempts, setOwnerRemainingAttempts] = useState<number | null>(null);

  // Server Email OTP Gateway Status
  const [smtpReady, setSmtpReady] = useState<boolean | null>(null);

  const pushToast = useCallback((tone: ToastItem['tone'], title: string, message: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, tone, title, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toggleAuthTheme = () => {
    setAuthTheme((prev) => {
      const next: AuthThemeMode = prev === 'light' ? 'dark' : 'light';
      try {
        localStorage.setItem(AUTH_THEME_STORAGE_KEY, next);
      } catch {}
      return next;
    });
  };

  // Keyboard Escape handling for modal or recovery helper
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showRecoveryHelp) {
          setShowRecoveryHelp(false);
        } else if (isModal && onClose) {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModal, onClose, showRecoveryHelp]);

  // Fetch Owner setup status & Email OTP status on mount
  const fetchGatewayStatus = useCallback(async (announce = false) => {
    if (announce) setCheckingGateway(true);
    try {
      const res = await fetch('/api/auth/otp-status');
      const d = await res.json().catch(() => ({}));
      const ready = Boolean(d?.configured);
      setSmtpReady(ready);
      if (announce) {
        pushToast(
          ready ? 'success' : 'error',
          ready ? 'Email OTP Service Online' : 'Email OTP Service Pending',
          ready
            ? 'Gmail SMTP gateway is verified and ready to dispatch 6-digit login codes.'
            : 'SMTP credentials are not fully configured on the server yet.'
        );
      }
    } catch {
      if (announce) {
        pushToast('error', 'Gateway Check Failed', 'Could not reach /api/auth/otp-status.');
      }
    } finally {
      if (announce) setCheckingGateway(false);
    }
  }, [pushToast]);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/owner/status')
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setOwnerConfigured(Boolean(d?.isConfigured));
        setOwnerEmailMasked(d?.ownerEmailMasked || null);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setOwnerStatusLoading(false);
      });

    fetch('/api/auth/otp-status')
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setSmtpReady(Boolean(d?.configured));
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  // Resend cooldown timers
  useEffect(() => {
    if (loginCooldown <= 0) return;
    const t = setInterval(() => setLoginCooldown((c) => (c > 0 ? c - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [loginCooldown]);

  useEffect(() => {
    if (regCooldown <= 0) return;
    const t = setInterval(() => setRegCooldown((c) => (c > 0 ? c - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [regCooldown]);

  useEffect(() => {
    if (ownerCooldown <= 0) return;
    const t = setInterval(() => setOwnerCooldown((c) => (c > 0 ? c - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [ownerCooldown]);

  // OTP expiry countdown timers
  useEffect(() => {
    if (!loginOtpSent || typeof loginExpirySeconds !== 'number' || loginExpirySeconds <= 0) return;
    const t = setInterval(() => {
      setLoginExpirySeconds((prev) => (typeof prev === 'number' && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [loginOtpSent, loginExpirySeconds]);

  useEffect(() => {
    if (!regOtpSent || typeof regExpirySeconds !== 'number' || regExpirySeconds <= 0) return;
    const t = setInterval(() => {
      setRegExpirySeconds((prev) => (typeof prev === 'number' && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [regOtpSent, regExpirySeconds]);

  useEffect(() => {
    if (!ownerOtpSent || typeof ownerExpirySeconds !== 'number' || ownerExpirySeconds <= 0) return;
    const t = setInterval(() => {
      setOwnerExpirySeconds((prev) => (typeof prev === 'number' && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [ownerOtpSent, ownerExpirySeconds]);

  const resetMessages = () => {
    setError(null);
    setInfoMessage(null);
    if (authNotice) clearAuthNotice();
  };

  const switchPortalTab = (next: PortalTab) => {
    if (next === portalTab) return;
    setPortalTab(next);
    setShowRecoveryHelp(false);
    resetMessages();
  };

  const switchUserMode = (next: UserSubMode) => {
    if (next === userMode) return;
    setUserMode(next);
    setShowRecoveryHelp(false);
    resetMessages();
  };

  // ========================================================
  // 1. USER LOGIN WITH REGISTERED EMAIL ID + 6-DIGIT EMAIL OTP
  // ========================================================
  const handleSendLoginOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    resetMessages();
    const cleanEmail = loginEmail.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      const msg = 'Please enter your valid registered Email ID.';
      setError(msg);
      pushToast('error', 'Invalid Email', msg);
      return;
    }

    setOtpSending(true);
    const res = await sendEmailOtp(cleanEmail, 'login');
    setOtpSending(false);

    if (res.success) {
      const masked = res.maskedEmail || cleanEmail;
      setLoginOtpSent(true);
      setLoginMaskedEmail(masked);
      setLoginCooldown(res.retryAfterSeconds || 30);
      setLoginExpirySeconds(res.expiresInSeconds || 600);
      setLoginRemainingAttempts(null);
      setLoginOtp('');
      const msg = `A 6-digit login OTP has been sent to ${masked}. Check your inbox.`;
      setInfoMessage(msg);
      pushToast('success', 'OTP Dispatched', `Sent to ${masked}`);
    } else {
      if (typeof res.retryAfterSeconds === 'number' && res.retryAfterSeconds > 0) {
        setLoginCooldown(res.retryAfterSeconds);
      }
      const msg = res.notRegistered
        ? res.error || 'No laboratory account is registered with this Email ID yet.'
        : res.error || 'Failed to send login OTP email.';
      setError(msg);
      pushToast('error', res.notRegistered ? 'Account Not Found' : 'OTP Send Failed', msg);
    }
  };

  const handleVerifyLoginOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    const cleanEmail = loginEmail.trim().toLowerCase();
    const cleanOtp = loginOtp.replace(/\D/g, '');
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setError('Please enter your registered Email ID.');
      return;
    }
    if (cleanOtp.length !== 6) {
      setError('Please enter the 6-digit verification code sent to your email.');
      return;
    }
    if (typeof loginExpirySeconds === 'number' && loginExpirySeconds <= 0) {
      setError('This OTP has expired. Click Resend OTP to receive a fresh 6-digit code.');
      return;
    }

    setLoading(true);
    const res = await verifyOtpAndLogin(cleanEmail, cleanOtp, rememberMe);
    setLoading(false);

    if (res.success) {
      pushToast('success', 'Signed In', 'Restoring your laboratory workspace.');
      if (isModal && onClose) onClose();
    } else {
      if (typeof res.remainingAttempts === 'number') {
        setLoginRemainingAttempts(res.remainingAttempts);
      }
      const msg = res.error || 'Email OTP verification failed.';
      setError(msg);
      pushToast('error', 'Verification Failed', msg);
    }
  };

  // ========================================================
  // 2. ONE-TIME USER REGISTRATION (UNIQUE EMAIL + 6-DIGIT OTP)
  // ========================================================
  const handleSendRegisterOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    resetMessages();
    const cleanEmail = regEmail.trim().toLowerCase();
    const cleanMobile = regMobile.replace(/\D/g, '');

    if (!regName.trim()) {
      setError('Please enter the Owner / Operator full name.');
      return;
    }
    if (!regLabName.trim()) {
      setError('Please enter your Laboratory Name.');
      return;
    }
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setError('Please enter a valid official Email ID.');
      return;
    }
    if (cleanMobile && cleanMobile.length !== 10) {
      setError('If entered, contact mobile number must be 10 digits.');
      return;
    }

    setOtpSending(true);
    const res = await sendEmailOtp(cleanEmail, 'register');
    setOtpSending(false);

    if (res.success) {
      const masked = res.maskedEmail || cleanEmail;
      setRegOtpSent(true);
      setRegMaskedEmail(masked);
      setRegCooldown(res.retryAfterSeconds || 30);
      setRegExpirySeconds(res.expiresInSeconds || 600);
      setRegRemainingAttempts(null);
      setRegOtp('');
      const msg = `A 6-digit registration OTP has been sent to ${masked}.`;
      setInfoMessage(msg);
      pushToast('success', 'Verification Code Sent', `Check ${masked} to complete setup.`);
    } else {
      if (typeof res.retryAfterSeconds === 'number' && res.retryAfterSeconds > 0) {
        setRegCooldown(res.retryAfterSeconds);
      }
      const msg = res.alreadyRegistered
        ? res.error || 'This Email ID is already registered. Please sign in using Email OTP.'
        : res.error || 'Failed to send registration OTP email.';
      setError(msg);
      pushToast('error', res.alreadyRegistered ? 'Already Registered' : 'Registration OTP Failed', msg);
    }
  };

  const handleBindFirebaseAtRegistration = async () => {
    resetMessages();
    setFirebaseBinding(true);
    try {
      const gRes = await signInWithGoogle();
      if (!gRes.success || !gRes.idToken) {
        const msg = gRes.error || 'Google Firebase sign-in was cancelled.';
        setError(msg);
        pushToast('error', 'Firebase Binding Cancelled', msg);
        return;
      }
      const gEmail = String(gRes.email || '').trim().toLowerCase();
      const targetEmail = regEmail.trim().toLowerCase();
      if (targetEmail && gEmail && gEmail !== targetEmail) {
        const msg = `Google account (${gEmail}) does not match your registration email (${targetEmail}). Select ${targetEmail} or update your email.`;
        setError(msg);
        pushToast('error', 'Email Mismatch', msg);
        return;
      }
      if (!targetEmail && gEmail) {
        setRegEmail(gEmail);
      }
      setRegFirebaseIdToken(gRes.idToken);
      setRegFirebaseUid(gRes.uid || 'VERIFIED');
      setRegFirebaseEmail(gEmail);
      const msg = `Permanent Firebase Cloud UID linked for ${gEmail}. Enter your 6-digit Email OTP to finish registration.`;
      setInfoMessage(msg);
      pushToast('success', 'Firebase UID Linked', gEmail);
    } finally {
      setFirebaseBinding(false);
    }
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    const cleanEmail = regEmail.trim().toLowerCase();
    const cleanOtp = regOtp.replace(/\D/g, '');

    if (cleanOtp.length !== 6) {
      setError('Please enter the 6-digit verification OTP sent to your email.');
      return;
    }
    if (typeof regExpirySeconds === 'number' && regExpirySeconds <= 0) {
      setError('This OTP has expired. Click Resend OTP to receive a fresh 6-digit code.');
      return;
    }

    setLoading(true);
    const res = await registerUserAccount({
      email: cleanEmail,
      otp: cleanOtp,
      firebaseIdToken: regFirebaseIdToken || undefined,
      name: regName.trim(),
      labName: regLabName.trim(),
      mobile: regMobile.replace(/\D/g, ''),
      address: regAddress.trim(),
    });
    setLoading(false);

    if (res.success) {
      pushToast('success', 'Account Created', 'Your cloud laboratory workspace is ready.');
      if (isModal && onClose) onClose();
    } else {
      if (typeof res.remainingAttempts === 'number') {
        setRegRemainingAttempts(res.remainingAttempts);
      }
      const msg = res.error || 'Registration failed. Please verify your OTP and try again.';
      setError(msg);
      pushToast('error', 'Registration Failed', msg);
    }
  };

  // ========================================================
  // 3. OWNER / SUPER ADMIN (PURE EMAIL ID + 6-DIGIT EMAIL OTP)
  // ========================================================
  const handleSendOwnerOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    resetMessages();
    const cleanEmail = ownerEmail.trim().toLowerCase();

    if (!ownerConfigured && !ownerName.trim()) {
      setError('Please enter the Owner / Super Admin full name.');
      return;
    }
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setError('Please enter a valid Owner Email ID.');
      return;
    }

    const purpose = ownerConfigured ? 'owner-login' : 'owner-setup';
    setOtpSending(true);
    const res = await sendEmailOtp(cleanEmail, purpose);
    setOtpSending(false);

    if (res.success) {
      const masked = res.maskedEmail || cleanEmail;
      setOwnerOtpSent(true);
      setOwnerMaskedSent(masked);
      setOwnerCooldown(res.retryAfterSeconds || 30);
      setOwnerExpirySeconds(res.expiresInSeconds || 600);
      setOwnerRemainingAttempts(null);
      setOwnerOtp('');
      const msg = `A 6-digit Owner verification OTP has been sent to ${masked}.`;
      setInfoMessage(msg);
      pushToast('success', 'Owner OTP Sent', `Dispatched to ${masked}`);
    } else {
      if (typeof res.retryAfterSeconds === 'number' && res.retryAfterSeconds > 0) {
        setOwnerCooldown(res.retryAfterSeconds);
      }
      const msg = res.error || 'Could not dispatch Owner Email OTP.';
      setError(msg);
      pushToast('error', 'Owner OTP Failed', msg);
    }
  };

  const handleSubmitOwnerAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    const cleanEmail = ownerEmail.trim().toLowerCase();
    const cleanOtp = ownerOtp.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setError('Please enter the 6-digit Email OTP.');
      return;
    }
    if (typeof ownerExpirySeconds === 'number' && ownerExpirySeconds <= 0) {
      setError('This OTP has expired. Request a fresh 6-digit Owner OTP.');
      return;
    }

    setLoading(true);
    const res = ownerConfigured
      ? await loginOwner(cleanEmail, cleanOtp, rememberMe)
      : await setupOwner({ name: ownerName.trim(), email: cleanEmail, otp: cleanOtp });
    setLoading(false);

    if (res.success) {
      pushToast('success', 'Owner Verified', 'Opening Super Admin console.');
      if (isModal && onClose) onClose();
    } else {
      if (typeof res.remainingAttempts === 'number') {
        setOwnerRemainingAttempts(res.remainingAttempts);
      }
      const msg = res.error || 'Owner Email OTP verification failed.';
      setError(msg);
      pushToast('error', 'Owner Verification Failed', msg);
    }
  };

  const isDark = authTheme === 'dark';

  const toastPortal = toasts.length > 0 && (
    <div
      className="fixed top-4 right-4 z-50 flex flex-col gap-2 w-[310px] max-w-[calc(100vw-2rem)] pointer-events-none"
      aria-live="polite"
      aria-atomic="true"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={`auth-toast-enter pointer-events-auto rounded-xl px-3.5 py-2.5 border shadow-lg backdrop-blur-md flex items-start gap-2.5 text-xs ${
            toast.tone === 'success'
              ? 'bg-white/95 dark:bg-slate-900/95 border-emerald-300/80 dark:border-emerald-500/40 text-slate-900 dark:text-slate-100'
              : toast.tone === 'error'
                ? 'bg-white/95 dark:bg-slate-900/95 border-rose-300/80 dark:border-rose-500/40 text-slate-900 dark:text-slate-100'
                : 'bg-white/95 dark:bg-slate-900/95 border-teal-300/80 dark:border-teal-500/40 text-slate-900 dark:text-slate-100'
          }`}
        >
          {toast.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
          ) : toast.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <Mail className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <div className="flex-1 min-w-0">
            <div className="font-bold leading-tight">{toast.title}</div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-snug break-words">
              {toast.message}
            </div>
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5 rounded cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );

  // Compact ~15% reduced split-screen 3D embossed card (760px vs previous 896px)
  const cardContent = (
    <div className="auth-card-3d w-full max-w-[760px] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch relative">
      {/* ============================================================== */}
      {/* LEFT PANEL: LabNexus Pro Clinical Identity & Real Status       */}
      {/* ============================================================== */}
      <aside className="auth-brand-panel md:col-span-5 text-white p-5 sm:p-6 flex flex-col justify-between relative overflow-hidden">
        {/* Subtle structural light sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-56 h-56 rounded-full bg-teal-300/12 blur-2xl"
        />

        <div className="space-y-4 relative z-10">
          {/* Brand Header */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/14 border border-white/25 flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_4px_12px_rgba(0,0,0,0.22)] shrink-0">
              <Microscope className="w-5 h-5 text-emerald-100" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold tracking-wide text-emerald-200/95">
                Clinical Pathology ERP
              </div>
              <h1 className="text-lg font-extrabold tracking-tight text-white leading-tight">
                LabNexus Pro
              </h1>
            </div>
          </div>

          {/* Clinical Pathology Value Proposition */}
          <div className="space-y-1.5">
            <h2 className="text-[15px] font-bold leading-snug text-white [text-wrap:balance]">
              Cloud-First Diagnostic Access &amp; Verified Email OTP
            </h2>
            <p className="text-[11.5px] text-emerald-50/88 leading-relaxed">
              Register once with your official Email ID. Sign in from any workstation with a real 6-digit Email OTP to recover patients, reports, billing, and lab settings.
            </p>
          </div>

          {/* Feature Cards */}
          <div className="space-y-2 pt-0.5">
            <div className="auth-feature-tile flex items-start gap-2.5 p-2.5 rounded-xl">
              <ShieldCheck className="w-4 h-4 text-emerald-200 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-[11px] leading-snug">
                <div className="font-semibold text-white">Passwordless 6-Digit Email OTP</div>
                <div className="text-emerald-100/85 mt-0.5">
                  Server-verified Gmail SMTP codes with expiry and attempt protection.
                </div>
              </div>
            </div>

            <div className="auth-feature-tile flex items-start gap-2.5 p-2.5 rounded-xl">
              <Cloud className="w-4 h-4 text-emerald-200 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-[11px] leading-snug">
                <div className="font-semibold text-white">Firebase Firestore Sync &amp; Recovery</div>
                <div className="text-emerald-100/85 mt-0.5">
                  Workspaces, reports, and branding chunks sync safely to your UID.
                </div>
              </div>
            </div>

            <div className="auth-feature-tile flex items-start gap-2.5 p-2.5 rounded-xl">
              <BadgeCheck className="w-4 h-4 text-emerald-200 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-[11px] leading-snug">
                <div className="font-semibold text-white">Isolated Multi-Tenant Security</div>
                <div className="text-emerald-100/85 mt-0.5">
                  One email per isolated laboratory with offline queue resilience.
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Real Gateway Status Strip (No decorative pulsing dots) */}
        <div className="pt-4 mt-4 border-t border-white/15 flex items-center justify-between gap-2 text-[11px] text-emerald-100/90 relative z-10">
          <div className="inline-flex items-center gap-1.5 font-medium min-w-0">
            {smtpReady === false ? (
              <AlertCircle className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">
              {smtpReady === null
                ? 'Checking Email OTP…'
                : smtpReady
                  ? 'Gmail SMTP OTP Ready'
                  : 'Email SMTP Pending'}
            </span>
          </div>
          <span className="text-[10.5px] font-medium text-emerald-100/75 whitespace-nowrap shrink-0">
            Offline-First ERP
          </span>
        </div>
      </aside>

      {/* ============================================================== */}
      {/* RIGHT PANEL: Compact 3D Authentication Workspace               */}
      {/* ============================================================== */}
      <section className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between bg-transparent text-slate-900 dark:text-slate-100 dark:tracking-[0.01em]">
        <div>
          {/* Compact Top Utility Bar: Security Header + Light/Dark Toggle + Modal Close */}
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <Lock className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
              <span>Encrypted Workstation Access</span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleAuthTheme}
                aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                aria-pressed={isDark}
                title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                className="auth-btn-secondary h-8 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 whitespace-nowrap shrink-0"
              >
                {isDark ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                    <span>Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                    <span>Dark</span>
                  </>
                )}
              </button>

              {isModal && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close login modal"
                  title="Close"
                  className="auth-btn-secondary h-8 w-8 rounded-lg inline-flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Recessed Portal Switcher Tabs: USER LOGIN vs OWNER LOGIN */}
          <div
            role="tablist"
            aria-label="Authentication Portal"
            className="auth-segment-track relative grid grid-cols-2 p-1 rounded-xl mb-4"
          >
            {/* Animated Sliding 3D Thumb */}
            <div
              aria-hidden="true"
              className="auth-segment-thumb absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-lg transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none"
              style={{
                transform: portalTab === 'owner' ? 'translate3d(100%, 0, 0)' : 'translate3d(0, 0, 0)',
              }}
            />

            <button
              type="button"
              role="tab"
              aria-selected={portalTab === 'user'}
              onClick={() => switchPortalTab('user')}
              className={`relative z-10 py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                portalTab === 'user'
                  ? 'text-teal-800 dark:text-teal-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <User className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>USER LOGIN</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={portalTab === 'owner'}
              onClick={() => switchPortalTab('owner')}
              className={`relative z-10 py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                portalTab === 'owner'
                  ? 'text-teal-800 dark:text-teal-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>OWNER LOGIN</span>
            </button>
          </div>

          {/* Inline System / Auth Feedback Alerts */}
          {authNotice && (
            <div
              role="alert"
              className="mb-3 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200/90 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 text-[11.5px] font-medium flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="flex-1 leading-snug">{authNotice}</span>
              <button
                type="button"
                onClick={clearAuthNotice}
                aria-label="Dismiss notice"
                className="text-amber-700 dark:text-amber-300 hover:opacity-80 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-3 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200/90 dark:border-rose-700/60 text-rose-900 dark:text-rose-200 text-[11.5px] font-medium flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="flex-1 leading-snug">{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Dismiss error"
                className="text-rose-700 dark:text-rose-300 hover:opacity-80 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {infoMessage && (
            <div
              role="status"
              className="mb-3 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/45 border border-emerald-200/90 dark:border-emerald-700/60 text-emerald-900 dark:text-emerald-200 text-[11.5px] font-medium flex items-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="flex-1 leading-snug">{infoMessage}</span>
            </div>
          )}

          {otpDeliveryNotice && !infoMessage && (
            <div
              role="status"
              className="mb-3 px-3 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/45 border border-teal-200/90 dark:border-teal-700/60 text-teal-900 dark:text-teal-200 text-[11.5px] font-medium flex items-start justify-between gap-2"
            >
              <div className="flex items-start gap-2">
                <Mail className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span className="leading-snug">{otpDeliveryNotice.message}</span>
              </div>
              <button
                type="button"
                onClick={clearOtpDeliveryNotice}
                aria-label="Dismiss OTP delivery notice"
                className="text-teal-700 dark:text-teal-300 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* ============================================================ */}
          {/* PORTAL 1: LAB USER (EMAIL OTP SIGN-IN / SMART REGISTRATION)  */}
          {/* ============================================================ */}
          {portalTab === 'user' && (
            <div key={`user-${userMode}`} className="auth-panel-enter space-y-3.5">
              {/* Header + Mode Switch */}
              <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 dark:border-white/10 pb-2.5">
                <div className="min-w-0">
                  <h3 className="text-[15px] font-bold text-slate-900 dark:text-white leading-tight">
                    {userMode === 'login' ? 'Sign In with Email OTP' : 'Create Your Cloud Lab Account'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    {userMode === 'login'
                      ? 'Verify your registered Email ID to load your laboratory records.'
                      : 'One-time registration with unique Email OTP & cloud isolation.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => switchUserMode(userMode === 'login' ? 'register' : 'login')}
                  className="text-[11.5px] font-semibold text-teal-700 hover:text-teal-900 dark:text-teal-300 dark:hover:text-teal-200 hover:underline shrink-0 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded px-1 py-0.5"
                >
                  {userMode === 'login' ? 'New Lab? Register' : 'Sign In Instead'}
                </button>
              </div>

              {/* MODE A: USER SIGN-IN */}
              {userMode === 'login' && (
                <form
                  onSubmit={loginOtpSent ? handleVerifyLoginOtp : handleSendLoginOtp}
                  className="space-y-3.5"
                  noValidate
                >
                  <div>
                    <label
                      htmlFor="user-login-email"
                      className="block text-xs font-semibold text-slate-800 dark:text-slate-100 mb-1"
                    >
                      Registered Email ID <span className="text-rose-500" aria-hidden="true">*</span>
                    </label>
                    <div className="relative">
                      <Mail
                        className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="user-login-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={loginEmail}
                        disabled={loginOtpSent}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="yourlab@gmail.com"
                        className="auth-input-recessed w-full h-10 pl-9 pr-3 rounded-xl text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none disabled:opacity-70"
                      />
                    </div>
                    {loginOtpSent && (
                      <div className="flex items-center justify-between gap-2 mt-1.5 text-[11px]">
                        <span className="text-emerald-700 dark:text-emerald-400 font-medium truncate">
                          OTP sent to {loginMaskedEmail}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setLoginOtpSent(false);
                            setLoginOtp('');
                            setLoginExpirySeconds(undefined);
                            setLoginRemainingAttempts(null);
                            resetMessages();
                          }}
                          className="text-teal-700 dark:text-teal-300 font-semibold hover:underline cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Change Email
                        </button>
                      </div>
                    )}
                  </div>

                  {loginOtpSent && (
                    <OtpCodeInput
                      idPrefix="user-login-otp"
                      label="6-Digit Email OTP"
                      value={loginOtp}
                      onChange={setLoginOtp}
                      disabled={loading}
                      autoFocus
                      expirySeconds={loginExpirySeconds}
                      resendCooldown={loginCooldown}
                      onResend={() => handleSendLoginOtp()}
                      resendDisabled={otpSending}
                      remainingAttempts={loginRemainingAttempts}
                    />
                  )}

                  {/* Remember Workstation & Access Recovery Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 accent-teal-700 dark:accent-teal-400 cursor-pointer"
                      />
                      <span>Remember this workstation</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => setShowRecoveryHelp((prev) => !prev)}
                      aria-expanded={showRecoveryHelp}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-300 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded px-1 py-0.5"
                    >
                      <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Access recovery</span>
                      {showRecoveryHelp ? (
                        <ChevronUp className="w-3 h-3" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-3 h-3" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {/* Expandable Passwordless Recovery Helper (Uses real backend OTP & status routes) */}
                  {showRecoveryHelp && (
                    <div className="auth-panel-enter rounded-xl p-3 bg-slate-50/90 dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 text-[11px] text-slate-600 dark:text-slate-300 space-y-2">
                      <p className="leading-snug">
                        LabNexus Pro uses passwordless Email OTP — no password reset is needed. Enter your registered Email ID above to receive a fresh 6-digit login code and recover your cloud workspace from any device.
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          disabled={checkingGateway}
                          onClick={() => fetchGatewayStatus(true)}
                          className="auth-btn-secondary px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          <RefreshCw className={`w-3 h-3 ${checkingGateway ? 'animate-spin' : ''}`} aria-hidden="true" />
                          <span>Verify Email Gateway</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (loginEmail && !regEmail) setRegEmail(loginEmail);
                            switchUserMode('register');
                          }}
                          className="text-[11px] font-semibold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer"
                        >
                          Not registered yet? Create Account
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading || otpSending}
                    className="auth-btn-primary w-full h-10 px-4 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
                  >
                    {loading || otpSending ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>{loginOtpSent ? 'Verifying OTP & Loading Workspace…' : 'Sending 6-Digit Email OTP…'}</span>
                      </>
                    ) : loginOtpSent ? (
                      <>
                        <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                        <span>Verify OTP &amp; Sign In</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" aria-hidden="true" />
                        <span>Send 6-Digit Email OTP</span>
                      </>
                    )}
                  </button>

                  <div className="pt-2.5 border-t border-slate-200/70 dark:border-white/10 text-center text-[11.5px] text-slate-600 dark:text-slate-400">
                    First time using LabNexus Pro?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        if (loginEmail && !regEmail) setRegEmail(loginEmail);
                        switchUserMode('register');
                      }}
                      className="font-semibold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer"
                    >
                      Create Your Cloud Lab Account
                    </button>
                  </div>
                </form>
              )}

              {/* MODE B: SMART ONE-TIME REGISTRATION (2-STEP COMPACT FLOW) */}
              {userMode === 'register' && (
                <form
                  onSubmit={regOtpSent ? handleCompleteRegistration : handleSendRegisterOtp}
                  className="space-y-3"
                  noValidate
                >
                  {/* Step 1: Compact Lab Details */}
                  {!regOtpSent ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label
                            htmlFor="reg-owner-name"
                            className="block text-xs font-semibold text-slate-800 dark:text-slate-100 mb-1"
                          >
                            Owner / Operator Name <span className="text-rose-500" aria-hidden="true">*</span>
                          </label>
                          <div className="relative">
                            <User
                              className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                              aria-hidden="true"
                            />
                            <input
                              id="reg-owner-name"
                              type="text"
                              autoComplete="name"
                              required
                              value={regName}
                              onChange={(e) => setRegName(e.target.value)}
                              placeholder="Dr. Amit Sharma"
                              className="auth-input-recessed w-full h-9 pl-8.5 pr-3 rounded-xl text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="reg-lab-name"
                            className="block text-xs font-semibold text-slate-800 dark:text-slate-100 mb-1"
                          >
                            Laboratory Name <span className="text-rose-500" aria-hidden="true">*</span>
                          </label>
                          <div className="relative">
                            <Building2
                              className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                              aria-hidden="true"
                            />
                            <input
                              id="reg-lab-name"
                              type="text"
                              autoComplete="organization"
                              required
                              value={regLabName}
                              onChange={(e) => setRegLabName(e.target.value)}
                              placeholder="Apex Clinical Diagnostics"
                              className="auth-input-recessed w-full h-9 pl-8.5 pr-3 rounded-xl text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="reg-email"
                          className="block text-xs font-semibold text-slate-800 dark:text-slate-100 mb-1"
                        >
                          Unique Official Email ID <span className="text-rose-500" aria-hidden="true">*</span>
                        </label>
                        <div className="relative">
                          <Mail
                            className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                            aria-hidden="true"
                          />
                          <input
                            id="reg-email"
                            type="email"
                            autoComplete="email"
                            required
                            value={regEmail}
                            onChange={(e) => setRegEmail(e.target.value)}
                            placeholder="lab@gmail.com"
                            className="auth-input-recessed w-full h-9 pl-8.5 pr-3 rounded-xl text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label
                            htmlFor="reg-mobile"
                            className="block text-xs font-semibold text-slate-800 dark:text-slate-100 mb-1"
                          >
                            Contact Mobile <span className="text-slate-400 font-normal">(Optional)</span>
                          </label>
                          <div className="relative">
                            <Phone
                              className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                              aria-hidden="true"
                            />
                            <input
                              id="reg-mobile"
                              type="tel"
                              inputMode="numeric"
                              maxLength={10}
                              value={regMobile}
                              onChange={(e) => setRegMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                              placeholder="10-digit helpline"
                              className="auth-input-recessed w-full h-9 pl-8.5 pr-3 rounded-xl text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none tabular-nums"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="reg-address"
                            className="block text-xs font-semibold text-slate-800 dark:text-slate-100 mb-1"
                          >
                            Lab Address <span className="text-slate-400 font-normal">(Optional)</span>
                          </label>
                          <div className="relative">
                            <MapPin
                              className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                              aria-hidden="true"
                            />
                            <input
                              id="reg-address"
                              type="text"
                              value={regAddress}
                              onChange={(e) => setRegAddress(e.target.value)}
                              placeholder="City / Medical Complex"
                              className="auth-input-recessed w-full h-9 pl-8.5 pr-3 rounded-xl text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    /* Step 2: Compact Summary + 6-Box OTP + Firebase UID Binding */
                    <div className="auth-panel-enter space-y-3">
                      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-100/90 dark:bg-slate-900/75 border border-slate-200/80 dark:border-white/10 text-[11px]">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white truncate">
                            {regLabName} · {regName}
                          </div>
                          <div className="text-slate-500 dark:text-slate-400 truncate">
                            OTP sent to {regMaskedEmail}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setRegOtpSent(false);
                            setRegOtp('');
                            setRegExpirySeconds(undefined);
                            setRegRemainingAttempts(null);
                            resetMessages();
                          }}
                          className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-300 font-semibold hover:underline cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                          <span>Edit Details</span>
                        </button>
                      </div>

                      <OtpCodeInput
                        idPrefix="reg-email-otp"
                        label="6-Digit Verification OTP"
                        value={regOtp}
                        onChange={setRegOtp}
                        disabled={loading}
                        autoFocus
                        expirySeconds={regExpirySeconds}
                        resendCooldown={regCooldown}
                        onResend={() => handleSendRegisterOtp()}
                        resendDisabled={otpSending}
                        remainingAttempts={regRemainingAttempts}
                      />

                      {/* Permanent Firebase Cloud UID Binding */}
                      <div className="px-3 py-2.5 rounded-xl bg-teal-50/75 dark:bg-teal-950/35 border border-teal-200/80 dark:border-teal-800/60 flex flex-wrap items-center justify-between gap-2">
                        {regFirebaseUid ? (
                          <div className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1.5 min-w-0">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                            <span className="truncate">Firebase Cloud UID Linked ({regFirebaseEmail})</span>
                          </div>
                        ) : (
                          <>
                            <span className="text-[11px] text-slate-700 dark:text-slate-300 font-medium">
                              Link permanent Firebase Cloud UID (recommended):
                            </span>
                            <button
                              type="button"
                              disabled={firebaseBinding}
                              onClick={handleBindFirebaseAtRegistration}
                              className="auth-btn-secondary px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                            >
                              {firebaseBinding ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-700 dark:text-teal-300" aria-hidden="true" />
                              ) : (
                                <Cloud className="w-3.5 h-3.5 text-teal-700 dark:text-teal-300" aria-hidden="true" />
                              )}
                              <span>Bind Firebase UID</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading || otpSending}
                    className="auth-btn-primary w-full h-10 px-4 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
                  >
                    {loading || otpSending ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>{regOtpSent ? 'Creating Cloud Account…' : 'Sending Verification OTP…'}</span>
                      </>
                    ) : regOtpSent ? (
                      <>
                        <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                        <span>Verify Email OTP &amp; Complete Registration</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" aria-hidden="true" />
                        <span>Send 6-Digit Email Verification OTP</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* ============================================================ */}
          {/* PORTAL 2: OWNER / SUPER ADMIN (PURE EMAIL OTP AUTHENTICATION) */}
          {/* ============================================================ */}
          {portalTab === 'owner' && (
            <div key="owner-portal" className="auth-panel-enter space-y-3.5">
              {ownerStatusLoading ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400 flex flex-col items-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-teal-700 dark:text-teal-400" aria-hidden="true" />
                  <span>Checking Owner / Super Admin status…</span>
                </div>
              ) : (
                <>
                  <div className="border-b border-slate-200/80 dark:border-white/10 pb-2.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300 mb-0.5">
                      <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{ownerConfigured ? 'Super Admin Access' : 'One-Time Owner Setup'}</span>
                    </div>
                    <h3 className="text-[15px] font-bold text-slate-900 dark:text-white leading-tight">
                      {ownerConfigured ? 'Owner Email OTP Login' : 'Initialize Super Admin Account'}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      {ownerConfigured
                        ? `Server-verified authentication for ${ownerEmailMasked || 'registered Owner Email'} via 6-digit Email OTP.`
                        : 'Configure the permanent Website Owner / Super Admin identity using a verified Email OTP.'}
                    </p>
                  </div>

                  <form
                    onSubmit={ownerOtpSent ? handleSubmitOwnerAuth : handleSendOwnerOtp}
                    className="space-y-3.5"
                    noValidate
                  >
                    {!ownerConfigured && (
                      <div>
                        <label
                          htmlFor="owner-setup-name"
                          className="block text-xs font-semibold text-slate-800 dark:text-slate-100 mb-1"
                        >
                          Owner Full Name <span className="text-rose-500" aria-hidden="true">*</span>
                        </label>
                        <div className="relative">
                          <User
                            className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                            aria-hidden="true"
                          />
                          <input
                            id="owner-setup-name"
                            type="text"
                            autoComplete="name"
                            required
                            value={ownerName}
                            onChange={(e) => setOwnerName(e.target.value)}
                            placeholder="Enter Owner full name"
                            className="auth-input-recessed w-full h-10 pl-9 pr-3 rounded-xl text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="owner-login-email"
                        className="block text-xs font-semibold text-slate-800 dark:text-slate-100 mb-1"
                      >
                        Owner Email ID <span className="text-rose-500" aria-hidden="true">*</span>
                      </label>
                      <div className="relative">
                        <Mail
                          className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          id="owner-login-email"
                          type="email"
                          autoComplete="email"
                          required
                          disabled={ownerOtpSent}
                          value={ownerEmail}
                          onChange={(e) => setOwnerEmail(e.target.value)}
                          placeholder={ownerEmailMasked ? `Registered email (${ownerEmailMasked})` : 'owner@example.com'}
                          className="auth-input-recessed w-full h-10 pl-9 pr-3 rounded-xl text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none disabled:opacity-70"
                        />
                      </div>
                      {ownerOtpSent && (
                        <div className="flex items-center justify-between gap-2 mt-1.5 text-[11px]">
                          <span className="text-emerald-700 dark:text-emerald-400 font-medium truncate">
                            OTP sent to {ownerMaskedSent}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setOwnerOtpSent(false);
                              setOwnerOtp('');
                              setOwnerExpirySeconds(undefined);
                              setOwnerRemainingAttempts(null);
                              resetMessages();
                            }}
                            className="text-teal-700 dark:text-teal-300 font-semibold hover:underline cursor-pointer whitespace-nowrap shrink-0"
                          >
                            Change Email
                          </button>
                        </div>
                      )}
                    </div>

                    {ownerOtpSent && (
                      <OtpCodeInput
                        idPrefix="owner-login-otp"
                        label="6-Digit Owner Email OTP"
                        value={ownerOtp}
                        onChange={setOwnerOtp}
                        disabled={loading}
                        autoFocus
                        expirySeconds={ownerExpirySeconds}
                        resendCooldown={ownerCooldown}
                        onResend={() => handleSendOwnerOtp()}
                        resendDisabled={otpSending}
                        remainingAttempts={ownerRemainingAttempts}
                      />
                    )}

                    {ownerConfigured && (
                      <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 accent-teal-700 dark:accent-teal-400 cursor-pointer"
                        />
                        <span>Remember this workstation</span>
                      </label>
                    )}

                    <button
                      type="submit"
                      disabled={loading || otpSending}
                      className="auth-btn-primary w-full h-10 px-4 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
                    >
                      {loading || otpSending ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          <span>{ownerOtpSent ? 'Verifying Owner OTP…' : 'Sending Owner Email OTP…'}</span>
                        </>
                      ) : ownerOtpSent ? (
                        <>
                          <Crown className="w-4 h-4" aria-hidden="true" />
                          <span>{ownerConfigured ? 'Verify OTP & Open Super Admin' : 'Verify OTP & Initialize Owner'}</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" aria-hidden="true" />
                          <span>Send Owner 6-Digit Email OTP</span>
                        </>
                      )}
                    </button>
                  </form>
                </>
              )}
            </div>
          )}
        </div>

        {/* Quiet Security Footnote */}
        <div className="pt-3.5 mt-4 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2 text-[10.5px] text-slate-500 dark:text-slate-400">
          <span>Server-enforced RBAC · Session Tokens</span>
          <span className="tabular-nums">10 min OTP expiry</span>
        </div>
      </section>
    </div>
  );

  if (isModal) {
    return (
      <div className={isDark ? 'dark' : ''}>
        {toastPortal}
        {cardContent}
      </div>
    );
  }

  return (
    <div className={isDark ? 'dark' : ''}>
      {toastPortal}
      <main
        className={`min-h-screen w-full flex flex-col items-center justify-center px-4 py-4 sm:px-6 sm:py-5 font-sans transition-colors duration-200 ${
          isDark ? 'auth-viewport-dark text-slate-100' : 'auth-viewport-light text-slate-900'
        }`}
      >
        {cardContent}
        <footer className="mt-3.5 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 text-center">
          <RefreshCw className="w-3 h-3 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
          <span>End-to-end Email OTP Authentication &amp; Firebase Firestore Cloud Recovery</span>
        </footer>
      </main>
    </div>
  );
};
