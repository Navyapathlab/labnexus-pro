import React, { useRef, useState, useEffect, useMemo } from 'react';
import { useLab } from '../../context/LabContext';
import { 
  X, 
  Printer, 
  Share2, 
  MessageSquare, 
  Edit3, 
  Download, 
  CheckCircle2, 
  ShieldCheck, 
  Activity,
  ArrowUp,
  ArrowDown,
  Layers,
  FileText,
  Loader2,
  FileDown,
  Plus
} from 'lucide-react';
import { PathologyReport } from '../../types';
import { paginateReportTests, ReportPageData } from '../../utils/reportPaginator';
import { downloadReportAsPdf, shareReportOnWhatsApp, syncAllCanonicalPdfs } from '../../utils/pdfGenerator';
import { ReportA4Sheet } from './ReportA4Sheet';
import { PrintDialog } from '../common/PrintDialog';

export const ReportPreviewModal: React.FC = () => {
  const { 
    activeReportForPreview, 
    setActiveReportForPreview, 
    setActiveReportForEditing,
    setActiveTab, 
    settings,
    currentUser,
    saveReport,
    t 
  } = useLab();

  const printAreaRef = useRef<HTMLDivElement>(null);
  const stagingAreaRef = useRef<HTMLDivElement>(null);
  const [selectedPageView, setSelectedPageView] = useState<'all' | number>('all');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfStatusNotice, setPdfStatusNotice] = useState<string | null>(null);
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [selectedPrintTestIds, setSelectedPrintTestIds] = useState<string[]>([]);
  const [testCommentVisibility, setTestCommentVisibility] = useState<Record<string, boolean>>({});
  
  // Print options dialog state
  const [isPrintDialogOpen, setIsPrintDialogOpen] = useState<boolean>(false);
  const [printOverrideSettings, setPrintOverrideSettings] = useState<any>(null);

  // Quick comment editor modal state
  const [editingCommentTestId, setEditingCommentTestId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState<string>('');

  // Automatically initialize all tests as selected for printing and comments visibility
  useEffect(() => {
    if (activeReportForPreview?.tests) {
      setSelectedPrintTestIds(activeReportForPreview.tests.map((t) => t.testId));
      const commentsMap: Record<string, boolean> = {};
      activeReportForPreview.tests.forEach((t) => {
        commentsMap[t.testId] = t.showComments !== false;
      });
      setTestCommentVisibility((prev) => ({
        ...prev,
        ...commentsMap,
      }));
    }
  }, [
    activeReportForPreview?.id, 
    activeReportForPreview?.reportNo,
    JSON.stringify(activeReportForPreview?.tests?.map(t => ({ id: t.testId, c: t.comments, sc: t.showComments })))
  ]);

  // Dynamic printable report containing ONLY the user-checked tests and comment preferences
  const report = useMemo(() => {
    if (!activeReportForPreview) return null;
    const filteredTests = (activeReportForPreview.tests || [])
      .filter((t) => selectedPrintTestIds.includes(t.testId))
      .map((t) => {
        const commentText = t.comments?.trim() || `Clinical correlation is recommended for ${t.testName}. Results to be evaluated in clinical context.`;
        const isVisible = testCommentVisibility[t.testId] !== undefined
          ? testCommentVisibility[t.testId]
          : (t.showComments !== false);
        return {
          ...t,
          comments: commentText,
          showComments: isVisible,
        };
      });
    return {
      ...activeReportForPreview,
      tests: filteredTests.length > 0 ? filteredTests : activeReportForPreview.tests,
    };
  }, [activeReportForPreview, selectedPrintTestIds, testCommentVisibility]);

  // When user previews the report, automatically generate & cache the exact PDF(s) on the server
  // so that direct report download links and QR scans serve the authentic, high-fidelity PDF.
  useEffect(() => {
    if (!report?.reportNo || !settings) return;

    const timer = setTimeout(async () => {
      try {
        const pageElements = Array.from(
          stagingAreaRef.current?.querySelectorAll<HTMLElement>('.report-a4-page') || []
        );
        if (pageElements.length > 0) {
          await syncAllCanonicalPdfs(report, settings, pageElements, currentUser?.id);
        }
      } catch (err) {
        console.warn('Auto-caching preview PDF:', err);
      }
    }, 650);

    return () => clearTimeout(timer);
  }, [report, settings, currentUser?.id]);

  const togglePrintTest = (testId: string) => {
    setSelectedPrintTestIds((prev) => {
      if (prev.includes(testId)) {
        if (prev.length === 1) return prev; // Keep at least one test selected
        return prev.filter((id) => id !== testId);
      } else {
        return [...prev, testId];
      }
    });
  };

  const toggleTestComment = (testId: string) => {
    setTestCommentVisibility((prev) => ({
      ...prev,
      [testId]: !prev[testId],
    }));
  };

  const selectAllPrintTests = () => {
    if (activeReportForPreview?.tests) {
      setSelectedPrintTestIds(activeReportForPreview.tests.map((t) => t.testId));
    }
  };

  const toggleAllComments = () => {
    if (!activeReportForPreview?.tests) return;
    const allActive = activeReportForPreview.tests.every(
      (t) => testCommentVisibility[t.testId]
    );
    const updatedMap: Record<string, boolean> = {};
    activeReportForPreview.tests.forEach((t) => {
      updatedMap[t.testId] = !allActive;
    });
    setTestCommentVisibility(updatedMap);
  };

  const handleOpenCommentEditor = (testId: string, currentComment?: string) => {
    setEditingCommentTestId(testId);
    setEditingCommentText(currentComment || '');
  };

  const handleSaveTestComment = () => {
    if (!editingCommentTestId || !activeReportForPreview) return;
    const updatedTests = activeReportForPreview.tests.map((t) => {
      if (t.testId === editingCommentTestId) {
        return {
          ...t,
          comments: editingCommentText.trim() || undefined,
          showComments: true,
        };
      }
      return t;
    });
    const updatedReport = {
      ...activeReportForPreview,
      tests: updatedTests,
    };
    saveReport(updatedReport);
    setActiveReportForPreview(updatedReport);
    setTestCommentVisibility((prev) => ({
      ...prev,
      [editingCommentTestId]: Boolean(editingCommentText.trim()),
    }));
    setEditingCommentTestId(null);
  };

  const handlePrint = () => {
    if (!activeReportForPreview || !report) return;
    setIsPrintDialogOpen(true);
  };

  const handleExecutePrint = (options: {
    usePreprintedStationery: boolean;
    colorMode: 'colour' | 'non-colour';
    pageSelection: 'all' | 'first';
  }) => {
    setIsPrintDialogOpen(false);
    if (!activeReportForPreview || !report) return;

    if (activeReportForPreview.status !== 'Printed' && activeReportForPreview.status !== 'Verified') {
      const updated: PathologyReport = { ...activeReportForPreview, status: 'Printed' };
      saveReport(updated);
      setActiveReportForPreview(updated);
    }

    if (options.pageSelection === 'first') {
      setSelectedPageView(1);
    } else {
      setSelectedPageView('all');
    }

    if (options.usePreprintedStationery || options.colorMode) {
      const cloned: any = JSON.parse(JSON.stringify(settings));
      if (options.usePreprintedStationery) {
        if (!cloned.detailedReportSettings) cloned.detailedReportSettings = {};
        if (!cloned.detailedReportSettings.header) cloned.detailedReportSettings.header = {};
        cloned.detailedReportSettings.header.printLabHeader = false;
        if (cloned.pageSetup) cloned.pageSetup.showHeader = false;
      }
      cloned.previewColorMode = options.colorMode;
      if (cloned.pageSetup) cloned.pageSetup.previewColorMode = options.colorMode;
      setPrintOverrideSettings(cloned);
    }

    setTimeout(() => {
      window.print();
      setTimeout(() => {
        setPrintOverrideSettings(null);
      }, 1000);
    }, 150);
  };

  useEffect(() => {
    if (activeReportForPreview) {
      document.body.classList.add('report-modal-open');
    } else {
      document.body.classList.remove('report-modal-open');
    }
    return () => {
      document.body.classList.remove('report-modal-open');
    };
  }, [activeReportForPreview]);

  // Desktop keyboard shortcuts: Escape to close, Ctrl+P to print
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!activeReportForPreview) return;
      if (e.key === 'Escape') {
        setActiveReportForPreview(null);
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
        e.preventDefault();
        handlePrint();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeReportForPreview]);

  if (!activeReportForPreview || !report) return null;
  const pageSetup = settings?.pageSetup || {
    paperSize: 'A4',
    orientation: 'Portrait',
    marginTop: 30,
    marginBottom: 30,
    marginLeft: 10,
    marginRight: 10,
    borderType: 'None',
    borderThickness: 1,
    borderStyle: 'Solid',
    headerHeight: 35,
    footerHeight: 25,
    showHeader: false,
    showFooter: true,
    headerBottomLine: false,
    headerBottomThickness: 1,
    showPageNumber: true,
    pageNumberFormat: 'Page 1 of 2',
    pageNumberPosition: 'FooterRight',
    autoPageBreak: true,
    fontFamily: 'times',
    fontSizeScale: 'standard',
    rowSpacing: 'comfortable',
    headerToInfoGap: 5,
    infoToTestGap: 5,
    testSectionGap: 5,
    testHeadingBg: false,
    testHeadingUppercase: true,
    testHeadingBold: true,
    previewColorMode: 'non-colour',
    patientBoxHeight: 30,
    patientBoxWidth: 100
  };
  const patientFields = settings?.patientFields || {
    patientName: true,
    ageGender: true,
    patientRegNo: true,
    refDoctor: true,
    sampleDate: true,
    reportDate: true,
    centre: true,
    billNo: true,
    mobile: false
  };
  const columns = settings?.columns || {
    parameter: { show: true, width: 35, align: 'left' },
    result: { show: true, width: 22, align: 'left' },
    unit: { show: true, width: 15, align: 'left' },
    referenceRange: { show: true, width: 28, align: 'left' },
    flag: { show: false, width: 0, align: 'center' },
  };
  const watermark = settings?.watermark || { enabled: false, type: 'None', text: '', opacity: 0.1, fontSize: 40 };
  const signatures = settings?.signatures || [];

  // Compute multi-page pagination breakdown
  const pages: ReportPageData[] = paginateReportTests(report, pageSetup);

  const handleShareWhatsApp = async () => {
    setIsGeneratingPdf(true);
    setPdfStatusNotice('Generating authentic preview-identical PDF & preparing WhatsApp share...');

    try {
      // Query exact rendered A4 sheet elements from pristine staging container (all pages at 794x1123px)
      let pageElements = Array.from(
        stagingAreaRef.current?.querySelectorAll<HTMLElement>('.report-a4-page') || []
      );
      if (pageElements.length === 0) {
        pageElements = Array.from(
          printAreaRef.current?.querySelectorAll<HTMLElement>('.report-a4-page') || []
        );
      }

      const res = await shareReportOnWhatsApp(
        report, 
        settings, 
        pageElements.length > 0 ? pageElements : undefined
      );

      if (res.method === 'web-share-file') {
        setPdfStatusNotice('Authentic preview-identical A4 PDF report attached in WhatsApp!');
      } else {
        setPdfStatusNotice('Exact preview PDF report downloaded! Opening WhatsApp to share with patient.');
      }
      setTimeout(() => setPdfStatusNotice(null), 6000);
    } catch (err) {
      console.error('WhatsApp PDF share error:', err);
      setPdfStatusNotice('Opening WhatsApp share with online report link...');
      setTimeout(() => setPdfStatusNotice(null), 4000);

      // Fallback to text link share
      const cleanPhone = (report.patientMobile || '').replace(/\D/g, '');
      const phoneParam = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
      const reportUrl = `${window.location.origin}/?viewReport=${encodeURIComponent(report.reportNo || report.id)}`;
      const fallbackMsg = `*${settings.labName.toUpperCase()}*\n*DIAGNOSTIC REPORT (PDF)*\n\nPatient: ${report.patientTitle} ${report.patientName}\nReg No: ${report.patientRegNo}\nDate: ${report.reportDate}\n\n📄 Download PDF Report: ${reportUrl}\n\nHelpline: ${settings.phone}`;
      window.open(`https://api.whatsapp.com/send?phone=${phoneParam}&text=${encodeURIComponent(fallbackMsg)}`, '_blank');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleDownloadPdf = async () => {
    setIsGeneratingPdf(true);
    setPdfStatusNotice('Generating authentic A4 PDF matching exact on-screen preview...');

    try {
      // Query exact rendered A4 sheet elements from pristine staging container (all pages at 794x1123px)
      let pageElements = Array.from(
        stagingAreaRef.current?.querySelectorAll<HTMLElement>('.report-a4-page') || []
      );
      if (pageElements.length === 0) {
        pageElements = Array.from(
          printAreaRef.current?.querySelectorAll<HTMLElement>('.report-a4-page') || []
        );
      }

      const cleanName = (report.patientName || 'Patient').replace(/[^a-zA-Z0-9]/g, '_');
      const filename = `${cleanName}_Report_${report.reportNo || report.id.slice(-6)}.pdf`;

      if (pageElements.length > 0) {
        await downloadReportAsPdf(pageElements, settings, filename, report);
      } else {
        await downloadReportAsPdf(report, settings, filename);
      }

      setPdfStatusNotice('PDF downloaded! 100% exact match to on-screen preview.');
      setTimeout(() => setPdfStatusNotice(null), 4000);
    } catch (err) {
      console.error('Download PDF error:', err);
      setPdfStatusNotice('PDF generation error. Use Print -> Save as PDF as alternative.');
      setTimeout(() => setPdfStatusNotice(null), 4000);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleEdit = () => {
    setActiveReportForPreview(null);
    setActiveReportForEditing(report);
    setActiveTab('result-entry');
  };

  // Determine sheet styles based on Page Setup
  const sheetWidthClass = pageSetup.paperSize === 'A5' ? 'max-w-[560px]' : 'max-w-[794px]';

  const isNonColour = (settings.previewColorMode || pageSetup.previewColorMode || 'non-colour') === 'non-colour';
  const hideFlagTitle = settings.hideFlagTitle !== false && pageSetup.hideFlagTitle !== false;
  const showResultArrow = settings.showResultArrow !== false && pageSetup.showResultArrow !== false;

  const getFontFamilyStyle = (font: string) => {
    switch (font) {
      case 'times':
        return '"Times New Roman", Times, serif';
      case 'georgia':
      case 'serif':
        return 'Georgia, Cambria, serif';
      case 'arial':
        return 'Arial, Helvetica, sans-serif';
      case 'mono':
        return '"JetBrains Mono", Courier, monospace';
      case 'calibri':
        return 'Calibri, Candara, sans-serif';
      case 'sans':
      default:
        return '"Plus Jakarta Sans", system-ui, sans-serif';
    }
  };

  const renderHighLowFlag = (status: string) => {
    if (status === 'High') {
      if (isNonColour || settings.highLowStyle === 'ArrowOnly') {
        return <span className="font-bold text-black text-sm">↑</span>;
      }
      if (settings.highLowStyle === 'ArrowWithText') {
        return (
          <span className="text-rose-600 font-bold inline-flex items-center gap-0.5">
            <ArrowUp className="w-3 h-3 stroke-[3]" />
            <span>HIGH</span>
          </span>
        );
      }
      if (settings.highLowStyle === 'TextOnly') {
        return <span className="text-rose-600 font-bold">H</span>;
      }
      return <span className="text-rose-600 font-bold">* ABNORMAL</span>;
    }

    if (status === 'Low') {
      if (isNonColour || settings.highLowStyle === 'ArrowOnly') {
        return <span className="font-bold text-black text-sm">↓</span>;
      }
      if (settings.highLowStyle === 'ArrowWithText') {
        return (
          <span className="text-amber-700 font-bold inline-flex items-center gap-0.5">
            <ArrowDown className="w-3 h-3 stroke-[3]" />
            <span>LOW</span>
          </span>
        );
      }
      if (settings.highLowStyle === 'TextOnly') {
        return <span className="text-amber-700 font-bold">L</span>;
      }
      return <span className="text-amber-700 font-bold">* ABNORMAL</span>;
    }

    if (status === 'Abnormal') {
      return <span className={isNonColour ? 'font-bold text-black' : 'text-rose-600 font-bold'}>* ABNORMAL</span>;
    }

    return null;
  };

  const visiblePages = selectedPageView === 'all' 
    ? pages 
    : pages.filter(p => p.pageNumber === selectedPageView);

  return (
    <div id="report-preview-modal" className="fixed inset-0 z-50 flex flex-col bg-slate-200 overflow-hidden">
      <div className="w-full h-full max-w-full max-h-full rounded-none border-none shadow-none flex flex-col overflow-hidden bg-slate-200">
        {/* Modal Toolbar (Hidden in Print) */}
        <div className="no-print bg-[#004D40] text-white px-3 sm:px-5 py-2.5 flex items-center justify-between gap-3 shrink-0 shadow-xs border-b border-teal-700/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <Activity className="w-5 h-5 text-teal-300 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold truncate">{t('pathologyReport')} - {report.reportNo}</h3>
                {pages.length > 1 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400 text-amber-950 shrink-0">
                    {pages.length} Pages
                  </span>
                )}
              </div>
              <p className="text-[11px] text-teal-200 truncate">
                {pageSetup.paperSize} ({pageSetup.orientation}) · Layout: {settings.templates.find(t => t.id === settings.activeTemplateId)?.name || 'Default'} · {isNonColour ? 'B&W' : 'Colour'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Multi-Page Selector */}
            {pages.length > 1 && (
              <div className="hidden sm:flex items-center bg-teal-800/80 rounded-lg p-0.5 text-xs mr-1 border border-teal-600/40">
                <button
                  type="button"
                  onClick={() => setSelectedPageView('all')}
                  className={`px-2 py-1 rounded font-semibold transition-colors ${
                    selectedPageView === 'all' ? 'bg-white text-teal-900 shadow-2xs' : 'text-teal-200 hover:text-white'
                  }`}
                >
                  All ({pages.length})
                </button>
                {pages.map((p) => (
                  <button
                    key={p.pageNumber}
                    type="button"
                    onClick={() => setSelectedPageView(p.pageNumber)}
                    className={`px-2 py-1 rounded font-semibold transition-colors ${
                      selectedPageView === p.pageNumber ? 'bg-white text-teal-900 shadow-2xs' : 'text-teal-200 hover:text-white'
                    }`}
                  >
                    P{p.pageNumber}
                  </button>
                ))}
              </div>
            )}

            {/* Desktop Zoom Controller */}
            <div className="hidden lg:flex items-center bg-teal-900/80 rounded-lg p-0.5 text-xs mr-1 border border-teal-700/50">
              <span className="text-[10px] text-teal-300 font-semibold px-1.5 uppercase">Zoom</span>
              <button
                type="button"
                onClick={() => setZoomPercent(75)}
                className={`px-1.5 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                  zoomPercent === 75 ? 'bg-white text-teal-900 shadow-2xs' : 'text-teal-200 hover:text-white'
                }`}
              >
                75%
              </button>
              <button
                type="button"
                onClick={() => setZoomPercent(100)}
                className={`px-1.5 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                  zoomPercent === 100 ? 'bg-white text-teal-900 shadow-2xs' : 'text-teal-200 hover:text-white'
                }`}
              >
                100%
              </button>
              <button
                type="button"
                onClick={() => setZoomPercent(120)}
                className={`px-1.5 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                  zoomPercent === 120 ? 'bg-white text-teal-900 shadow-2xs' : 'text-teal-200 hover:text-white'
                }`}
              >
                120%
              </button>
            </div>

            {/* 1. Edit: ICON ONLY */}
            <button
              onClick={handleEdit}
              disabled={isGeneratingPdf}
              className="p-2 rounded-lg bg-teal-800/80 hover:bg-teal-700 text-teal-100 border border-teal-600/40 transition-colors disabled:opacity-50"
              title="Edit Results"
            >
              <Edit3 className="w-4 h-4" />
            </button>

            {/* 2. WhatsApp Share: ICON ONLY (Share2 Icon) */}
            <button
              onClick={handleShareWhatsApp}
              disabled={isGeneratingPdf}
              className="p-2 rounded-lg bg-[#25D366] hover:bg-[#20ba5a] text-slate-950 shadow-xs transition-colors disabled:opacity-60"
              title="Share PDF on WhatsApp"
            >
              {isGeneratingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Share2 className="w-4 h-4 stroke-[2.2]" />
              )}
            </button>

            {/* 3. Download: ICON ONLY */}
            <button
              onClick={handleDownloadPdf}
              disabled={isGeneratingPdf}
              className="p-2 rounded-lg bg-teal-800/80 hover:bg-teal-700 text-white border border-teal-500/50 shadow-xs transition-colors disabled:opacity-60"
              title="Download PDF"
            >
              {isGeneratingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
            </button>

            {/* 4. Print: ICON + TEXT */}
            <button
              onClick={handlePrint}
              disabled={isGeneratingPdf}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-teal-900 text-xs font-bold shadow-xs transition-colors active:scale-95 disabled:opacity-50"
              title="Print report (Ctrl+P)"
            >
              <Printer className="w-4 h-4 text-teal-700" />
              <span>Print</span>
            </button>

            {/* 5. Right Corner Close Icon (Cross Symbol) */}
            <button
              onClick={() => setActiveReportForPreview(null)}
              className="p-1.5 sm:p-2 rounded-lg bg-teal-800/80 hover:bg-rose-600 text-white transition-colors ml-1 shadow-2xs"
              title="Close Preview (Esc)"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
            </button>
          </div>
        </div>

        {/* PDF Status Notice Bar */}
        {pdfStatusNotice && (
          <div className="no-print bg-emerald-900 border-b border-emerald-700/80 text-emerald-100 text-xs py-2 px-4 flex items-center justify-between shadow-inner shrink-0">
            <div className="flex items-center gap-2">
              {isGeneratingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin text-emerald-300 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
              )}
              <span className="font-medium">{pdfStatusNotice}</span>
            </div>
            <button 
              onClick={() => setPdfStatusNotice(null)} 
              className="text-emerald-300 hover:text-white px-1.5 py-0.5 rounded text-sm font-bold"
            >
              ✕
            </button>
          </div>
        )}

        {/* Main Workstation Container: Left-side Test Selection List View + Right-side Full Desktop A4 Preview */}
        <div className="flex-1 flex overflow-hidden w-full">
          {/* LEFT SIDE: Select Tests to Print - List View: checkbox | Test Name */}
          {activeReportForPreview.tests && activeReportForPreview.tests.length > 0 && (
            <div className="no-print w-64 min-w-64 max-w-64 bg-white border-r border-slate-300 flex flex-col h-full shrink-0 shadow-xs hidden md:flex">
              {/* Header */}
              <div className="p-2.5 bg-[#004D40] text-white flex flex-col gap-1.5 border-b border-teal-700">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <FileText className="w-4 h-4 text-teal-300 shrink-0" />
                    <span className="font-bold text-xs uppercase tracking-wide truncate">
                      Print Tests & Comments
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={selectAllPrintTests}
                    className="text-[10px] text-teal-200 hover:text-white underline font-semibold"
                    title="Select All Tests"
                  >
                    Tests ({selectedPrintTestIds.length}/{activeReportForPreview.tests.length})
                  </button>
                </div>
                <div className="flex items-center justify-between text-[10px] text-teal-200 pt-1 border-t border-teal-700/60">
                  <span>Test comments on sheet</span>
                  <button
                    type="button"
                    onClick={toggleAllComments}
                    className="hover:text-white underline font-medium"
                    title="Toggle comments for all tests"
                  >
                    Toggle Comments
                  </button>
                </div>
              </div>

              {/* List View: Checkbox | Test Name + Comment Checkbox */}
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-1.5 space-y-1.5">
                {activeReportForPreview.tests.map((t) => {
                  const isChecked = selectedPrintTestIds.includes(t.testId);
                  const isCommentChecked = Boolean(testCommentVisibility[t.testId]);
                  const hasComment = Boolean(t.comments?.trim());

                  return (
                    <div
                      key={t.testId}
                      className={`rounded-lg p-2 transition-all border ${
                        isChecked 
                          ? 'bg-teal-50/50 border-teal-200 text-slate-900 shadow-2xs' 
                          : 'bg-slate-50/70 border-slate-200/80 text-slate-400 opacity-60'
                      }`}
                    >
                      {/* 1. Test Selection Checkbox */}
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => togglePrintTest(t.testId)}
                          className="w-4 h-4 rounded text-teal-700 focus:ring-0 cursor-pointer accent-teal-600 shrink-0"
                        />
                        <span className="text-xs font-semibold truncate leading-tight flex-1">
                          {t.testName}
                        </span>
                      </label>

                      {/* 2. Added Test Comment Checkbox */}
                      {isChecked && (
                        <div className="mt-1.5 pl-6 pt-1.5 border-t border-teal-100 flex items-center justify-between gap-1 text-[11px]">
                          <label className="flex items-center gap-1.5 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={isCommentChecked}
                              onChange={() => toggleTestComment(t.testId)}
                              className="w-3.5 h-3.5 rounded text-teal-700 focus:ring-0 cursor-pointer accent-teal-600 shrink-0"
                            />
                            <span className={`flex items-center gap-1 ${isCommentChecked ? 'text-teal-950 font-bold' : 'text-slate-500'}`}>
                              <MessageSquare className="w-3 h-3 text-teal-700 shrink-0" />
                              <span>Comment</span>
                            </span>
                          </label>

                          <button
                            type="button"
                            onClick={() => handleOpenCommentEditor(t.testId, t.comments)}
                            className="text-[10px] text-teal-700 hover:text-teal-900 font-medium px-1.5 py-0.5 rounded hover:bg-teal-100/70 flex items-center gap-0.5 transition-colors"
                            title={hasComment ? t.comments : 'Add comment for this test'}
                          >
                            <Edit3 className="w-2.5 h-2.5 shrink-0" />
                            <span>{hasComment ? 'Edit' : '+ Add'}</span>
                          </button>
                        </div>
                      )}

                      {/* Small preview of comment when checked */}
                      {isChecked && isCommentChecked && hasComment && (
                        <div className="mt-1 pl-6 text-[10px] text-slate-500 italic line-clamp-2 bg-white/70 p-1 rounded border border-teal-100/60 leading-tight">
                          "{t.comments}"
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Footer */}
              <div className="p-2.5 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-600 flex items-center justify-between">
                <span>Selected: <strong>{selectedPrintTestIds.length}</strong></span>
                {pages.length > 1 && (
                  <span className="text-teal-800 font-semibold font-mono">{pages.length} Pages</span>
                )}
              </div>
            </div>
          )}

          {/* Right Side: Scrollable Container with Authentic A4 Sheets */}
          <div 
            ref={printAreaRef} 
            className="flex-1 overflow-auto p-4 sm:p-8 flex flex-col items-center bg-white"
          >
            <div
              className="report-zoom-wrapper w-full flex flex-col items-center gap-6"
              style={zoomPercent !== 100 ? { zoom: zoomPercent / 100 } : undefined}
            >
              {visiblePages.map((page) => (
                <div key={page.pageNumber} className="w-full flex flex-col items-center">
                  {/* Screen-only page indicator badge between pages */}
                  {pages.length > 1 && (
                    <div className="no-print mb-2 text-xs font-semibold text-slate-500 flex items-center gap-2">
                      <FileText className="w-3.5 h-3.5" />
                      <span>
                        Sheet {page.pageNumber} of {page.totalPages}
                        {page.isFirstPage ? ' (Patient Details & Investigation)' : page.isLastPage ? ' (Continuation & Signatures)' : ' (Continuation)'}
                      </span>
                    </div>
                  )}

                  <ReportA4Sheet
                    page={page}
                    report={report}
                    settings={printOverrideSettings || settings}
                    isPrintOrCapture={false}
                  />
                </div>
              ))}
            </div>
          </div>
      </div>

        {/* Hidden 100% Unconstrained Standard A4 Staging Container for Exact 1:1 PDF & WhatsApp Sharing */}
        <div 
          ref={stagingAreaRef}
          style={{
            position: 'fixed',
            left: '0px',
            top: '0px',
            width: pageSetup.paperSize === 'A5' ? '560px' : '794px',
            minWidth: pageSetup.paperSize === 'A5' ? '560px' : '794px',
            maxWidth: pageSetup.paperSize === 'A5' ? '560px' : '794px',
            zIndex: -9999,
            opacity: 1,
            pointerEvents: 'none',
            overflow: 'hidden',
          }}
          aria-hidden="true"
        >
          {pages.map((p) => (
            <ReportA4Sheet
              key={`staging-${p.pageNumber}`}
              page={p}
              report={report}
              settings={settings}
              isPrintOrCapture={true}
            />
          ))}
        </div>
        {/* Quick Test Comment Editor Modal */}
        {editingCommentTestId && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-md p-5 space-y-3 animate-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-teal-700" />
                  <h4 className="text-xs font-bold text-slate-900">
                    Test Clinical Comment / Interpretation
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingCommentTestId(null)}
                  className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <p className="text-[11px] text-slate-500 mb-1.5">
                  Test: <strong className="text-slate-900 font-semibold">{activeReportForPreview?.tests.find(t => t.testId === editingCommentTestId)?.testName}</strong>
                </p>
                <textarea
                  rows={3}
                  value={editingCommentText || ''}
                  onChange={(e) => setEditingCommentText(e.target.value)}
                  placeholder="Enter clinical comment, interpretation, or advice for this test..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingCommentTestId(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveTestComment}
                  className="px-4 py-1.5 rounded-lg bg-[#00695C] hover:bg-[#004D40] text-xs font-bold text-white shadow-2xs"
                >
                  Save & Apply
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Dedicated Print Options Dialog */}
        <PrintDialog
          isOpen={isPrintDialogOpen}
          onClose={() => setIsPrintDialogOpen(false)}
          report={report}
          settings={settings}
          onExecutePrint={handleExecutePrint}
        />
      </div>
    </div>
  );
};
