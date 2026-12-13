/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Printer, 
  Download, 
  Share2, 
  FileText, 
  Sliders, 
  Check, 
  ExternalLink,
  Loader2,
  Copy,
  Sparkles,
  Info,
  QrCode
} from 'lucide-react';
import { LabSettings, PathologyReport } from '../../../types';
import { useLab } from '../../../context/LabContext';
import { downloadReportAsPdf, shareReportOnWhatsApp } from '../../../utils/pdfGenerator';

interface PdfPrintSectionProps {
  draftSettings: LabSettings;
  updateDraft: (updater: (prev: LabSettings) => LabSettings) => void;
}

export const PdfPrintSection: React.FC<PdfPrintSectionProps> = ({
  draftSettings,
  updateDraft,
}) => {
  const { reports } = useLab();
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const detailedPage = draftSettings.detailedPageSetup!;
  const pdfSettings = detailedPage.pdf || {
    enablePdfExport: true,
    defaultFolder: '',
    filenamePattern: '[PatientID]_[PatientName]_[Date]',
    includePatientId: true,
    includePatientName: true,
    includeReportDate: true,
    includeTestName: false,
  };
  const printSettings = detailedPage.print || {
    defaultPrinter: '',
    copies: 1,
    collate: true,
    printRange: 'All Pages',
    pageRange: '',
  };

  // Mock/sample report for interactive testing
  const sampleReport: PathologyReport = reports && reports.length > 0 ? reports[0] : {
    id: 'sample-report-01',
    reportNo: 'RPT-2026-0042',
    patientId: 'P-1002',
    patientRegNo: 'UHID-2026-8841',
    patientTitle: 'Mr.',
    patientName: 'Rameshwar Prasad',
    patientAge: 48,
    patientAgeUnit: 'Years',
    patientGender: 'Male',
    patientMobile: '9876543210',
    refDoctorId: 'doc-1',
    refDoctorName: 'Dr. Alok Verma, MD (Med)',
    centre: 'Main Branch (City Centre)',
    sampleDate: '2026-10-28',
    reportDate: '2026-10-28',
    billNo: 'INV-2026-0091',
    status: 'Verified',
    totalAmount: 950,
    discount: 0,
    paidAmount: 950,
    dueAmount: 0,
    paymentMode: 'UPI',
    technicianName: 'Vikram Singh, BMLT',
    pathologistName: 'Dr. S. K. Sharma, MD',
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    tests: [
      {
        testId: 't-cbc',
        testName: 'Complete Blood Count (CBC)',
        category: 'Hematology',
        type: 'PROFILE',
        price: 350,
        parameters: [
          {
            paramId: 'p-hb',
            paramName: 'Hemoglobin (Hb)',
            unit: 'g/dL',
            result: '14.2',
            maleRange: '13.0 - 17.0',
            femaleRange: '12.0 - 15.0',
            referenceRange: '13.0 - 17.0',
            resultType: 'Number',
            status: 'Normal',
          },
          {
            paramId: 'p-tlc',
            paramName: 'Total Leukocyte Count (TLC / WBC)',
            unit: '/cumm',
            result: '11800',
            maleRange: '4,000 - 11,000',
            femaleRange: '4,000 - 11,000',
            referenceRange: '4,000 - 11,000',
            resultType: 'Number',
            status: 'High',
            flag: 'HIGH',
          },
          {
            paramId: 'p-plt',
            paramName: 'Platelet Count',
            unit: 'lakh/cumm',
            result: '2.45',
            maleRange: '1.50 - 4.50',
            femaleRange: '1.50 - 4.50',
            referenceRange: '1.50 - 4.50',
            resultType: 'Number',
            status: 'Normal',
          }
        ]
      }
    ]
  };

  // 1. Download PDF Action using Server Vector Generator
  const handleTestDownloadPdf = async () => {
    setIsGeneratingPdf(true);
    setDownloadSuccess(false);

    try {
      // First try backend vector PDF endpoint
      const response = await fetch('/api/reports/generate-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          report: sampleReport,
          settings: draftSettings,
          format: 'base64',
          filename: `Test_${sampleReport.reportNo}.pdf`
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const b64 = data.base64 || data.pdfBase64;
        if (data.success && b64) {
          const byteCharacters = atob(b64);
          const byteNumbers = new Array(byteCharacters.length);
          for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
          }
          const byteArray = new Uint8Array(byteNumbers);
          const blob = new Blob([byteArray], { type: 'application/pdf' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = data.filename || `LabNexusPro_Report_${sampleReport.reportNo}.pdf`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 2000);
          setDownloadSuccess(true);
          setTimeout(() => setDownloadSuccess(false), 4000);
          setIsGeneratingPdf(false);
          return;
        }
      }

      // Client-side fallback if server responded with non-200
      await downloadReportAsPdf(sampleReport, draftSettings);
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 4000);
    } catch (err) {
      console.error('PDF generation error:', err);
      // Fallback
      await downloadReportAsPdf(sampleReport, draftSettings);
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 4000);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // 2. Direct Print Action
  const handleDirectPrint = () => {
    window.print();
  };

  // 3. Test WhatsApp Share
  const handleTestWhatsAppShare = async () => {
    await shareReportOnWhatsApp(sampleReport, draftSettings);
  };

  // Update PDF settings
  const updatePdfSettings = (partial: Partial<typeof pdfSettings>) => {
    updateDraft(prev => ({
      ...prev,
      detailedPageSetup: {
        ...prev.detailedPageSetup!,
        pdf: {
          ...(prev.detailedPageSetup?.pdf || pdfSettings),
          ...partial,
        }
      }
    }));
  };

  // Update Print settings
  const updatePrintSettings = (partial: Partial<typeof printSettings>) => {
    updateDraft(prev => ({
      ...prev,
      detailedPageSetup: {
        ...prev.detailedPageSetup!,
        print: {
          ...(prev.detailedPageSetup?.print || printSettings),
          ...partial,
        }
      }
    }));
  };

  return (
    <div className="space-y-6">
      {/* SECTION HEADER */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <Printer className="w-5 h-5 text-teal-600" />
            PDF Generation, Print & Digital Export
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Configure QR code direct PDF download, automated file naming patterns, direct browser printing, and WhatsApp sharing.
          </p>
        </div>
      </div>

      {/* 0. QR CODE REPORT DOWNLOAD SETTINGS */}
      {(() => {
        const isQrEnabled =
          draftSettings.pageSetup?.showQrCode !== false &&
          detailedPage.patientBox?.showQrCode !== false;
        const qrSizeMm =
          draftSettings.pageSetup?.qrCodeSizeMm ??
          detailedPage.patientBox?.qrCodeSizeMm ??
          20;

        const setQrEnabled = (enabled: boolean) => {
          updateDraft((prev) => ({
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
        };

        const setQrSize = (size: number) => {
          const clamped = Math.min(Math.max(size || 20, 14), 26);
          updateDraft((prev) => ({
            ...prev,
            pageSetup: {
              ...prev.pageSetup,
              qrCodeSizeMm: clamped,
            },
            detailedPageSetup: {
              ...prev.detailedPageSetup!,
              patientBox: {
                ...(prev.detailedPageSetup?.patientBox || { heightMm: 30, widthPercent: 100 }),
                qrCodeSizeMm: clamped,
              },
            },
          }));
        };

        return (
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="p-2 rounded-lg bg-teal-50 border border-teal-200 text-teal-700 shrink-0">
                  <QrCode className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800">Report QR Code (Direct PDF Download)</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Prints a scannable QR code on the patient box. Scanning it directly downloads the PDF report with uploaded letterhead (or blank letterhead space if not uploaded), without opening any webpage.
                  </p>
                </div>
              </div>

              <label className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg border border-teal-200 bg-teal-50/60 cursor-pointer select-none shrink-0">
                <input
                  type="checkbox"
                  checked={isQrEnabled}
                  onChange={(e) => setQrEnabled(e.target.checked)}
                  className="rounded text-teal-600 focus:ring-teal-500 h-4 w-4 cursor-pointer"
                />
                <span className="text-xs font-bold text-teal-900">
                  {isQrEnabled ? 'QR Code Enabled' : 'Enable QR Code'}
                </span>
              </label>
            </div>

            {isQrEnabled && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">QR Code Size</label>
                    <span className="text-xs font-mono font-bold text-teal-700">{qrSizeMm} mm</span>
                  </div>
                  <input
                    type="range"
                    min={14}
                    max={26}
                    step={1}
                    value={qrSizeMm}
                    onChange={(e) => setQrSize(Number(e.target.value))}
                    className="w-full accent-teal-600 cursor-pointer"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    Automatically fits within the patient details box (14 – 26 mm)
                  </p>
                </div>

                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex items-start gap-2">
                  <Info className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    <strong>Synced Output:</strong> Screen Preview, Browser Print, PDF Download, and QR Scan Download all apply your exact report settings and letterhead configuration.
                  </p>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* INTERACTIVE ACTION BAR (TEST YOUR SETTINGS IMMEDIATELY) */}
      <div className="bg-gradient-to-r from-teal-50 via-white to-emerald-50 p-5 rounded-xl border border-teal-200 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-teal-700" />
            <h4 className="text-sm font-bold text-teal-900">Instant PDF & Print Test Actions</h4>
          </div>
          <span className="text-[11px] text-teal-700 bg-teal-100/70 font-semibold px-2 py-0.5 rounded-full">
            100% Functional Test
          </span>
        </div>
        <p className="text-xs text-teal-800">
          Click any action below to test how your active report styling and layout render in real PDF and print outputs:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          {/* Download PDF button */}
          <button
            onClick={handleTestDownloadPdf}
            disabled={isGeneratingPdf}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs shadow-sm transition-all disabled:opacity-50"
          >
            {isGeneratingPdf ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating Vector PDF...
              </>
            ) : downloadSuccess ? (
              <>
                <Check className="w-4 h-4 text-emerald-300" />
                PDF Downloaded Successfully!
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                Download Sample PDF
              </>
            )}
          </button>

          {/* Direct Print button */}
          <button
            onClick={handleDirectPrint}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs shadow-sm transition-all"
          >
            <Printer className="w-4 h-4" />
            Test Browser Print (A4)
          </button>

          {/* Test WhatsApp share */}
          <button
            onClick={handleTestWhatsAppShare}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-sm transition-all"
          >
            <Share2 className="w-4 h-4" />
            Test WhatsApp Sharing
          </button>
        </div>
      </div>

      {/* 1. PDF FILENAME CONFIGURATOR */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div>
          <h4 className="text-sm font-bold text-slate-800">PDF Filename Pattern</h4>
          <p className="text-xs text-slate-500">Determine how downloaded report PDF files are automatically named.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-3">
            <label className="text-xs font-semibold text-slate-700 block">Preset Naming Formats</label>
            <div className="space-y-2">
              {[
                { label: '[PatientID]_[PatientName]_[Date].pdf', val: '[PatientID]_[PatientName]_[Date]' },
                { label: '[ReportNo]_[PatientName].pdf', val: '[ReportNo]_[PatientName]' },
                { label: '[PatientName]_[TestName]_[Date].pdf', val: '[PatientName]_[TestName]_[Date]' },
                { label: 'LabNexusPro_[ReportNo]_[PatientName].pdf', val: 'LabNexusPro_[ReportNo]_[PatientName]' },
              ].map(opt => (
                <label
                  key={opt.val}
                  className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer select-none transition-all ${
                    pdfSettings.filenamePattern === opt.val
                      ? 'border-teal-500 bg-teal-50/50 text-teal-900 font-medium'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="filenamePattern"
                    value={opt.val}
                    checked={pdfSettings.filenamePattern === opt.val}
                    onChange={() => updatePdfSettings({ filenamePattern: opt.val })}
                    className="text-teal-600 focus:ring-teal-500"
                  />
                  <span className="font-mono">{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
            <span className="text-xs font-bold text-slate-700">Filename Preview</span>
            <div className="p-3 bg-white rounded border border-slate-200 font-mono text-xs text-teal-700 break-all select-all">
              {pdfSettings.filenamePattern === '[ReportNo]_[PatientName]'
                ? `${sampleReport.reportNo}_${sampleReport.patientName.replace(/\s+/g, '_')}.pdf`
                : pdfSettings.filenamePattern === '[PatientName]_[TestName]_[Date]'
                ? `${sampleReport.patientName.replace(/\s+/g, '_')}_CBC_${sampleReport.reportDate}.pdf`
                : pdfSettings.filenamePattern === 'LabNexusPro_[ReportNo]_[PatientName]' || pdfSettings.filenamePattern === 'PathoXpert_[ReportNo]_[PatientName]'
                ? `LabNexusPro_${sampleReport.reportNo}_${sampleReport.patientName.replace(/\s+/g, '_')}.pdf`
                : `${sampleReport.patientRegNo}_${sampleReport.patientName.replace(/\s+/g, '_')}_${sampleReport.reportDate}.pdf`}
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-200">
              <span className="text-[11px] font-semibold text-slate-600">Sanitization Rules:</span>
              <ul className="text-[11px] text-slate-500 list-disc list-inside space-y-1">
                <li>Spaces are automatically converted to underscores (_).</li>
                <li>Special characters like slashes, colons, and quotes are removed.</li>
                <li>Prevents filename collisions across multiple saved downloads.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* 2. PHYSICAL PRINTING OPTIONS */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div>
          <h4 className="text-sm font-bold text-slate-800">Physical Print Presets</h4>
          <p className="text-xs text-slate-500">Configure default copies and print behavior for office and clinic printers.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1.5">Default Copies</label>
            <select
              value={printSettings.copies || 1}
              onChange={(e) => updatePrintSettings({ copies: parseInt(e.target.value) || 1 })}
              className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white focus:ring-teal-500"
            >
              <option value="1">1 Copy (Patient Only)</option>
              <option value="2">2 Copies (Patient + Lab Record)</option>
              <option value="3">3 Copies (Patient + Lab + Doctor)</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1.5">Default Color Mode</label>
            <div className="text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-700">
              Monochrome / Grayscale (High Contrast Clinical)
            </div>
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200">
            <div>
              <span className="text-xs font-semibold text-slate-700">Collate Pages</span>
              <p className="text-[10px] text-slate-500">Print multi-page sets in order</p>
            </div>
            <input
              type="checkbox"
              checked={printSettings.collate !== false}
              onChange={(e) => updatePrintSettings({ collate: e.target.checked })}
              className="rounded text-teal-600 focus:ring-teal-500 h-4 w-4"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
