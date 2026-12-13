/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas-pro';
import { PathologyReport, LabSettings } from '../types';
import { paginateReportTests } from './reportPaginator';
import { ReportA4Sheet } from '../components/report/ReportA4Sheet';
import { buildReportDirectDownloadUrl } from '../components/common/ReportQRCode';
import { syncPayloadWithRemoteCloud } from './cloudSyncQueue';
import { authFetch } from './authSession';
import { getAuthenticatedExpressUserId } from './storageManager';

export interface GenerateReportPdfOptions {
  skipCanonicalSync?: boolean;
  variant?: 'preview' | 'qr';
  ownerUserId?: string | null;
}

/**
 * Resolves the canonical authenticated Express user ID for canonical PDF cloud mirroring/queueing.
 * Prefers an explicitly supplied Express user ID and otherwise reads the canonical active Express session
 * (`pathoxpert_current_user_v6` + active non-super_admin token). Never falls back to any stale unversioned
 * current-user key, `firebaseUid`, email, or a shared default scope.
 */
export function resolveCanonicalPdfOwnerUserId(explicitOwnerUserId?: string | null): string | null {
  const trimmed = typeof explicitOwnerUserId === 'string' ? explicitOwnerUserId.trim() : '';
  if (trimmed) return trimmed;
  return getAuthenticatedExpressUserId();
}

/**
 * Returns true if the preview/normal print configuration currently prints software lab header text.
 */
export function hasLabTextHeaderInPreview(settings?: Partial<LabSettings> | null): boolean {
  if (!settings) return false;
  return Boolean(
    (settings.detailedReportSettings?.header?.printLabHeader ?? false) &&
    (settings.pageSetup?.showHeader !== false)
  );
}

/**
 * Builds settings for QR-downloaded PDFs:
 * - Strictly disables software lab header text (`printLabHeader: false`, `showHeader: false`)
 * - Uses uploaded letterhead (`letterheadUrl`) if present
 * - Otherwise leaves top letterhead space blank while preserving every other report setting
 */
export function buildQrOnlySettings(settings: LabSettings): LabSettings {
  const cloned: LabSettings = JSON.parse(JSON.stringify(settings));
  const rawLh =
    cloned.detailedReportSettings?.header?.letterheadUrl ||
    (cloned.detailedReportSettings as any)?.headerFooter?.letterheadUrl ||
    cloned.detailedPageSetup?.headerFooter?.letterheadUrl ||
    cloned.letterheadUrl ||
    (cloned as any).letterhead ||
    '';

  const cleanLh =
    typeof rawLh === 'string' &&
    rawLh !== '__INDEXED_DB__' &&
    rawLh !== '__SAVED_IN_SETTINGS__' &&
    rawLh.trim().length > 0
      ? rawLh.trim()
      : '';

  const wasLabHeaderEnabled = hasLabTextHeaderInPreview(cloned);
  const letterheadHeight =
    cloned.detailedReportSettings?.header?.letterheadHeight ||
    cloned.detailedPageSetup?.headerFooter?.headerHeight ||
    cloned.pageSetup?.headerHeight ||
    35;

  if (!cloned.pageSetup) {
    cloned.pageSetup = {} as any;
  }
  cloned.pageSetup.showHeader = false;
  cloned.pageSetup.useLetterhead = Boolean(cleanLh);

  if (!cloned.detailedReportSettings) {
    cloned.detailedReportSettings = {} as any;
  }
  if (!cloned.detailedReportSettings!.header) {
    cloned.detailedReportSettings!.header = {} as any;
  }
  cloned.detailedReportSettings!.header.printLabHeader = false;
  cloned.detailedReportSettings!.header.useLetterhead = Boolean(cleanLh);
  cloned.detailedReportSettings!.header.letterheadUrl = cleanLh;
  cloned.detailedReportSettings!.header.letterheadMode = cleanLh ? 'digital' : 'none';

  if (cloned.detailedPageSetup?.headerFooter) {
    cloned.detailedPageSetup.headerFooter.useLetterhead = Boolean(cleanLh);
    cloned.detailedPageSetup.headerFooter.letterheadUrl = cleanLh;
  }

  cloned.useLetterhead = Boolean(cleanLh);
  cloned.letterheadUrl = cleanLh;

  // If preview had software text header with a small top margin and no uploaded letterhead,
  // ensure top margin reserves blank letterhead space on QR download.
  if (wasLabHeaderEnabled && !cleanLh) {
    const currentTop =
      cloned.detailedPageSetup?.margins?.top ?? cloned.pageSetup.marginTop ?? 30;
    const blankHeaderTop = Math.max(currentTop, Math.min(letterheadHeight, 35));
    cloned.pageSetup.marginTop = blankHeaderTop;
    if (cloned.detailedPageSetup?.margins) {
      cloned.detailedPageSetup.margins.top = blankHeaderTop;
    }
  }

  return cloned;
}

