/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  BookOpen, 
  FileSpreadsheet, 
  Layers, 
  Sliders, 
  RotateCw, 
  Maximize2,
  CheckCircle2,
  ShieldCheck
} from 'lucide-react';
import { LabSettings } from '../../../types';

interface PageLayoutSectionProps {
  draftSettings: LabSettings;
  updateDraft: (updater: (prev: LabSettings) => LabSettings) => void;
}

export const PageLayoutSection: React.FC<PageLayoutSectionProps> = ({
  draftSettings,
  updateDraft,
}) => {
  const pageSetup = draftSettings.pageSetup;
  const detailed = draftSettings.detailedPageSetup!;
  const paper = detailed.paper;
  const margins = detailed.margins;
  const pageBreak = detailed.pageBreak;

  return (
    <div className="space-y-3">
      {/* ============================================================== */}
      {/* 1. PAPER SIZE & ORIENTATION                                    */}
      {/* ============================================================== */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1 rounded bg-teal-600 text-white">
              <BookOpen className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2 className="text-xs font-bold text-slate-900">Paper Format & Page Dimensions</h2>
              <p className="text-[11px] text-slate-500">Standard clinical paper sizes and orientation</p>
            </div>
          </div>
        </div>

        <div className="p-3.5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Paper Size */}
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Paper Size</label>
              <select
                value={paper?.paperSize || 'A4'}
                onChange={(e) => {
                  const val = e.target.value as any;
                  updateDraft((prev) => ({
                    ...prev,
                    pageSetup: { ...prev.pageSetup, paperSize: val },
                    detailedPageSetup: {
                      ...prev.detailedPageSetup!,
                      paper: { ...prev.detailedPageSetup!.paper, paperSize: val }
                    }
                  }));
                }}
                className="w-full text-xs bg-white border border-slate-300 rounded-md py-2 px-2.5 text-slate-800 font-medium"
              >
                <option value="A4">A4 (210 × 297 mm) — Standard Pathology</option>
                <option value="A5">A5 (148 × 210 mm) — Compact Prescription</option>
                <option value="Letter">Letter (8.5 × 11 in) — North American</option>
              </select>
            </div>

            {/* Orientation */}
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Page Orientation</label>
              <div className="flex rounded-lg border border-slate-300 p-0.5 bg-slate-50">
                {(['Portrait', 'Landscape'] as const).map((orient) => (
                  <button
                    key={orient}
                    type="button"
                    onClick={() => {
                      updateDraft((prev) => ({
                        ...prev,
                        pageSetup: { ...prev.pageSetup, orientation: orient },
                        detailedPageSetup: {
                          ...prev.detailedPageSetup!,
                          paper: { ...prev.detailedPageSetup!.paper, orientation: orient }
                        }
                      }));
                    }}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      (paper?.orientation || 'Portrait') === orient 
                        ? 'bg-teal-600 text-white shadow-xs' 
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span>{orient}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Dimensions readout */}
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex flex-col justify-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active Geometry</span>
              <span className="text-xs font-bold text-slate-800 font-mono">
                {(paper?.paperSize || 'A4') === 'A4' ? '210 × 297 mm (ISO 216)' :
                 (paper?.paperSize || 'A4') === 'A5' ? '148 × 210 mm (Half A4)' :
                 '215.9 × 279.4 mm (Letter)'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. PRINT MARGINS (MM)                                          */}
      {/* ============================================================== */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1 rounded bg-teal-600 text-white">
              <Maximize2 className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2 className="text-xs font-bold text-slate-900">Page Margins (Millimeters)</h2>
              <p className="text-[11px] text-slate-500">Outer printable boundary padding for hardware printers</p>
            </div>
          </div>
        </div>

        <div className="p-3.5 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Top Margin</label>
              <div className="flex items-center gap-2">
                <input 
                  type="number"
                  min={5}
                  max={40}
                  value={margins?.top ?? 15}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    updateDraft((prev) => ({
                      ...prev,
                      pageSetup: { ...prev.pageSetup, marginTop: val },
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        margins: { ...prev.detailedPageSetup!.margins, top: val }
                      }
                    }));
                  }}
                  className="w-20 text-xs bg-white border border-slate-300 rounded-md py-1.5 px-2 text-slate-800 font-mono"
                />
                <span className="text-xs text-slate-500">mm</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Bottom Margin</label>
              <div className="flex items-center gap-2">
                <input 
                  type="number"
                  min={5}
                  max={40}
                  value={margins?.bottom ?? 15}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    updateDraft((prev) => ({
                      ...prev,
                      pageSetup: { ...prev.pageSetup, marginBottom: val },
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        margins: { ...prev.detailedPageSetup!.margins, bottom: val }
                      }
                    }));
                  }}
                  className="w-20 text-xs bg-white border border-slate-300 rounded-md py-1.5 px-2 text-slate-800 font-mono"
                />
                <span className="text-xs text-slate-500">mm</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Left Margin</label>
              <div className="flex items-center gap-2">
                <input 
                  type="number"
                  min={5}
                  max={35}
                  value={margins?.left ?? 12}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    updateDraft((prev) => ({
                      ...prev,
                      pageSetup: { ...prev.pageSetup, marginLeft: val },
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        margins: { ...prev.detailedPageSetup!.margins, left: val }
                      }
                    }));
                  }}
                  className="w-20 text-xs bg-white border border-slate-300 rounded-md py-1.5 px-2 text-slate-800 font-mono"
                />
                <span className="text-xs text-slate-500">mm</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Right Margin</label>
              <div className="flex items-center gap-2">
                <input 
                  type="number"
                  min={5}
                  max={35}
                  value={margins?.right ?? 12}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    updateDraft((prev) => ({
                      ...prev,
                      pageSetup: { ...prev.pageSetup, marginRight: val },
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        margins: { ...prev.detailedPageSetup!.margins, right: val }
                      }
                    }));
                  }}
                  className="w-20 text-xs bg-white border border-slate-300 rounded-md py-1.5 px-2 text-slate-800 font-mono"
                />
                <span className="text-xs text-slate-500">mm</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 3. MULTI-PAGE & PAGINATION RULES                               */}
      {/* ============================================================== */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1 rounded bg-teal-600 text-white">
              <Layers className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2 className="text-xs font-bold text-slate-900">Multi-Page Pagination & Auto-Break Rules</h2>
              <p className="text-[11px] text-slate-500">Enforce NABL pagination rules to keep profiles intact without splitting</p>
            </div>
          </div>
        </div>

        <div className="p-3.5 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="flex items-start gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-100/70">
              <input 
                type="checkbox"
                checked={pageBreak?.autoPageBreak ?? true}
                onChange={(e) => {
                  const val = e.target.checked;
                  updateDraft((prev) => ({
                    ...prev,
                    detailedPageSetup: {
                      ...prev.detailedPageSetup!,
                      pageBreak: { ...prev.detailedPageSetup!.pageBreak, autoPageBreak: val }
                    }
                  }));
                }}
                className="mt-0.5 rounded text-teal-600 focus:ring-teal-500"
              />
              <div>
                <span className="text-xs font-bold text-slate-900 block">Automatic Clinical Page Breaks</span>
                <span className="text-[11px] text-slate-500 leading-normal block">
                  Automatically shifts tests to page 2 if they cannot fit in the remaining height of page 1.
                </span>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-100/70">
              <input 
                type="checkbox"
                checked={pageBreak?.keepTestTogether ?? true}
                onChange={(e) => {
                  const val = e.target.checked;
                  updateDraft((prev) => ({
                    ...prev,
                    detailedPageSetup: {
                      ...prev.detailedPageSetup!,
                      pageBreak: { ...prev.detailedPageSetup!.pageBreak, keepTestTogether: val, keepProfileTogether: val }
                    }
                  }));
                }}
                className="mt-0.5 rounded text-teal-600 focus:ring-teal-500"
              />
              <div>
                <span className="text-xs font-bold text-slate-900 block">Keep Test Profiles Intact (No Orphan Headings)</span>
                <span className="text-[11px] text-slate-500 leading-normal block">
                  Never cuts a test title from its parameters. If space is tight, shifts whole profile together.
                </span>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-100/70">
              <input 
                type="checkbox"
                checked={pageBreak?.repeatTableHeader ?? true}
                onChange={(e) => {
                  const val = e.target.checked;
                  updateDraft((prev) => ({
                    ...prev,
                    detailedPageSetup: {
                      ...prev.detailedPageSetup!,
                      pageBreak: { ...prev.detailedPageSetup!.pageBreak, repeatTableHeader: val }
                    }
                  }));
                }}
                className="mt-0.5 rounded text-teal-600 focus:ring-teal-500"
              />
              <div>
                <span className="text-xs font-bold text-slate-900 block">Repeat Table Headers on Continuation Pages</span>
                <span className="text-[11px] text-slate-500 leading-normal block">
                  Prints Investigation, Result, Unit, Ref. Range header at top of Page 2, 3...
                </span>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-100/70">
              <input 
                type="checkbox"
                checked={pageBreak?.repeatPatientHeader ?? false}
                onChange={(e) => {
                  const val = e.target.checked;
                  updateDraft((prev) => ({
                    ...prev,
                    detailedPageSetup: {
                      ...prev.detailedPageSetup!,
                      pageBreak: { ...prev.detailedPageSetup!.pageBreak, repeatPatientHeader: val }
                    }
                  }));
                }}
                className="mt-0.5 rounded text-teal-600 focus:ring-teal-500"
              />
              <div>
                <span className="text-xs font-bold text-slate-900 block">Repeat Compact Patient Bar on Continuation Pages</span>
                <span className="text-[11px] text-slate-500 leading-normal block">
                  Prints a 1-line patient summary bar on subsequent sheets for foolproof specimen audit.
                </span>
              </div>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
