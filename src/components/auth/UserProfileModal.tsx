/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useLab } from '../../context/LabContext';
import { useFirebase } from '../../firebase/FirebaseContext';
import {
  X,
  Building,
  User,
  MapPin,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Save,
  Loader2,
  Cloud,
  Mail,
  Phone,
  Sparkles,
  Info,
  BadgeCheck,
  Send,
  RefreshCw,
} from 'lucide-react';
import { APP_THEMES, AppThemeId } from '../../types/theme';
import {
  getUserScopedStorageItem,
  setStoredAuthenticatedExpressUser,
  setUserScopedStorageItem,
} from '../../utils/storageManager';

interface UserProfileModalProps {
  isOpen?: boolean;
  onClose?: () => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
}) => {
  const {
    currentUser,
    setCurrentUser,
    settings,
    updateSettings,
    updateUser,
    sendEmailOtp,
    verifyAccountEmail,
    verifyAccountEmailWithFirebase,
    isProfileModalOpen,
    setIsProfileModalOpen,
  } = useLab();

  const {
    signInWithGoogle,
    sendFirebaseEmailVerificationLink,
    reloadFirebaseUser,
  } = useFirebase();

  const currentThemeId = (settings.theme || 'emerald-teal') as AppThemeId;
  const currentThemeObj = APP_THEMES[currentThemeId] || APP_THEMES['emerald-teal'];

  const showModal = isOpen !== undefined ? isOpen : isProfileModalOpen;
  const handleClose = () => {
    if (onClose) onClose();
    setIsProfileModalOpen(false);
  };

  const isFirstTime = Boolean(
    currentUser &&
      !currentUser.profileCompleted &&
      getUserScopedStorageItem('profile_completed', currentUser.id) !== 'true'
  );

  const [name, setName] = useState('');
  const [labName, setLabName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');

  // Email OTP verification state inside profile modal
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpCode, setEmailOtpCode] = useState('');
  const [emailOtpCooldown, setEmailOtpCooldown] = useState(0);
  const [emailVerifyLoading, setEmailVerifyLoading] = useState(false);

  // Optional Firebase Email Link verification state
  const [showFirebaseLinkBox, setShowFirebaseLinkBox] = useState(false);
  const [firebaseLinkPassword, setFirebaseLinkPassword] = useState('');
  const [firebaseLinkSent, setFirebaseLinkSent] = useState(false);
  const [firebaseLoading, setFirebaseLoading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Sync with current user state whenever opened
  useEffect(() => {
    if (showModal && currentUser) {
      setName(currentUser.name || '');
      setLabName(currentUser.labName || settings.labName || '');
      setMobile(currentUser.mobile || settings.phone || '');
      setEmail(currentUser.email || settings.email || '');
      setAddress(currentUser.address || settings.address || '');
      setFeedback(null);
      setEmailOtpSent(false);
      setEmailOtpCode('');
      setEmailOtpCooldown(0);
      setShowFirebaseLinkBox(false);
      setFirebaseLinkPassword('');
      setFirebaseLinkSent(false);
    }
  }, [showModal, currentUser, settings]);

  useEffect(() => {
    if (emailOtpCooldown <= 0) return;
    const timer = setInterval(() => {
      setEmailOtpCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [emailOtpCooldown]);

  if (!showModal || !currentUser) return null;

  const normalizedInputEmail = email.trim().toLowerCase();
  const normalizedCurrentEmail = String(currentUser.email || '').trim().toLowerCase();
  const isCurrentEmailVerified = Boolean(
    currentUser.emailVerified &&
      normalizedCurrentEmail &&
      normalizedInputEmail === normalizedCurrentEmail
  );
  const emailChangedOrUnverified = Boolean(
    normalizedInputEmail && !isCurrentEmailVerified
  );

  const handleSendProfileEmailOtp = async () => {
    setFeedback(null);
    if (!EMAIL_PATTERN.test(normalizedInputEmail)) {
      setFeedback({ type: 'error', message: 'Please enter a valid email address first.' });
      return;
    }

    setEmailVerifyLoading(true);
    const res = await sendEmailOtp(normalizedInputEmail, 'verify-email');
    setEmailVerifyLoading(false);

    if (res.success) {
      setEmailOtpSent(true);
      setEmailOtpCooldown(res.retryAfterSeconds || 30);
      setFeedback({
        type: 'success',
        message: `A 6-digit verification OTP has been sent to ${res.maskedEmail || normalizedInputEmail}.`,
      });
    } else {
      if (typeof res.retryAfterSeconds === 'number' && res.retryAfterSeconds > 0) {
        setEmailOtpCooldown(res.retryAfterSeconds);
      }
      setFeedback({
        type: 'error',
        message: res.error || 'Could not dispatch Email OTP.',
      });
    }
  };

  const handleVerifyProfileEmailOtp = async () => {
    setFeedback(null);
    const cleanOtp = emailOtpCode.replace(/\D/g, '');
    if (!EMAIL_PATTERN.test(normalizedInputEmail)) {
      setFeedback({ type: 'error', message: 'Please enter a valid email address.' });
      return;
    }
    if (cleanOtp.length !== 6) {
      setFeedback({ type: 'error', message: 'Please enter the 6-digit OTP from your email inbox.' });
      return;
    }

    setEmailVerifyLoading(true);
    const res = await verifyAccountEmail({ email: normalizedInputEmail, otp: cleanOtp });
    setEmailVerifyLoading(false);

    if (res.success) {
      setEmailOtpSent(false);
      setEmailOtpCode('');
      setFeedback({
        type: 'success',
        message: res.message || `Email ${normalizedInputEmail} verified and saved permanently.`,
      });
    } else {
      setFeedback({
        type: 'error',
        message: res.error || 'Email OTP verification failed.',
      });
    }
  };

  const handleVerifyEmailWithGoogle = async () => {
    setFeedback(null);
    setFirebaseLoading(true);
    try {
      const gRes = await signInWithGoogle();
      if (!gRes.success || !gRes.idToken) {
        setFeedback({ type: 'error', message: gRes.error || 'Google verification cancelled.' });
        return;
      }
      const vRes = await verifyAccountEmailWithFirebase(gRes.idToken);
      if (vRes.success) {
        if (vRes.user?.email) setEmail(vRes.user.email);
        setEmailOtpSent(false);
        setEmailOtpCode('');
        setFeedback({
          type: 'success',
          message: vRes.message || `Email verified via Firebase Google (${gRes.email || ''}).`,
        });
      } else {
        setFeedback({ type: 'error', message: vRes.error || 'Could not link Firebase verified email.' });
      }
    } finally {
      setFirebaseLoading(false);
    }
  };

  const handleSendFirebaseVerificationLink = async () => {
    setFeedback(null);
    if (!EMAIL_PATTERN.test(normalizedInputEmail)) {
      setFeedback({ type: 'error', message: 'Please enter a valid email address.' });
      return;
    }
    if (firebaseLinkPassword.length < 6) {
      setFeedback({
        type: 'error',
        message: 'Enter a password of at least 6 characters for Firebase Email Verification.',
      });
      return;
    }

    setFirebaseLoading(true);
    const res = await sendFirebaseEmailVerificationLink(normalizedInputEmail, firebaseLinkPassword);
    setFirebaseLoading(false);

    if (res.success && res.alreadyVerified && res.idToken) {
      const linkRes = await verifyAccountEmailWithFirebase(res.idToken);
      if (linkRes.success) {
        setFeedback({
          type: 'success',
          message: linkRes.message || 'Email verified via Firebase and saved.',
        });
      } else {
        setFeedback({ type: 'error', message: linkRes.error || 'Could not verify with server.' });
      }
      return;
    }

    if (res.success) {
      setFirebaseLinkSent(true);
      setFeedback({
        type: 'success',
        message:
          res.message ||
          `Firebase verification link sent to ${normalizedInputEmail}. Click the link in your inbox, then click "Check Verification Status".`,
      });
    } else {
      setFeedback({
        type: 'error',
        message: res.error || 'Could not send Firebase verification email.',
      });
    }
  };

  const handleCheckFirebaseVerificationStatus = async () => {
    setFeedback(null);
    setFirebaseLoading(true);
    try {
      const status = await reloadFirebaseUser();
      if (!status.emailVerified || !status.idToken) {
        setFeedback({
          type: 'error',
          message: 'Email is not verified yet in Firebase. Please open the verification link in your inbox first.',
        });
        return;
      }
      const vRes = await verifyAccountEmailWithFirebase(status.idToken);
      if (vRes.success) {
        if (vRes.user?.email) setEmail(vRes.user.email);
        setFirebaseLinkSent(false);
        setShowFirebaseLinkBox(false);
        setFeedback({
          type: 'success',
          message: vRes.message || 'Email verified via Firebase link and linked to your account.',
        });
      } else {
        setFeedback({ type: 'error', message: vRes.error || 'Server verification failed.' });
      }
    } finally {
      setFirebaseLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFeedback({ type: 'error', message: 'Please enter operator / doctor full name.' });
      return;
    }
    if (!labName.trim()) {
      setFeedback({ type: 'error', message: 'Please enter laboratory name.' });
      return;
    }

    const cleanMobile = mobile.replace(/\D/g, '').trim();
    if (cleanMobile && cleanMobile.length !== 10) {
      setFeedback({ type: 'error', message: 'If entered, mobile number must be exactly 10 digits.' });
      return;
    }

    if (normalizedInputEmail && !EMAIL_PATTERN.test(normalizedInputEmail)) {
      setFeedback({ type: 'error', message: 'Please enter a valid official email address.' });
      return;
    }

    // Enforce Email OTP or Firebase verification when adding or changing email
    if (normalizedInputEmail && normalizedInputEmail !== normalizedCurrentEmail) {
      setFeedback({
        type: 'error',
        message:
          'Please verify your new email address using the 6-Digit Email OTP or Firebase verification button below before saving.',
      });
      return;
    }

    setLoading(true);
    setFeedback(null);

    try {
      const preservedMobile = cleanMobile || currentUser.mobile || '';
      const updatedUser = {
        ...currentUser,
        name: name.trim(),
        labName: labName.trim(),
        mobile: preservedMobile,
        email: normalizedCurrentEmail || normalizedInputEmail,
        address: address.trim(),
        profileCompleted: true,
      };

      const res = await updateUser(currentUser.id, updatedUser);
      if (!res.success) {
        setFeedback({
          type: 'error',
          message: res.error || 'Failed to update profile.',
        });
        return;
      }

      setCurrentUser(updatedUser);
      setStoredAuthenticatedExpressUser(updatedUser);
      setUserScopedStorageItem('profile_completed', 'true', updatedUser.id);

      updateSettings({
        labName: labName.trim(),
        address: address.trim(),
        phone: preservedMobile,
        email: normalizedCurrentEmail || normalizedInputEmail,
        technicianName: name.trim(),
        pathologistName: name.trim(),
        doctorName: name.trim(),
      });

      setFeedback({
        type: 'success',
        message: 'Profile details saved permanently! Your laboratory settings are updated.',
      });

      setTimeout(() => {
        handleClose();
      }, 1100);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to update profile.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="bg-white rounded-2xl w-full max-w-lg max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden relative animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="p-5 text-white relative overflow-hidden shrink-0"
          style={{
            background: `linear-gradient(135deg, ${currentThemeObj.primaryDark || '#00382E'} 0%, ${currentThemeObj.primary} 100%)`,
          }}
        >
          <div className="flex items-start justify-between relative z-10">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center border border-white/20 shadow-inner">
                {isFirstTime ? (
                  <Sparkles className="w-6 h-6 text-emerald-300 animate-pulse" />
                ) : (
                  <User className="w-6 h-6 text-emerald-200" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/20 text-white tracking-wider uppercase border border-white/30">
                    {isFirstTime ? 'Initial Setup' : currentUser.role || 'Administrator'}
                  </span>
                  {currentUser.accountId && (
                    <span className="text-[10px] font-mono text-emerald-200 font-bold">
                      [{currentUser.accountId}]
                    </span>
                  )}
                </div>
                <h3 className="text-base font-extrabold text-white">
                  {isFirstTime ? 'Complete Lab & Operator Profile' : 'Operator Profile & Email Security'}
                </h3>
                <p className="text-xs text-white/85">
                  {isFirstTime
                    ? 'Fill your details once to save permanently for all future reports & logins'
                    : 'Manage laboratory details, verified email ID, and login credentials'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="p-1.5 rounded-full text-white/80 hover:text-white bg-black/20 hover:bg-black/30 transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* First-time Setup Highlight Ribbon */}
        {isFirstTime && (
          <div className="bg-amber-50 border-b border-amber-200 px-5 py-2.5 flex items-center gap-2 text-amber-900 text-xs shrink-0">
            <Info className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="font-semibold">
              पहली बार विज़िट: अपनी प्रोफ़ाइल और लैब डिटेल्स भरें। यह हमेशा के लिए सेव हो जाएगी।
            </span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto">
          {feedback && (
            <div
              className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-rose-50 border-rose-300 text-rose-900'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              )}
              <span className="font-semibold leading-relaxed">{feedback.message}</span>
            </div>
          )}

          <div className="space-y-3 text-xs">
            {/* Operator Full Name */}
            <div>
              <label className="block font-bold text-slate-800 mb-1">
                Operator / Doctor Full Name <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Dr. Amit Sharma"
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-semibold focus:outline-none focus:ring-1 focus:ring-teal-600"
                  required
                />
              </div>
            </div>

            {/* Official Email + Verification Status */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block font-bold text-slate-800">
                  Official Email ID (Used for OTP & Account Recovery)
                </label>
                {isCurrentEmailVerified ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle2 className="w-3 h-3" />
                    Verified
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                    <AlertCircle className="w-3 h-3" />
                    Unverified
                  </span>
                )}
              </div>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setEmailOtpSent(false);
                    setEmailOtpCode('');
                  }}
                  placeholder="e.g. lab@labnexuspro.com"
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-semibold focus:outline-none focus:ring-1 focus:ring-teal-600"
                />
              </div>

              {/* Inline Email Verification Panel when unverified or email changed */}
              {emailChangedOrUnverified && (
                <div className="mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-teal-700" />
                      Verify Email Address
                    </span>
                    <button
                      type="button"
                      disabled={emailVerifyLoading || emailOtpCooldown > 0}
                      onClick={handleSendProfileEmailOtp}
                      className="px-2.5 py-1 rounded-lg bg-[#00695C] hover:bg-[#004D40] text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {emailVerifyLoading ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Send className="w-3 h-3" />
                      )}
                      <span>
                        {emailOtpCooldown > 0
                          ? `Resend in ${emailOtpCooldown}s`
                          : emailOtpSent
                          ? 'Resend 6-Digit OTP'
                          : 'Send 6-Digit Email OTP'}
                      </span>
                    </button>
                  </div>

                  {emailOtpSent && (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={emailOtpCode}
                        onChange={(e) => setEmailOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="Enter 6-digit OTP"
                        className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono font-bold tracking-widest text-xs focus:outline-none focus:ring-1 focus:ring-teal-600"
                      />
                      <button
                        type="button"
                        disabled={emailVerifyLoading}
                        onClick={handleVerifyProfileEmailOtp}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        Verify & Save Email
                      </button>
                    </div>
                  )}

                  {/* Firebase Verified Email Identity Options */}
                  <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={firebaseLoading}
                      onClick={handleVerifyEmailWithGoogle}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-bold text-[11px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {firebaseLoading ? (
                        <Loader2 className="w-3 h-3 animate-spin text-teal-600" />
                      ) : (
                        <BadgeCheck className="w-3.5 h-3.5 text-emerald-600" />
                      )}
                      <span>Verify with Google (Firebase)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowFirebaseLinkBox((prev) => !prev)}
                      className="text-[11px] font-semibold text-teal-700 hover:underline cursor-pointer"
                    >
                      {showFirebaseLinkBox ? 'Hide Firebase Link' : 'Firebase Email Link'}
                    </button>
                  </div>

                  {showFirebaseLinkBox && (
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-2">
                      <p className="text-[10px] text-slate-600">
                        Optional Firebase Email Verification link for <strong>{normalizedInputEmail}</strong>.
                      </p>
                      <div className="flex items-center gap-2">
                        <input
                          type="password"
                          value={firebaseLinkPassword}
                          onChange={(e) => setFirebaseLinkPassword(e.target.value)}
                          placeholder="Firebase password (min 6 chars)"
                          className="flex-1 px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900"
                        />
                        <button
                          type="button"
                          disabled={firebaseLoading}
                          onClick={handleSendFirebaseVerificationLink}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-bold text-[11px] cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          Send Link
                        </button>
                      </div>
                      {firebaseLinkSent && (
                        <button
                          type="button"
                          disabled={firebaseLoading}
                          onClick={handleCheckFirebaseVerificationStatus}
                          className="w-full py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>I Clicked the Link — Check Verification Status</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Mobile / Contact Number (Optional, Preserved) */}
            <div>
              <label className="block font-bold text-slate-800 mb-1">
                Contact Mobile Number <span className="text-slate-400 font-normal">(Optional, 10 Digits)</span>
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="tel"
                  maxLength={10}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                  placeholder="e.g. 9876543210"
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-semibold focus:outline-none focus:ring-1 focus:ring-teal-600"
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Printed on laboratory reports &amp; patient bills (login always uses Verified Email OTP)
              </p>
            </div>

            {/* Laboratory Name */}
            <div>
              <label className="block font-bold text-slate-800 mb-1">
                Laboratory Name <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Building className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={labName}
                  onChange={(e) => setLabName(e.target.value)}
                  placeholder="e.g. Apex Clinical Pathology Laboratory"
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-semibold focus:outline-none focus:ring-1 focus:ring-teal-600"
                  required
                />
              </div>
            </div>

            {/* Laboratory Address */}
            <div>
              <label className="block font-bold text-slate-800 mb-1">
                Laboratory Address / Location
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. Medical Enclave, Hospital Road"
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                />
              </div>
            </div>

            {/* Permanent Firebase Cloud UID & Email OTP Security Summary */}
            <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-800 inline-flex items-center gap-1.5">
                  <Cloud className="w-4 h-4 text-[#00695C]" />
                  <span>Permanent Firebase Cloud UID</span>
                </span>
                {currentUser.firebaseUid ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    Bound
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={firebaseLoading}
                    onClick={handleVerifyEmailWithGoogle}
                    className="px-2.5 py-1 rounded-lg bg-[#00695C] hover:bg-[#004D40] text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    {firebaseLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <BadgeCheck className="w-3.5 h-3.5" />}
                    <span>Assign Firebase UID</span>
                  </button>
                )}
              </div>
              {currentUser.firebaseUid ? (
                <div className="font-mono text-[11px] text-[#004D40] bg-white border border-teal-200 rounded-lg px-2.5 py-1.5 break-all">
                  {currentUser.firebaseUid}
                </div>
              ) : (
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Link your verified Google / Firebase identity to assign a permanent UID for automatic Firestore cross-device sync and recovery.
                </p>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
            >
              {isFirstTime ? 'Skip for Now' : 'Cancel'}
            </button>

            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-bold rounded-lg text-white transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: currentThemeObj.primary }}
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>{isFirstTime ? 'Save for Future (हमेशा के लिए सेव करें)' : 'Update Profile'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