/**
 * Waits for all images inside the given root elements to finish loading and decoding.
 */
async function waitForImagesReady(containers: HTMLElement[]): Promise<void> {
  const allImages = containers.flatMap((el) => Array.from(el.querySelectorAll('img')));
  if (allImages.length === 0) return;

  await Promise.all(
    allImages.map(async (img) => {
      if (!img.complete) {
        await new Promise<void>((res) => {
          const done = () => res();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          setTimeout(done, 500);
        });
      }
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch {}
      }
    })
  );
}

/**
 * Injects an invisible vector text layer over the page so all text is fully
 * searchable (Ctrl+F), selectable, and copyable while preserving 100% of the
 * exact on-screen visual design and layout.
 */
function injectSearchableTextLayer(
  pdf: jsPDF,
  pageEl: HTMLElement,
  pdfWidthMm: number,
  pdfHeightMm: number
) {
  try {
    const pageRect = pageEl.getBoundingClientRect();
    if (!pageRect.width || !pageRect.height) return;

    const walker = document.createTreeWalker(
      pageEl,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: (node) => {
          const val = node.nodeValue?.trim();
          if (!val || val.length === 0) return NodeFilter.FILTER_REJECT;
          const parent = node.parentElement;
          if (!parent) return NodeFilter.FILTER_REJECT;
          const style = window.getComputedStyle(parent);
          if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        },
      }
    );

    const range = document.createRange();
    (pdf.internal as any).write('3 Tr'); // PDF text rendering mode 3: Neither fill nor stroke text (invisible selectable)
    pdf.setFont('helvetica', 'normal');

    let currentNode: Node | null = walker.nextNode();
    while (currentNode) {
      try {
        range.selectNodeContents(currentNode);
        const rects = range.getClientRects();
        const textContent = currentNode.nodeValue?.trim();

        if (textContent && rects.length > 0) {
          const r = rects[0];
          const xMm = ((r.left - pageRect.left) / pageRect.width) * pdfWidthMm;
          const yMm = ((r.top - pageRect.top + r.height * 0.78) / pageRect.height) * pdfHeightMm;
          const fontSizePt = Math.max(5.5, Math.min(18, (r.height / pageRect.height) * pdfHeightMm * 2.83));

          if (xMm >= 0 && xMm <= pdfWidthMm && yMm >= 0 && yMm <= pdfHeightMm) {
            pdf.setFontSize(fontSizePt);
            pdf.text(textContent, xMm, yMm);
          }
        }
      } catch {}
      currentNode = walker.nextNode();
    }

    (pdf.internal as any).write('0 Tr'); // Reset text rendering mode to standard
  } catch (err) {
    console.warn('Searchable text layer injection note:', err);
  }
}

/**
 * Generates an authentic A4/A5 PDF directly from the report preview data.
 * Always renders the EXACT ReportA4Sheet preview design without any variation.
 */
