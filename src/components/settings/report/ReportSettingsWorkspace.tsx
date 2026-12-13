/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  FileText, 
  Heading, 
  Square, 
  Type, 
  Table, 
  BookOpen, 
  Eye, 
  Printer, 
  Save, 
  RotateCcw, 
  Check, 
  AlertCircle, 
  Eye as PreviewIcon,
  ChevronRight,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  Sliders,
  ChevronDown
} from 'lucide-react';
import { LabSettings } from '../../../types';
import { useLab } from '../../../context/LabContext';
import { 
  getHydratedPageSetup, 
  getHydratedReportSettings,
  DEFAULT_DETAILED_REPORT_SETTINGS,
  DEFAULT_DETAILED_PAGE_SETUP
} from '../../../data/defaultErpSettings';
import { setUserLetterheadAsset, removeUserLetterheadAsset } from '../../../utils/storageManager';

// Section components
import { HeaderFooterSection } from './HeaderFooterSection';
import { BorderLineSection } from './BorderLineSection';
import { FontColorsSection } from './FontColorsSection';
import { TableSpacingSection } from './TableSpacingSection';
import { PageLayoutSection } from './PageLayoutSection';
import { ReportContentSection } from './ReportContentSection';
import { PdfPrintSection } from './PdfPrintSection';
import { ReportLivePreviewPanel } from './ReportLivePreviewPanel';

export type ReportSectionId = 
  | 'header-footer'
  | 'border-line'
  | 'font-colors'
  | 'table-spacing'
  | 'page-layout'
  | 'content-visibility'
  | 'pdf-print';

interface SectionDefinition {
  id: ReportSectionId;
  label: string;
  shortLabel: string;
  icon: React.ElementType;
  description: string;
}

const REPORT_SECTIONS: SectionDefinition[] = [
  {
    id: 'header-footer',
    label: '1. Header & Footer',
    shortLabel: 'Header/Footer',
    icon: Heading,
    description: 'Letterhead image upload, header text customization, multiline footer & page numbering'
  },
  {
    id: 'border-line',
    label: '2. Border & Line',
    shortLabel: 'Borders',
    icon: Square,
    description: 'Patient info box, test name underline, category underline (no box), full grid with column lines'
  },
  {
    id: 'font-colors',
    label: '3. Font & Colors',
    shortLabel: 'Fonts/Colors',
    icon: Type,
    description: 'Element-wise typography, color palettes, and abnormal result styling (arrows/high/low)'
  },
  {
    id: 'table-spacing',
    label: '4. Table & Spacing',
    shortLabel: 'Table/Spacing',
    icon: Table,
    description: 'Column width distribution (Parameter, Result, Unit, Range) & row padding density'
  },
  {
    id: 'page-layout',
    label: '5. Page Layout & Pagination',
    shortLabel: 'Layout/Pagination',
    icon: BookOpen,
    description: 'Paper format (A4/A5), margins in mm, and smart multi-page pagination controls'
  },
  {
    id: 'content-visibility',
    label: '6. Report Content & Visibility',
    shortLabel: 'Visibility',
    icon: Eye,
    description: 'Demographics checkboxes, column toggles, end of report styles, and parameter catalog'
  },
  {
    id: 'pdf-print',
    label: '7. PDF, Print & Export',
    shortLabel: 'PDF & Print',
    icon: Printer,
    description: 'Interactive PDF generation, direct browser printing, filename patterns, and export options'
  },
];

interface ReportSettingsWorkspaceProps {
  initialSection?: ReportSectionId;
}

