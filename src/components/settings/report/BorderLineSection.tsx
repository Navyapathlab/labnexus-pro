/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Square, 
  Table, 
  Columns, 
  Check, 
  CheckCircle2, 
  LayoutGrid, 
  Underline, 
  SeparatorHorizontal, 
  SplitSquareVertical,
  Info 
} from 'lucide-react';
import { LabSettings } from '../../../types';

interface BorderLineSectionProps {
  draftSettings: LabSettings;
  updateDraft: (updater: (prev: LabSettings) => LabSettings) => void;
}

type BorderCategoryTab = 'all' | 'table-borders' | 'heading-decorations' | 'patient-box' | 'section-dividers';

export const BorderLineSection: React.FC<BorderLineSectionProps> = ({
  draftSettings,
  updateDraft,
}) => {
  const [activeTab, setActiveTab] = useState<BorderCategoryTab>('all');
  const detailed = draftSettings.detailedPageSetup!;
  const borders = detailed.tableBorder;
  const headerCfg = borders.tableHeaderConfig || detailed.tableHeaderConfig;

  const categoryTabs = [
    { id: 'all', label: 'All Settings', icon: LayoutGrid, count: 'All' },
    { id: 'table-borders', label: 'Table Borders & Grid', icon: Table, count: 'Headers & Rows' },
    { id: 'heading-decorations', label: 'Heading Decorations', icon: Underline, count: 'Underlines & Boxes' },
    { id: 'patient-box', label: 'Patient Info Box', icon: Square, count: 'Container Style' },
    { id: 'section-dividers', label: 'Section Dividers', icon: SeparatorHorizontal, count: 'Dividing Rules' },
  ];

  const showAll = activeTab === 'all';

  return (
    <div className="space-y-4">
      {/* ============================================================== */}
      {/* CATEGORY FILTER TABS FOR QUICK NAVIGATION                      */}
      {/* ============================================================== */}
      <div className="bg-slate-100/90 p-1.5 rounded-xl border border-slate-200">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1">
          {categoryTabs.map((tab) => {
            const Icon = tab.icon;
            const isTabActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as BorderCategoryTab)}
                className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  isTabActive
                    ? 'bg-white text-teal-900 shadow-xs border border-teal-600/30 font-bold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${isTabActive ? 'text-teal-600' : 'text-slate-500'}`} />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. TABLE BORDERS & GRID                                        */}
      {/* ============================================================== */}
      {(showAll || activeTab === 'table-borders') && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-teal-600 text-white">
                <Table className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Table Borders, Header Lines & Grid</h2>
                <p className="text-xs text-slate-500">Fine-grained control over column headers, vertical lines, and row dividers</p>
              </div>
            </div>
            <span className="text-[11px] text-teal-700 font-medium bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-full">
              Category: Table Borders
            </span>
          </div>

          <div className="p-5 space-y-5">
            {/* Investigation Table Header Divider Rules */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3 flex items-center gap-2">
                <SplitSquareVertical className="w-3.5 h-3.5 text-teal-600" />
                Column Header Divider Rules
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Header Top Line Toggle */}
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer mb-2">
                    <input 
                      type="checkbox"
                      checked={headerCfg?.showTopBorder ?? true}
                      onChange={(e) => {
                        const val = e.target.checked;
                        updateDraft((prev) => ({
                          ...prev,
                          detailedPageSetup: {
                            ...prev.detailedPageSetup!,
                            tableBorder: {
                              ...prev.detailedPageSetup!.tableBorder,
                              tableHeaderConfig: {
                                ...prev.detailedPageSetup!.tableBorder.tableHeaderConfig!,
                                showTopBorder: val,
                              }
                            }
                          }
                        }));
                      }}
                      className="rounded text-teal-600 focus:ring-teal-500 cursor-pointer"
                    />
                    <span>Header Top Line</span>
                  </label>
                  <select
                    value={headerCfg?.topBorderThickness || '1px'}
                    disabled={!(headerCfg?.showTopBorder ?? true)}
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
                              topBorderThickness: val,
                            }
                          }
                        }
                      }));
                    }}
                    className="w-full text-xs bg-white border border-slate-300 rounded py-1 px-2 text-slate-800 disabled:opacity-50 cursor-pointer"
                  >
                    <option value="0.5px">0.5px (Hairline)</option>
                    <option value="1px">1.0px (Solid)</option>
                    <option value="1.5px">1.5px (Medium)</option>
                    <option value="2px">2.0px (Bold)</option>
                  </select>
                </div>

                {/* Header Bottom Line Toggle */}
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer mb-2">
                    <input 
                      type="checkbox"
                      checked={headerCfg?.showBottomBorder ?? true}
                      onChange={(e) => {
                        const val = e.target.checked;
                        updateDraft((prev) => ({
                          ...prev,
                          detailedPageSetup: {
                            ...prev.detailedPageSetup!,
                            tableBorder: {
                              ...prev.detailedPageSetup!.tableBorder,
                              tableHeaderConfig: {
                                ...prev.detailedPageSetup!.tableBorder.tableHeaderConfig!,
                                showBottomBorder: val,
                              }
                            }
                          }
                        }));
                      }}
                      className="rounded text-teal-600 focus:ring-teal-500 cursor-pointer"
                    />
                    <span>Header Bottom Line</span>
                  </label>
                  <select
                    value={headerCfg?.bottomBorderThickness || '1.5px'}
                    disabled={!(headerCfg?.showBottomBorder ?? true)}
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
                              bottomBorderThickness: val,
                            }
                          }
                        }
                      }));
                    }}
                    className="w-full text-xs bg-white border border-slate-300 rounded py-1 px-2 text-slate-800 disabled:opacity-50 cursor-pointer"
                  >
                    <option value="1px">1.0px (Solid)</option>
                    <option value="1.5px">1.5px (Prominent)</option>
                    <option value="2px">2.0px (Heavy)</option>
                  </select>
                </div>

                {/* Header Line Color */}
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                  <label className="text-xs font-semibold text-slate-800 block mb-2">Divider Color</label>
                  <div className="flex items-center gap-2">
                    <input 
                      type="color"
                      value={headerCfg?.bottomBorderColor || '#000000'}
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
                                topBorderColor: col,
                                bottomBorderColor: col,
                              }
                            }
                          }
                        }));
                      }}
                      className="w-7 h-7 rounded border border-slate-300 p-0.5 cursor-pointer shrink-0"
                    />
                    <select
                      value={headerCfg?.bottomBorderColor || '#000000'}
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
                                topBorderColor: col,
                                bottomBorderColor: col,
                              }
                            }
                          }
                        }));
                      }}
                      className="w-full text-xs bg-white border border-slate-300 rounded py-1 px-2 text-slate-800 cursor-pointer"
                    >
                      <option value="#000000">Black (#000000)</option>
                      <option value="#334155">Slate (#334155)</option>
                      <option value="#004D40">Teal (#004D40)</option>
                      <option value="#CBD5E1">Light Gray (#CBD5E1)</option>
                    </select>
                  </div>
                </div>

                {/* Line Style */}
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                  <label className="text-xs font-semibold text-slate-800 block mb-2">Divider Style</label>
                  <select
                    value={headerCfg?.bottomBorderStyle || 'solid'}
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
                              topBorderStyle: val,
                              bottomBorderStyle: val,
                            }
                          }
                        }
                      }));
                    }}
                    className="w-full text-xs bg-white border border-slate-300 rounded py-1 px-2 text-slate-800 cursor-pointer"
                  >
                    <option value="solid">Solid Line</option>
                    <option value="double">Double Line</option>
                    <option value="dashed">Dashed Line</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Column Lines, Row Dividers & Outer Boundary */}
            <div className="pt-2 border-t border-slate-200">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3 flex items-center gap-2">
                <Columns className="w-3.5 h-3.5 text-teal-600" />
                Columns, Rows & Outer Boundary Box
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Horizontal Row Dividers */}
                <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 space-y-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                    <input 
                      type="checkbox"
                      checked={borders.showRowBorder ?? false}
                      onChange={(e) => {
                        const val = e.target.checked;
                        updateDraft((prev) => ({
                          ...prev,
                          detailedPageSetup: {
                            ...prev.detailedPageSetup!,
                            tableBorder: {
                              ...prev.detailedPageSetup!.tableBorder,
                              showRowBorder: val,
                              parameterWise: {
                                ...prev.detailedPageSetup!.tableBorder.parameterWise,
                                enabled: val,
                                style: val ? 'solid' : 'none'
                              }
                            }
                          }
                        }));
                      }}
                      className="rounded text-teal-600 focus:ring-teal-500 cursor-pointer"
                    />
                    <span>Horizontal Parameter Row Lines</span>
                  </label>
                </div>

                {/* Vertical Column Lines */}
                <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 space-y-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                    <input 
                      type="checkbox"
                      checked={headerCfg?.showColumnLines ?? (borders.borderStyle === 'Full Border')}
                      onChange={(e) => {
                        const val = e.target.checked;
                        updateDraft((prev) => ({
                          ...prev,
                          detailedPageSetup: {
                            ...prev.detailedPageSetup!,
                            tableBorder: {
                              ...prev.detailedPageSetup!.tableBorder,
                              borderStyle: val ? 'Full Border' : (prev.detailedPageSetup!.tableBorder.borderStyle === 'Full Border' ? 'No Border' : prev.detailedPageSetup!.tableBorder.borderStyle),
                              tableHeaderConfig: {
                                ...prev.detailedPageSetup!.tableBorder.tableHeaderConfig!,
                                showColumnLines: val,
                              }
                            }
                          }
                        }));
                      }}
                      className="rounded text-teal-600 focus:ring-teal-500 cursor-pointer"
                    />
                    <span>Vertical Column Dividing Lines</span>
                  </label>
                </div>

                {/* Outer Table Frame & Grid Color */}
                <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 space-y-2">
                  <label className="text-xs font-semibold text-slate-800 block">Outer Frame & Grid Color</label>
                  <div className="flex items-center gap-2 pt-0.5">
                    <input 
                      type="color"
                      value={borders.borderColor || '#CBD5E1'}
                      onChange={(e) => {
                        const col = e.target.value;
                        updateDraft((prev) => ({
                          ...prev,
                          detailedPageSetup: {
                            ...prev.detailedPageSetup!,
                            tableBorder: {
                              ...prev.detailedPageSetup!.tableBorder,
                              borderColor: col,
                              parameterWise: {
                                ...prev.detailedPageSetup!.tableBorder.parameterWise,
                                color: col
                              }
                            }
                          }
                        }));
                      }}
                      className="w-7 h-7 rounded border border-slate-300 p-0.5 cursor-pointer shrink-0"
                    />
                    <select
                      value={borders.borderStyle || 'No Border'}
                      onChange={(e) => {
                        const val = e.target.value as any;
                        updateDraft((prev) => ({
                          ...prev,
                          detailedPageSetup: {
                            ...prev.detailedPageSetup!,
                            tableBorder: {
                              ...prev.detailedPageSetup!.tableBorder,
                              borderStyle: val,
                            }
                          }
                        }));
                      }}
                      className="w-full text-xs bg-white border border-slate-300 rounded py-1 px-2 text-slate-800 cursor-pointer"
                    >
                      <option value="No Border">Outer Frame: None (Open Table)</option>
                      <option value="Outer Border">Outer Frame: Perimeter Box</option>
                      <option value="Full Border">Outer Frame: Full Grid Box</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 3. HEADING DECORATIONS (CATEGORY & TEST NAME)                  */}
      {/* ============================================================== */}
      {(showAll || activeTab === 'heading-decorations') && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-teal-600 text-white">
                <Underline className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Heading Decorations (Category & Test Name)</h2>
                <p className="text-xs text-slate-500">Text underline and box decoration controls for departmental headers and test titles</p>
              </div>
            </div>
            <span className="text-[11px] text-teal-700 font-medium bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-full">
              Category: Heading Decorations
            </span>
          </div>

          <div className="p-5 space-y-5">
            {/* Department Category Heading */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                    1. Department Category Heading (e.g. "HAEMATOLOGY", "BIOCHEMISTRY")
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-500 font-medium">Style:</span>
                  <span className="text-[11px] font-bold text-teal-800 bg-teal-100 px-2 py-0.5 rounded">
                    {detailed.fonts?.testCategory?.underline !== false ? 'Text Underlined' : (borders.testCategory?.style && borders.testCategory.style !== 'none' ? 'Box Enclosed' : 'Plain Text')}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                {/* Category Text Underline Toggle */}
                <div className="p-3 bg-white rounded-lg border border-slate-200 shadow-xs">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer mb-1.5">
                    <input 
                      type="checkbox"
                      checked={detailed.fonts?.testCategory?.underline ?? true}
                      onChange={(e) => {
                        const val = e.target.checked;
                        updateDraft((prev) => ({
                          ...prev,
                          detailedPageSetup: {
                            ...prev.detailedPageSetup!,
                            fonts: {
                              ...prev.detailedPageSetup!.fonts,
                              testCategory: {
                                ...prev.detailedPageSetup!.fonts.testCategory!,
                                underline: val,
                              }
                            }
                          }
                        }));
                      }}
                      className="rounded text-teal-600 focus:ring-teal-500 cursor-pointer"
                    />
                    <span>Underline Category Text</span>
                  </label>
                </div>

                {/* Category Box Container Border (Alternative to underline) */}
                <div className="p-3 bg-white rounded-lg border border-slate-200 shadow-xs">
                  <label className="text-xs font-semibold text-slate-800 block mb-1.5">Category Box Frame</label>
                  <select
                    value={borders.testCategory?.style || 'none'}
                    onChange={(e) => {
                      const val = e.target.value as any;
                      updateDraft((prev) => ({
                        ...prev,
                        detailedPageSetup: {
                          ...prev.detailedPageSetup!,
                          tableBorder: {
                            ...prev.detailedPageSetup!.tableBorder,
                            testCategory: {
                              ...prev.detailedPageSetup!.tableBorder.testCategory,
                              style: val,
                            }
                          }
                        }
                      }));
                    }}
                    className="w-full text-xs bg-white border border-slate-300 rounded py-1 px-2 text-slate-800 cursor-pointer"
                  >
                    <option value="none">No Enclosing Box (Clean Text)</option>
                    <option value="solid">Enclosed Box (Solid Border)</option>
                    <option value="dashed">Enclosed Box (Dashed)</option>
                    <option value="double">Enclosed Box (Double)</option>
                  </select>
                </div>

                {/* Category Text Color */}
                <div className="p-3 bg-white rounded-lg border border-slate-200 shadow-xs">
                  <label className="text-xs font-semibold text-slate-800 block mb-1.5">Category Text Color</label>
                  <div className="flex items-center gap-2">
                    <input 
                      type="color"
                      value={detailed.fonts?.testCategory?.color || '#000000'}
                      onChange={(e) => {
                        const col = e.target.value;
                        updateDraft((prev) => ({
                          ...prev,
                          detailedPageSetup: {
                            ...prev.detailedPageSetup!,
                            fonts: {
                              ...prev.detailedPageSetup!.fonts,
                              testCategory: {
                                ...prev.detailedPageSetup!.fonts.testCategory!,
                                color: col,
                              }
                            }
                          }
                        }));
                      }}
                      className="w-7 h-7 rounded border border-slate-300 p-0.5 cursor-pointer shrink-0"
                    />
                    <select
                      value={detailed.fonts?.testCategory?.color || '#000000'}
                      onChange={(e) => {
                        const col = e.target.value;
                        updateDraft((prev) => ({
                          ...prev,
                          detailedPageSetup: {
                            ...prev.detailedPageSetup!,
                            fonts: {
                              ...prev.detailedPageSetup!.fonts,
                              testCategory: {
                                ...prev.detailedPageSetup!.fonts.testCategory!,
                                color: col,
                              }
                            }
                          }
                        }));
                      }}
                      className="w-full text-xs bg-white border border-slate-300 rounded py-1 px-2 text-slate-800 cursor-pointer"
                    >
                      <option value="#000000">Solid Black (#000000)</option>
                      <option value="#004D40">Clinical Teal (#004D40)</option>
                      <option value="#1E3A8A">Navy Blue (#1E3A8A)</option>
                      <option value="#334155">Dark Slate (#334155)</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Test Heading Sub-title (e.g. COMPLETE BLOOD COUNT) */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                  2. Test Name Heading (e.g. "COMPLETE BLOOD COUNT (CBC)")
                </span>
                <span className="text-[11px] font-bold text-teal-800 bg-teal-100 px-2 py-0.5 rounded">
                  {(detailed.fonts?.testHeading?.underline ?? detailed.fonts?.testName?.underline ?? true) ? 'Underline Enabled' : 'No Underline'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                {/* Test Heading Underline Toggle */}
                <div className="p-3 bg-white rounded-lg border border-slate-200 shadow-xs">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer mb-1.5">
                    <input 
                      type="checkbox"
                      checked={detailed.fonts?.testHeading?.underline ?? detailed.fonts?.testName?.underline ?? true}
                      onChange={(e) => {
                        const val = e.target.checked;
                        updateDraft((prev) => ({
                          ...prev,
                          detailedPageSetup: {
                            ...prev.detailedPageSetup!,
                            fonts: {
                              ...prev.detailedPageSetup!.fonts,
                              testHeading: { ...prev.detailedPageSetup!.fonts.testHeading!, underline: val },
                              testName: { ...prev.detailedPageSetup!.fonts.testName, underline: val },
                            }
                          }
                        }));
                      }}
                      className="rounded text-teal-600 focus:ring-teal-500 cursor-pointer"
                    />
                    <span>Underline Test Name Heading</span>
                  </label>
                </div>

                {/* Test Heading Color */}
                <div className="p-3 bg-white rounded-lg border border-slate-200 shadow-xs">
                  <label className="text-xs font-semibold text-slate-800 block mb-1.5">Test Heading Color</label>
                  <div className="flex items-center gap-2">
                    <input 
                      type="color"
                      value={detailed.fonts?.testHeading?.color || '#004D40'}
                      onChange={(e) => {
                        const col = e.target.value;
                        updateDraft((prev) => ({
                          ...prev,
                          detailedPageSetup: {
                            ...prev.detailedPageSetup!,
                            fonts: {
                              ...prev.detailedPageSetup!.fonts,
                              testHeading: { ...prev.detailedPageSetup!.fonts.testHeading!, color: col },
                              testName: { ...prev.detailedPageSetup!.fonts.testName, color: col },
                            }
                          }
                        }));
                      }}
                      className="w-7 h-7 rounded border border-slate-300 p-0.5 cursor-pointer shrink-0"
                    />
                    <select
                      value={detailed.fonts?.testHeading?.color || '#004D40'}
                      onChange={(e) => {
                        const col = e.target.value;
                        updateDraft((prev) => ({
                          ...prev,
                          detailedPageSetup: {
                            ...prev.detailedPageSetup!,
                            fonts: {
                              ...prev.detailedPageSetup!.fonts,
                              testHeading: { ...prev.detailedPageSetup!.fonts.testHeading!, color: col },
                              testName: { ...prev.detailedPageSetup!.fonts.testName, color: col },
                            }
                          }
                        }));
                      }}
                      className="w-full text-xs bg-white border border-slate-300 rounded py-1 px-2 text-slate-800 cursor-pointer"
                    >
                      <option value="#004D40">Clinical Teal (#004D40)</option>
                      <option value="#000000">Solid Black (#000000)</option>
                      <option value="#0369A1">Sky Blue (#0369A1)</option>
                      <option value="#334155">Dark Slate (#334155)</option>
                    </select>
                  </div>
                </div>

                {/* Test Heading Casing */}
                <div className="p-3 bg-white rounded-lg border border-slate-200 shadow-xs">
                  <label className="text-xs font-semibold text-slate-800 block mb-1.5">Test Heading Casing</label>
                  <select
                    value={detailed.fonts?.testHeading?.textTransform || (draftSettings.pageSetup?.testHeadingUppercase ? 'uppercase' : 'capitalize')}
                    onChange={(e) => {
                      const val = e.target.value as any;
                      updateDraft((prev) => ({
                        ...prev,
                        detailedPageSetup: {
                          ...prev.detailedPageSetup!,
                          fonts: {
                            ...prev.detailedPageSetup!.fonts,
                            testHeading: { ...prev.detailedPageSetup!.fonts.testHeading!, textTransform: val },
                          }
                        }
                      }));
                    }}
                    className="w-full text-xs bg-white border border-slate-300 rounded py-1 px-2 text-slate-800 cursor-pointer"
                  >
                    <option value="uppercase">UPPERCASE (ALL CAPS)</option>
                    <option value="capitalize">Capitalize Each Word</option>
                    <option value="none">As Typed (Standard)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 4. PATIENT INFO BOX                                            */}
      {/* ============================================================== */}
      {(showAll || activeTab === 'patient-box') && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-teal-600 text-white">
                <Square className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Patient Demographics Box</h2>
                <p className="text-xs text-slate-500">Outer container enclosing patient name, UHID, age/gender, and referral</p>
              </div>
            </div>
            <span className="text-[11px] text-teal-700 font-medium bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-full">
              Category: Patient Info Box
            </span>
          </div>

          <div className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Box Style */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Container Border Style</label>
                <select
                  value={borders.patientBox?.style || 'solid'}
                  onChange={(e) => {
                    const val = e.target.value as any;
                    updateDraft((prev) => ({
                      ...prev,
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        tableBorder: {
                          ...prev.detailedPageSetup!.tableBorder,
                          patientBox: { ...prev.detailedPageSetup!.tableBorder.patientBox, style: val }
                        }
                      }
                    }));
                  }}
                  className="w-full text-xs bg-white border border-slate-300 rounded-lg py-2 px-2.5 text-slate-800 cursor-pointer"
                >
                  <option value="solid">Full Rectangular Box (Solid)</option>
                  <option value="none">No Border (Flat & Minimal)</option>
                  <option value="dashed">Dashed Outline</option>
                  <option value="dotted">Dotted Outline</option>
                  <option value="double">Double Outline</option>
                </select>
              </div>

              {/* Corner Radius Slider */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-semibold text-slate-700">Corner Radius</label>
                  <span className="text-xs font-mono font-bold text-teal-700">
                    {borders.patientBox?.radius ?? 4}px {borders.patientBox?.radius === 0 ? '(Sharp)' : '(Rounded)'}
                  </span>
                </div>
                <input 
                  type="number"
                  min={0}
                  max={16}
                  value={borders.patientBox?.radius ?? 4}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    updateDraft((prev) => ({
                      ...prev,
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        tableBorder: {
                          ...prev.detailedPageSetup!.tableBorder,
                          patientBox: { ...prev.detailedPageSetup!.tableBorder.patientBox, radius: val }
                        }
                      }
                    }));
                  }}
                  className="w-full accent-teal-600 cursor-pointer mt-1"
                />
              </div>

              {/* Border Thickness */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Border Thickness</label>
                <select
                  value={borders.patientBox?.thickness || '1px'}
                  onChange={(e) => {
                    const val = e.target.value as any;
                    updateDraft((prev) => ({
                      ...prev,
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        tableBorder: {
                          ...prev.detailedPageSetup!.tableBorder,
                          patientBox: { ...prev.detailedPageSetup!.tableBorder.patientBox, thickness: val }
                        }
                      }
                    }));
                  }}
                  className="w-full text-xs bg-white border border-slate-300 rounded-lg py-2 px-2.5 text-slate-800 cursor-pointer"
                >
                  <option value="0.5px">0.5px (Hairline)</option>
                  <option value="1px">1.0px (Standard)</option>
                  <option value="1.5px">1.5px (Medium)</option>
                  <option value="2px">2.0px (Bold)</option>
                  <option value="2.5px">2.5px (Heavy)</option>
                  <option value="3.0px">3.0px </option>
                  <option value="3.5px">3.5px </option>
                  <option value="4.0px">4.0px </option>
                </select>
              </div>

              {/* Border Color */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Border Color</label>
                <div className="flex items-center gap-2">
                  <input 
                    type="color"
                    value={borders.patientBox?.color || '#000000'}
                    onChange={(e) => {
                      const col = e.target.value;
                      updateDraft((prev) => ({
                        ...prev,
                        detailedPageSetup: {
                          ...prev.detailedPageSetup!,
                          tableBorder: {
                            ...prev.detailedPageSetup!.tableBorder,
                            patientBox: { ...prev.detailedPageSetup!.tableBorder.patientBox, color: col }
                          }
                        }
                      }));
                    }}
                    className="w-8 h-8 rounded border border-slate-300 p-0.5 cursor-pointer shrink-0"
                  />
                  <select
                    value={borders.patientBox?.color || '#000000'}
                    onChange={(e) => {
                      const col = e.target.value;
                      updateDraft((prev) => ({
                        ...prev,
                        detailedPageSetup: {
                          ...prev.detailedPageSetup!,
                          tableBorder: {
                            ...prev.detailedPageSetup!.tableBorder,
                            patientBox: { ...prev.detailedPageSetup!.tableBorder.patientBox, color: col }
                          }
                        }
                      }));
                    }}
                    className="text-xs bg-white border border-slate-300 rounded-lg py-2 px-2 flex-1 text-slate-800 cursor-pointer"
                  >
                    <option value="#000000">Solid Black (#000000)</option>
                    <option value="#334155">Dark Slate (#334155)</option>
                    <option value="#004D40">Clinical Teal (#004D40)</option>
                    <option value="#CBD5E1">Light Gray (#CBD5E1)</option>
                    <option value="#2563EB">Royal Blue (#2563EB)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Background Fill & Shadow Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Container Background Fill</label>
                <div className="flex items-center gap-2">
                  <input 
                    type="color"
                    value={borders.patientBox?.bgFill || '#FAFAFA'}
                    onChange={(e) => {
                      const col = e.target.value;
                      updateDraft((prev) => ({
                        ...prev,
                        detailedPageSetup: {
                          ...prev.detailedPageSetup!,
                          tableBorder: {
                            ...prev.detailedPageSetup!.tableBorder,
                            patientBox: { ...prev.detailedPageSetup!.tableBorder.patientBox, bgFill: col }
                          }
                        }
                      }));
                    }}
                    className="w-8 h-8 rounded border border-slate-300 p-0.5 cursor-pointer shrink-0"
                  />
                  <select
                    value={borders.patientBox?.bgFill || '#FAFAFA'}
                    onChange={(e) => {
                      const col = e.target.value;
                      updateDraft((prev) => ({
                        ...prev,
                        detailedPageSetup: {
                          ...prev.detailedPageSetup!,
                          tableBorder: {
                            ...prev.detailedPageSetup!.tableBorder,
                            patientBox: { ...prev.detailedPageSetup!.tableBorder.patientBox, bgFill: col }
                          }
                        }
                      }));
                    }}
                    className="text-xs bg-white border border-slate-300 rounded-lg py-2 px-2 flex-1 text-slate-800 cursor-pointer"
                  >
                    <option value="#FAFAFA">Subtle Light Gray (#FAFAFA)</option>
                    <option value="#FFFFFF">Pure White (#FFFFFF)</option>
                    <option value="#F0FDFA">Clinical Ice Teal (#F0FDFA)</option>
                    <option value="#EFF6FF">Soft Sky Blue (#EFF6FF)</option>
                    <option value="#FFFBEB">Warm Ivory (#FFFBEB)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                <div>
                  <label className="text-xs font-semibold text-slate-800 block">Subtle Elevation Shadow</label>
                </div>
                <input 
                  type="checkbox"
                  checked={borders.patientBox?.shadow ?? false}
                  onChange={(e) => {
                    const val = e.target.checked;
                    updateDraft((prev) => ({
                      ...prev,
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        tableBorder: {
                          ...prev.detailedPageSetup!.tableBorder,
                          patientBox: { ...prev.detailedPageSetup!.tableBorder.patientBox, shadow: val }
                        }
                      }
                    }));
                  }}
                  className="rounded text-teal-600 focus:ring-teal-500 cursor-pointer h-4 w-4"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 5. SECTION & PAGE DIVIDERS                                     */}
      {/* ============================================================== */}
      {(showAll || activeTab === 'section-dividers') && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-teal-600 text-white">
                <SeparatorHorizontal className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Page & Section Divider Rules</h2>
                <p className="text-xs text-slate-500">Horizontal divider lines separating major sections across the report</p>
              </div>
            </div>
            <span className="text-[11px] text-teal-700 font-medium bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-full">
              Category: Section Dividers
            </span>
          </div>

          <div className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Header to Patient Divider */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">Header Divider (Letterhead Separator)</span>
                  <input 
                    type="checkbox"
                    checked={borders.headerDivider?.enabled ?? true}
                    onChange={(e) => {
                      const val = e.target.checked;
                      updateDraft((prev) => ({
                        ...prev,
                        detailedPageSetup: {
                          ...prev.detailedPageSetup!,
                          tableBorder: {
                            ...prev.detailedPageSetup!.tableBorder,
                            headerDivider: {
                              ...prev.detailedPageSetup!.tableBorder.headerDivider,
                              enabled: val,
                            }
                          }
                        }
                      }));
                    }}
                    className="rounded text-teal-600 focus:ring-teal-500 cursor-pointer"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={borders.headerDivider?.thickness || '1.5px'}
                    onChange={(e) => {
                      const val = e.target.value as any;
                      updateDraft((prev) => ({
                        ...prev,
                        detailedPageSetup: {
                          ...prev.detailedPageSetup!,
                          tableBorder: {
                            ...prev.detailedPageSetup!.tableBorder,
                            headerDivider: { ...prev.detailedPageSetup!.tableBorder.headerDivider, thickness: val }
                          }
                        }
                      }));
                    }}
                    className="text-xs bg-white border border-slate-300 rounded py-1 px-2 text-slate-800"
                  >
                    <option value="1px">1.0px (Solid)</option>
                    <option value="1.5px">1.5px (Medium)</option>
                    <option value="2px">2.0px (Bold)</option>
                  </select>
                  <select
                    value={borders.headerDivider?.style || 'solid'}
                    onChange={(e) => {
                      const val = e.target.value as any;
                      updateDraft((prev) => ({
                        ...prev,
                        detailedPageSetup: {
                          ...prev.detailedPageSetup!,
                          tableBorder: {
                            ...prev.detailedPageSetup!.tableBorder,
                            headerDivider: { ...prev.detailedPageSetup!.tableBorder.headerDivider, style: val }
                          }
                        }
                      }));
                    }}
                    className="text-xs bg-white border border-slate-300 rounded py-1 px-2 text-slate-800"
                  >
                    <option value="solid">Solid Line</option>
                    <option value="double">Double Line</option>
                    <option value="dashed">Dashed Line</option>
                  </select>
                </div>
              </div>

              {/* Patient to Tests Divider */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">Patient Box to Table Divider</span>
                  <input 
                    type="checkbox"
                    checked={borders.patientDivider?.style !== 'none'}
                    onChange={(e) => {
                      const val = e.target.checked;
                      updateDraft((prev) => ({
                        ...prev,
                        detailedPageSetup: {
                          ...prev.detailedPageSetup!,
                          tableBorder: {
                            ...prev.detailedPageSetup!.tableBorder,
                            patientDivider: {
                              ...prev.detailedPageSetup!.tableBorder.patientDivider,
                              style: val ? 'solid' : 'none',
                            }
                          }
                        }
                      }));
                    }}
                    className="rounded text-teal-600 focus:ring-teal-500 cursor-pointer"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={borders.patientDivider?.thickness || '1px'}
                    onChange={(e) => {
                      const val = e.target.value as any;
                      updateDraft((prev) => ({
                        ...prev,
                        detailedPageSetup: {
                          ...prev.detailedPageSetup!,
                          tableBorder: {
                            ...prev.detailedPageSetup!.tableBorder,
                            patientDivider: { ...prev.detailedPageSetup!.tableBorder.patientDivider, thickness: val }
                          }
                        }
                      }));
                    }}
                    className="text-xs bg-white border border-slate-300 rounded py-1 px-2 text-slate-800"
                  >
                    <option value="0.5px">0.5px (Hairline)</option>
                    <option value="1px">1.0px (Solid)</option>
                    <option value="1.5px">1.5px (Medium)</option>
                  </select>
                  <select
                    value={borders.patientDivider?.style || 'solid'}
                    onChange={(e) => {
                      const val = e.target.value as any;
                      updateDraft((prev) => ({
                        ...prev,
                        detailedPageSetup: {
                          ...prev.detailedPageSetup!,
                          tableBorder: {
                            ...prev.detailedPageSetup!.tableBorder,
                            patientDivider: { ...prev.detailedPageSetup!.tableBorder.patientDivider, style: val }
                          }
                        }
                      }));
                    }}
                    className="text-xs bg-white border border-slate-300 rounded py-1 px-2 text-slate-800"
                  >
                    <option value="solid">Solid Line</option>
                    <option value="none">Disabled (No Line)</option>
                    <option value="dashed">Dashed Line</option>
                  </select>
                </div>
              </div>

              {/* End of Report Line */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">End of Report Flanking Lines</span>
                  <input 
                    type="checkbox"
                    checked={borders.endOfReportLine?.enabled !== false}
                    onChange={(e) => {
                      const val = e.target.checked;
                      updateDraft((prev) => ({
                        ...prev,
                        detailedPageSetup: {
                          ...prev.detailedPageSetup!,
                          tableBorder: {
                            ...prev.detailedPageSetup!.tableBorder,
                            endOfReportLine: {
                              ...prev.detailedPageSetup!.tableBorder.endOfReportLine,
                              enabled: val,
                            }
                          }
                        }
                      }));
                    }}
                    className="rounded text-teal-600 focus:ring-teal-500 cursor-pointer"
                  />
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Horizontal decorative lines on either side of "— End of Report —" on the concluding page.
                </p>
              </div>

              {/* Footer Divider */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">Footer Divider Line</span>
                  <input 
                    type="checkbox"
                    checked={borders.footerDivider?.enabled !== false}
                    onChange={(e) => {
                      const val = e.target.checked;
                      updateDraft((prev) => ({
                        ...prev,
                        detailedPageSetup: {
                          ...prev.detailedPageSetup!,
                          tableBorder: {
                            ...prev.detailedPageSetup!.tableBorder,
                            footerDivider: {
                              ...prev.detailedPageSetup!.tableBorder.footerDivider,
                              enabled: val,
                            }
                          }
                        }
                      }));
                    }}
                    className="rounded text-teal-600 focus:ring-teal-500 cursor-pointer"
                  />
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Horizontal separator rule placed directly above page footer credentials.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
