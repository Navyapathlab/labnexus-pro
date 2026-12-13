/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef } from 'react';
import { 
  Upload, 
  Trash2, 
  Image as ImageIcon, 
  FileText, 
  Sliders, 
  Check, 
  Layers, 
  AlignLeft, 
  AlignCenter, 
  AlignRight, 
  Eye, 
  HelpCircle,
  FileCheck,
  RefreshCw
} from 'lucide-react';
import { useState } from 'react';
import { LabSettings } from '../../../types';
import { useLab } from '../../../context/LabContext';
import {
  compressImageForStorage,
  setUserLetterheadAsset,
  removeUserLetterheadAsset,
} from '../../../utils/storageManager';

interface HeaderFooterSectionProps {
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

export const HeaderFooterSection: React.FC<HeaderFooterSectionProps> = ({
  draftSettings,
  updateDraft,
}) => {
  const {
    currentUser,
    letterheadGenerationTicket,
    refreshLetterheadGenerationTicket,
  } = useLab();
  const headerFileRef = useRef<HTMLInputElement>(null);

  const detailedReport = draftSettings.detailedReportSettings!;
  const header = detailedReport.header;
  const footer = detailedReport.footer;
  const detailedPage = draftSettings.detailedPageSetup!;

  const [isProcessingUpload, setIsProcessingUpload] = useState<boolean>(false);

  // Handle Letterhead upload with automatic compression & quota preservation
  const handleLetterheadUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 20 * 1024 * 1024) {
      alert('Letterhead file size must be less than 20MB');
      return;
    }

