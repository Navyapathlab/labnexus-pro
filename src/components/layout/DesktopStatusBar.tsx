/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useLab } from '../../context/LabContext';
import { APP_THEMES, AppThemeId } from '../../types/theme';
import { ShieldCheck, Cpu, Clock, Keyboard, Database } from 'lucide-react';

export const DesktopStatusBar: React.FC = () => {
  const { 
    currentUser, 
    userRole, 
    settings, 
    isOnline, 
    cloudSyncStatus,
    pendingSyncCount,
    triggerCloudSave,
    setIsProfileModalOpen,
    setActiveTab,
    reports 
  } = useLab();

  const currentThemeId = (settings.theme || 'emerald-teal') as AppThemeId;
  const currentThemeObj = APP_THEMES[currentThemeId] || APP_THEMES['emerald-teal'];

  const [currentTime, setCurrentTime] = useState<string>('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const totalReports = reports.filter((r) => r.active).length;
  const pendingReports = reports.filter((r) => r.active && (r.status === 'Pending' || r.status === 'Draft')).length;

  return (
    <footer className="h-7 bg-white border-t border-slate-200 text-[11px] text-slate-600 px-3 flex items-center justify-between select-none z-30 shrink-0 font-mono">
      {/* Left: Station Metrics & Connectivity */}
      <div className="flex items-center gap-3">
        {(!isOnline || cloudSyncStatus === 'offline') && (
          <>
            <button
              type="button"
              onClick={() => triggerCloudSave()}
              className="flex items-center gap-1.5 hover:text-slate-900 transition-colors cursor-pointer"
              title="Offline — changes will automatically sync when reconnected"
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 bg-amber-500" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-600" />
              </span>
              <span className="text-amber-800 font-medium">
                {`Offline${pendingSyncCount > 0 ? ` · ${pendingSyncCount} Queued` : ''}`}
              </span>
            </button>

            <span className="text-slate-300">|</span>
          </>
        )}

        <div className="flex items-center gap-1.5">
          <Cpu className="w-3 h-3" style={{ color: currentThemeObj.primary }} />
          <span className="text-slate-700">Auto-Calc Engine: Active</span>
        </div>

        <span className="text-slate-300">|</span>

        <div className="text-slate-600">
          Reports: <strong className="text-slate-900">{totalReports}</strong> (Pending: <span className="text-amber-700 font-semibold">{pendingReports}</span>)
        </div>

        <span className="text-slate-300">|</span>

        <button
          type="button"
          onClick={() => setActiveTab('tests')}
          className="flex items-center gap-1.5 hover:text-slate-900 transition-colors cursor-pointer group"
          title="All 215 Pathology Tests Permanently Built-in & Ready"
        >
          <Database className="w-3 h-3 group-hover:scale-110 transition-transform" style={{ color: currentThemeObj.primary }} />
          <span className="text-slate-700">
            LabNexus Pro: <strong className="text-emerald-700 font-semibold">215 Tests</strong>
          </span>
        </button>

        <span className="text-slate-300">|</span>

        <div className="flex items-center gap-1.5 text-slate-700">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>System: <strong className="text-emerald-700 font-semibold">Active</strong></span>
        </div>
      </div>

      {/* Right: Operator, Shift & Live Clock */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setIsProfileModalOpen(true)}
          className="flex items-center gap-1.5 hover:text-slate-900 transition-colors cursor-pointer group"
        >
          <div
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: currentThemeObj.primary }}
          />
          <span className="text-slate-700 group-hover:underline">
            {currentUser?.name || 'Administrator'} ({userRole})
          </span>
        </button>

        <span className="text-slate-300">|</span>

        <div className="flex items-center gap-1 text-slate-500" title="Workstation Hotkeys Enabled">
          <Keyboard className="w-3 h-3 text-slate-400" />
          <span>F2: Reg · F3: Rep · F4: Search</span>
        </div>

        <span className="text-slate-300">|</span>

        <div className="flex items-center gap-1.5 text-slate-700">
          <Clock className="w-3 h-3 text-slate-500" />
          <span>{currentTime || '00:00:00 AM'}</span>
        </div>
      </div>
    </footer>
  );
};
