/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Palette, 
  Type, 
  Sliders, 
  Bold, 
  Italic, 
  Underline as UnderlineIcon, 
  ArrowUp, 
  ArrowDown, 
  AlertTriangle,
  RotateCcw,
  Sparkles
} from 'lucide-react';
import { LabSettings, FontItemConfig } from '../../../types';

interface FontColorsSectionProps {
  draftSettings: LabSettings;
  updateDraft: (updater: (prev: LabSettings) => LabSettings) => void;
}

const COMMON_FONTS = [
  'Segoe UI',
  'Roboto',
  'Inter',
  'Arial',
  'Calibri',
  'Open Sans',
  'Lato',
  'Montserrat',
  'Poppins',
  'Nunito',
  'Ubuntu',
  'Trebuchet MS',
  'Verdana',
  'Tahoma',
  'Century Gothic',
  'Aptos',
  'Times New Roman',
  'Georgia',
  'Garamond',
  'Cambria',
  'Merriweather',
  'Playfair Display',
  'Bookman Old Style',
  'Helvetica',
  'Courier New',
  'Consolas',
  'Source Sans Pro',
  'PT Sans',
  'Mukta'
];

type TargetElementId = 
  | 'labName'
  | 'reportTitle'
  | 'patientInfo'
  | 'testCategory'
  | 'testHeading'
  | 'parameter'
  | 'result'
  | 'unit'
  | 'referenceRange'
  | 'comments'
  | 'footer';

const ELEMENT_LABELS: Record<TargetElementId, string> = {
  labName: '1. Laboratory Name (Header)',
  reportTitle: '2. Report Document Title',
  patientInfo: '3. Patient Demographics & Reg Box',
  testCategory: '4. Test Category Heading',
  testHeading: '5. Test / Profile Sub-Heading',
  parameter: '6. Parameter Names (Col 1)',
  result: '7. Observed Result Values (Col 2)',
  unit: '8. Measurement Units (Col 3)',
  referenceRange: '9. Biological Ref. Range (Col 4)',
  comments: '10. Clinical Remarks & Interpretation',
  footer: '11. Footer & Disclaimer Text',
};

