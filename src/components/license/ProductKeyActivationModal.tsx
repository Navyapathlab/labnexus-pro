/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  KeyRound, 
  ShieldCheck, 
  AlertTriangle, 
  Phone, 
  MessageCircle, 
  Mail, 
  Copy, 
  Check, 
  X, 
  Sparkles,
  Calendar,
  Laptop,
  CheckCircle2,
  Lock
} from 'lucide-react';
import { useLab } from '../../context/LabContext';
import { OWNER_CONTACT, formatProductKey, TRIAL_REPORT_LIMIT } from '../../utils/productKeyManager';

interface ProductKeyActivationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ProductKeyActivationModal: React.FC<ProductKeyActivationModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { 
    license, 
    activateWithProductKey, 
    reports, 
    settings 
  } = useLab();

  const [inputKey, setInputKey] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedContact, setCopiedContact] = useState(false);

  if (!isOpen) return null;

  const reportsCount = reports.length;
  const isTrialFinished = !license.isActivated && reportsCount >= TRIAL_REPORT_LIMIT;
  const isExpired = license.isExpired;

  const handleKeyInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const formatted = formatProductKey(e.target.value);
    setInputKey(formatted);
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!inputKey.trim()) {
      setErrorMsg('Please enter a valid 12-digit Product Key.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await activateWithProductKey(inputKey);
      if (res.success) {
        setSuccessMsg('Congratulations! Software activated successfully with 12-digit Product Key (Valid till 31st March).');
        setInputKey('');
        setTimeout(() => {
          onClose();
        }, 1800);
      } else {
        setErrorMsg(res.error || 'Invalid or already used Product Key.');
      }
    } catch {
      setErrorMsg('Activation failed. Please verify the Product Key or contact the software owner.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const whatsappMessage = encodeURIComponent(
    `Dear ${OWNER_CONTACT.name},\n\nI require a 12-digit Product Key for LabNexus Pro Pathology Lab Software.\n\nLaboratory Name: ${settings.labName || 'My Lab'}\nDoctor / Director: ${settings.technicianName || settings.pathologistName || 'Doctor'}\nMobile: ${settings.phone || 'N/A'}\nSystem ID: ${license.systemId}\n\nPlease provide the activation key.`
  );

  const whatsappUrl = `https://wa.me/${OWNER_CONTACT.phoneRaw}?text=${whatsappMessage}`;

  const copyContactDetails = () => {
    const text = `Owner: ${OWNER_CONTACT.name}\nPhone/WhatsApp: ${OWNER_CONTACT.phone}\nEmail: ${OWNER_CONTACT.email}\nSystem ID: ${license.systemId}`;
    navigator.clipboard.writeText(text);
    setCopiedContact(true);
    setTimeout(() => setCopiedContact(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-150">
        
        {/* Header Strip */}
        <div className={`px-5 py-4 text-white flex items-center justify-between shrink-0 ${
          license.isActivated && !isExpired
            ? 'bg-[#004D40]'
            : isTrialFinished || isExpired
            ? 'bg-[#B71C1C]'
            : 'bg-[#00695C]'
        }`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 border border-white/25 flex items-center justify-center shrink-0">
              {license.isActivated && !isExpired ? (
                <ShieldCheck className="w-6 h-6 text-emerald-300" />
              ) : isTrialFinished ? (
                <Lock className="w-5 h-5 text-amber-200" />
              ) : (
                <KeyRound className="w-5 h-5 text-white" />
              )}
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold flex items-center gap-2">
                <span>LabNexus Pro Software Activation</span>
                {license.isActivated && !isExpired && (
                  <span className="text-[10px] bg-emerald-500 text-white font-bold px-2 py-0.5 rounded-full">
                    Active
                  </span>
                )}
              </h3>
              <p className="text-[11px] text-white/85">
                {license.isActivated && !isExpired
                  ? `Licensed to ${settings.labName || 'Laboratory'}`
                  : isTrialFinished
                  ? `Trial Limit Reached (${reportsCount}/${TRIAL_REPORT_LIMIT} Reports Created)`
                  : `Free Trial: ${reportsCount}/${TRIAL_REPORT_LIMIT} Reports Used`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/20 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">

          {/* Trial / Expiry Notice Banner */}
          {license.isActivated && !isExpired ? (
            <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-900 space-y-1">
              <div className="flex items-center gap-2 font-bold text-xs text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Software Active & Valid Till 31st March</span>
              </div>
              <p className="text-[11px] text-emerald-700">
                Your software license is active. Expiry Date: <strong>{new Date(license.expiresAt!).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })}</strong> ({license.daysRemaining} days remaining).
              </p>
            </div>
          ) : isTrialFinished ? (
            <div className="p-3.5 bg-rose-50 border border-rose-300 rounded-xl text-rose-900 space-y-1.5 animate-in fade-in">
              <div className="flex items-center gap-2 font-bold text-xs text-rose-800">
                <Lock className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Free Trial Limit Reached (5/5 Reports)</span>
              </div>
              <p className="text-[11px] text-rose-700 leading-relaxed">
                Your <strong>5 free reports trial has expired</strong>. To continue generating new pathology reports, please enter your genuine 12-digit Product Key. Report creation is paused until activated.
              </p>
            </div>
          ) : isExpired ? (
            <div className="p-3.5 bg-rose-50 border border-rose-300 rounded-xl text-rose-900 space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-xs text-rose-800">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>License Expired on 31st March</span>
              </div>
              <p className="text-[11px] text-rose-700 leading-relaxed">
                Your activation license expired on 31st March. Please enter a new 12-digit Product Key for the current financial year to reactivate.
              </p>
            </div>
          ) : (
            <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-xl text-amber-900 space-y-1">
              <div className="flex items-center gap-2 font-bold text-xs text-amber-800">
                <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Trial Mode Active ({reportsCount}/${TRIAL_REPORT_LIMIT} Reports Created)</span>
              </div>
              <p className="text-[11px] text-amber-800">
                You are in free trial mode. Activation is required after 5 reports. You can activate at any time with a 12-digit Product Key.
              </p>
            </div>
          )}

          {/* Product Key Input Form */}
          <form onSubmit={handleActivate} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Enter 12-Digit Product License Key
              </label>
              <div className="relative">
                <input
                  type="text"
                  maxLength={14}
                  placeholder="XXXX-XXXX-XXXX"
                  value={inputKey}
                  onChange={handleKeyInputChange}
                  className="w-full px-3.5 py-2.5 text-base sm:text-lg font-mono font-bold tracking-widest text-center uppercase bg-white border-2 border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 transition-all shadow-inner"
                  autoFocus
                />
              </div>
            </div>

            {errorMsg && (
              <div className="p-2.5 bg-rose-50 border border-rose-300 text-rose-800 rounded-lg text-xs font-medium flex items-center gap-1.5 animate-in fade-in">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-lg text-xs font-bold flex items-center gap-1.5 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting || !inputKey.trim()}
              className={`w-full py-2.5 rounded-xl text-xs font-bold shadow-md transition-all flex items-center justify-center gap-2 ${
                !inputKey.trim() || isSubmitting
                  ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                  : 'bg-[#00695C] hover:bg-[#004D40] text-white active:scale-98 shadow-teal-900/20'
              }`}
            >
              <KeyRound className="w-4 h-4" />
              <span>{isSubmitting ? 'Verifying & Activating...' : 'Activate Software Now'}</span>
            </button>
          </form>

          {/* DIRECT OWNER CONTACT SECTION */}
          <div className="bg-gradient-to-br from-teal-50 via-emerald-50 to-slate-50 p-4 rounded-xl border border-teal-200 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-800 bg-teal-100/80 px-2 py-0.5 rounded border border-teal-300">
                  Need Product Key? Contact Owner Directly
                </span>
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 mt-1">
                  Contact Software Owner for Product Key
                </h4>
              </div>
              <button
                type="button"
                onClick={copyContactDetails}
                className="text-[10px] font-semibold text-teal-800 hover:text-teal-950 bg-white hover:bg-teal-50 px-2.5 py-1 rounded-lg border border-teal-300 flex items-center gap-1 transition-colors shadow-2xs"
                title="Copy Owner Details & System ID"
              >
                {copiedContact ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-teal-700" />}
                <span>{copiedContact ? 'Copied!' : 'Copy Info'}</span>
              </button>
            </div>

            <p className="text-[11px] text-slate-600 leading-relaxed">
              If you do not have a 12-digit Product Key, contact the software owner directly via WhatsApp, Phone call, or Email:
            </p>

            {/* Owner Details Card */}
            <div className="bg-white p-3 rounded-lg border border-teal-200/90 shadow-2xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 text-xs">{OWNER_CONTACT.name}</span>
                <span className="text-[10px] text-teal-700 font-semibold">{OWNER_CONTACT.role}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-700">
                <span className="flex items-center gap-1 font-mono font-semibold text-slate-900">
                  <Phone className="w-3 h-3 text-teal-700" />
                  {OWNER_CONTACT.phone}
                </span>
                <span className="flex items-center gap-1 text-slate-600">
                  <Mail className="w-3 h-3 text-slate-400" />
                  {OWNER_CONTACT.email}
                </span>
              </div>
              <div className="flex items-center gap-1.5 pt-0.5 text-[10px] text-slate-500 font-mono">
                <Laptop className="w-3 h-3 text-slate-400" />
                <span>Your System ID: <strong>{license.systemId}</strong></span>
              </div>
            </div>

            {/* Direct Quick Action Contact Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              {/* WhatsApp Button */}
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 bg-[#25D366] hover:bg-[#1EBE5D] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs transition-transform active:scale-95"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp Owner</span>
              </a>

              {/* Direct Call Button */}
              <a
                href={`tel:${OWNER_CONTACT.phoneRaw}`}
                className="px-3 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs transition-transform active:scale-95"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Direct Call</span>
              </a>

              {/* Email Button */}
              <a
                href={`mailto:${OWNER_CONTACT.email}?subject=LabNexus%20Pro%20Product%20Key%20Request%20-%20System%20${license.systemId}&body=Hello%20Shilu%20Singh%2C%0A%0APlease%20provide%20a%2012-digit%20product%20key%20for%20LabNexus%20Pro.%0ALab%3A%20${encodeURIComponent(settings.labName)}%0ASystem%20ID%3A%20${license.systemId}`}
                className="px-3 py-2 bg-slate-700 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs transition-transform active:scale-95"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Send Email</span>
              </a>
            </div>
          </div>

          {/* Key Rules Terms Note */}
          <div className="bg-slate-100/80 rounded-xl p-3 border border-slate-200 text-[10px] text-slate-600 space-y-1">
            <div className="font-bold text-slate-700 uppercase tracking-wider text-[9px] mb-1">
              Important License & Key Terms:
            </div>
            <div className="flex items-start gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
              <span>
                <strong>Upcoming 31st March Validity:</strong> The activation key remains valid strictly until the upcoming 31st March. Renewal aligns with the new financial year starting 1st April.
              </span>
            </div>
            <div className="flex items-start gap-1.5">
              <Laptop className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
              <span>
                <strong>Single System Binding:</strong> A key used on one system can only be activated once and cannot be reused across multiple machines.
              </span>
            </div>
          </div>

        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <span className="text-[11px] text-slate-500 font-mono">
            System ID: {license.systemId}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 border border-slate-300 hover:bg-slate-100 rounded-lg text-xs font-semibold text-slate-700 transition-colors"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
