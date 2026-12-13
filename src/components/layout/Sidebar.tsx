/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useLab } from '../../context/LabContext';
import { APP_THEMES, AppThemeId } from '../../types/theme';
import { 
  LayoutDashboard, 
  Users, 
  FileText, 
  FlaskConical, 
  Stethoscope, 
  CreditCard, 
  PlusCircle,
  Settings,
  FolderArchive,
  ChevronLeft,
  ChevronRight,
  Headphones
} from 'lucide-react';
import { ContactUsModal } from '../common/ContactUsModal';

interface NavLinkItem {
  id: string;
  label: string;
  icon: any;
  color?: string;
  badge?: number | string | null;
  onClick?: () => void;
}

interface NavSection {
  title: string;
  links: NavLinkItem[];
}

export const Sidebar: React.FC = () => {
  const { 
    activeTab, 
    setActiveTab, 
    t, 
    setIsPatientRegOpen,
    reports,
    settings,
    viewingSessionId
  } = useLab();

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);
  const currentThemeId = (settings.theme || 'emerald-teal') as AppThemeId;
  const currentThemeObj = APP_THEMES[currentThemeId] || APP_THEMES['emerald-teal'];

  const pendingCount = reports.filter((r) => r.active && (r.status === 'Pending' || r.status === 'Draft')).length;

  const navSections: NavSection[] = [
    {
      title: 'Operations',
      links: [
        { id: 'dashboard', label: t('dashboard'), icon: LayoutDashboard, color: 'text-sky-600' },
        { id: 'patients', label: t('patients'), icon: Users, color: 'text-teal-600' },
        { id: 'reports', label: t('reports'), icon: FileText, color: 'text-indigo-600', badge: pendingCount > 0 ? pendingCount : null },
        { id: 'billing', label: t('billing'), icon: CreditCard, color: 'text-emerald-600' },
      ],
    },
    {
      title: 'Clinical & Lab',
      links: [
        { id: 'tests', label: t('tests'), icon: FlaskConical, color: 'text-purple-600' },
        { id: 'doctors', label: t('doctors'), icon: Stethoscope, color: 'text-rose-600' },
      ],
    },
    {
      title: 'Administration',
      links: [
        { id: 'report-settings', label: 'Report Settings', icon: FileText, color: 'text-teal-600' },
        { id: 'account', label: 'Account', icon: FolderArchive, color: 'text-amber-600', badge: viewingSessionId ? 'Archive' : null },
        { id: 'settings', label: t('settings'), icon: Settings, color: 'text-slate-600' },
      ],
    },
    {
      title: 'Help & Support',
      links: [
        { 
          id: 'contact-us', 
          label: 'Contact Us', 
          icon: Headphones, 
          color: 'text-emerald-600',
          onClick: () => setIsContactOpen(true)
        },
      ],
    },
  ];

  return (
    <aside 
      className={`hidden md:flex flex-col bg-white border-r border-slate-200 shrink-0 select-none transition-all duration-200 ease-in-out relative h-full min-h-0 overflow-hidden ${
        isCollapsed ? 'w-16' : 'w-64'
      }`}
    >
      {/* Collapse / Expand Toggle Tab */}
      <button
        type="button"
        onClick={() => setIsCollapsed(!isCollapsed)}
        style={{ backgroundColor: currentThemeObj.primary }}
        className="absolute -right-3 top-4 w-6 h-6 rounded-full text-white border border-white/40 flex items-center justify-center shadow hover:opacity-90 transition-all z-20"
        title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
      </button>

      {/* Quick Action CTA */}
      <div className="p-3 border-b border-slate-100 shrink-0">
        <button
          onClick={() => setIsPatientRegOpen(true)}
          style={{ backgroundColor: currentThemeObj.primary }}
          className={`w-full flex items-center justify-center gap-2 py-2.5 px-3 text-white rounded-lg text-xs font-semibold shadow-xs transition-all hover:opacity-90 active:scale-[0.98] ${
            isCollapsed ? 'px-0' : ''
          }`}
          title="Register New Patient (F2)"
        >
          <PlusCircle className="w-4 h-4 shrink-0" />
          {!isCollapsed && (
            <div className="flex items-center justify-between flex-1">
              <span>{t('newPatient')}</span>
              <kbd 
                className="text-[10px] px-1.5 py-0.5 rounded text-white/90 font-mono"
                style={{ backgroundColor: 'rgba(0,0,0,0.2)' }}
              >
                F2
              </kbd>
            </div>
          )}
        </button>
      </div>

      {/* Main Nav Items Categorized */}
      <div className="flex-1 min-h-0 py-3 px-2 space-y-4 overflow-y-auto">
        {navSections.map((section) => (
          <div key={section.title} className="space-y-1">
            {!isCollapsed && (
              <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                {section.title}
              </div>
            )}
            {section.links.map((link) => {
              const Icon = link.icon;
              const isActive = activeTab === link.id || (link.id === 'settings' && ['settings', 'user-settings', 'app-settings'].includes(activeTab));
              return (
                <button
                  key={link.id}
                  onClick={() => {
                    if (link.onClick) {
                      link.onClick();
                    } else {
                      setActiveTab(link.id);
                    }
                  }}
                  title={isCollapsed ? link.label : undefined}
                  style={isActive ? {
                    backgroundColor: currentThemeObj.sidebarActiveBg,
                    color: currentThemeObj.sidebarActiveText,
                    borderLeft: `3px solid ${currentThemeObj.primary}`
                  } : undefined}
                  className={`w-full flex items-center rounded-lg text-xs font-medium transition-colors ${
                    isCollapsed ? 'justify-center p-2.5' : 'justify-between px-3 py-2'
                  } ${
                    isActive
                      ? 'font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon 
                      className={`w-4 h-4 shrink-0 transition-transform ${isActive ? '' : (link.color || 'text-slate-500')}`} 
                      style={isActive ? { color: currentThemeObj.primary } : undefined}
                    />
                    {!isCollapsed && <span className="truncate">{link.label}</span>}
                  </div>
                  {!isCollapsed && link.badge && (
                    <span 
                      style={isActive ? { backgroundColor: currentThemeObj.badgeBg, color: currentThemeObj.badgeText } : undefined}
                      className={`px-1.5 py-0.5 text-[9px] font-bold rounded-full ${
                        typeof link.badge === 'number'
                          ? 'bg-amber-100 text-amber-800'
                          : isActive
                            ? ''
                            : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {link.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>



      {/* Online Cloud Sync Status Footer */}
      <div className="p-3 border-t border-slate-100 bg-slate-50/70 shrink-0">
        <div className={`flex items-center gap-2 text-slate-600 text-[11px] ${isCollapsed ? 'justify-center' : ''}`}>
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0 animate-pulse"></div>
          {!isCollapsed && (
            <div className="truncate">
              <span className="font-semibold text-slate-800 text-xs">Workstation Online</span>
              <div className="text-[10px] text-teal-700 font-medium">Cloud Database Connected</div>
            </div>
          )}
        </div>
      </div>

      {/* Global Contact Us Modal */}
      <ContactUsModal 
        isOpen={isContactOpen} 
        onClose={() => setIsContactOpen(false)} 
      />
    </aside>
  );
};