    setIsProcessingUpload(true);
    try {
      const fileType = file.type.includes('pdf') ? 'pdf' : 'image';
      // Automatically optimize & compress down to ~100-250KB crisp print resolution
      const optimizedUrl = await compressImageForStorage(file, 1600, 2400, 0.82);

      // Persist to Express-user-scoped IndexedDB immediately for resilient offline storage
      if (currentUser?.id) {
        await setUserLetterheadAsset(currentUser.id, optimizedUrl, letterheadGenerationTicket);
      }

      updateDraft((prev) => {
        const dReport = { ...prev.detailedReportSettings! };
        const dPage = { ...prev.detailedPageSetup! };

        dReport.header = {
          ...dReport.header,
          useLetterhead: true,
          letterheadUrl: optimizedUrl,
          letterheadFileName: file.name,
          letterheadFileType: fileType as any,
          letterheadPosition: dReport.header?.letterheadPosition || 'full',
          letterheadOpacity: dReport.header?.letterheadOpacity ?? 1,
          printLabHeader: false, // Default to clean letterhead without duplicate header text
        };

        dPage.headerFooter = {
          ...dPage.headerFooter,
          useLetterhead: true,
          letterheadUrl: optimizedUrl,
          letterheadFileName: file.name,
          letterheadFileType: fileType as any,
        };

        return {
          ...prev,
          useLetterhead: true,
          letterheadUrl: optimizedUrl,
          letterheadFileName: file.name,
          printLabHeader: false,
          detailedReportSettings: dReport,
          detailedPageSetup: dPage,
        };
      });
    } catch (err) {
      console.error('Failed to process letterhead file:', err);
      alert('Could not process this file. Please choose a PNG, JPG, or PDF.');
    } finally {
      setIsProcessingUpload(false);
    }
  };

  // Remove letterhead (scoped strictly to authenticated Express user)
  const handleRemoveLetterhead = async () => {
    if (currentUser?.id) {
      try {
        const removed = await removeUserLetterheadAsset(currentUser.id, letterheadGenerationTicket);
        if (removed) refreshLetterheadGenerationTicket(currentUser.id);
      } catch (error) {
        console.error('[BrandingStorage] Could not remove the letterhead from IndexedDB.', error);
        alert('The letterhead could not be safely removed from offline storage. Please retry.');
        return;
      }
    }
    updateDraft((prev) => {
      const dReport = { ...prev.detailedReportSettings! };
      const dPage = { ...prev.detailedPageSetup! };

      dReport.header = {
        ...dReport.header,
        useLetterhead: false,
        letterheadUrl: '',
        letterheadFileName: '',
        printLabHeader: true,
      };

      dPage.headerFooter = {
        ...dPage.headerFooter,
        useLetterhead: false,
        letterheadUrl: '',
        letterheadFileName: '',
      };

      return {
        ...prev,
        useLetterhead: false,
        letterheadUrl: '',
        letterheadFileName: '',
        printLabHeader: true,
        detailedReportSettings: dReport,
        detailedPageSetup: dPage,
      };
    });
    if (headerFileRef.current) headerFileRef.current.value = '';
  };

  return (
    <div className="space-y-3">
      {/* ============================================================== */}
      {/* 1. LETTERHEAD MANAGEMENT                                       */}
      {/* ============================================================== */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-3.5 py-2.5 bg-gradient-to-r from-teal-50/70 to-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1 rounded bg-teal-600 text-white">
              <ImageIcon className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2 className="text-xs font-bold text-slate-900">Letterhead Management</h2>
              <p className="text-[11px] text-slate-500">Configure pre-printed stationery or digital PNG/JPG/PDF background</p>
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input 
              type="checkbox"
              checked={header.useLetterhead || false}
              onChange={(e) => {
                const val = e.target.checked;
                updateDraft((prev) => ({
                  ...prev,
                  detailedReportSettings: {
                    ...prev.detailedReportSettings!,
                    header: { 
                      ...prev.detailedReportSettings!.header, 
                      useLetterhead: val,
                      printLabHeader: val ? false : true 
                    }
                  },
                  detailedPageSetup: {
                    ...prev.detailedPageSetup!,
                    headerFooter: { ...prev.detailedPageSetup!.headerFooter, useLetterhead: val }
                  }
                }));
              }}
              className="sr-only peer"
            />
            <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-teal-600"></div>
            <span className="ml-2 text-xs font-semibold text-slate-700">
              {header.useLetterhead ? 'Enabled' : 'Disabled'}
            </span>
          </label>
        </div>

        <div className="p-3.5 space-y-3">
          {header.useLetterhead ? (
            <div className="space-y-4">
              {/* Upload Box or Current File Preview */}
              {header.letterheadUrl ? (
                <div className="border border-teal-200 bg-teal-50/40 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-20 h-14 bg-white border border-slate-200 rounded-lg overflow-hidden flex items-center justify-center shadow-xs shrink-0">
                      <img 
                        src={header.letterheadUrl} 
                        alt="Letterhead Preview" 
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <FileCheck className="w-4 h-4 text-teal-600" />
                        <span className="text-xs font-bold text-slate-900 truncate max-w-xs">
                          {header.letterheadFileName || 'Custom_Letterhead_Pad'}
                        </span>
                      </div>
                      <span className="text-[11px] text-teal-700 font-medium">
                        Active letterhead ready for screen and PDF export
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <input 
                      type="file" 
                      ref={headerFileRef}
                      accept="image/png, image/jpeg, image/jpg, application/pdf"
                      onChange={handleLetterheadUpload}
                      className="hidden" 
                    />
                    <button
                      type="button"
                      disabled={isProcessingUpload}
                      onClick={() => headerFileRef.current?.click()}
                      className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {isProcessingUpload ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-teal-600 border-t-transparent rounded-full animate-spin"></div>
                          <span>Optimizing...</span>
                        </>
                      ) : (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                          <span>Replace</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveLetterhead}
                      className="px-3 py-1.5 bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-semibold rounded-lg shadow-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div 
                  onClick={() => !isProcessingUpload && headerFileRef.current?.click()}
                  className="border-2 border-dashed border-teal-300 hover:border-teal-500 bg-teal-50/20 hover:bg-teal-50/50 rounded-xl p-6 text-center cursor-pointer transition-all"
                >
                  <input 
                    type="file" 
                    ref={headerFileRef}
                    accept="image/png, image/jpeg, image/jpg, application/pdf"
                    onChange={handleLetterheadUpload}
                    className="hidden" 
                  />
                  {isProcessingUpload ? (
                    <div className="py-2">
                      <div className="w-7 h-7 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                      <p className="text-xs font-bold text-teal-800">Optimizing letterhead for crystal-clear printing...</p>
                      <p className="text-[11px] text-slate-500">Compressing high-resolution image to prevent storage limits</p>
                    </div>
                  ) : (
                    <>
                      <Upload className="w-8 h-8 text-teal-600 mx-auto mb-2" />
                      <p className="text-xs font-bold text-slate-800">
                        Click to Upload Letterhead (PNG, JPG, JPEG or PDF)
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        High-resolution images will be automatically optimized for sharp display & fast saving
                      </p>
                    </>
                  )}
                </div>
              )}

              {/* Letterhead Configuration Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
                {/* Header Reserved Height */}
                <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">Reserved Top Height</label>
                  </div>
                  <div className="flex items-center gap-2">
                    <input 
                      type="number"
                      min={15}
                      max={80}
                      step={1}
                      value={header.letterheadHeight || 35}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        updateDraft((prev) => ({
                          ...prev,
                          detailedReportSettings: {
                            ...prev.detailedReportSettings!,
                            header: { ...prev.detailedReportSettings!.header, letterheadHeight: val }
                          },
                          detailedPageSetup: {
                            ...prev.detailedPageSetup!,
                            headerFooter: { ...prev.detailedPageSetup!.headerFooter, headerHeight: val }
                          }
                        }));
                      }}
                      className="w-24 text-xs bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                    <span className="text-xs font-medium text-slate-600">mm</span>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1">Height reserved for letterhead artwork (15 - 80 mm)</p>
                </div>

                {/* Artwork Mode */}
                <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Stationery Mode</label>
                  <select
                    value={header.letterheadMode || 'digital'}
                    onChange={(e) => {
                      const val = e.target.value as any;
                      updateDraft((prev) => ({
                        ...prev,
                        detailedReportSettings: {
                          ...prev.detailedReportSettings!,
                          header: { ...prev.detailedReportSettings!.header, letterheadMode: val }
                        }
                      }));
                    }}
                    className="w-full text-xs bg-white border border-slate-300 rounded-md py-1.5 px-2 text-slate-800"
                  >
                    <option value="digital">Digital Artwork (Print image on report)</option>
                    <option value="preprinted">Pre-printed Paper Pad (Keep blank space)</option>
                  </select>
                  <p className="text-[10px] text-slate-500 mt-1">Choose between digital graphic or physical paper pad</p>
                </div>

                {/* Multi-page Letterhead Option */}
                <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 flex flex-col justify-between">
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Subsequent Pages</label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input 
                      type="checkbox"
                      checked={draftSettings.detailedPageSetup?.headerFooter?.repeatHeader ?? true}
                      onChange={(e) => {
                        const val = e.target.checked;
                        updateDraft((prev) => ({
                          ...prev,
                          detailedPageSetup: {
                            ...prev.detailedPageSetup!,
                            headerFooter: { ...prev.detailedPageSetup!.headerFooter, repeatHeader: val }
                          }
                        }));
                      }}
                      className="rounded text-teal-600 focus:ring-teal-500"
                    />
                    <span>Repeat Header Space on Page 2+</span>
                  </label>
                  <p className="text-[10px] text-slate-500 mt-1">Leave space for letterhead on continuation sheets</p>
                </div>

                {/* Background Layer Placement */}
                <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Background Placement</label>
                  <select
                    value={header.letterheadPosition || 'full'}
                    onChange={(e) => {
                      const val = e.target.value as any;
                      updateDraft((prev) => ({
                        ...prev,
                        detailedReportSettings: {
                          ...prev.detailedReportSettings!,
                          header: { ...prev.detailedReportSettings!.header, letterheadPosition: val }
                        }
                      }));
                    }}
                    className="w-full text-xs bg-white border border-slate-300 rounded-md py-1.5 px-2 text-slate-800"
                  >
                    <option value="full">Full A4 Background (Recommended)</option>
                    <option value="top">Top Header Only</option>
                  </select>
                  <p className="text-[10px] text-slate-500 mt-1">Full A4 page background stationary layer</p>
                </div>

                {/* Background Opacity */}
                <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">Background Opacity</label>
                    <span className="text-xs font-mono font-bold text-teal-700">
                      {Math.round((header.letterheadOpacity ?? 1) * 100)}%
                    </span>
                  </div>
                  <input 
                    type="range"
                    min={0.2}
                    max={1}
                    step={0.05}
                    value={header.letterheadOpacity ?? 1}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      updateDraft((prev) => ({
                        ...prev,
                        detailedReportSettings: {
                          ...prev.detailedReportSettings!,
                          header: { ...prev.detailedReportSettings!.header, letterheadOpacity: val }
                        }
                      }));
                    }}
                    className="w-full accent-teal-600 cursor-pointer"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Adjust transparency behind report text</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-500 bg-slate-50 p-3 rounded-lg border border-slate-200">
              Letterhead is currently disabled. The system will print the official Laboratory Header text configured below.
            </div>
          )}
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. LABORATORY HEADER TEXT                                      */}
      {/* ============================================================== */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1 rounded bg-teal-600 text-white">
              <FileText className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2 className="text-xs font-bold text-slate-900">Laboratory Header Text</h2>
              <p className="text-[11px] text-slate-500">Laboratory title, address, helpline and contact details</p>
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input 
              type="checkbox"
              checked={header.printLabHeader ?? true}
              onChange={(e) => {
                const val = e.target.checked;
                updateDraft((prev) => ({
                  ...prev,
                  detailedReportSettings: {
                    ...prev.detailedReportSettings!,
                    header: { ...prev.detailedReportSettings!.header, printLabHeader: val }
                  }
                }));
              }}
              className="rounded text-teal-600 focus:ring-teal-500"
            />
            <span>Print Header Text</span>
          </label>
        </div>

        <div className="p-3.5 space-y-3">
          {/* Header Alignment & Font Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Text Alignment</label>
              <div className="flex rounded-lg border border-slate-300 p-0.5 bg-slate-50">
                {(['left', 'center', 'right'] as const).map((align) => (
                  <button
                    key={align}
                    type="button"
                    onClick={() => {
                      updateDraft((prev) => ({ ...prev, headerAlignment: align }));
                    }}
                    className={`flex-1 py-1 text-xs font-semibold rounded flex items-center justify-center gap-1 transition-all capitalize cursor-pointer ${
                      draftSettings.headerAlignment === align 
                        ? 'bg-teal-600 text-white shadow-xs' 
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {align === 'left' && <AlignLeft className="w-3.5 h-3.5" />}
                    {align === 'center' && <AlignCenter className="w-3.5 h-3.5" />}
                    {align === 'right' && <AlignRight className="w-3.5 h-3.5" />}
                    <span>{align}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Header Font</label>
              <select
                value={detailedPage.fonts?.labName?.fontFamily || 'Segoe UI'}
                onChange={(e) => {
                  const fam = e.target.value;
                  updateDraft((prev) => ({
                    ...prev,
                    detailedPageSetup: {
                      ...prev.detailedPageSetup!,
                      fonts: {
                        ...prev.detailedPageSetup!.fonts,
                        labName: { ...prev.detailedPageSetup!.fonts.labName, fontFamily: fam }
                      }
                    }
                  }));
                }}
                className="w-full text-xs bg-white border border-slate-300 rounded-md py-1.5 px-2 text-slate-800"
              >
                {COMMON_FONTS.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Lab Name Size</label>
              <div className="flex items-center gap-2">
                <input 
                  type="number"
                  min={14}
                  max={36}
                  value={draftSettings.pageSetup?.headerFontSize || 22}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    updateDraft((prev) => ({
                      ...prev,
                      pageSetup: { ...prev.pageSetup, headerFontSize: val }
                    }));
                  }}
                  className="w-20 text-xs bg-white border border-slate-300 rounded-md py-1.5 px-2 text-slate-800 font-mono"
                />
                <span className="text-xs text-slate-500">px</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Lab Name Color</label>
              <div className="flex items-center gap-2">
                <input 
                  type="color"
                  value={detailedPage.fonts?.labName?.color || '#004D40'}
                  onChange={(e) => {
                    const col = e.target.value;
                    updateDraft((prev) => ({
                      ...prev,
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        fonts: {
                          ...prev.detailedPageSetup!.fonts,
                          labName: { ...prev.detailedPageSetup!.fonts.labName, color: col }
                        }
                      }
                    }));
                  }}
                  className="w-8 h-8 rounded border border-slate-300 p-0.5 cursor-pointer"
                />
                <span className="text-xs font-mono text-slate-600">
                  {detailedPage.fonts?.labName?.color || '#004D40'}
                </span>
              </div>
            </div>
          </div>

          {/* Visibility Checkboxes */}
          <div className="pt-2 border-t border-slate-200">
            <span className="text-xs font-semibold text-slate-700 block mb-2">Display Elements in Header:</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { key: 'showLabName', label: 'Laboratory Name' },
                { key: 'showTagline', label: 'Tagline / Slogan' },
                { key: 'showAddress', label: 'Address' },
                { key: 'showPhone', label: 'Helpline / Phone' },
                { key: 'showEmail', label: 'Email Address' },
                { key: 'showWebsite', label: 'Website' },
                { key: 'showRegNumber', label: 'Registration Number' },
                { key: 'showAccreditation', label: 'NABL / ISO Accreditation' },
              ].map(({ key, label }) => (
                <label key={key} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer bg-slate-50 p-2 rounded-lg border border-slate-200 hover:bg-slate-100">
                  <input 
                    type="checkbox"
                    checked={(header as any)[key] ?? true}
                    onChange={(e) => {
                      const val = e.target.checked;
                      updateDraft((prev) => ({
                        ...prev,
                        detailedReportSettings: {
                          ...prev.detailedReportSettings!,
                          header: { ...prev.detailedReportSettings!.header, [key]: val }
                        }
                      }));
                    }}
                    className="rounded text-teal-600 focus:ring-teal-500"
                  />
                  <span className="truncate">{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Header Divider Line */}
          <div className="pt-2 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex items-center gap-2">
              <input 
                type="checkbox"
                id="headerBottomLine"
                checked={header.showHeaderLine ?? true}
                onChange={(e) => {
                  const val = e.target.checked;
                  updateDraft((prev) => ({
                    ...prev,
                    detailedReportSettings: {
                      ...prev.detailedReportSettings!,
                      header: { ...prev.detailedReportSettings!.header, showHeaderLine: val }
                    },
                    pageSetup: { ...prev.pageSetup, headerBottomLine: val }
                  }));
                }}
                className="rounded text-teal-600 focus:ring-teal-500"
              />
              <label htmlFor="headerBottomLine" className="text-xs font-semibold text-slate-700 cursor-pointer">
                Header Bottom Divider Line
              </label>
            </div>

            {header.showHeaderLine && (
              <>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-600">Style:</span>
                  <select
                    value={header.headerLineStyle || 'Solid'}
                    onChange={(e) => {
                      const val = e.target.value as any;
                      updateDraft((prev) => ({
                        ...prev,
                        detailedReportSettings: {
                          ...prev.detailedReportSettings!,
                          header: { ...prev.detailedReportSettings!.header, headerLineStyle: val }
                        }
                      }));
                    }}
                    className="text-xs bg-white border border-slate-300 rounded px-2 py-1"
                  >
                    <option value="Solid">Solid</option>
                    <option value="Double">Double</option>
                    <option value="Dotted">Dotted</option>
                    <option value="Dashed">Dashed</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-600">Thickness:</span>
                  <input 
                    type="number"
                    min={1}
                    max={6}
                    value={header.headerLineThickness || 2}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateDraft((prev) => ({
                        ...prev,
                        detailedReportSettings: {
                          ...prev.detailedReportSettings!,
                          header: { ...prev.detailedReportSettings!.header, headerLineThickness: val }
                        }
                      }));
                    }}
                    className="w-16 text-xs bg-white border border-slate-300 rounded px-2 py-1 font-mono"
                  />
                  <span className="text-xs text-slate-500">px</span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 3. FOOTER SETTINGS                                             */}
      {/* ============================================================== */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1 rounded bg-teal-600 text-white">
              <Layers className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2 className="text-xs font-bold text-slate-900">Footer & Page Numbering</h2>
              <p className="text-[11px] text-slate-500">Disclaimer text, compliance note and pagination format</p>
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input 
              type="checkbox"
              checked={footer.showFooter ?? true}
              onChange={(e) => {
                const val = e.target.checked;
                updateDraft((prev) => ({
                  ...prev,
                  detailedReportSettings: {
                    ...prev.detailedReportSettings!,
                    footer: { ...prev.detailedReportSettings!.footer, showFooter: val }
                  }
                }));
              }}
              className="rounded text-teal-600 focus:ring-teal-500"
            />
            <span>Enable Footer</span>
          </label>
        </div>

        <div className="p-3.5 space-y-3">
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Footer Disclaimer & Legal Note
            </label>
            <textarea
              rows={2}
              value={footer.disclaimerText || ''}
              onChange={(e) => {
                const val = e.target.value;
                updateDraft((prev) => ({
                  ...prev,
                  detailedReportSettings: {
                    ...prev.detailedReportSettings!,
                    footer: { ...prev.detailedReportSettings!.footer, disclaimerText: val }
                  },
                  footerDisclaimer: val
                }));
              }}
              placeholder="e.g. This is a computer-generated laboratory report. Results relate strictly to the specimen received..."
              className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-900 focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Page Numbering Format</label>
              <select
                value={footer.pageNumberFormat || 'Page 1 of 3'}
                onChange={(e) => {
                  const val = e.target.value as any;
                  updateDraft((prev) => ({
                    ...prev,
                    detailedReportSettings: {
                      ...prev.detailedReportSettings!,
                      footer: { ...prev.detailedReportSettings!.footer, pageNumberFormat: val }
                    }
                  }));
                }}
                className="w-full text-xs bg-white border border-slate-300 rounded-md py-1.5 px-2 text-slate-800"
              >
                <option value="Page 1 of 3">Page 1 of 3</option>
                <option value="Page 1">Page 1</option>
                <option value="1 / 3">1 / 3</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Page Number Position</label>
              <select
                value={footer.pageNumberPosition || 'Right'}
                onChange={(e) => {
                  const val = e.target.value as any;
                  updateDraft((prev) => ({
                    ...prev,
                    detailedReportSettings: {
                      ...prev.detailedReportSettings!,
                      footer: { ...prev.detailedReportSettings!.footer, pageNumberPosition: val }
                    }
                  }));
                }}
                className="w-full text-xs bg-white border border-slate-300 rounded-md py-1.5 px-2 text-slate-800"
              >
                <option value="Right">Right Aligned</option>
                <option value="Center">Center Aligned</option>
                <option value="Left">Left Aligned</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Footer Font Size</label>
              <div className="flex items-center gap-2">
                <input 
                  type="number"
                  min={8}
                  max={13}
                  value={detailedPage.fonts?.footer?.fontSize || 9}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    updateDraft((prev) => ({
                      ...prev,
                      detailedPageSetup: {
                        ...prev.detailedPageSetup!,
                        fonts: {
                          ...prev.detailedPageSetup!.fonts,
                          footer: { ...prev.detailedPageSetup!.fonts.footer, fontSize: val }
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
    </div>
  );
};