export const FontColorsSection: React.FC<FontColorsSectionProps> = ({
  draftSettings,
  updateDraft,
}) => {
  const [selectedElement, setSelectedElement] = useState<TargetElementId>('result');

  const detailed = draftSettings.detailedPageSetup!;
  const fonts = detailed.fonts;
  const colors = detailed.colors;
  const abnormal = draftSettings.detailedReportSettings!.abnormalCritical;

  const currentFontConfig: FontItemConfig = (fonts[selectedElement] as FontItemConfig) || {
    fontFamily: 'Segoe UI',
    fontSize: 11,
    bold: false,
    italic: false,
    underline: false,
    color: '#0F172A',
  };

  const handleUpdateCurrentFont = (updates: Partial<FontItemConfig>) => {
    updateDraft((prev) => {
      const dPage = { ...prev.detailedPageSetup! };
      const currentFonts = { ...dPage.fonts };
      const existing = (currentFonts[selectedElement] as FontItemConfig) || {};

      (currentFonts as any)[selectedElement] = {
        ...existing,
        ...updates,
      };

      dPage.fonts = currentFonts;
      return { ...prev, detailedPageSetup: dPage };
    });
  };

  // Color Theme Presets
  const handleApplyThemePreset = (preset: { primary: string; headerText: string; high: string; low: string; border: string }) => {
    updateDraft((prev) => {
      const dPage = { ...prev.detailedPageSetup! };
      dPage.colors = {
        ...dPage.colors,
        primary: preset.primary,
        headerText: preset.headerText,
        highResult: preset.high,
        lowResult: preset.low,
        border: preset.border,
      };
      dPage.fonts = {
        ...dPage.fonts,
        labName: { ...dPage.fonts.labName, color: preset.primary },
        testHeading: { ...dPage.fonts.testHeading!, color: preset.primary },
      };
      return { ...prev, detailedPageSetup: dPage };
    });
  };

  return (
    <div className="space-y-6">
      {/* ============================================================== */}
      {/* 1. TYPOGRAPHY & ELEMENT FONT CONFIGURATOR                     */}
      {/* ============================================================== */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-teal-600 text-white">
              <Type className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Report Typography Configurator</h2>
              <p className="text-xs text-slate-500">Customize font family, size, weight, and styling per report element</p>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {/* Element Selector Dropdown */}
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block">Select Report Element to Style:</label>
              <p className="text-[11px] text-slate-500">Pick any element from the list below to change its typography</p>
            </div>
            <select
              value={selectedElement}
              onChange={(e) => setSelectedElement(e.target.value as TargetElementId)}
              className="w-full sm:w-72 text-xs font-semibold bg-white border border-teal-500 rounded-lg py-2 px-3 text-slate-900 shadow-xs cursor-pointer"
            >
              {(Object.keys(ELEMENT_LABELS) as TargetElementId[]).map((id) => (
                <option key={id} value={id}>
                  {ELEMENT_LABELS[id]}
                </option>
              ))}
            </select>
          </div>

          {/* Current Element Customizer Card */}
          <div className="border border-teal-100 bg-teal-50/20 rounded-xl p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-teal-100 pb-2">
              <span className="text-xs font-bold text-teal-900">
                Editing: {ELEMENT_LABELS[selectedElement]}
              </span>
              <span className="text-[11px] text-slate-500 italic">
                Live update in A4 preview
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Font Family */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Font Family</label>
                <select
                  value={currentFontConfig.fontFamily || 'Segoe UI'}
                  onChange={(e) => handleUpdateCurrentFont({ fontFamily: e.target.value })}
                  className="w-full text-xs bg-white border border-slate-300 rounded-md py-1.5 px-2 text-slate-800"
                >
                  {COMMON_FONTS.map((font) => (
                    <option key={font} value={font}>{font}</option>
                  ))}
                </select>
              </div>

              {/* Font Size */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Font Size</label>
                <div className="flex items-center gap-2">
                  <input 
                    type="number"
                    min={7}
                    max={36}
                    value={currentFontConfig.fontSize || 11}
                    onChange={(e) => handleUpdateCurrentFont({ fontSize: Number(e.target.value) })}
                    className="w-20 text-xs bg-white border border-slate-300 rounded-md py-1.5 px-2 text-slate-800 font-mono"
                  />
                  <span className="text-xs text-slate-500">px / pt</span>
                </div>
              </div>

              {/* Font Weight & Styles */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Text Styling</label>
                <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-md p-0.5">
                  <button
                    type="button"
                    onClick={() => handleUpdateCurrentFont({ bold: !currentFontConfig.bold })}
                    className={`flex-1 py-1 rounded text-xs font-bold flex items-center justify-center transition-all cursor-pointer ${
                      currentFontConfig.bold ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                    title="Bold"
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleUpdateCurrentFont({ italic: !currentFontConfig.italic })}
                    className={`flex-1 py-1 rounded text-xs italic flex items-center justify-center transition-all cursor-pointer ${
                      currentFontConfig.italic ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                    title="Italic"
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleUpdateCurrentFont({ underline: !currentFontConfig.underline })}
                    className={`flex-1 py-1 rounded text-xs underline flex items-center justify-center transition-all cursor-pointer ${
                      currentFontConfig.underline ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                    title="Underline"
                  >
                    <UnderlineIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Text Color */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Font Color</label>
                <div className="flex items-center gap-2">
                  <input 
                    type="color"
                    value={currentFontConfig.color || '#0F172A'}
                    onChange={(e) => handleUpdateCurrentFont({ color: e.target.value })}
                    className="w-8 h-8 rounded border border-slate-300 p-0.5 cursor-pointer"
                  />
                  <input 
                    type="text"
                    value={currentFontConfig.color || '#0F172A'}
                    onChange={(e) => handleUpdateCurrentFont({ color: e.target.value })}
                    className="w-24 text-xs font-mono uppercase bg-white border border-slate-300 rounded px-2 py-1 text-slate-800"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. COLOR PALETTE & THEMES                                      */}
      {/* ============================================================== */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-teal-600 text-white">
              <Palette className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Color Palette & Preset Themes</h2>
              <p className="text-xs text-slate-500">1-click laboratory brand color themes and border accents</p>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {[
              { id: 'teal', name: 'Clinical Teal', primary: '#004D40', headerText: '#00695C', high: '#B91C1C', low: '#C2410C', border: '#000000', bg: '#004D40' },
              { id: 'navy', name: 'Hospital Navy', primary: '#1E3A8A', headerText: '#1E40AF', high: '#B91C1C', low: '#C2410C', border: '#000000', bg: '#1E3A8A' },
              { id: 'crimson', name: 'Diagnostic Ruby', primary: '#881337', headerText: '#9F1239', high: '#DC2626', low: '#D97706', border: '#000000', bg: '#881337' },
              { id: 'forest', name: 'Health Green', primary: '#14532D', headerText: '#166534', high: '#B91C1C', low: '#C2410C', border: '#000000', bg: '#14532D' },
              { id: 'slate', name: 'Charcoal Modern', primary: '#0F172A', headerText: '#1E293B', high: '#B91C1C', low: '#C2410C', border: '#000000', bg: '#0F172A' },
              { id: 'mono', name: 'Pure B&W', primary: '#000000', headerText: '#000000', high: '#000000', low: '#000000', border: '#000000', bg: '#000000' },
            ].map((theme) => (
              <button
                key={theme.id}
                type="button"
                onClick={() => handleApplyThemePreset(theme)}
                className="p-3 rounded-xl border border-slate-200 hover:border-teal-500 bg-slate-50 hover:bg-white text-center transition-all cursor-pointer shadow-2xs group"
              >
                <div 
                  className="w-8 h-8 rounded-full mx-auto mb-2 border-2 border-white shadow-xs group-hover:scale-110 transition-transform"
                  style={{ backgroundColor: theme.bg }}
                />
                <span className="text-xs font-bold text-slate-800 block truncate">{theme.name}</span>
                <span className="text-[10px] text-slate-500">Apply Theme</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 3. ABNORMAL RESULT STYLING                                     */}
      {/* ============================================================== */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-teal-600 text-white">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Abnormal Result Flagging & Indicators</h2>
              <p className="text-xs text-slate-500">Visual arrows (↑ / ↓), bold highlighting and alert colors</p>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* High Result Settings */}
            <div className="border border-rose-200 bg-rose-50/30 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-rose-800 flex items-center gap-1.5">
                  <ArrowUp className="w-4 h-4 text-rose-600" />
                  <span>High Value (Above Normal Range)</span>
                </span>
                <span className="text-xs font-black text-rose-600">e.g. 18.2 ↑</span>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">Text Color</label>
                  <div className="flex items-center gap-2">
                    <input 
                      type="color"
                      value={colors?.highResult || '#B91C1C'}
                      onChange={(e) => {
                        const col = e.target.value;
                        updateDraft((prev) => ({
                          ...prev,
                          detailedPageSetup: {
                            ...prev.detailedPageSetup!,
                            colors: { ...prev.detailedPageSetup!.colors, highResult: col }
                          }
                        }));
                      }}
                      className="w-7 h-7 rounded border border-slate-300 p-0.5 cursor-pointer"
                    />
                    <span className="text-xs font-mono text-slate-700">{colors?.highResult || '#B91C1C'}</span>
                  </div>
                </div>

                <div className="flex flex-col justify-end">
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input 
                      type="checkbox"
                      checked={draftSettings.showResultArrow ?? true}
                      onChange={(e) => {
                        const val = e.target.checked;
                        updateDraft((prev) => ({
                          ...prev,
                          showResultArrow: val,
                          pageSetup: { ...prev.pageSetup, showResultArrow: val }
                        }));
                      }}
                      className="rounded text-teal-600 focus:ring-teal-500"
                    />
                    <span className="font-semibold">Show Up Arrow (↑)</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Low Result Settings */}
            <div className="border border-amber-200 bg-amber-50/30 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-800 flex items-center gap-1.5">
                  <ArrowDown className="w-4 h-4 text-amber-600" />
                  <span>Low Value (Below Normal Range)</span>
                </span>
                <span className="text-xs font-black text-amber-600">e.g. 8.4 ↓</span>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">Text Color</label>
                  <div className="flex items-center gap-2">
                    <input 
                      type="color"
                      value={colors?.lowResult || '#C2410C'}
                      onChange={(e) => {
                        const col = e.target.value;
                        updateDraft((prev) => ({
                          ...prev,
                          detailedPageSetup: {
                            ...prev.detailedPageSetup!,
                            colors: { ...prev.detailedPageSetup!.colors, lowResult: col }
                          }
                        }));
                      }}
                      className="w-7 h-7 rounded border border-slate-300 p-0.5 cursor-pointer"
                    />
                    <span className="text-xs font-mono text-slate-700">{colors?.lowResult || '#C2410C'}</span>
                  </div>
                </div>

                <div className="flex flex-col justify-end">
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input 
                      type="checkbox"
                      checked={draftSettings.showAbnormalBold ?? true}
                      onChange={(e) => {
                        const val = e.target.checked;
                        updateDraft((prev) => ({ ...prev, showAbnormalBold: val }));
                      }}
                      className="rounded text-teal-600 focus:ring-teal-500"
                    />
                    <span className="font-semibold">Highlight Abnormal in BOLD</span>
                  </label>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