export async function generateReportPdf(
  target: PathologyReport | HTMLElement | HTMLElement[],
  settingsOrFilename?: LabSettings | string,
  maybeFilename?: string,
  reportObj?: PathologyReport,
  options?: GenerateReportPdfOptions
): Promise<{ blob: Blob; file: File }> {
  let isDirectReport = false;
  let report: PathologyReport | null = reportObj || null;
  let settings: LabSettings | null = null;
  let filename = 'Pathology_Report.pdf';

  if (target && typeof target === 'object' && 'reportNo' in target && 'tests' in target) {
    isDirectReport = true;
    report = target as PathologyReport;
    settings = (settingsOrFilename && typeof settingsOrFilename === 'object') ? settingsOrFilename as LabSettings : null;
    filename = maybeFilename || `${(report.patientName || 'Patient').replace(/[^a-zA-Z0-9]/g, '_')}_Report_${report.reportNo}.pdf`;
  } else {
    if (settingsOrFilename && typeof settingsOrFilename === 'object') {
      settings = settingsOrFilename as LabSettings;
    } else if (typeof settingsOrFilename === 'string') {
      filename = settingsOrFilename;
    }
    if (maybeFilename) {
      filename = maybeFilename;
    }
  }

  const cleanFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;

  const paperSize = (settings?.detailedPageSetup?.paper?.paperSize || settings?.pageSetup?.paperSize) === 'A5' ? 'a5' : 'a4';
  const isA5 = paperSize === 'a5';
  const pdfWidthMm = isA5 ? 148 : 210;
  const pdfHeightMm = isA5 ? 210 : 297;
  const pageWidthPx = isA5 ? 560 : 794;
  const pageHeightPx = isA5 ? 794 : 1123;

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: paperSize,
    compress: true,
  });

  // Mode 1: Direct Report Object (Render authentic ReportA4Sheet off-screen so PDF is 100% identical to preview)
  if (isDirectReport && report && settings) {
    const pages = paginateReportTests(report, settings.pageSetup || ({} as any));

    // Off-screen rendering container positioned at top:0 left:0 for reliable canvas capture
    const offscreenContainer = document.createElement('div');
    offscreenContainer.style.position = 'fixed';
    offscreenContainer.style.left = '0';
    offscreenContainer.style.top = '0';
    offscreenContainer.style.width = `${pageWidthPx}px`;
    offscreenContainer.style.backgroundColor = '#ffffff';
    offscreenContainer.style.zIndex = '-9999';
    offscreenContainer.style.opacity = '1';
    offscreenContainer.style.pointerEvents = 'none';
    offscreenContainer.style.overflow = 'hidden';
    document.body.appendChild(offscreenContainer);

    const offscreenOwnerId = report.userId?.trim() || resolveCanonicalPdfOwnerUserId(options?.ownerUserId) || undefined;
    const renderReport =
      !report.userId?.trim() && offscreenOwnerId
        ? { ...report, userId: offscreenOwnerId }
        : report;

    const root = createRoot(offscreenContainer);
    root.render(
      createElement(
        'div',
        null,
        pages.map((p) =>
          createElement(ReportA4Sheet, {
            key: `pdf-export-${p.pageNumber}`,
            page: p,
            report: renderReport,
            settings,
            isPrintOrCapture: true,
          })
        )
      )
    );

    // Ensure all web fonts and images in the rendered offscreen container are fully loaded
    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
    } catch {}

    await waitForImagesReady([offscreenContainer]);

    // Wait for final layout paint & QR renders
    await new Promise((r) => setTimeout(r, 180));

    try {
      const pageElements = Array.from(
        offscreenContainer.querySelectorAll<HTMLElement>('.report-a4-page')
      );

      for (let i = 0; i < pageElements.length; i++) {
        const pageEl = pageElements[i];
        if (i > 0) {
          pdf.addPage(paperSize, 'portrait');
        }

        // Render at 2.5x scale for 300+ DPI high-definition vector-like clarity
        const canvas = await html2canvas(pageEl, {
          scale: 2.5,
          useCORS: true,
          allowTaint: true,
          logging: false,
          backgroundColor: '#ffffff',
          windowWidth: pageWidthPx,
          windowHeight: pageHeightPx,
          scrollX: 0,
          scrollY: 0,
        });

        if (canvas.width > 0 && canvas.height > 0) {
          const imgData = canvas.toDataURL('image/jpeg', 0.98);
          pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidthMm, pdfHeightMm, undefined, 'FAST');
          // Overlay searchable vector text matching preview element text
          injectSearchableTextLayer(pdf, pageEl, pdfWidthMm, pdfHeightMm);
        }
      }
    } finally {
      root.unmount();
      if (offscreenContainer.parentNode) {
        offscreenContainer.parentNode.removeChild(offscreenContainer);
      }
    }
  } else {
    // Mode 2: Existing DOM Elements Direct Capture (100% faithful to on-screen preview)
    const elements = Array.isArray(target) ? target : [target as HTMLElement];

    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
    } catch {}

    await waitForImagesReady(elements);

    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      if (!el) continue;
      if (i > 0) {
        pdf.addPage(paperSize, 'portrait');
      }

      // Render at 2.5x scale for crystal-clear text and border definition
      const canvas = await html2canvas(el, {
        scale: 2.5,
        useCORS: true,
        allowTaint: true,
        logging: false,
        backgroundColor: '#ffffff',
        windowWidth: pageWidthPx,
        scrollX: 0,
        scrollY: 0,
      });

      if (canvas.width > 0 && canvas.height > 0) {
        const imgData = canvas.toDataURL('image/jpeg', 0.98);
        pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidthMm, pdfHeightMm, undefined, 'FAST');
        injectSearchableTextLayer(pdf, el, pdfWidthMm, pdfHeightMm);
      }
    }
  }

  const pdfBlob = pdf.output('blob');
  const pdfFile = new File([pdfBlob], cleanFilename, { type: 'application/pdf' });

  // Sync canonical PDF to server storage asynchronously unless caller handles sync explicitly
  const resolvedReportNo = report?.reportNo || (target && typeof target === 'object' && 'reportNo' in target ? (target as any).reportNo : undefined);
  if (resolvedReportNo && !options?.skipCanonicalSync) {
    syncCanonicalPdfToServer(resolvedReportNo, pdfBlob, options?.variant || 'preview', {
      cloudServerUrl: settings?.cloudServerUrl,
      autoCloudSync: settings?.autoCloudSync,
      ownerUserId: options?.ownerUserId,
    }).catch(() => {});
  }

  return { blob: pdfBlob, file: pdfFile };
}

