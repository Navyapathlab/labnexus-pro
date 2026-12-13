/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Eye, 
  CheckSquare, 
  Square, 
  Search, 
  ListFilter, 
  HelpCircle,
  FileText,
  Sliders,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Sparkles,
  Info
} from 'lucide-react';
import { LabSettings, PatientFieldItem, TestColumnItem, LabTest } from '../../../types';
import { useLab } from '../../../context/LabContext';

interface ReportContentSectionProps {
  draftSettings: LabSettings;
  updateDraft: (updater: (prev: LabSettings) => LabSettings) => void;
}

export const ReportContentSection: React.FC<ReportContentSectionProps> = ({
  draftSettings,
  updateDraft,
}) => {
  const { tests: globalTests, updateTest } = useLab();
  const [testSearch, setTestSearch] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('ALL');
  const [expandedTestId, setExpandedTestId] = useState<string | null>(null);

  const detailedReport = draftSettings.detailedReportSettings!;
  const patientFields = detailedReport.patientFields || [];
  const testColumns = detailedReport.testColumns || [];
  const detailedPage = draftSettings.detailedPageSetup!;
  const pageSetup = (draftSettings.pageSetup || {}) as any;

  // Toggle patient field visibility
  const togglePatientField = (id: string) => {
    updateDraft(prev => {
      const curFields = prev.detailedReportSettings?.patientFields || [];
      const updated = curFields.map(f => f.id === id ? { ...f, show: !f.show } : f);
      
      // Also sync with prev.patientFields legacy if present
      const legacy = { ...(prev.patientFields || {}) } as any;
      legacy[id] = !legacy[id];

      return {
        ...prev,
        patientFields: legacy,
        detailedReportSettings: {
          ...prev.detailedReportSettings!,
          patientFields: updated,
        }
      };
    });
  };

  // Toggle test column visibility
  const toggleTestColumn = (id: string) => {
    updateDraft(prev => {
      const curCols = prev.detailedReportSettings?.testColumns || [];
      const updated = curCols.map(c => c.id === id ? { ...c, show: !c.show } : c);

      // Also sync with prev.columns
      const legacyCols = { ...(prev.columns || {}) } as any;
      if (legacyCols[id]) {
        legacyCols[id] = { ...legacyCols[id], show: !legacyCols[id].show };
      }

      return {
        ...prev,
        columns: legacyCols,
        detailedReportSettings: {
          ...prev.detailedReportSettings!,
          testColumns: updated,
        }
      };
    });
  };

  // Batch toggle all patient fields
  const handleSelectAllPatientFields = (enable: boolean) => {
    updateDraft(prev => {
      const curFields = prev.detailedReportSettings?.patientFields || [];
      const updated = curFields.map(f => ({ ...f, show: enable }));
      return {
        ...prev,
        detailedReportSettings: {
          ...prev.detailedReportSettings!,
          patientFields: updated,
        }
      };
    });
  };

  // Test catalog search & filter
  const allTests: LabTest[] = (draftSettings as any).tests && (draftSettings as any).tests.length > 0 
    ? (draftSettings as any).tests 
    : globalTests;
  const categories: string[] = Array.from(new Set(allTests.map((t: LabTest) => t.category || 'General'))).sort();

  const filteredTests = allTests.filter((t: LabTest) => {
    const matchesSearch = t.testName.toLowerCase().includes(testSearch.toLowerCase()) ||
      t.category.toLowerCase().includes(testSearch.toLowerCase());
    const matchesCategory = selectedCategoryFilter === 'ALL' || t.category === selectedCategoryFilter;
    return matchesSearch && matchesCategory;
  });

  // Toggle individual parameter visibility in a test
  const handleToggleParamActive = (testId: string, paramId: string) => {
    const targetTest = allTests.find((t: LabTest) => t.id === testId);
    if (!targetTest) return;

    const updatedParams = targetTest.parameters.map((p: any) => 
      p.id === paramId ? { ...p, active: !p.active } : p
    );
    const updatedTest = { ...targetTest, parameters: updatedParams };

    // Update both draft and lab context so it's instantly reflected
    updateTest(testId, updatedTest);
    updateDraft(prev => {
      const tests = ((prev as any).tests || []).map((t: LabTest) => t.id === testId ? updatedTest : t);
      return {
        ...prev,
        tests,
      } as any;
    });
  };

  return (
    <div className="space-y-6">
      {/* SECTION HEADER */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <Eye className="w-5 h-5 text-teal-600" />
            Report Content & Field Visibility
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Choose exactly which patient demographics, test columns, indicators, and catalog parameters appear in the final printed report.
          </p>
        </div>
      </div>

      {/* 1. PATIENT INFORMATION BOX VISIBILITY */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h4 className="text-sm font-bold text-slate-800">Patient Demographics & Header Fields</h4>
            <p className="text-xs text-slate-500">Enable or disable individual information rows in the patient box.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleSelectAllPatientFields(true)}
              className="text-xs px-2.5 py-1 text-teal-700 bg-teal-50 hover:bg-teal-100 rounded border border-teal-200 font-medium transition-colors"
            >
              Select All
            </button>
            <button
              onClick={() => handleSelectAllPatientFields(false)}
              className="text-xs px-2.5 py-1 text-slate-600 bg-slate-50 hover:bg-slate-100 rounded border border-slate-200 font-medium transition-colors"
            >
              Deselect All
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {patientFields.map(field => (
            <label
              key={field.id}
              onClick={() => togglePatientField(field.id)}
              className={`flex items-center gap-3 p-3 rounded-lg border text-xs cursor-pointer select-none transition-all ${
                field.show
                  ? 'border-teal-500 bg-teal-50/40 text-teal-950 font-medium'
                  : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
              }`}
            >
              <div className="flex-shrink-0">
                {field.show ? (
                  <CheckSquare className="w-4 h-4 text-teal-600" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400" />
                )}
              </div>
              <span className="flex-1">{field.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* 2. TABLE COLUMNS & TEST METADATA */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div>
          <h4 className="text-sm font-bold text-slate-800">Test Table Columns & Indicators</h4>
          <p className="text-xs text-slate-500">Control table columns and abnormal flags shown in investigation tables.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          {testColumns.map(col => (
            <label
              key={col.id}
              onClick={() => toggleTestColumn(col.id)}
              className={`flex items-center gap-2.5 p-3 rounded-lg border text-xs cursor-pointer select-none transition-all ${
                col.show
                  ? 'border-teal-500 bg-teal-50/40 text-teal-950 font-medium'
                  : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
              }`}
            >
              <div className="flex-shrink-0">
                {col.show ? (
                  <CheckSquare className="w-4 h-4 text-teal-600" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400" />
                )}
              </div>
              <span className="truncate">{col.label}</span>
            </label>
          ))}
        </div>

        {/* Supplementary Display Toggles */}
        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200">
            <div>
              <div className="text-xs font-semibold text-slate-700">Abnormal Arrows (↑/↓)</div>
              <div className="text-[10px] text-slate-500">Show arrows beside high/low results</div>
            </div>
            <input
              type="checkbox"
              checked={draftSettings.showResultArrow !== false}
              onChange={(e) => updateDraft(prev => ({ ...prev, showResultArrow: e.target.checked }))}
              className="rounded text-teal-600 focus:ring-teal-500 h-4 w-4"
            />
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200">
            <div>
              <div className="text-xs font-semibold text-slate-700">Flag Column Title</div>
              <div className="text-[10px] text-slate-500">Show or hide header "Flag"</div>
            </div>
            <input
              type="checkbox"
              checked={draftSettings.hideFlagTitle === false}
              onChange={(e) => updateDraft(prev => ({ ...prev, hideFlagTitle: !e.target.checked }))}
              className="rounded text-teal-600 focus:ring-teal-500 h-4 w-4"
            />
          </div>

          <label className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer select-none">
            <div>
              <div className="text-xs font-semibold text-slate-700">Report QR Code</div>
              <div className="text-[10px] text-slate-500">Direct PDF download QR on report</div>
            </div>
            <input
              type="checkbox"
              checked={
                draftSettings.pageSetup?.showQrCode !== false &&
                detailedPage.patientBox?.showQrCode !== false
              }
              onChange={(e) => {
                const enabled = e.target.checked;
                updateDraft(prev => ({
                  ...prev,
                  pageSetup: {
                    ...prev.pageSetup,
                    showQrCode: enabled,
                  },
                  detailedPageSetup: {
                    ...prev.detailedPageSetup!,
                    patientBox: {
                      ...(prev.detailedPageSetup?.patientBox || { heightMm: 30, widthPercent: 100 }),
                      showQrCode: enabled,
                    },
                  },
                }));
              }}
              className="rounded text-teal-600 focus:ring-teal-500 h-4 w-4 cursor-pointer"
            />
          </label>
        </div>
      </div>

      {/* 3. END OF REPORT & EMPTY PLACEHOLDER */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div>
          <h4 className="text-sm font-bold text-slate-800">End of Report & Empty Values</h4>
          <p className="text-xs text-slate-500">Configure report concluding text, divider line, and placeholder for unentered parameters.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* End of Report Settings */}
          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">Show "End of Report" Banner</span>
              <input
                type="checkbox"
                checked={pageSetup.showEndOfReport !== false}
                onChange={(e) => updateDraft(prev => ({
                  ...prev,
                  pageSetup: {
                    ...prev.pageSetup,
                    showEndOfReport: e.target.checked,
                  }
                }))}
                className="rounded text-teal-600 focus:ring-teal-500 h-4 w-4"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Concluding Text</label>
              <input
                type="text"
                value={pageSetup.endOfReportText || '*** END OF REPORT ***'}
                onChange={(e) => updateDraft(prev => ({
                  ...prev,
                  pageSetup: {
                    ...prev.pageSetup,
                    endOfReportText: e.target.value,
                  }
                }))}
                className="w-full text-xs px-2.5 py-1.5 border border-slate-300 rounded bg-white font-mono focus:ring-teal-500 focus:border-teal-500"
                placeholder="*** END OF REPORT ***"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">Text Alignment</label>
                <select
                  value={pageSetup.endOfReportAlign || 'center'}
                  onChange={(e) => updateDraft(prev => ({
                    ...prev,
                    pageSetup: {
                      ...prev.pageSetup,
                      endOfReportAlign: e.target.value as any,
                    }
                  }))}
                  className="w-full text-xs px-2 py-1.5 border border-slate-300 rounded bg-white"
                >
                  <option value="center">Center</option>
                  <option value="left">Left</option>
                  <option value="right">Right</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">Divider Line</label>
                <select
                  value={detailedPage.tableBorder?.endOfReportLine?.style || 'solid'}
                  onChange={(e) => updateDraft(prev => ({
                    ...prev,
                    detailedPageSetup: {
                      ...prev.detailedPageSetup!,
                      tableBorder: {
                        ...prev.detailedPageSetup!.tableBorder,
                        endOfReportLine: {
                          ...(prev.detailedPageSetup!.tableBorder?.endOfReportLine || {}),
                          style: e.target.value as any,
                          enabled: e.target.value !== 'none',
                        }
                      }
                    }
                  }))}
                  className="w-full text-xs px-2 py-1.5 border border-slate-300 rounded bg-white"
                >
                  <option value="solid">Solid Line</option>
                  <option value="dashed">Dashed Line</option>
                  <option value="dotted">Dotted Line</option>
                  <option value="none">No Divider Line</option>
                </select>
              </div>
            </div>
          </div>

          {/* Empty Values Placeholder */}
          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 space-y-3">
            <span className="text-xs font-bold text-slate-700">Empty / Blank Result Representation</span>
            <p className="text-[11px] text-slate-500">
              When a parameter result has not been recorded by the technician, how should it render in the table?
            </p>

            <div className="space-y-2 pt-1">
              {[
                { label: 'Standard Dash ("---")', value: '---' },
                { label: 'Not Tested Notice ("Not Tested")', value: 'Not Tested' },
                { label: 'Empty Blank Space (leave blank)', value: '' },
              ].map(opt => (
                <label
                  key={opt.value}
                  className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer p-2 rounded hover:bg-white border border-transparent hover:border-slate-200 transition-colors"
                >
                  <input
                    type="radio"
                    name="blankValuePlaceholder"
                    value={opt.value}
                    checked={((draftSettings as any).blankValuePlaceholder ?? '---') === opt.value}
                    onChange={() => updateDraft(prev => ({ ...prev, blankValuePlaceholder: opt.value } as any))}
                    className="text-teal-600 focus:ring-teal-500"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 4. INDIVIDUAL CATALOG PARAMETER VISIBILITY */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100">
          <div>
            <h4 className="text-sm font-bold text-slate-800">Test Catalog Parameter Visibility</h4>
            <p className="text-xs text-slate-500">
              Disable optional parameters across your 215 lab tests without deleting formulas or reference ranges.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs bg-teal-50 text-teal-700 px-2.5 py-1 rounded-full font-semibold border border-teal-200">
              {allTests.length} Tests in Master
            </span>
          </div>
        </div>

        {/* Filter controls */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search tests by name (e.g. CBC, Liver, Sugar)..."
              value={testSearch}
              onChange={(e) => setTestSearch(e.target.value)}
              className="w-full text-xs pl-9 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div className="flex items-center gap-2">
            <ListFilter className="w-4 h-4 text-slate-400" />
            <select
              value={selectedCategoryFilter}
              onChange={(e) => setSelectedCategoryFilter(e.target.value)}
              className="text-xs px-2.5 py-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="ALL">All Categories ({categories.length})</option>
              {categories.map((cat: string) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Tests List Accordion */}
        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          {filteredTests.slice(0, 30).map((test: LabTest) => {
            const isExpanded = expandedTestId === test.id;
            const activeParamCount = (test.parameters || []).filter((p: any) => p.active !== false).length;
            const totalParamCount = (test.parameters || []).length;

            return (
              <div 
                key={test.id} 
                className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50/30"
              >
                <div 
                  onClick={() => setExpandedTestId(isExpanded ? null : test.id)}
                  className="flex items-center justify-between p-3 bg-white hover:bg-slate-50 cursor-pointer select-none transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-slate-800">{test.testName}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                      {test.category}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-500 font-mono">
                      {activeParamCount}/{totalParamCount} parameters active
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div className="p-3 bg-slate-50 border-t border-slate-200 space-y-2">
                    <div className="text-[11px] text-slate-500 flex items-center gap-1.5 pb-1">
                      <Info className="w-3.5 h-3.5 text-teal-600" />
                      Unchecked parameters will be suppressed from the printed report while preserving their auto-calculations:
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-1">
                      {(test.parameters || []).map((p: any) => {
                        const isActive = p.active !== false;
                        return (
                          <label
                            key={p.id}
                            onClick={() => handleToggleParamActive(test.id, p.id)}
                            className={`flex items-center justify-between p-2 rounded border text-xs cursor-pointer select-none transition-all ${
                              isActive
                                ? 'bg-white border-slate-300 text-slate-800'
                                : 'bg-slate-100/60 border-slate-200 text-slate-400 line-through'
                            }`}
                          >
                            <span className="truncate pr-2">{p.parameterName}</span>
                            <input
                              type="checkbox"
                              checked={isActive}
                              onChange={() => {}}
                              className="rounded text-teal-600 focus:ring-teal-500 h-3.5 w-3.5"
                            />
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {filteredTests.length === 0 && (
            <div className="text-center py-8 text-xs text-slate-400">
              No matching tests found for "{testSearch}".
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
