/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, 
  Sliders, 
  Search, 
  Save, 
  RotateCcw, 
  Check, 
  AlertCircle,
  X,
  ShieldCheck,
  ChevronRight,
  FileText,
  Settings as SettingsIcon
} from 'lucide-react';
import { useLab } from '../../context/LabContext';
import { LabSettings } from '../../types';
import { UserSettingsView, USER_SUBSECTIONS } from './UserSettingsView';
import { AppSystemSettingsView, APP_SYSTEM_SUBSECTIONS } from './AppSystemSettingsView';
import { ReportSettingsWorkspace, ReportSectionId } from './report/ReportSettingsWorkspace';
import { 
  getHydratedPageSetup,
  getHydratedReportSettings
} from '../../data/defaultErpSettings';

export type SettingsCategory = 'report' | 'app' | 'user';

interface SettingsWorkspaceProps {
  initialCategory?: SettingsCategory;
  initialSubsection?: string;
}

export const SETTINGS_CATEGORIES: Array<{
  id: SettingsCategory;
  label: string;
  icon: React.ElementType;
  description: string;
}> = [
  { 
    id: 'report', 
    label: 'Report & Print Settings', 
    icon: FileText, 
    description: 'Letterhead, borders, fonts, spacing, margins & live A4 preview' 
  },
  { 
    id: 'app', 
    label: 'Laboratory & System', 
    icon: Sliders, 
    description: 'Lab profile, themes, product key, backup & diagnostics' 
  },
  { 
    id: 'user', 
    label: 'Users & Access Control', 
    icon: Users, 
    description: 'Operator accounts, login credentials, roles & activity trail' 
  },
];

const REPORT_SEARCH_SECTIONS: Array<{ id: ReportSectionId; label: string; desc: string }> = [
  { id: 'header-footer', label: 'Header & Letterhead', desc: 'Letterhead upload, header text, doctors list & footer' },
  { id: 'border-line', label: 'Table Borders & Dividers', desc: 'Patient box borders, column lines, row dividers & underlines' },
  { id: 'font-colors', label: 'Typography & Colors', desc: 'Font sizes, font families, text colors & panic value styling' },
  { id: 'table-spacing', label: 'Table Spacing & Column Widths', desc: 'Column widths (Param/Result/Unit/Range) & row density' },
  { id: 'page-layout', label: 'Page Layout & Margins', desc: 'A4 / A5 paper format, orientation, print margins in mm' },
  { id: 'content-visibility', label: 'Report Content & Demographics', desc: 'UHID, QR code, end-of-report marks & patient details' },
  { id: 'pdf-print', label: 'PDF, Print & Export', desc: 'QR code toggle, direct browser printing, PDF generation & signatures' },
];

