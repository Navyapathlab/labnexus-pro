/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { 
  ZoomIn, 
  ZoomOut, 
  Maximize2, 
  ChevronLeft, 
  ChevronRight, 
  FileText, 
  Layers, 
  Printer, 
  Sparkles,
  Check,
  Minimize2,
  X
} from 'lucide-react';
import { PathologyReport, LabSettings } from '../../../types';
import { paginateReportTests, ReportPageData } from '../../../utils/reportPaginator';
import { ReportA4Sheet } from '../../report/ReportA4Sheet';
import { useLab } from '../../../context/LabContext';

interface ReportLivePreviewPanelProps {
  draftSettings: LabSettings;
}

// High-fidelity sample report 1: Standard CBC with abnormal parameters
const SAMPLE_REPORT_CBC: PathologyReport = {
  id: 'preview-cbc-001',
  reportNo: 'RPT-2026-0089',
  patientId: 'PT-10089',
  patientRegNo: 'UHID-2026-4412',
  patientTitle: 'Mr.',
  patientName: 'Sunil Kumar Gupta',
  patientAge: 42,
  patientAgeUnit: 'Years',
  patientGender: 'Male',
  patientMobile: '9876543210',
  refDoctorId: 'doc-1',
  refDoctorName: 'Dr. S. K. Verma, MD (Med)',
  centre: 'LabNexus Pro Diagnostics (Central)',
  sampleDate: '2026-10-28',
  reportDate: '2026-10-28',
  billNo: 'INV-2026-1029',
  status: 'Verified',
  totalAmount: 650,
  discount: 0,
  paidAmount: 650,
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
          result: '10.8',
          maleRange: '13.0 - 17.0',
          femaleRange: '12.0 - 15.0',
          referenceRange: '13.0 - 17.0',
          resultType: 'Number',
          status: 'Low',
          flag: 'LOW',
        },
        {
          paramId: 'p-tlc',
          paramName: 'Total Leukocyte Count (TLC / WBC)',
          unit: '/cumm',
          result: '12800',
          maleRange: '4,000 - 11,000',
          femaleRange: '4,000 - 11,000',
          referenceRange: '4,000 - 11,000',
          resultType: 'Number',
          status: 'High',
          flag: 'HIGH',
        },
        {
          paramId: 'p-neutro',
          paramName: 'Neutrophils',
          unit: '%',
          result: '76',
          maleRange: '40 - 75',
          femaleRange: '40 - 75',
          referenceRange: '40 - 75',
          resultType: 'Number',
          status: 'High',
          flag: 'HIGH',
        },
        {
          paramId: 'p-lympho',
          paramName: 'Lymphocytes',
          unit: '%',
          result: '18',
          maleRange: '20 - 45',
          femaleRange: '20 - 45',
          referenceRange: '20 - 45',
          resultType: 'Number',
          status: 'Low',
          flag: 'LOW',
        },
        {
          paramId: 'p-eosino',
          paramName: 'Eosinophils',
          unit: '%',
          result: '03',
          maleRange: '01 - 06',
          femaleRange: '01 - 06',
          referenceRange: '01 - 06',
          resultType: 'Number',
          status: 'Normal',
        },
        {
          paramId: 'p-mono',
          paramName: 'Monocytes',
          unit: '%',
          result: '03',
          maleRange: '02 - 10',
          femaleRange: '02 - 10',
          referenceRange: '02 - 10',
          resultType: 'Number',
          status: 'Normal',
        },
        {
          paramId: 'p-baso',
          paramName: 'Basophils',
          unit: '%',
          result: '00',
          maleRange: '00 - 01',
          femaleRange: '00 - 01',
          referenceRange: '00 - 01',
          resultType: 'Number',
          status: 'Normal',
        },
        {
          paramId: 'p-rbc',
          paramName: 'Total RBC Count',
          unit: 'mil/cumm',
          result: '4.20',
          maleRange: '4.50 - 5.50',
          femaleRange: '3.80 - 4.80',
          referenceRange: '4.50 - 5.50',
          resultType: 'Number',
          status: 'Low',
          flag: 'LOW',
        },
        {
          paramId: 'p-plt',
          paramName: 'Platelet Count',
          unit: 'lakh/cumm',
          result: '2.10',
          maleRange: '1.50 - 4.50',
          femaleRange: '1.50 - 4.50',
          referenceRange: '1.50 - 4.50',
          resultType: 'Number',
          status: 'Normal',
        },
        {
          paramId: 'p-pcv',
          paramName: 'Packed Cell Volume (PCV)',
          unit: '%',
          result: '34.5',
          maleRange: '40 - 50',
          femaleRange: '36 - 46',
          referenceRange: '40 - 50',
          resultType: 'Number',
          status: 'Low',
          flag: 'LOW',
        },
        {
          paramId: 'p-mcv',
          paramName: 'MCV',
          unit: 'fL',
          result: '82.1',
          maleRange: '80 - 100',
          femaleRange: '80 - 100',
          referenceRange: '80 - 100',
          resultType: 'Number',
          status: 'Normal',
        },
        {
          paramId: 'p-mch',
          paramName: 'MCH',
          unit: 'pg',
          result: '25.7',
          maleRange: '27 - 32',
          femaleRange: '27 - 32',
          referenceRange: '27 - 32',
          resultType: 'Number',
          status: 'Low',
          flag: 'LOW',
        },
        {
          paramId: 'p-mchc',
          paramName: 'MCHC',
          unit: 'g/dL',
          result: '31.3',
          maleRange: '32 - 36',
          femaleRange: '32 - 36',
          referenceRange: '32 - 36',
          resultType: 'Number',
          status: 'Low',
          flag: 'LOW',
        },
        {
          paramId: 'p-rdw',
          paramName: 'RDW - CV',
          unit: '%',
          result: '15.6',
          maleRange: '11.5 - 14.5',
          femaleRange: '11.5 - 14.5',
          referenceRange: '11.5 - 14.5',
          resultType: 'Number',
          status: 'High',
          flag: 'HIGH',
        }
      ],
      comments: 'Microcytic hypochromic blood picture with mild neutrophilic leukocytosis. Advised: Serum Iron Studies & Ferritin correlation.'
    }
  ]
};

