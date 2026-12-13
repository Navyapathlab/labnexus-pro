import React, { useState } from 'react';
import { useLab } from '../../context/LabContext';
import {
  WifiOff,
  User,
  LogOut,
  Smartphone,
  ChevronDown,
  ShieldCheck,
  KeyRound,
  Mail,
  MessageSquare,
  Palette,
  Settings,
  Check,
  Headphones
} from 'lucide-react';
import { UserRole } from '../../types';
import { APP_THEMES, AppThemeId } from '../../types/theme';
import { ContactUsModal, CONTACT_PHONE } from '../common/ContactUsModal';

export const Header: React.FC = () => {
  const {
    settings,
    updateSettings,
    userRole,
    setUserRole,
    currentUser,
    setActiveTab,
    setIsProfileModalOpen,
    t,
    isOnline,
    otpDeliveryNotice,
    clearOtpDeliveryNotice,
    cloudSyncStatus,
    lastSyncTime,
    triggerCloudSave,
    reports,
    license,
    setIsActivationModalOpen,
    setIsExitModalOpen
  } = useLab();

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);

  const currentThemeId = (settings.theme || 'emerald-teal') as AppThemeId;
  const currentThemeObj = APP_THEMES[currentThemeId] || APP_THEMES['emerald-teal'];
  const isDarkTopbar = currentThemeId === 'dark-slate';

  const roles: UserRole[] = ['Administrator', 'Technician', 'Receptionist', 'Doctor/Reviewer'];

  return (
    <>
      <header
        className={`w-full shrink-0 z-30 shadow-xs transition-colors duration-200 select-none ${
          isDarkTopbar ? 'text-white' : 'text-slate-900'
        }`}
        style={{
          backgroundColor: currentThemeObj.topbarBg,
          borderBottom: `1px solid ${currentThemeObj.topbarBorder}`
        }}
      >
        <div className="w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          {/* Brand Zone */}
          <div
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-3 min-w-0 cursor-pointer select-none shrink-0"
          >
            <div
              className={`w-9 h-9 rounded-lg overflow-hidden flex items-center justify-center shrink-0 border shadow-xs ${
                isDarkTopbar ? 'border-white/35' : 'border-slate-200'
              }`}
            >
              <img
                src="/app-icon.jpg"
                alt="LabNexus Pro App Icon"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1
                  className={`text-base sm:text-lg font-bold tracking-tight truncate leading-none ${
                    isDarkTopbar ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  LabNexus Pro
                </h1>
                <span
                  className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider"
                  style={
                    isDarkTopbar
                      ? { backgroundColor: 'rgba(255, 255, 255, 0.22)', color: '#ffffff' }
                      : { backgroundColor: currentThemeObj.badgeBg, color: currentThemeObj.badgeText }
                  }
                >
                  Cloud Pro
                </span>
              </div>
              <p
                className={`text-[11px] truncate hidden sm:block mt-0.5 max-w-md ${
                  isDarkTopbar ? 'text-white/85' : 'text-slate-500'
                }`}
              >
                {settings.labName}
              </p>
            </div>
          </div>

          {/* Desktop Central Quick Search & Navigation Trigger */}
          <div className="hidden lg:flex items-center flex-1 max-w-md mx-4">
            <button
              onClick={() => setActiveTab('reports')}
              className={`w-[220px] flex items-center justify-between px-3.5 py-1.5 rounded-lg border text-xs transition-colors shadow-2xs cursor-pointer ${
                isDarkTopbar
                  ? 'bg-black/20 border-white/20 hover:bg-black/30 text-white/90'
                  : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-600'
              }`}
            >
              <div className="flex items-center gap-2 truncate">
                <MessageSquare
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isDarkTopbar ? 'text-white/70' : 'text-slate-400'
                  }`}
                />
                <span className={`truncate ${isDarkTopbar ? 'text-white/85' : 'text-slate-600'}`}>
                  Search patients, reports...
                </span>
              </div>
              <kbd
                className={`text-[10px] px-1.5 py-0.5 rounded font-mono shrink-0 border ${
                  isDarkTopbar
                    ? 'bg-white/20 text-white border-white/10'
                    : 'bg-white text-slate-500 border-slate-200'
                }`}
              >
                Ctrl+K
              </kbd>
            </button>
          </div>

          {/* Status & Actions Zone */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Compact Offline-Only Indicator (silent background sync when online) */}
            {(!isOnline || cloudSyncStatus === 'offline') && (
              <div
                onClick={triggerCloudSave}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer transition-colors shadow-2xs ${
                  isDarkTopbar
                    ? 'bg-amber-500/20 border-amber-400/40 text-amber-100 hover:bg-amber-500/30'
                    : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                }`}
                title="Offline — changes are saved locally and will automatically sync when online"
              >
                <WifiOff className="w-3.5 h-3.5 text-amber-500" />
                <span className="hidden sm:inline">Offline</span>
              </div>
            )}

            {/* 12-Digit Product License & Activation Status Badge */}
            {license.isActivated && !license.isExpired ? (
              <button
                type="button"
                onClick={() => setIsActivationModalOpen(true)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border shadow-2xs transition-colors cursor-pointer ${
                  isDarkTopbar
                    ? 'bg-emerald-500/25 hover:bg-emerald-500/35 text-emerald-100 border-emerald-400/40'
                    : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                }`}
                title={`Product Key Activated! Valid till ${new Date(license.expiresAt!).toLocaleDateString('en-GB')}. Click to view license details`}
              >
                <ShieldCheck className={`w-3.5 h-3.5 ${isDarkTopbar ? 'text-emerald-300' : 'text-emerald-600'}`} />
                <span className="hidden sm:inline">Active (Till 31 Mar)</span>
                <span className="sm:hidden">Active</span>
              </button>
            ) : reports.length >= 5 || license.isExpired ? (
              <button
                type="button"
                onClick={() => setIsActivationModalOpen(true)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white border border-rose-300 shadow-md transition-all animate-pulse cursor-pointer"
                title="Trial Limit Reached (5/5 Reports). Click to activate with 12-digit Product Key"
              >
                <KeyRound className="w-3.5 h-3.5 text-white" />
                <span>Trial Over (5/5) · Activate</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsActivationModalOpen(true)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border shadow-2xs transition-colors cursor-pointer ${
                  isDarkTopbar
                    ? 'bg-amber-500/30 hover:bg-amber-500/40 text-amber-100 border-amber-300/40'
                    : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                }`}
                title={`Trial Mode: ${reports.length}/5 reports used. Click to enter product key`}
              >
                <KeyRound className={`w-3.5 h-3.5 ${isDarkTopbar ? 'text-amber-300' : 'text-amber-600'}`} />
                <span>Trial: {reports.length}/5</span>
              </button>
            )}

            {/* Quick Theme Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setThemeMenuOpen(!themeMenuOpen);
                  setUserMenuOpen(false);
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors border shadow-2xs cursor-pointer ${
                  isDarkTopbar
                    ? 'bg-black/20 hover:bg-black/30 border-white/20 text-white'
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                }`}
                title={`Active Theme: ${currentThemeObj.name}. Click to switch theme`}
              >
                <Palette className={`w-3.5 h-3.5 ${isDarkTopbar ? 'text-white/80' : 'text-slate-500'}`} />
                <span
                  className="w-2.5 h-2.5 rounded-full ring-1 ring-slate-300 shadow-xs"
                  style={{ backgroundColor: currentThemeObj.primary }}
                />
                <span className="hidden md:inline">{currentThemeObj.name}</span>
                <ChevronDown className={`w-3 h-3 ${isDarkTopbar ? 'text-white/70' : 'text-slate-400'}`} />
              </button>

              {themeMenuOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-2xl border border-slate-200 py-2 text-slate-800 z-50 text-xs animate-in fade-in zoom-in-95 duration-100">
                  <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                        <Palette className="w-3.5 h-3.5 text-slate-700" />
                        Quick Theme Switcher
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5">Select a color scheme for the full app</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setThemeMenuOpen(false);
                        setActiveTab('settings');
                      }}
                      className="text-[10px] font-semibold text-slate-600 hover:text-slate-900 underline"
                    >
                      More
                    </button>
                  </div>

                  <div className="p-1.5 space-y-1">
                    {Object.values(APP_THEMES).map((themeItem) => {
                      const isCur = themeItem.id === currentThemeId;
                      return (
                        <button
                          key={themeItem.id}
                          type="button"
                          onClick={() => {
                            updateSettings({ theme: themeItem.id });
                            setThemeMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left transition-colors ${
                            isCur
                              ? 'bg-slate-100 border border-slate-300 text-slate-900 font-bold'
                              : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-3.5 h-3.5 rounded-full ring-1 ring-slate-300 shrink-0"
                              style={{ backgroundColor: themeItem.primary }}
                            />
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-xs leading-none">{themeItem.name}</div>
                              <div className="text-[10px] text-slate-400 truncate mt-0.5">
                                {themeItem.hindiName || themeItem.category}
                              </div>
                            </div>
                          </div>
                          {isCur ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : (
                            <span className="text-[10px] font-medium text-slate-400 shrink-0">{themeItem.badge}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-1.5 border-t border-slate-100 px-3">
                    <button
                      type="button"
                      onClick={() => {
                        setThemeMenuOpen(false);
                        setActiveTab('settings');
                      }}
                      className="w-full text-center py-1 text-[11px] font-semibold text-slate-700 hover:text-slate-900"
                    >
                      Open Full Theme Settings in App Settings →
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* User Profile & Role Switcher */}
            <div className="relative">
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors border shadow-2xs cursor-pointer ${
                  isDarkTopbar
                    ? 'bg-black/20 hover:bg-black/30 border-white/20 text-white'
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                }`}
              >
                <div
                  className="w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px] text-white ring-1 ring-white/50"
                  style={{ backgroundColor: currentThemeObj.primary }}
                >
                  {currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : <User className="w-3 h-3" />}
                </div>
                <div className="text-left hidden sm:block">
                  <div
                    className={`text-xs font-bold leading-none truncate max-w-[100px] ${
                      isDarkTopbar ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    {currentUser?.name || userRole}
                  </div>
                  <div
                    className={`text-[10px] leading-tight ${
                      isDarkTopbar ? 'text-white/75' : 'text-slate-500'
                    }`}
                  >
                    {userRole}
                  </div>
                </div>
                <ChevronDown className={`w-3 h-3 ${isDarkTopbar ? 'text-white/70' : 'text-slate-400'}`} />
              </button>

              {userMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-2xl border border-slate-200 py-2 text-slate-800 z-50 text-xs animate-in fade-in zoom-in-95 duration-100"
                  onClick={() => setUserMenuOpen(false)}
                >
                  {/* Current User Card */}
                  <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-100">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      {t('loggedInAs')}
                    </p>
                    <p className="font-bold text-slate-900 text-sm mt-0.5 truncate">
                      {currentUser?.name || 'Lab Operator'}
                    </p>
                    {currentUser?.mobile && (
                      <p className="text-[11px] text-slate-500 font-mono flex items-center gap-1 mt-0.5">
                        <Smartphone className="w-3 h-3 text-slate-400" />
                        <span>{currentUser.mobile}</span>
                      </p>
                    )}
                    {currentUser?.accountId && (
                      <div className="mt-1">
                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-teal-50 text-teal-800 border border-teal-200">
                          ID: {currentUser.accountId}
                        </span>
                      </div>
                    )}
                    <div className="mt-1.5 flex items-center justify-between">
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800 border border-teal-200">
                        {userRole}
                      </span>
                    </div>
                  </div>

                  {/* Profile Management */}
                  <button
                    onClick={() => {
                      setIsProfileModalOpen(true);
                      setUserMenuOpen(false);
                    }}
                    className="w-full text-left px-3.5 py-2.5 flex items-center gap-2.5 hover:bg-teal-50 transition-colors text-teal-900 font-bold border-b border-slate-100 cursor-pointer"
                  >
                    <User className="w-4 h-4 text-teal-700" />
                    <span>My Profile & Account</span>
                  </button>

                  {/* Main Settings Navigation */}
                  <button
                    onClick={() => {
                      setActiveTab('settings');
                      setUserMenuOpen(false);
                    }}
                    className="w-full text-left px-3.5 py-2.5 flex items-center gap-2.5 hover:bg-teal-50 transition-colors text-slate-800 font-semibold border-b border-slate-100 cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-teal-700" />
                    <span>Main ERP Settings</span>
                  </button>

                  {/* Annual License & 31st March Activation */}
                  <button
                    onClick={() => {
                      window.dispatchEvent(new CustomEvent('pathoxpert_open_license_modal'));
                      setUserMenuOpen(false);
                    }}
                    className="w-full text-left px-3.5 py-2.5 flex items-center gap-2.5 hover:bg-teal-50 transition-colors text-slate-800 font-semibold border-b border-slate-100 cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4 text-purple-600" />
                    <span>License & 31st March Activation</span>
                  </button>

                  {/* Switch Active Role */}
                  <div className="px-3.5 py-1.5 text-[10px] font-semibold text-slate-400 uppercase tracking-wider border-t border-slate-100 mt-1">
                    Switch Role Permission
                  </div>
                  {roles.map((r) => (
                    <button
                      key={r}
                      onClick={() => setUserRole(r)}
                      className={`w-full text-left px-3.5 py-1.5 flex items-center justify-between hover:bg-teal-50 transition-colors cursor-pointer ${
                        userRole === r ? 'font-semibold text-teal-800 bg-teal-50/60' : 'text-slate-700'
                      }`}
                    >
                      <span>{r}</span>
                      {userRole === r && <span className="w-1.5 h-1.5 rounded-full bg-teal-600"></span>}
                    </button>
                  ))}

                  {/* Contact Us Helpline */}
                  <button
                    onClick={() => {
                      setIsContactOpen(true);
                      setUserMenuOpen(false);
                    }}
                    className="w-full text-left px-3.5 py-2.5 flex items-center justify-between hover:bg-teal-50 transition-colors text-slate-800 font-semibold border-b border-slate-100 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <Headphones className="w-4 h-4 text-emerald-600" />
                      <span>Contact Us & Helpdesk</span>
                    </div>
                    <span className="text-[10px] text-emerald-800 font-bold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 font-mono">
                      {CONTACT_PHONE}
                    </span>
                  </button>

                  {/* Sign Out / Exit CTA */}
                  <div className="border-t border-slate-100 mt-2 pt-1">
                    <button
                      onClick={() => {
                        setUserMenuOpen(false);
                        setIsExitModalOpen(true);
                      }}
                      className="w-full text-left px-3.5 py-2 flex items-center gap-2 hover:bg-rose-50 text-rose-700 font-semibold transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 text-rose-600" />
                      <span>Exit Application & Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Direct Quick Exit Button */}
            <button
              type="button"
              onClick={() => setIsExitModalOpen(true)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border shadow-2xs transition-colors cursor-pointer ${
                isDarkTopbar
                  ? 'bg-rose-600/35 hover:bg-rose-600/60 text-white border-rose-400/50'
                  : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
              }`}
              title="Exit Application (Confirm & Sign Out)"
            >
              <LogOut className={`w-3.5 h-3.5 ${isDarkTopbar ? 'text-rose-200' : 'text-rose-600'}`} />
              <span className="hidden sm:inline">Exit</span>
            </button>
          </div>
        </div>
      </header>

      {/* Real Email OTP Delivery Confirmation Banner (Never shows OTP code) */}
      {otpDeliveryNotice && (
        <div className="border-b px-4 py-2 text-xs flex items-center justify-between gap-3 shadow-xs bg-emerald-50 border-emerald-200 text-emerald-950">
          <div className="flex items-center gap-2 truncate">
            <span className="flex items-center gap-1 font-bold text-emerald-800 shrink-0">
              <Mail className="w-4 h-4 text-emerald-600" />
              <span>Email OTP Dispatched:</span>
            </span>
            <span className="truncate">{otpDeliveryNotice.message}</span>
            {otpDeliveryNotice.provider && (
              <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-white border border-emerald-200 text-slate-600 shrink-0">
                via {otpDeliveryNotice.provider}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={clearOtpDeliveryNotice}
            className="text-slate-600 hover:text-slate-900 font-bold text-[11px] underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Global Contact & Helpdesk Modal */}
      <ContactUsModal
        isOpen={isContactOpen}
        onClose={() => setIsContactOpen(false)}
      />
    </>
  );
};
