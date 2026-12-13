/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  Table, 
  Sliders, 
  RotateCcw, 
  AlignLeft, 
  AlignCenter, 
  AlignRight,
  Maximize2,
  Minimize2,
  LayoutGrid
} from 'lucide-react';
import { LabSettings, ColumnConfig } from '../../../types';

interface TableSpacingSectionProps {
  draftSettings: LabSettings;
  updateDraft: (updater: (prev: LabSettings) => LabSettings) => void;
}

export const TableSpacingSection: React.FC<TableSpacingSectionProps> = ({
  draftSettings,
  updateDraft,
}) => {
  const columns: ColumnConfig = draftSettings.columns || {
    parameter: { show: true, width: 35, align: 'left' },
    result: { show: true, width: 22, align: 'left' },
    unit: { show: true, width: 15, align: 'left' },
    referenceRange: { show: true, width: 28, align: 'left' },
    flag: { show: false, width: 0, align: 'center' },
  };

  const pageSetup = draftSettings.pageSetup;
  const detailed = draftSettings.detailedPageSetup!;

  // Reset column widths to optimal clinical defaults
  const handleResetColumnWidths = () => {
    updateDraft((prev) => ({
      ...prev,
      columns: {
        parameter: { ...prev.columns.parameter, width: 35, align: 'left' },
        result: { ...prev.columns.result, width: 22, align: 'left' },
        unit: { ...prev.columns.unit, width: 15, align: 'left' },
        referenceRange: { ...prev.columns.referenceRange, width: 28, align: 'left' },
        flag: { ...prev.columns.flag, width: 0, align: 'center' },
      }
    }));
  };

  // Quick Spacing Mode Presets
  const handleApplySpacingPreset = (mode: 'compact' | 'standard' | 'spacious') => {
    let bodyFont = 11;
    let headerFont = 11;
    let resultFont = 11;
    let headerGap = 8;
    let rowBorderGap = 2;

    if (mode === 'compact') {
      bodyFont = 9.5;
      headerFont = 10;
      resultFont = 10;
      headerGap = 4;
      rowBorderGap = 1;
    } else if (mode === 'standard') {
      bodyFont = 11;
      headerFont = 11;
      resultFont = 11;
      headerGap = 8;
      rowBorderGap = 2;
    } else if (mode === 'spacious') {
      bodyFont = 12;
      headerFont = 12;
      resultFont = 12;
      headerGap = 12;
      rowBorderGap = 4;
    }

    updateDraft((prev) => ({
      ...prev,
      pageSetup: {
        ...prev.pageSetup,
        tableBodyFontSize: bodyFont,
        tableHeaderFontSize: headerFont,
        resultFontSize: resultFont,
        headerToInfoGap: headerGap,
      },
      detailedPageSetup: {
        ...prev.detailedPageSetup!,
        tableBorder: {
          ...prev.detailedPageSetup!.tableBorder,
          parameterWise: { ...prev.detailedPageSetup!.tableBorder.parameterWise, gapAbove: rowBorderGap, gapBelow: rowBorderGap }
        }
      }
    }));
  };

  return (
    <div className="space-y-6">
      {/* ============================================================== */}
      {/* 2. TABLE COLUMN WIDTHS & ALIGNMENT                             */}
      {/* ============================================================== */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-teal-600 text-white">
              <Table className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Table Columns (Width % & Alignment)</h2>
              <p className="text-xs text-slate-500">Fine-tune individual column widths and alignments (Total: 100%)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetColumnWidths}
            className="px-2.5 py-1 text-xs font-semibold rounded bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 shadow-2xs flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3 text-slate-500" />
            <span>Reset Widths</span>
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Col 1: Parameter */}
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
              <span className="text-xs font-bold text-slate-800 block">1. Investigation / Parameter</span>
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-500">Width:</span>
                <div className="flex items-center gap-1">
                  <input 
                    type="number"
                    min={10}
                    max={80}
                    value={columns.parameter?.width ?? 35}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateDraft((prev) => ({
                        ...prev,
                        columns: {
                          ...prev.columns,
                          parameter: { ...prev.columns.parameter, width: val }
                        }
                      }));
                    }}
                    className="w-16 text-xs bg-white border border-slate-300 rounded px-2 py-1 font-mono text-slate-800"
                  />
                  <span className="text-xs font-semibold text-slate-500">%</span>
                </div>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-500">Align:</span>
                <select
                  value={columns.parameter?.align || 'left'}
                  onChange={(e) => {
                    const val = e.target.value as any;
                    updateDraft((prev) => ({
                      ...prev,
                      columns: { ...prev.columns, parameter: { ...prev.columns.parameter, align: val } }
                    }));
                  }}
                  className="text-xs bg-white border border-slate-300 rounded px-2 py-0.5"
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                </select>
              </div>
            </div>

            {/* Col 2: Result */}
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
              <span className="text-xs font-bold text-slate-800 block">2. Observed Result</span>
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-500">Width:</span>
                <div className="flex items-center gap-1">
                  <input 
                    type="number"
                    min={10}
                    max={60}
                    value={columns.result?.width ?? 22}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateDraft((prev) => ({
                        ...prev,
                        columns: {
                          ...prev.columns,
                          result: { ...prev.columns.result, width: val }
                        }
                      }));
                    }}
                    className="w-16 text-xs bg-white border border-slate-300 rounded px-2 py-1 font-mono text-slate-800"
                  />
                  <span className="text-xs font-semibold text-slate-500">%</span>
                </div>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-500">Align:</span>
                <select
                  value={columns.result?.align || 'left'}
                  onChange={(e) => {
                    const val = e.target.value as any;
                    updateDraft((prev) => ({
                      ...prev,
                      columns: { ...prev.columns, result: { ...prev.columns.result, align: val } }
                    }));
                  }}
                  className="text-xs bg-white border border-slate-300 rounded px-2 py-0.5"
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </div>
            </div>

            {/* Col 3: Unit */}
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
              <span className="text-xs font-bold text-slate-800 block">3. Measurement Unit</span>
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-500">Width:</span>
                <div className="flex items-center gap-1">
                  <input 
                    type="number"
                    min={5}
                    max={40}
                    value={columns.unit?.width ?? 15}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateDraft((prev) => ({
                        ...prev,
                        columns: {
                          ...prev.columns,
                          unit: { ...prev.columns.unit, width: val }
                        }
                      }));
                    }}
                    className="w-16 text-xs bg-white border border-slate-300 rounded px-2 py-1 font-mono text-slate-800"
                  />
                  <span className="text-xs font-semibold text-slate-500">%</span>
                </div>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-500">Align:</span>
                <select
                  value={columns.unit?.align || 'left'}
                  onChange={(e) => {
                    const val = e.target.value as any;
                    updateDraft((prev) => ({
                      ...prev,
                      columns: { ...prev.columns, unit: { ...prev.columns.unit, align: val } }
                    }));
                  }}
                  className="text-xs bg-white border border-slate-300 rounded px-2 py-0.5"
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </div>
            </div>

            {/* Col 4: Biological Reference Interval */}
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
              <span className="text-xs font-bold text-slate-800 block">4. Ref. Interval Range</span>
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-500">Width:</span>
                <div className="flex items-center gap-1">
                  <input 
                    type="number"
                    min={10}
                    max={60}
                    value={columns.referenceRange?.width ?? 28}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateDraft((prev) => ({
                        ...prev,
                        columns: {
                          ...prev.columns,
                          referenceRange: { ...prev.columns.referenceRange, width: val }
                        }
                      }));
                    }}
                    className="w-16 text-xs bg-white border border-slate-300 rounded px-2 py-1 font-mono text-slate-800"
                  />
                  <span className="text-xs font-semibold text-slate-500">%</span>
                </div>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-500">Align:</span>
                <select
                  value={columns.referenceRange?.align || 'left'}
                  onChange={(e) => {
                    const val = e.target.value as any;
                    updateDraft((prev) => ({
                      ...prev,
                      columns: { ...prev.columns, referenceRange: { ...prev.columns.referenceRange, align: val } }
                    }));
                  }}
                  className="text-xs bg-white border border-slate-300 rounded px-2 py-0.5"
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 3. TEST TABLE HEADER SETTINGS & COLUMN TITLES                  */}
      {/* ============================================================== */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-teal-600 text-white">
              <Table className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Investigation Table Header Settings</h2>
              <p className="text-xs text-slate-500">Customize column title labels, header background tint, font styling & borders</p>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* Custom Column Titles */}
          <div>
            <label className="text-xs font-bold text-slate-800 uppercase tracking-wider block mb-2">
              Custom Column Title Labels
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">Column 1 (Test / Investigation)</label>
                <input 
                  type="text"
                  value={detailed.tableBorder?.tableHeaderConfig?.labels?.parameter ?? 'Investigation'}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateDraft((prev) => ({
                      ...prev,
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        tableBorder: {
                          ...prev.detailedPageSetup!.tableBorder,
                          tableHeaderConfig: {
                            ...prev.detailedPageSetup!.tableBorder.tableHeaderConfig!,
                            labels: {
                              ...prev.detailedPageSetup!.tableBorder.tableHeaderConfig?.labels,
                              parameter: val,
                            }
                          }
                        }
                      }
                    }));
                  }}
                  className="w-full text-xs bg-white border border-slate-300 rounded-lg p-2 text-slate-800 focus:ring-1 focus:ring-teal-500 focus:border-teal-500"
                  placeholder="Investigation / Parameter"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">Column 2 (Observed Result)</label>
                <input 
                  type="text"
                  value={detailed.tableBorder?.tableHeaderConfig?.labels?.result ?? 'Result'}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateDraft((prev) => ({
                      ...prev,
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        tableBorder: {
                          ...prev.detailedPageSetup!.tableBorder,
                          tableHeaderConfig: {
                            ...prev.detailedPageSetup!.tableBorder.tableHeaderConfig!,
                            labels: {
                              ...prev.detailedPageSetup!.tableBorder.tableHeaderConfig?.labels,
                              result: val,
                            }
                          }
                        }
                      }
                    }));
                  }}
                  className="w-full text-xs bg-white border border-slate-300 rounded-lg p-2 text-slate-800 focus:ring-1 focus:ring-teal-500 focus:border-teal-500"
                  placeholder="Observed Result"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">Column 3 (Measurement Unit)</label>
                <input 
                  type="text"
                  value={detailed.tableBorder?.tableHeaderConfig?.labels?.unit ?? 'Unit'}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateDraft((prev) => ({
                      ...prev,
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        tableBorder: {
                          ...prev.detailedPageSetup!.tableBorder,
                          tableHeaderConfig: {
                            ...prev.detailedPageSetup!.tableBorder.tableHeaderConfig!,
                            labels: {
                              ...prev.detailedPageSetup!.tableBorder.tableHeaderConfig?.labels,
                              unit: val,
                            }
                          }
                        }
                      }
                    }));
                  }}
                  className="w-full text-xs bg-white border border-slate-300 rounded-lg p-2 text-slate-800 focus:ring-1 focus:ring-teal-500 focus:border-teal-500"
                  placeholder="Unit"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">Column 4 (Ref. Interval)</label>
                <input 
                  type="text"
                  value={detailed.tableBorder?.tableHeaderConfig?.labels?.referenceRange ?? 'Biological Ref. Range'}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateDraft((prev) => ({
                      ...prev,
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        tableBorder: {
                          ...prev.detailedPageSetup!.tableBorder,
                          tableHeaderConfig: {
                            ...prev.detailedPageSetup!.tableBorder.tableHeaderConfig!,
                            labels: {
                              ...prev.detailedPageSetup!.tableBorder.tableHeaderConfig?.labels,
                              referenceRange: val,
                            }
                          }
                        }
                      }
                    }));
                  }}
                  className="w-full text-xs bg-white border border-slate-300 rounded-lg p-2 text-slate-800 focus:ring-1 focus:ring-teal-500 focus:border-teal-500"
                  placeholder="Biological Ref. Interval"
                />
              </div>
            </div>
          </div>

          {/* Header Colors & Typography */}
          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Header Background Fill */}
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Header Background Fill</label>
              <div className="flex items-center gap-2">
                <input 
                  type="color"
                  value={detailed.tableBorder?.tableHeaderConfig?.bgColor || '#FFFFFF'}
                  onChange={(e) => {
                    const col = e.target.value;
                    updateDraft((prev) => ({
                      ...prev,
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        tableBorder: {
                          ...prev.detailedPageSetup!.tableBorder,
                          tableHeaderConfig: {
                            ...prev.detailedPageSetup!.tableBorder.tableHeaderConfig!,
                            bgColor: col,
                          }
                        }
                      }
                    }));
                  }}
                  className="w-8 h-8 rounded border border-slate-300 p-0.5 cursor-pointer"
                />
                <select
                  value={detailed.tableBorder?.tableHeaderConfig?.bgColor || '#FFFFFF'}
                  onChange={(e) => {
                    const col = e.target.value;
                    updateDraft((prev) => ({
                      ...prev,
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        tableBorder: {
                          ...prev.detailedPageSetup!.tableBorder,
                          tableHeaderConfig: {
                            ...prev.detailedPageSetup!.tableBorder.tableHeaderConfig!,
                            bgColor: col,
                          }
                        }
                      }
                    }));
                  }}
                  className="text-xs bg-white border border-slate-300 rounded-md py-1.5 px-2 flex-1 text-slate-800"
                >
                  <option value="#FFFFFF">Clean White (#FFFFFF)</option>
                  <option value="#F8FAFC">Soft Slate (#F8FAFC)</option>
                  <option value="#F0FDFA">Light Teal Tint (#F0FDFA)</option>
                  <option value="#F0F9FF">Ice Blue Tint (#F0F9FF)</option>
                  <option value="#F1F5F9">Muted Gray (#F1F5F9)</option>
                </select>
              </div>
            </div>

            {/* Header Text Color */}
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Header Text Color</label>
              <div className="flex items-center gap-2">
                <input 
                  type="color"
                  value={detailed.tableBorder?.tableHeaderConfig?.textColor || '#000000'}
                  onChange={(e) => {
                    const col = e.target.value;
                    updateDraft((prev) => ({
                      ...prev,
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        tableBorder: {
                          ...prev.detailedPageSetup!.tableBorder,
                          tableHeaderConfig: {
                            ...prev.detailedPageSetup!.tableBorder.tableHeaderConfig!,
                            textColor: col,
                          }
                        }
                      }
                    }));
                  }}
                  className="w-8 h-8 rounded border border-slate-300 p-0.5 cursor-pointer"
                />
                <select
                  value={detailed.tableBorder?.tableHeaderConfig?.textColor || '#000000'}
                  onChange={(e) => {
                    const col = e.target.value;
                    updateDraft((prev) => ({
                      ...prev,
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        tableBorder: {
                          ...prev.detailedPageSetup!.tableBorder,
                          tableHeaderConfig: {
                            ...prev.detailedPageSetup!.tableBorder.tableHeaderConfig!,
                            textColor: col,
                          }
                        }
                      }
                    }));
                  }}
                  className="text-xs bg-white border border-slate-300 rounded-md py-1.5 px-2 flex-1 text-slate-800"
                >
                  <option value="#000000">Solid Black (#000000)</option>
                  <option value="#0F172A">Dark Slate (#0F172A)</option>
                  <option value="#004D40">Clinical Teal (#004D40)</option>
                  <option value="#1E3A8A">Deep Navy (#1E3A8A)</option>
                </select>
              </div>
            </div>

            {/* Font Weight & Casing */}
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Font Weight & Case</label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={detailed.tableBorder?.tableHeaderConfig?.fontWeight || 'bold'}
                  onChange={(e) => {
                    const val = e.target.value as any;
                    updateDraft((prev) => ({
                      ...prev,
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        tableBorder: {
                          ...prev.detailedPageSetup!.tableBorder,
                          tableHeaderConfig: {
                            ...prev.detailedPageSetup!.tableBorder.tableHeaderConfig!,
                            fontWeight: val,
                          }
                        }
                      }
                    }));
                  }}
                  className="w-full text-xs bg-white border border-slate-300 rounded-md py-1.5 px-2 text-slate-800"
                >
                  <option value="bold">Bold</option>
                  <option value="semibold">Semibold</option>
                  <option value="normal">Normal</option>
                </select>

                <select
                  value={detailed.tableBorder?.tableHeaderConfig?.textTransform || 'uppercase'}
                  onChange={(e) => {
                    const val = e.target.value as any;
                    updateDraft((prev) => ({
                      ...prev,
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        tableBorder: {
                          ...prev.detailedPageSetup!.tableBorder,
                          tableHeaderConfig: {
                            ...prev.detailedPageSetup!.tableBorder.tableHeaderConfig!,
                            textTransform: val,
                          }
                        }
                      }
                    }));
                  }}
                  className="w-full text-xs bg-white border border-slate-300 rounded-md py-1.5 px-2 text-slate-800"
                >
                  <option value="uppercase">UPPERCASE</option>
                  <option value="capitalize">Capitalize</option>
                  <option value="none">Normal</option>
                </select>
              </div>
            </div>

            {/* Header Vertical Height / Padding */}
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Header Row Padding</label>
              <div className="flex items-center gap-2">
                <input 
                  type="number"
                  min={1}
                  max={12}
                  value={detailed.tableBorder?.tableHeaderConfig?.paddingY ?? 3}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    updateDraft((prev) => ({
                      ...prev,
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        tableBorder: {
                          ...prev.detailedPageSetup!.tableBorder,
                          tableHeaderConfig: {
                            ...prev.detailedPageSetup!.tableBorder.tableHeaderConfig!,
                            paddingY: val,
                          }
                        }
                      }
                    }));
                  }}
                  className="w-20 text-xs bg-white border border-slate-300 rounded-md py-1.5 px-2 text-slate-800 font-mono"
                />
                <span className="text-xs text-slate-500">px</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 4. VERTICAL SPACING & GAPS                                     */}
      {/* ============================================================== */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-teal-600 text-white">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Vertical Spacing & Section Margins</h2>
              <p className="text-xs text-slate-500">Gaps between header, demographics box, and test tables</p>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Header to Demographics Gap
              </label>
              <div className="flex items-center gap-2">
                <input 
                  type="number"
                  min={2}
                  max={30}
                  value={pageSetup.headerToInfoGap || 8}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    updateDraft((prev) => ({
                      ...prev,
                      pageSetup: { ...prev.pageSetup, headerToInfoGap: val }
                    }));
                  }}
                  className="w-20 text-xs bg-white border border-slate-300 rounded-md py-1.5 px-2 text-slate-800 font-mono"
                />
                <span className="text-xs text-slate-500">px</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Table Header Font Size
              </label>
              <div className="flex items-center gap-2">
                <input 
                  type="number"
                  min={9}
                  max={14}
                  value={detailed.tableBorder?.tableHeaderConfig?.fontSize || pageSetup.tableHeaderFontSize || 11}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    updateDraft((prev) => ({
                      ...prev,
                      pageSetup: { ...prev.pageSetup, tableHeaderFontSize: val },
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        tableBorder: {
                          ...prev.detailedPageSetup!.tableBorder,
                          tableHeaderConfig: {
                            ...prev.detailedPageSetup!.tableBorder.tableHeaderConfig!,
                            fontSize: val,
                          }
                        }
                      }
                    }));
                  }}
                  className="w-20 text-xs bg-white border border-slate-300 rounded-md py-1.5 px-2 text-slate-800 font-mono"
                />
                <span className="text-xs text-slate-500">px</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Parameter Row Font Size
              </label>
              <div className="flex items-center gap-2">
                <input 
                  type="number"
                  min={8}
                  max={14}
                  value={pageSetup.tableBodyFontSize || 11}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    updateDraft((prev) => ({
                      ...prev,
                      pageSetup: { ...prev.pageSetup, tableBodyFontSize: val }
                    }));
                  }}
                  className="w-20 text-xs bg-white border border-slate-300 rounded-md py-1.5 px-2 text-slate-800 font-mono"
                />
                <span className="text-xs text-slate-500">px</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
