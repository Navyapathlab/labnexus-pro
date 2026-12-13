/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Mail, 
  Copy, 
  Check, 
  X, 
  Headphones, 
  Clock, 
  Sparkles, 
  Send, 
  Phone, 
  MessageSquare,
  MonitorCheck,
  CheckCircle2,
  ShieldCheck
} from 'lucide-react';
import { 
  OWNER_CONTACT_NUMBER, 
  OWNER_CONTACT_NUMBER_FORMATTED, 
  OWNER_CALL_LINK, 
  OWNER_WHATSAPP_LINK, 
  OWNER_CONTACT_EMAIL 
} from '../../utils/contactConfig';

interface ContactUsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CONTACT_EMAIL = OWNER_CONTACT_EMAIL;
export const CONTACT_PHONE = OWNER_CONTACT_NUMBER;
export const CONTACT_PHONE_FORMATTED = OWNER_CONTACT_NUMBER_FORMATTED;
export { OWNER_CALL_LINK, OWNER_WHATSAPP_LINK };

export const ContactUsModal: React.FC<ContactUsModalProps> = ({ isOpen, onClose }) => {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sentSuccess, setSentSuccess] = useState(false);

  if (!isOpen) return null;

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(CONTACT_EMAIL);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2000);
  };

  const handleCopyPhone = () => {
    navigator.clipboard.writeText(CONTACT_PHONE);
    setCopiedPhone(true);
    setTimeout(() => setCopiedPhone(false), 2000);
  };

  const handleSubmitInquiry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    const mailtoUrl = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
      subject || 'LabNexus Pro Laboratory Support Request'
    )}&body=${encodeURIComponent(message)}`;
    window.location.href = mailtoUrl;
    setSentSuccess(true);
    setTimeout(() => {
      setSentSuccess(false);
      setMessage('');
      setSubject('');
    }, 3000);
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
      onClick={onClose}
    >
      <div 
        className="bg-white rounded-3xl w-full max-w-4xl shadow-2xl border border-slate-200 overflow-hidden relative animate-in zoom-in-95 duration-200 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Banner */}
        <div className="bg-gradient-to-r from-[#00382E] via-[#004D40] to-[#00695C] px-5 sm:px-6 py-4 text-white relative overflow-hidden shrink-0">
          <div className="absolute -right-8 -bottom-8 w-36 h-36 bg-white/10 rounded-full blur-2xl pointer-events-none" />
          
          <div className="flex items-center justify-between relative z-10">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center border border-white/20 shadow-inner shrink-0">
                <Headphones className="w-6 h-6 text-emerald-300" />
              </div>
              <div>
                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 text-[10px] font-bold border border-emerald-400/30 uppercase tracking-wider mb-0.5">
                  <Sparkles className="w-3 h-3" />
                  <span>24x7 Official Helpdesk</span>
                </div>
                <h3 className="text-base sm:text-lg font-extrabold text-white leading-tight">
                  Helpdesk & Technical Support Desk
                </h3>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-full text-white/80 hover:text-white bg-black/20 hover:bg-black/30 transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body: Balanced Square Grid (2 Columns on Desktop) */}
        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 max-h-[82vh] overflow-y-auto">
          
          {/* LEFT COLUMN: Direct Call, WhatsApp & Email Hotlines */}
          <div className="space-y-3.5 flex flex-col justify-between">
            {/* Direct Call & WhatsApp Contact Card */}
            <div className="p-3.5 sm:p-4 bg-emerald-50/70 border-2 border-emerald-300/80 rounded-2xl space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-emerald-800 tracking-wider block">
                      Direct Call & WhatsApp Helpline
                    </span>
                    <span className="text-sm sm:text-base font-black text-slate-900 font-mono tracking-wider">
                      {CONTACT_PHONE_FORMATTED}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCopyPhone}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-lg bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 transition-colors shrink-0 cursor-pointer shadow-2xs"
                >
                  {copiedPhone ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span className="text-emerald-700">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              {/* Action Buttons: Call Now & WhatsApp */}
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <a
                  href={OWNER_CALL_LINK}
                  className="flex items-center justify-center gap-1.5 py-2 px-2.5 bg-[#004D40] hover:bg-[#00382E] text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-98"
                >
                  <Phone className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Call Now</span>
                </a>

                <a
                  href={OWNER_WHATSAPP_LINK}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 py-2 px-2.5 bg-[#25D366] hover:bg-[#1EBE5D] text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-98"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-white" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>

            {/* Official Support Email Card */}
            <div className="p-3.5 sm:p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5 hover:border-teal-400 transition-colors">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-800 flex items-center justify-center shadow-xs shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">Official Support Email</span>
                    <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate block">{CONTACT_EMAIL}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer shadow-2xs"
                >
                  {copiedEmail ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span className="text-emerald-700">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <a
                href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('LabNexus Pro Laboratory Support & Inquiry')}`}
                className="w-full flex items-center justify-center gap-2 py-1.5 px-3 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold transition-all active:scale-98 shadow-2xs cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Open Mail Client</span>
              </a>
            </div>

            {/* Dual Offline & Online Cloud Engine Info */}
            <div className="p-3 bg-teal-50/90 border border-teal-200/90 rounded-2xl flex items-start gap-2.5 text-xs text-teal-950">
              <MonitorCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <div className="leading-snug">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-extrabold text-teal-900">Dual Offline & Online Engine</span>
                  <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-teal-200 text-teal-900">Cloud & Offline Ready</span>
                </div>
                <p className="text-[11px] text-teal-800 mt-1">
                  Works online and offline with local browser storage and automatic cloud sync.
                </p>
              </div>
            </div>

            {/* Support Hours */}
            <div className="px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl flex items-center gap-2 text-[11px] text-slate-700 font-medium">
              <Clock className="w-3.5 h-3.5 text-teal-700 shrink-0" />
              <span>Available 24x7 for activation keys, workflow setups & report customization.</span>
            </div>
          </div>

          {/* RIGHT COLUMN: Quick Message / Inquiry Form */}
          <div className="flex flex-col justify-between">
            <form onSubmit={handleSubmitInquiry} className="p-4 sm:p-5 bg-slate-50 border border-slate-200 rounded-2xl space-y-3 flex-1 flex flex-col justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <Send className="w-3.5 h-3.5 text-teal-700" />
                  <span>Send Direct Message to Technical Support</span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Type your question or request below; our technical team responds promptly.
                </p>
              </div>

              <div className="space-y-2.5 flex-1 flex flex-col">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Query Subject
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Test catalog update, Activation, Custom A4 format"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:bg-white"
                  />
                </div>

                <div className="flex-1 flex flex-col">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Message Details <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Describe your requirement, issue, or support inquiry..."
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:bg-white resize-none flex-1 min-h-[110px]"
                    required
                  />
                </div>
              </div>

              {sentSuccess && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Inquiry launched in your email client. We will assist you promptly!</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 bg-[#004D40] hover:bg-[#00382E] text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer active:scale-98"
              >
                <Send className="w-3.5 h-3.5 text-emerald-300" />
                <span>Submit Inquiry</span>
              </button>
            </form>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-2 text-[11px] text-slate-500 font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
            <span>24x7 Helpdesk: <strong className="text-slate-700 font-mono">{CONTACT_PHONE}</strong> • <strong className="text-slate-700">{CONTACT_EMAIL}</strong></span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-bold rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