/**
 * Uploads/caches the generated canonical PDF to the local server and mirrors to remote cloud if configured.
 */
export async function syncCanonicalPdfToServer(
  reportNo: string,
  blob: Blob,
  variant: 'preview' | 'qr' = 'preview',
  syncConfig?: { cloudServerUrl?: string; autoCloudSync?: boolean; ownerUserId?: string | null }
): Promise<boolean> {
  try {
    if (!reportNo) return false;
    const reader = new FileReader();
    const base64 = await new Promise<string>((resolve, reject) => {
      reader.onloadend = () => {
        const res = reader.result as string;
        const b64 = res.includes(',') ? res.split(',')[1] : res;
        resolve(b64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

    const endpoint = `/api/reports/${encodeURIComponent(reportNo)}/canonical-pdf`;
    const payload = { base64, variant };

    const activeOwnerUserId = resolveCanonicalPdfOwnerUserId(syncConfig?.ownerUserId);

    const res = await authFetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (activeOwnerUserId) {
      syncPayloadWithRemoteCloud(
        syncConfig?.cloudServerUrl,
        syncConfig?.autoCloudSync,
        `canonical-pdf:${reportNo}:${variant}`,
        'canonical-pdf',
        endpoint,
        payload,
        activeOwnerUserId
      ).catch(() => {});
    }

    return res.ok;
  } catch (err) {
    console.warn('Silent sync of canonical PDF to server failed (non-critical):', err);
    return false;
  }
}

/**
 * Generates and uploads the preview canonical PDF, plus a QR letterhead-only canonical PDF
 * whenever the preview uses a software lab text header (`printLabHeader: true`).
 */
export async function syncAllCanonicalPdfs(
  report: PathologyReport,
  settings: LabSettings,
  previewPageElements?: HTMLElement[],
  ownerUserId?: string | null
): Promise<void> {
  if (!report?.reportNo || !settings) return;

  const cleanName = (report.patientName || 'Patient').replace(/[^a-zA-Z0-9]/g, '_');
  const filename = `${cleanName}_Report_${report.reportNo}.pdf`;
  const syncConfig = {
    cloudServerUrl: settings.cloudServerUrl,
    autoCloudSync: settings.autoCloudSync,
    ownerUserId,
  };

  const previewTarget =
    previewPageElements && previewPageElements.length > 0 ? previewPageElements : report;

  const { blob: previewBlob } = await generateReportPdf(
    previewTarget,
    settings,
    filename,
    report,
    { skipCanonicalSync: true, variant: 'preview', ownerUserId }
  );
  await syncCanonicalPdfToServer(report.reportNo, previewBlob, 'preview', syncConfig);

  if (hasLabTextHeaderInPreview(settings)) {
    const qrSettings = buildQrOnlySettings(settings);
    const { blob: qrBlob } = await generateReportPdf(
      report,
      qrSettings,
      filename,
      report,
      { skipCanonicalSync: true, variant: 'qr', ownerUserId }
    );
    await syncCanonicalPdfToServer(report.reportNo, qrBlob, 'qr', syncConfig);
  }
}

/**
 * Downloads the report directly as a high quality printable A4 PDF file
 */
export async function downloadReportAsPdf(
  target: PathologyReport | HTMLElement | HTMLElement[],
  settingsOrFilename?: LabSettings | string,
  maybeFilename?: string,
  reportObj?: PathologyReport
): Promise<void> {
  const { blob, file } = await generateReportPdf(target, settingsOrFilename, maybeFilename, reportObj);
  const filename = file.name;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Shares report as an original printable PDF on WhatsApp.
 */
export async function shareReportOnWhatsApp(
  report: PathologyReport,
  labSettings: LabSettings,
  fallbackElements?: HTMLElement | HTMLElement[]
): Promise<{ success: boolean; method: 'web-share-file' | 'download-and-chat'; error?: string }> {
  try {
    const cleanPatientName = (report.patientName || 'Patient').replace(/[^a-zA-Z0-9]/g, '_');
    const filename = `${cleanPatientName}_Report_${report.reportNo || report.id.slice(-6)}.pdf`;

    const target = fallbackElements && (Array.isArray(fallbackElements) ? fallbackElements.length > 0 : true)
      ? fallbackElements
      : report;

    const { file, blob } = await generateReportPdf(target, labSettings, filename, report);

    const cleanPhone = (report.patientMobile || '').replace(/\D/g, '');
    const phoneParam = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const ownerTenantId = report.userId?.trim() || resolveCanonicalPdfOwnerUserId() || undefined;
    const reportUrl = buildReportDirectDownloadUrl(
      report.reportNo || report.id,
      labSettings.cloudServerUrl,
      ownerTenantId
    );

    const shareTitle = `${report.patientName} - Diagnostic Pathology Report (${labSettings.labName})`;
    const shareMessage = `*${labSettings.labName.toUpperCase()}*\n` +
      `*DIAGNOSTIC PATHOLOGY REPORT (PDF)*\n\n` +
      `👤 *Patient:* ${report.patientTitle} ${report.patientName}\n` +
      `📋 *Reg No:* ${report.patientRegNo}\n` +
      `📅 *Date:* ${report.reportDate}\n` +
      `🩺 *Ref By:* ${report.refDoctorName}\n\n` +
      `📄 *Attached Document:* ${filename} (Original Printable A4 Report)\n` +
      `🔗 *Online View & Download:* ${reportUrl}\n\n` +
      `_This is an authentic diagnostic report. Thank you for choosing ${labSettings.labName}._\n` +
      `📞 Helpline: ${labSettings.phone}`;

    if (
      navigator.canShare &&
      navigator.canShare({ files: [file] })
    ) {
      try {
        await navigator.share({
          files: [file],
          title: shareTitle,
          text: shareMessage,
        });
        return { success: true, method: 'web-share-file' };
      } catch (shareErr: unknown) {
        if (shareErr instanceof Error && shareErr.name === 'AbortError') {
          return { success: true, method: 'web-share-file' };
        }
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);

    const waUrl = `https://api.whatsapp.com/send?phone=${phoneParam}&text=${encodeURIComponent(shareMessage)}`;
    window.open(waUrl, '_blank');

    return { success: true, method: 'download-and-chat' };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Unknown error generating PDF';
    return { success: false, method: 'download-and-chat', error: errorMsg };
  }
}