// High-fidelity sample report 2: Multi-profile CBC + LFT + KFT (spans 2 pages for testing multi-page pagination)
const SAMPLE_REPORT_MULTIPAGE: PathologyReport = {
  ...SAMPLE_REPORT_CBC,
  id: 'preview-comprehensive-002',
  reportNo: 'RPT-2026-0090',
  tests: [
    ...SAMPLE_REPORT_CBC.tests,
    {
      testId: 't-lft',
      testName: 'Liver Function Test (LFT)',
      category: 'Biochemistry',
      type: 'PROFILE',
      price: 650,
      parameters: [
        {
          paramId: 'p-bili-tot',
          paramName: 'Bilirubin Total',
          unit: 'mg/dL',
          result: '1.4',
          maleRange: '0.2 - 1.2',
          femaleRange: '0.2 - 1.2',
          referenceRange: '0.2 - 1.2',
          resultType: 'Number',
          status: 'High',
          flag: 'HIGH',
        },
        {
          paramId: 'p-bili-dir',
          paramName: 'Bilirubin Direct',
          unit: 'mg/dL',
          result: '0.45',
          maleRange: '0.0 - 0.3',
          femaleRange: '0.0 - 0.3',
          referenceRange: '0.0 - 0.3',
          resultType: 'Number',
          status: 'High',
          flag: 'HIGH',
        },
        {
          paramId: 'p-sgot',
          paramName: 'SGOT / AST',
          unit: 'U/L',
          result: '48',
          maleRange: '10 - 40',
          femaleRange: '10 - 35',
          referenceRange: '10 - 40',
          resultType: 'Number',
          status: 'High',
          flag: 'HIGH',
        },
        {
          paramId: 'p-sgpt',
          paramName: 'SGPT / ALT',
          unit: 'U/L',
          result: '56',
          maleRange: '10 - 45',
          femaleRange: '10 - 35',
          referenceRange: '10 - 45',
          resultType: 'Number',
          status: 'High',
          flag: 'HIGH',
        },
        {
          paramId: 'p-alp',
          paramName: 'Alkaline Phosphatase (ALP)',
          unit: 'U/L',
          result: '112',
          maleRange: '40 - 130',
          femaleRange: '40 - 130',
          referenceRange: '40 - 130',
          resultType: 'Number',
          status: 'Normal',
        },
        {
          paramId: 'p-prot-tot',
          paramName: 'Total Protein',
          unit: 'g/dL',
          result: '7.1',
          maleRange: '6.4 - 8.3',
          femaleRange: '6.4 - 8.3',
          referenceRange: '6.4 - 8.3',
          resultType: 'Number',
          status: 'Normal',
        },
        {
          paramId: 'p-alb',
          paramName: 'Serum Albumin',
          unit: 'g/dL',
          result: '4.2',
          maleRange: '3.5 - 5.0',
          femaleRange: '3.5 - 5.0',
          referenceRange: '3.5 - 5.0',
          resultType: 'Number',
          status: 'Normal',
        }
      ]
    },
    {
      testId: 't-kft',
      testName: 'Kidney Function Test (KFT / RFT)',
      category: 'Biochemistry',
      type: 'PROFILE',
      price: 600,
      parameters: [
        {
          paramId: 'p-urea',
          paramName: 'Blood Urea',
          unit: 'mg/dL',
          result: '28.4',
          maleRange: '15 - 45',
          femaleRange: '15 - 45',
          referenceRange: '15 - 45',
          resultType: 'Number',
          status: 'Normal',
        },
        {
          paramId: 'p-creat',
          paramName: 'Serum Creatinine',
          unit: 'mg/dL',
          result: '1.05',
          maleRange: '0.7 - 1.3',
          femaleRange: '0.6 - 1.1',
          referenceRange: '0.7 - 1.3',
          resultType: 'Number',
          status: 'Normal',
        },
        {
          paramId: 'p-uric',
          paramName: 'Serum Uric Acid',
          unit: 'mg/dL',
          result: '5.8',
          maleRange: '3.5 - 7.2',
          femaleRange: '2.6 - 6.0',
          referenceRange: '3.5 - 7.2',
          resultType: 'Number',
          status: 'Normal',
        }
      ]
    }
  ]
};

