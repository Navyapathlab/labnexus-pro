/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Printer, 
  X, 
  FileText, 
  FileDown, 
  Check, 
  Palette, 
  Layers, 
  AlertCircle,
  Sparkles,
  Settings,
  ShieldCheck
} from 'lucide-react';
import { PathologyReport, LabSettings } from '../../types';
import { downloadReportAsPdf } from '../../utils/pdfGenerator';

interface PrintDialogProps {
  isOpen: boolean;
  onClose: () => void;
  report: PathologyReport;
  settings: LabSettings;
  onExecutePrint: (options: {
    usePreprintedStationery: boolean;
    colorMode: 'colour' | 'non-colour';
    pageSelection: 'all' | 'first';
  }) => void;
}

export const PrintDialog: React.FC<PrintDialogProps> = ({
  isOpen,
  onClose,
  report,
  settings,
  onExecutePrint,
}) => {
  const defaultPreprinted = !(
    (settings.detailedReportSettings?.header?.printLabHeader ?? false) &&
    (settings.pageSetup?.showHeader !== false)
  );
  const defaultColorMode: 'colour' | 'non-colour' =
    (settings.previewColorMode || settings.pageSetup?.previewColorMode || 'non-colour') === 'colour'
      ? 'colour'
      : 'non-colour';

  const [usePreprintedStationery, setUsePreprintedStationery] = useState<boolean>(defaultPreprinted);
  const [colorMode, setColorMode] = useState<'colour' | 'non-colour'>(defaultColorMode);
  const [pageSelection, setPageSelection] = useState<'all' | 'first'>('all');
  const [isDownloading, setIsDownloading] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setUsePreprintedStationery(
        !(
          (settings.detailedReportSettings?.header?.printLabHeader ?? false) &&
          (settings.pageSetup?.showHeader !== false)
        )
      );
      setColorMode(
        (settings.previewColorMode || settings.pageSetup?.previewColorMode || 'non-colour') === 'colour'
          ? 'colour'
          : 'non-colour'
      );
      setPageSelection('all');
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handlePrintClick = () => {
    onExecutePrint({
      usePreprintedStationery,
      colorMode,
      pageSelection,
    });
  };

  const handleDownloadClick = async () => {
    setIsDownloading(true);
    try {
      const cleanName = (report.patientName || 'Patient').replace(/[^a-zA-Z0-9]/g, '_');
      const filename = `${cleanName}_Report_${report.reportNo || report.id.slice(-6)}.pdf`;
      await downloadReportAsPdf(report, settings, filename);
    } catch (e) {
      console.error('Download error:', e);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div 
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-teal-700 to-teal-800 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/10 rounded-xl backdrop-blur-md">
              <Printer className="w-5 h-5 text-teal-200" />
            </div>
            <div>
              <h3 className="font-bold text-base leading-tight">Print Diagnostic Report</h3>
              <p className="text-xs text-teal-100/90 mt-0.5">
                {report.patientName} · {report.reportNo || 'PX-REPORT'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-teal-100 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 text-slate-800">
          {/* Option 1: Stationery Type */}
          <div>
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-2">
              1. Paper Stationery & Letterhead
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setUsePreprintedStationery(false)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  !usePreprintedStationery 
                    ? 'border-teal-600 bg-teal-50/60 ring-1 ring-teal-600' 
                    : 'border-slate-200 hover:border-slate-300 bg-slate-50/60'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-slate-900">Plain A4 Paper</span>
                  {!usePreprintedStationery && <Check className="w-4 h-4 text-teal-600" />}
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Prints full laboratory name, contact details & header artwork.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setUsePreprintedStationery(true)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  usePreprintedStationery 
                    ? 'border-teal-600 bg-teal-50/60 ring-1 ring-teal-600' 
                    : 'border-slate-200 hover:border-slate-300 bg-slate-50/60'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-slate-900">Pre-Printed Pad</span>
                  {usePreprintedStationery && <Check className="w-4 h-4 text-teal-600" />}
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Leaves top blank margin to fit physical doctor pad stationery.
                </p>
              </button>
            </div>
          </div>

          {/* Option 2: Color Mode */}
          <div>
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-2">
              2. Print Color Mode
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setColorMode('non-colour')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  colorMode === 'non-colour' 
                    ? 'border-teal-600 bg-teal-50/60 ring-1 ring-teal-600' 
                    : 'border-slate-200 hover:border-slate-300 bg-slate-50/60'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-slate-900">Black & White (Grayscale)</span>
                  {colorMode === 'non-colour' && <Check className="w-4 h-4 text-teal-600" />}
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  High-contrast crisp black text; ideal for laser printers.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setColorMode('colour')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  colorMode === 'colour' 
                    ? 'border-teal-600 bg-teal-50/60 ring-1 ring-teal-600' 
                    : 'border-slate-200 hover:border-slate-300 bg-slate-50/60'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-slate-900">Full Color</span>
                  {colorMode === 'colour' && <Check className="w-4 h-4 text-teal-600" />}
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Color banners, doctor signatures & highlighted abnormal flags.
                </p>
              </button>
            </div>
          </div>

          {/* Option 3: Page Selection */}
          <div>
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-2">
              3. Pages to Print
            </label>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer bg-slate-50 p-2.5 rounded-xl border border-slate-200 flex-1">
                <input 
                  type="radio"
                  name="pageSelect"
                  checked={pageSelection === 'all'}
                  onChange={() => setPageSelection('all')}
                  className="text-teal-600 focus:ring-teal-500"
                />
                <span>Print All Pages (Recommended)</span>
              </label>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer bg-slate-50 p-2.5 rounded-xl border border-slate-200 flex-1">
                <input 
                  type="radio"
                  name="pageSelect"
                  checked={pageSelection === 'first'}
                  onChange={() => setPageSelection('first')}
                  className="text-teal-600 focus:ring-teal-500"
                />
                <span>Page 1 Only</span>
              </label>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleDownloadClick}
            disabled={isDownloading}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 hover:text-slate-900 hover:bg-slate-200/70 border border-slate-300 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <FileDown className="w-4 h-4 text-teal-600" />
            <span>{isDownloading ? 'Downloading...' : 'Download Text PDF'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-200/50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handlePrintClick}
              className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 active:bg-teal-800 shadow-md shadow-teal-700/20 flex items-center gap-2 transition-all cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Open System Print Dialog</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
