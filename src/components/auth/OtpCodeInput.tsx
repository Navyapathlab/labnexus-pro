/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface OtpCodeInputProps {
  idPrefix: string;
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  expirySeconds?: number;
  resendCooldown?: number;
  onResend?: () => void;
  resendDisabled?: boolean;
  remainingAttempts?: number | null;
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const OtpCodeInput: React.FC<OtpCodeInputProps> = ({
  idPrefix,
  label,
  value,
  onChange,
  disabled = false,
  autoFocus = false,
  expirySeconds,
  resendCooldown = 0,
  onResend,
  resendDisabled = false,
  remainingAttempts,
}) => {
  const [masked, setMasked] = useState(false);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const cleanDigits = value.replace(/\D/g, '').slice(0, 6);
  const slots = Array.from({ length: 6 }, (_, idx) => cleanDigits[idx] || '');

  const focusSlot = (index: number) => {
    const clamped = Math.max(0, Math.min(5, index));
    inputRefs.current[clamped]?.focus();
    inputRefs.current[clamped]?.select();
  };

  const handleDigitChange = (index: number, raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '');
    if (!digitsOnly) {
      const next = slots.slice();
      next[index] = '';
      onChange(next.join(''));
      return;
    }

    // Support autofill or pasting multiple digits directly into any slot
    if (digitsOnly.length > 1) {
      const next = slots.slice();
      let cursor = index;
      for (const ch of digitsOnly) {
        if (cursor > 5) break;
        next[cursor] = ch;
        cursor += 1;
      }
      const joined = next.join('').slice(0, 6);
      onChange(joined);
      focusSlot(Math.min(5, cursor));
      return;
    }

    const next = slots.slice();
    next[index] = digitsOnly;
    onChange(next.join(''));
    if (index < 5) {
      focusSlot(index + 1);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (slots[index]) {
        const next = slots.slice();
        next[index] = '';
        onChange(next.join(''));
      } else if (index > 0) {
        e.preventDefault();
        const next = slots.slice();
        next[index - 1] = '';
        onChange(next.join(''));
        focusSlot(index - 1);
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      focusSlot(index - 1);
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      focusSlot(index + 1);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    focusSlot(Math.min(5, pasted.length));
  };

  const isExpired = typeof expirySeconds === 'number' && expirySeconds <= 0;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={`${idPrefix}-0`}
          className="text-xs font-semibold text-slate-800 dark:text-slate-100"
        >
          {label} <span className="text-rose-500" aria-hidden="true">*</span>
        </label>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMasked((prev) => !prev)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded px-1 py-0.5 whitespace-nowrap shrink-0"
            aria-label={masked ? 'Show 6-digit OTP code' : 'Hide 6-digit OTP code'}
            title={masked ? 'Show OTP digits' : 'Mask OTP digits'}
          >
            {masked ? <Eye className="w-3.5 h-3.5" aria-hidden="true" /> : <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{masked ? 'Show' : 'Hide'}</span>
          </button>

          {onResend && (
            <button
              type="button"
              disabled={resendDisabled || resendCooldown > 0}
              onClick={onResend}
              className="text-[11px] font-semibold text-teal-700 hover:text-teal-900 dark:text-teal-300 dark:hover:text-teal-200 disabled:text-slate-400 dark:disabled:text-slate-500 transition-colors cursor-pointer disabled:cursor-not-allowed tabular-nums whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded px-1 py-0.5"
            >
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
            </button>
          )}
        </div>
      </div>

      <div
        className="grid grid-cols-6 gap-1.5 sm:gap-2"
        role="group"
        aria-label={label}
      >
        {slots.map((digit, index) => (
          <input
            key={index}
            ref={(el) => {
              inputRefs.current[index] = el;
            }}
            id={`${idPrefix}-${index}`}
            type={masked ? 'password' : 'text'}
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            maxLength={6}
            autoFocus={autoFocus && index === 0}
            disabled={disabled}
            value={digit}
            onChange={(e) => handleDigitChange(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onPaste={handlePaste}
            aria-label={`OTP digit ${index + 1} of 6`}
            className="auth-input-recessed h-10 sm:h-11 w-full rounded-lg text-center font-mono text-sm sm:text-base font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none disabled:opacity-60"
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        {typeof expirySeconds === 'number' ? (
          isExpired ? (
            <span className="font-semibold text-amber-700 dark:text-amber-300">
              Code expired — request a fresh 6-digit OTP
            </span>
          ) : (
            <span className="tabular-nums">
              Valid for <strong className="font-semibold text-slate-700 dark:text-slate-200">{formatCountdown(expirySeconds)}</strong>
            </span>
          )
        ) : (
          <span>Enter the 6-digit code sent to your inbox</span>
        )}

        {typeof remainingAttempts === 'number' && remainingAttempts >= 0 && (
          <span className="font-semibold text-rose-700 dark:text-rose-300 tabular-nums">
            {remainingAttempts === 0
              ? 'Max attempts reached — request a new code'
              : `${remainingAttempts} ${remainingAttempts === 1 ? 'attempt' : 'attempts'} left`}
          </span>
        )}
      </div>
    </div>
  );
};