export const ReportLivePreviewPanel: React.FC<ReportLivePreviewPanelProps> = ({
  draftSettings,
}) => {
  const { reports } = useLab();
  const [selectedSampleType, setSelectedSampleType] = useState<'cbc' | 'multipage' | 'real'>('cbc');
  const [selectedRealReportIndex, setSelectedRealReportIndex] = useState<number>(0);
  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  const [zoomLevel, setZoomLevel] = useState<number>(85); // 85% default fits nicely
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Active report object
  const activeReport = useMemo(() => {
    if (selectedSampleType === 'real' && reports && reports.length > 0) {
      return reports[selectedRealReportIndex] || reports[0];
    }
    if (selectedSampleType === 'multipage') {
      return SAMPLE_REPORT_MULTIPAGE;
    }
    return SAMPLE_REPORT_CBC;
  }, [selectedSampleType, selectedRealReportIndex, reports]);

  // Paginated pages calculated live
  const paginatedPages = useMemo(() => {
    return paginateReportTests(activeReport, draftSettings.pageSetup);
  }, [activeReport, draftSettings]);

  // Ensure activePageIndex stays within bounds
  const currentPageIndex = Math.min(activePageIndex, Math.max(0, paginatedPages.length - 1));
  const currentPageData = paginatedPages[currentPageIndex] || {
    pageNumber: 1,
    totalPages: 1,
    isFirstPage: true,
    isLastPage: true,
    testGroups: [],
    hasFullHeader: true,
    hasPatientBox: true,
    hasMiniHeader: false,
    hasSignatures: true,
    hasNotes: true,
  };

  const handleZoomIn = () => setZoomLevel(prev => Math.min(130, prev + 10));
  const handleZoomOut = () => setZoomLevel(prev => Math.max(50, prev - 10));
  const handleZoomReset = () => setZoomLevel(85);

  const previewContent = (
    <div className="flex flex-col h-full bg-slate-100 rounded-xl overflow-hidden border border-slate-200">
      {/* PREVIEW TOOLBAR */}
      <div className="p-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
        {/* Sample Switcher */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-teal-600" />
            Report:
          </span>
          <select
            value={selectedSampleType}
            onChange={(e) => {
              setSelectedSampleType(e.target.value as any);
              setActivePageIndex(0);
            }}
            className="text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-500"
          >
            <option value="cbc">Sample CBC (1 Page)</option>
            <option value="multipage">Comprehensive CBC + LFT + KFT (Multi-page)</option>
            {reports && reports.length > 0 && (
              <option value="real">Real Patient Reports ({reports.length} available)</option>
            )}
          </select>

          {selectedSampleType === 'real' && reports && reports.length > 1 && (
            <select
              value={selectedRealReportIndex}
              onChange={(e) => {
                setSelectedRealReportIndex(parseInt(e.target.value) || 0);
                setActivePageIndex(0);
              }}
              className="text-xs px-2 py-1.5 border border-slate-200 rounded-lg bg-slate-50 font-medium text-slate-700"
            >
              {reports.map((r, idx) => (
                <option key={r.id} value={idx}>
                  {r.patientName} ({r.reportNo})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Page navigation & Zoom controls */}
        <div className="flex items-center gap-2">
          {/* Pagination */}
          <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1">
            <button
              onClick={() => setActivePageIndex(prev => Math.max(0, prev - 1))}
              disabled={currentPageIndex === 0}
              className="p-1 text-slate-600 hover:text-teal-600 disabled:opacity-30 disabled:hover:text-slate-600"
              title="Previous Page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono font-medium text-slate-700 px-1">
              Page {currentPageIndex + 1} of {paginatedPages.length}
            </span>
            <button
              onClick={() => setActivePageIndex(prev => Math.min(paginatedPages.length - 1, prev + 1))}
              disabled={currentPageIndex >= paginatedPages.length - 1}
              className="p-1 text-slate-600 hover:text-teal-600 disabled:opacity-30 disabled:hover:text-slate-600"
              title="Next Page"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Zoom controls */}
          <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg px-1.5 py-1">
            <button
              onClick={handleZoomOut}
              className="p-1 text-slate-600 hover:text-teal-600 rounded"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleZoomReset}
              className="text-[11px] font-mono text-slate-700 hover:text-teal-600 px-1 font-semibold"
              title="Reset Zoom (85%)"
            >
              {zoomLevel}%
            </button>
            <button
              onClick={handleZoomIn}
              className="p-1 text-slate-600 hover:text-teal-600 rounded"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Fullscreen button */}
          <button
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-1.5 text-slate-600 hover:text-teal-600 bg-slate-50 border border-slate-200 rounded-lg transition-colors hidden sm:block"
            title={isFullscreen ? 'Exit Fullscreen' : 'Expand Fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* A4 CANVAS CONTAINER */}
      <div className="flex-1 overflow-auto p-4 sm:p-6 flex justify-center items-start">
        <div 
          style={{ 
            transform: `scale(${zoomLevel / 100})`, 
            transformOrigin: 'top center',
            transition: 'transform 0.15s ease-out'
          }}
          className="shadow-2xl rounded-sm transition-all"
        >
          <ReportA4Sheet
            page={currentPageData}
            report={activeReport}
            settings={draftSettings}
            isPrintOrCapture={false}
          />
        </div>
      </div>

      {/* FOOTER STATUS BAR */}
      <div className="px-4 py-2 bg-white border-t border-slate-200 text-[11px] text-slate-500 flex items-center justify-between flex-shrink-0">
        <span className="truncate">
          Format: {draftSettings.detailedPageSetup?.paper?.paperSize || 'A4'} •{' '}
          Spacing: {draftSettings.pageSetup?.rowSpacing || 'Standard'} •{' '}
          Table: {draftSettings.detailedPageSetup?.tableBorder?.borderStyle || 'Full Border'}
        </span>
        <span className="font-medium text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
          Live Sync Active
        </span>
      </div>
    </div>
  );

  // Fullscreen rendering
  if (isFullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-black/70 p-4 sm:p-6 flex flex-col justify-center">
        <div className="w-full h-full max-w-6xl mx-auto shadow-2xl">
          {previewContent}
        </div>
      </div>
    );
  }

  return previewContent;
};