export const SettingsWorkspace: React.FC<SettingsWorkspaceProps> = ({
  initialCategory = 'report',
  initialSubsection,
}) => {
  const { settings, updateSettings } = useLab();

  // Active Category & Subsection
  const [activeCategory, setActiveCategory] = useState<SettingsCategory>(
    initialCategory || 'report'
  );
  const [activeSubsection, setActiveSubsection] = useState<string | undefined>(initialSubsection);

  // Draft State cloned from LabContext with safe hydration guarantees
  const [draftSettings, setDraftSettings] = useState<LabSettings>(() => {
    const cloned = JSON.parse(JSON.stringify(settings));
    return {
      ...cloned,
      detailedPageSetup: getHydratedPageSetup(cloned),
      detailedReportSettings: getHydratedReportSettings(cloned),
    };
  });
  const [savedSettingsSnapshot, setSavedSettingsSnapshot] = useState<string>(() => {
    const cloned = JSON.parse(JSON.stringify(settings));
    const hydrated = {
      ...cloned,
      detailedPageSetup: getHydratedPageSetup(cloned),
      detailedReportSettings: getHydratedReportSettings(cloned),
    };
    return JSON.stringify(hydrated);
  });

  // Save status & Feedback
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // Search query & results
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  // Check if there are unsaved changes
  const hasUnsavedChanges = useMemo(() => {
    return JSON.stringify(draftSettings) !== savedSettingsSnapshot;
  }, [draftSettings, savedSettingsSnapshot]);

  // Synchronize when settings change from outside (e.g. cloud sync)
  useEffect(() => {
    if (!hasUnsavedChanges) {
      const cloned = JSON.parse(JSON.stringify(settings));
      const hydrated = {
        ...cloned,
        detailedPageSetup: getHydratedPageSetup(cloned),
        detailedReportSettings: getHydratedReportSettings(cloned),
      };
      setDraftSettings(hydrated);
      setSavedSettingsSnapshot(JSON.stringify(hydrated));
    }
  }, [settings, hasUnsavedChanges]);

  // Universal settings search index
  const searchIndex = useMemo(() => {
    const list: Array<{
      category: SettingsCategory;
      categoryLabel: string;
      subsectionId: string;
      subsectionLabel: string;
      description: string;
    }> = [];

    REPORT_SEARCH_SECTIONS.forEach((sec) => {
      list.push({
        category: 'report',
        categoryLabel: 'Report Settings',
        subsectionId: sec.id,
        subsectionLabel: sec.label,
        description: sec.desc,
      });
    });

    APP_SYSTEM_SUBSECTIONS.forEach((sub) => {
      list.push({
        category: 'app',
        categoryLabel: 'Laboratory & System',
        subsectionId: sub.id,
        subsectionLabel: sub.label,
        description: sub.desc,
      });
    });

    USER_SUBSECTIONS.forEach((sub) => {
      list.push({
        category: 'user',
        categoryLabel: 'Users & Access Control',
        subsectionId: sub.id,
        subsectionLabel: sub.label,
        description: sub.desc,
      });
    });

    return list;
  }, []);

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return searchIndex.filter(
      (item) =>
        item.subsectionLabel.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q)
    );
  }, [searchQuery, searchIndex]);

  // Save handler for App & System settings
  const handleSave = () => {
    setSaveStatus('saving');
    try {
      updateSettings(draftSettings);
      setSavedSettingsSnapshot(JSON.stringify(draftSettings));
      setSaveStatus('saved');
      setSaveMessage('Laboratory configuration saved successfully.');
      setTimeout(() => {
        setSaveStatus('idle');
        setSaveMessage(null);
      }, 3000);
    } catch {
      setSaveStatus('error');
      setSaveMessage('Failed to save settings. Please try again.');
    }
  };

  // Discard / Cancel handler
  const handleCancel = () => {
    if (confirm('Discard all unsaved changes and revert to the saved state?')) {
      setDraftSettings(JSON.parse(savedSettingsSnapshot));
      setSaveStatus('idle');
      setSaveMessage(null);
    }
  };

  // Navigate from search result
  const handleSelectSearchResult = (result: typeof searchIndex[0]) => {
    setActiveCategory(result.category);
    setActiveSubsection(result.subsectionId);
    setSearchQuery('');
    setIsSearchFocused(false);
  };

  return (
    <div className="max-w-[1700px] mx-auto space-y-4">
      {/* 1. TOP HEADER & CATEGORY NAVIGATION */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-teal-50 border border-teal-200 text-teal-800">
                <SettingsIcon className="w-4 h-4" />
              </div>
              <h1 className="text-base font-bold text-slate-900">Settings & Preferences</h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Customize pathology report formatting, laboratory identity, operator access, and system maintenance.
            </p>
          </div>

          {/* Universal Settings Search Control */}
          <div className="relative w-full md:w-80">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setIsSearchFocused(true)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search settings (letterhead, theme, users...)"
                className="w-full pl-8 pr-7 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Search Dropdown Results */}
            {isSearchFocused && searchResults.length > 0 && (
              <div 
                className="absolute top-full left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl z-50 max-h-72 overflow-y-auto py-1"
                onMouseDown={(e) => e.preventDefault()}
              >
                <div className="px-3 py-1.5 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Matching Settings ({searchResults.length})
                  </span>
                  <button 
                    type="button" 
                    onClick={() => setIsSearchFocused(false)}
                    className="text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                {searchResults.map((item) => (
                  <button
                    key={`${item.category}-${item.subsectionId}`}
                    type="button"
                    onClick={() => handleSelectSearchResult(item)}
                    className="w-full text-left px-3 py-2 hover:bg-teal-50 flex items-center justify-between text-xs transition-colors border-b border-slate-50 last:border-b-0 cursor-pointer"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                        <span className="truncate">{item.subsectionLabel}</span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 shrink-0">
                          {item.categoryLabel}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {item.description}
                      </div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 3 Primary Category Tabs */}
        <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-2">
          {SETTINGS_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setActiveCategory(cat.id);
                  setActiveSubsection(undefined);
                }}
                className={`flex items-start gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  isActive
                    ? 'border-teal-700 bg-teal-50/70 text-teal-950 ring-1 ring-teal-700 shadow-xs'
                    : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className={`p-2 rounded-lg shrink-0 ${
                  isActive ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-600'
                }`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className={`text-xs font-bold ${isActive ? 'text-teal-950' : 'text-slate-900'}`}>
                    {cat.label}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                    {cat.description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Top Save Ribbon for Laboratory & User Settings */}
      {activeCategory !== 'report' && (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {saveStatus === 'saved' ? (
              <div className="flex items-center gap-1.5 text-emerald-800 text-xs font-semibold">
                <Check className="w-4 h-4 text-emerald-600" />
                <span>{saveMessage || 'Settings saved successfully.'}</span>
              </div>
            ) : saveStatus === 'error' ? (
              <div className="flex items-center gap-1.5 text-rose-800 text-xs font-semibold">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                <span>{saveMessage || 'Error saving settings.'}</span>
              </div>
            ) : hasUnsavedChanges ? (
              <div className="flex items-center gap-2 text-amber-900 text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                <span>Unsaved changes in laboratory preferences. Click &quot;Save Changes&quot; to apply.</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-slate-500 text-xs">
                <ShieldCheck className="w-4 h-4 text-teal-700" />
                <span>All settings are synchronized and active.</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            {hasUnsavedChanges && (
              <button
                type="button"
                onClick={handleCancel}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 border border-slate-300 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3 text-slate-500" />
                <span>Discard</span>
              </button>
            )}

            <button
              type="button"
              disabled={!hasUnsavedChanges || saveStatus === 'saving'}
              onClick={handleSave}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all ${
                hasUnsavedChanges
                  ? 'bg-teal-700 text-white hover:bg-teal-800 cursor-pointer active:scale-95'
                  : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
              }`}
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saveStatus === 'saving' ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 3. ACTIVE CATEGORY WORKSPACE */}
      <div className="w-full">
        {activeCategory === 'report' && (
          <ReportSettingsWorkspace
            initialSection={(activeSubsection as any) || 'header-footer'}
          />
        )}

        {activeCategory === 'user' && (
          <UserSettingsView
            activeSubsection={activeSubsection}
            onSubsectionChange={setActiveSubsection}
          />
        )}

        {activeCategory === 'app' && (
          <AppSystemSettingsView
            draftSettings={draftSettings}
            updateDraft={setDraftSettings}
            activeSubsection={activeSubsection}
            onSubsectionChange={setActiveSubsection}
          />
        )}
      </div>
    </div>
  );
};