export const ReportSettingsWorkspace: React.FC<ReportSettingsWorkspaceProps> = ({
  initialSection = 'header-footer',
}) => {
  const {
    settings,
    updateSettings,
    currentUser,
    letterheadGenerationTicket,
    refreshLetterheadGenerationTicket,
  } = useLab();
  const [activeSection, setActiveSection] = useState<ReportSectionId>(initialSection);
  const [mobileView, setMobileView] = useState<'settings' | 'preview'>('settings');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // Draft state initialized with full hydration guarantees
  const [draftSettings, setDraftSettings] = useState<LabSettings>(() => {
    const cloned = JSON.parse(JSON.stringify(settings));
    return {
      ...cloned,
      detailedPageSetup: getHydratedPageSetup(cloned),
      detailedReportSettings: getHydratedReportSettings(cloned),
    };
  });

  // Track initial snapshot for detecting unsaved changes
  const [initialSnapshot, setInitialSnapshot] = useState<string>(() => {
    const cloned = JSON.parse(JSON.stringify(settings));
    const hydrated = {
      ...cloned,
      detailedPageSetup: getHydratedPageSetup(cloned),
      detailedReportSettings: getHydratedReportSettings(cloned),
    };
    return JSON.stringify(hydrated);
  });

  // Sync draft if external settings change
  useEffect(() => {
    const cloned = JSON.parse(JSON.stringify(settings));
    const hydrated = {
      ...cloned,
      detailedPageSetup: getHydratedPageSetup(cloned),
      detailedReportSettings: getHydratedReportSettings(cloned),
    };
    const snap = JSON.stringify(hydrated);
    setDraftSettings(hydrated);
    setInitialSnapshot(snap);
  }, [settings]);

  // Check if draft has unsaved changes
  const hasUnsavedChanges = useMemo(() => {
    return JSON.stringify(draftSettings) !== initialSnapshot;
  }, [draftSettings, initialSnapshot]);

  // Master update draft helper
  const updateDraft = (updater: (prev: LabSettings) => LabSettings) => {
    setDraftSettings(prev => updater(prev));
  };

  // Save Settings handler
  const handleSaveSettings = async () => {
    setSaveStatus('saving');
    setSaveMessage(null);

    try {
      // Clean and ensure deep hydration
      const cleaned = {
        ...draftSettings,
        detailedPageSetup: getHydratedPageSetup(draftSettings),
        detailedReportSettings: getHydratedReportSettings(draftSettings),
      };

      // Save or clear letterhead in Express-user-scoped IndexedDB
      const letterhead = cleaned.letterheadUrl || cleaned.detailedReportSettings?.header?.letterheadUrl;
      if (currentUser?.id) {
        if (
          letterhead &&
          letterhead.length > 50 &&
          letterhead !== '__INDEXED_DB__' &&
          letterhead !== '__SAVED_IN_SETTINGS__'
        ) {
          await setUserLetterheadAsset(currentUser.id, letterhead, letterheadGenerationTicket);
        } else if (!letterhead) {
          const removed = await removeUserLetterheadAsset(currentUser.id, letterheadGenerationTicket);
          if (removed) refreshLetterheadGenerationTicket(currentUser.id);
        }
      }

      // Save via LabContext (persists to localStorage + backend sync)
      await updateSettings(cleaned);

      // Invalidate server cache and notify public API if present
      const snap = JSON.stringify(cleaned);
      setInitialSnapshot(snap);
      setSaveStatus('saved');
      setSaveMessage('Report settings saved successfully! All previews and PDFs updated.');

      setTimeout(() => {
        setSaveStatus('idle');
        setSaveMessage(null);
      }, 3500);
    } catch (err: any) {
      console.error('Failed to save report settings:', err);
      setSaveStatus('error');
      setSaveMessage(err?.message || 'Failed to save settings. Please try again.');
    }
  };

  // Reset Section handler
  const handleResetSection = () => {
    const defaultReport = JSON.parse(JSON.stringify(DEFAULT_DETAILED_REPORT_SETTINGS));
    const defaultPage = JSON.parse(JSON.stringify(DEFAULT_DETAILED_PAGE_SETUP));

    updateDraft(prev => {
      switch (activeSection) {
        case 'header-footer':
          return {
            ...prev,
            detailedReportSettings: {
              ...prev.detailedReportSettings!,
              header: defaultReport.header,
              footer: defaultReport.footer,
              signatures: defaultReport.signatures,
            }
          };
        case 'border-line':
          return {
            ...prev,
            detailedPageSetup: {
              ...prev.detailedPageSetup!,
              tableBorder: defaultPage.tableBorder,
            }
          };
        case 'font-colors':
          return {
            ...prev,
            detailedPageSetup: {
              ...prev.detailedPageSetup!,
              fonts: defaultPage.fonts,
              colors: defaultPage.colors,
            },
            detailedReportSettings: {
              ...prev.detailedReportSettings!,
              abnormalCritical: defaultReport.abnormalCritical,
            }
          };
        case 'table-spacing':
          return {
            ...prev,
            detailedReportSettings: {
              ...prev.detailedReportSettings!,
              testColumns: defaultReport.testColumns,
            },
            pageSetup: {
              ...prev.pageSetup,
              rowSpacing: 'comfortable',
              fontSizeScale: 'standard',
            }
          };
        case 'page-layout':
          return {
            ...prev,
            detailedPageSetup: {
              ...prev.detailedPageSetup!,
              paper: defaultPage.paper,
              margins: defaultPage.margins,
              pageBreak: defaultPage.pageBreak,
            }
          };
        case 'content-visibility':
          return {
            ...prev,
            detailedReportSettings: {
              ...prev.detailedReportSettings!,
              patientFields: defaultReport.patientFields,
            }
          };
        case 'pdf-print':
          return {
            ...prev,
            detailedPageSetup: {
              ...prev.detailedPageSetup!,
              pdf: defaultPage.pdf,
              print: defaultPage.print,
            }
          };
        default:
          return prev;
      }
    });
  };

  // Reset All Settings handler
  // Render current active section
  const renderActiveSectionContent = () => {
    switch (activeSection) {
      case 'header-footer':
        return <HeaderFooterSection draftSettings={draftSettings} updateDraft={updateDraft} />;
      case 'border-line':
        return <BorderLineSection draftSettings={draftSettings} updateDraft={updateDraft} />;
      case 'font-colors':
        return <FontColorsSection draftSettings={draftSettings} updateDraft={updateDraft} />;
      case 'table-spacing':
        return <TableSpacingSection draftSettings={draftSettings} updateDraft={updateDraft} />;
      case 'page-layout':
        return <PageLayoutSection draftSettings={draftSettings} updateDraft={updateDraft} />;
      case 'content-visibility':
        return <ReportContentSection draftSettings={draftSettings} updateDraft={updateDraft} />;
      case 'pdf-print':
        return <PdfPrintSection draftSettings={draftSettings} updateDraft={updateDraft} />;
      default:
        return <HeaderFooterSection draftSettings={draftSettings} updateDraft={updateDraft} />;
    }
  };

  return (
    <div className="space-y-3 max-w-[1920px] mx-auto pb-8">
      {/* 1. COMPACT TOP HEADER & ACTION BAR */}
      <div className="bg-white px-4 py-3 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-teal-50 text-teal-800 border border-teal-200">
            {React.createElement(REPORT_SECTIONS.find(s => s.id === activeSection)?.icon || FileText, { className: 'w-4 h-4' })}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 leading-tight">
                {REPORT_SECTIONS.find(s => s.id === activeSection)?.label}
              </h2>
              {hasUnsavedChanges && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-300 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                  Unsaved Changes
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 hidden sm:block mt-0.5">
              {REPORT_SECTIONS.find(s => s.id === activeSection)?.description}
            </p>
          </div>
        </div>

        {/* Section Dropdown & Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Report Section Dropdown */}
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1">
            <label htmlFor="report-section-select" className="text-xs font-bold text-slate-600 flex items-center gap-1.5 whitespace-nowrap">
              <span>Section:</span>
            </label>
            <div className="relative">
              <select
                id="report-section-select"
                value={activeSection}
                onChange={(e) => setActiveSection(e.target.value as ReportSectionId)}
                className="appearance-none bg-white hover:bg-slate-50 border border-slate-200 text-slate-900 text-xs font-bold rounded-md pl-2.5 pr-7 py-1 focus:outline-none focus:ring-2 focus:ring-teal-700 cursor-pointer shadow-2xs min-w-[190px] sm:min-w-[220px]"
              >
                {REPORT_SECTIONS.map((sec) => (
                  <option key={sec.id} value={sec.id} className="text-slate-900 font-semibold py-1">
                    {sec.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* View Switcher on smaller screens (< xl) */}
          <div className="xl:hidden flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs">
            <button
              type="button"
              onClick={() => setMobileView('settings')}
              className={`px-2.5 py-1 font-semibold rounded-md transition-all ${
                mobileView === 'settings'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Settings
            </button>
            <button
              type="button"
              onClick={() => setMobileView('preview')}
              className={`px-2.5 py-1 font-semibold rounded-md transition-all flex items-center gap-1 ${
                mobileView === 'preview'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <PreviewIcon className="w-3.5 h-3.5 text-teal-700" />
              Preview
            </button>
          </div>

          {/* Reset Current Section */}
          <button
            type="button"
            onClick={handleResetSection}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold border border-slate-300 transition-colors cursor-pointer"
            title="Reset current section to defaults"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden sm:inline">Reset Section</span>
          </button>

          {/* Save Settings Button */}
          <button
            type="button"
            onClick={handleSaveSettings}
            disabled={saveStatus === 'saving' || !hasUnsavedChanges}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold shadow-xs transition-all ${
              !hasUnsavedChanges
                ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                : 'bg-teal-700 hover:bg-teal-800 text-white shadow-teal-800/20 active:scale-[0.98] cursor-pointer'
            }`}
          >
            {saveStatus === 'saving' ? (
              <>
                <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                Saving...
              </>
            ) : saveStatus === 'saved' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-300" />
                Saved!
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                Save Report Settings
              </>
            )}
          </button>
        </div>
      </div>

      {/* Save Notification Toast */}
      {saveMessage && (
        <div className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-between border shadow-xs transition-all ${
          saveStatus === 'saved'
            ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
            : 'bg-rose-50 text-rose-900 border-rose-300'
        }`}>
          <div className="flex items-center gap-2">
            {saveStatus === 'saved' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            )}
            <span>{saveMessage}</span>
          </div>
          <button
            onClick={() => setSaveMessage(null)}
            className="text-xs text-slate-400 hover:text-slate-600 ml-3"
          >
            ✕
          </button>
        </div>
      )}

      {/* 2. MAIN WORKSPACE (SIDE-BY-SIDE ON XL, SINGLE LIVE PREVIEW EVERYWHERE) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT COLUMN: ACTIVE CONTROLS FULL WIDTH (7 cols on xl) */}
        <div className={`xl:col-span-7 flex flex-col gap-3 min-w-0 w-full ${
          mobileView === 'preview' ? 'hidden xl:flex' : 'flex'
        }`}>
          {/* ACTIVE SECTION FORM CONTAINER (Full width without sidebar constraint) */}
          <div className="w-full space-y-3">
            {/* Active section breadcrumb */}
            <div className="px-1 flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold text-slate-800 flex items-center gap-2">
                <span>{REPORT_SECTIONS.find(s => s.id === activeSection)?.label}</span>
                <span className="text-slate-300">|</span>
                <span className="text-[11px] text-slate-500 font-normal">
                  {REPORT_SECTIONS.find(s => s.id === activeSection)?.description}
                </span>
              </span>
              <span className="text-[11px] text-teal-700 font-medium hidden sm:inline flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-teal-600 animate-pulse"></span>
                100% Live Preview Synced
              </span>
            </div>

            {/* Active section form */}
            <div className="min-w-0">
              {renderActiveSectionContent()}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: SINGLE LIVE PREVIEW PANEL (5 cols on xl) */}
        <div className={`xl:col-span-5 sticky top-3 h-[calc(100vh-130px)] min-h-[600px] ${
          mobileView === 'preview' ? 'block' : 'hidden xl:block'
        }`}>
          <ReportLivePreviewPanel draftSettings={draftSettings} />
        </div>
      </div>
    </div>
  );
};
