/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import type { PathologyReport, LabSettings } from '../types/index.ts';
import { filterFilledReport } from '../utils/reportFilter.ts';

export interface BackendPdfOptions {
  qrLetterheadOnly?: boolean;
  ownerUserId?: string;
}

export function buildBackendReportDownloadUrl(
  report: Pick<PathologyReport, 'reportNo' | 'id' | 'userId'>,
  baseUrl?: string,
  ownerUserId?: string
): string {
  const reportIdentifier = encodeURIComponent(report.reportNo || report.id);
  const origin = (baseUrl || 'http://localhost:3000').replace(/\/$/, '');
  const tenantOwnerId = String(ownerUserId || report.userId || '').trim();
  const tenantQuery = tenantOwnerId ? `?u=${encodeURIComponent(tenantOwnerId)}` : '';
  return `${origin}/download-report/${reportIdentifier}${tenantQuery}`;
}

function hexToRgb(hex?: string, fallback: [number, number, number] = [0, 0, 0]): [number, number, number] {
  if (!hex || typeof hex !== 'string') return fallback;
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.substring(0, 2), 16);
    const g = parseInt(clean.substring(2, 4), 16);
    const b = parseInt(clean.substring(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  }
  return fallback;
}

function mapPdfFont(fontFamily?: string): 'helvetica' | 'times' | 'courier' {
  switch (fontFamily) {
    case 'times':
    case 'georgia':
    case 'serif':
      return 'times';
    case 'mono':
      return 'courier';
    default:
      return 'helvetica';
  }
}

/**
 * Backend PDF Report Generator Service
 * Generates official, high-resolution vector PDF clinical reports directly on the server
 * matching configured Report Settings & QR Letterhead rules.
 */
export async function generateBackendReportPdf(
  report: PathologyReport,
  settings?: Partial<LabSettings>,
  baseUrl?: string,
  options?: BackendPdfOptions
): Promise<Buffer> {
  const labName = settings?.labName || 'LabNexus Pro Diagnostics & Clinical Laboratory';
  const tagline = settings?.tagline || 'Advanced Diagnostic Pathology & Automated Analysis';
  const address = settings?.address || 'Medical Enclave, Diagnostic Complex';
  const phone = settings?.phone || '+91 98765 43210';
  const email = settings?.email || 'reports@labnexuspro.com';

  const pageSetup = (settings?.pageSetup || {}) as any;
  const detailedPage = (settings?.detailedPageSetup || {}) as any;
  const detailedReport = (settings?.detailedReportSettings || {}) as any;

  const isA5 = (detailedPage?.paper?.paperSize || pageSetup?.paperSize) === 'A5';
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: isA5 ? 'a5' : 'a4',
  });

  const pageWidth = isA5 ? 148 : 210;
  const pageHeight = isA5 ? 210 : 297;

  const marginLeft = Math.max(5, Math.min(35, Number(detailedPage?.margins?.left ?? pageSetup?.marginLeft ?? 12)));
  const marginRight = Math.max(5, Math.min(35, Number(detailedPage?.margins?.right ?? pageSetup?.marginRight ?? 12)));
  let marginTop = Math.max(5, Math.min(65, Number(detailedPage?.margins?.top ?? pageSetup?.marginTop ?? 30)));
  const marginBottom = Math.max(8, Math.min(50, Number(detailedPage?.margins?.bottom ?? pageSetup?.marginBottom ?? 20)));
  const contentWidth = pageWidth - marginLeft - marginRight;

  const isNonColour =
    (settings?.previewColorMode || pageSetup?.previewColorMode || 'non-colour') === 'non-colour';
  const showResultArrow =
    settings?.showResultArrow !== false && pageSetup?.showResultArrow !== false;
  const hideFlagTitle =
    settings?.hideFlagTitle !== false && pageSetup?.hideFlagTitle !== false;
  const baseFont = mapPdfFont(pageSetup?.fontFamily);

  // Resolve letterhead image (never fall back to software text header if qrLetterheadOnly is true)
  const rawLh =
    detailedReport?.header?.letterheadUrl ||
    detailedReport?.headerFooter?.letterheadUrl ||
    detailedPage?.headerFooter?.letterheadUrl ||
    settings?.letterheadUrl ||
    (settings as any)?.letterhead ||
    '';
  const cleanLh =
    typeof rawLh === 'string' &&
    rawLh !== '__INDEXED_DB__' &&
    rawLh !== '__SAVED_IN_SETTINGS__' &&
    rawLh.trim().length > 0
      ? rawLh.trim()
      : '';

  const isLhEnabled = Boolean(
    cleanLh &&
      (detailedReport?.header?.useLetterhead === true ||
        detailedPage?.headerFooter?.useLetterhead === true ||
        settings?.useLetterhead === true ||
        pageSetup?.useLetterhead === true ||
        detailedReport?.header?.letterheadMode !== 'none')
  );

  const wasLabHeaderTicked = Boolean(
    (detailedReport?.header?.printLabHeader ?? false) && pageSetup?.showHeader !== false
  );
  const isLabHeaderTicked = options?.qrLetterheadOnly ? false : wasLabHeaderTicked;

  const letterheadHeight = Number(
    detailedReport?.header?.letterheadHeight ||
      detailedPage?.headerFooter?.headerHeight ||
      pageSetup?.headerHeight ||
      35
  );
  const isFullBackground = detailedReport?.header?.letterheadPosition !== 'top';

  if (options?.qrLetterheadOnly && wasLabHeaderTicked && !isLhEnabled) {
    marginTop = Math.max(marginTop, Math.min(letterheadHeight, 35));
  }

  // QR Code configuration (mirrors ReportA4Sheet)
  const showQrCode =
    pageSetup?.showQrCode !== false && detailedPage?.patientBox?.showQrCode !== false;
  const rawQrSizeMm = Number(
    pageSetup?.qrCodeSizeMm ?? detailedPage?.patientBox?.qrCodeSizeMm ?? 20
  );
  const boxHeight = Math.max(22, Math.min(55, Number(pageSetup?.patientBoxHeight || 30)));
  const safeQrSizeMm = Math.min(rawQrSizeMm, Math.max(14, boxHeight - 6));

  let qrDataUrl: string | null = null;
  if (showQrCode) {
    try {
      const downloadUrl = buildBackendReportDownloadUrl(report, baseUrl, options?.ownerUserId);
      qrDataUrl = await QRCode.toDataURL(downloadUrl, {
        errorCorrectionLevel: 'M',
        margin: 1,
        width: 256,
        color: {
          dark: '#000000',
          light: '#ffffff',
        },
      });
    } catch (qrErr) {
      console.warn('Could not render QR code in backend PDF:', qrErr);
    }
  }

  const drawWatermarkAndBorder = () => {
    const wm = settings?.watermark;
    if (wm?.enabled && wm?.text) {
      doc.saveGraphicsState();
      try {
        const GState = (doc as any).GState;
        if (GState) {
          doc.setGState(new GState({ opacity: Math.min(0.25, Math.max(0.03, wm.opacity || 0.08)) }));
        }
      } catch {}
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isA5 ? 36 : 48);
      doc.setTextColor(220, 224, 230);
      doc.text(String(wm.text).toUpperCase(), pageWidth / 2, pageHeight / 2, {
        align: 'center',
        angle: Number(wm.rotation ?? -30) * -1,
      });
      doc.restoreGraphicsState();
    }

    if (pageSetup?.borderType === 'Full' && detailedPage?.tableBorder?.fullPage?.style !== 'none') {
      const fp = detailedPage?.tableBorder?.fullPage;
      const borderRgb: [number, number, number] = isNonColour
        ? [0, 0, 0]
        : hexToRgb(fp?.color, [0, 77, 64]);
      doc.setDrawColor(...borderRgb);
      doc.setLineWidth(Math.max(0.25, parseFloat(fp?.thickness) * 0.26 || (pageSetup?.borderThickness || 1) * 0.26));
      doc.rect(4, 4, pageWidth - 8, pageHeight - 8);
    }
  };

  const drawLetterheadOnPage = (pageNum: number) => {
    if (!isLhEnabled || !cleanLh || !cleanLh.startsWith('data:image')) return;
    if (pageNum > 1 && detailedReport?.header?.repeatLetterheadOnContinuation === false) return;

    try {
      const format = cleanLh.includes('image/png') ? 'PNG' : cleanLh.includes('image/webp') ? 'WEBP' : 'JPEG';
      if (isFullBackground) {
        doc.addImage(cleanLh, format, 0, 0, pageWidth, pageHeight);
      } else {
        doc.addImage(cleanLh, format, 0, 0, pageWidth, Math.max(letterheadHeight, 37));
      }
    } catch (e) {
      console.warn('Could not add letterhead image to backend PDF:', e);
    }
  };

  let currentPage = 1;
  let firstPageContentStartY = 58;

  // Draw Header & Patient Info on page 1 (or continuation header on page 2+)
  const drawPageHeader = (isFirstPage: boolean) => {
    drawLetterheadOnPage(currentPage);
    drawWatermarkAndBorder();

    if (isFirstPage) {
      const infoToTestGapMm = Math.max(2, Number(pageSetup?.infoToTestGap ?? 8) * 0.264);
      const headerToInfoGapMm = Math.max(2, Number(pageSetup?.headerToInfoGap ?? 8) * 0.264);

      let boxY = marginTop;

      if (isLabHeaderTicked) {
        const align = settings?.headerAlignment || 'center';
        const alignX =
          align === 'left' ? marginLeft : align === 'right' ? pageWidth - marginRight : pageWidth / 2;
        const alignOpt: any = { align };

        const titleColor: [number, number, number] = isNonColour ? [0, 0, 0] : [0, 77, 64];
        const tagColor: [number, number, number] = isNonColour ? [0, 0, 0] : [0, 121, 107];

        let cursorY = marginTop + 2;
        doc.setFont(baseFont, 'bold');
        doc.setFontSize(Math.min(20, Math.max(13, Number(pageSetup?.headerFontSize || 22) * 0.72)));
        doc.setTextColor(...titleColor);
        doc.text(labName.toUpperCase(), alignX, cursorY + 4, alignOpt);
        cursorY += 8;

        if (tagline) {
          doc.setFont(baseFont, 'bold');
          doc.setFontSize(8);
          doc.setTextColor(...tagColor);
          doc.text(tagline.toUpperCase(), alignX, cursorY, alignOpt);
          cursorY += 4;
        }

        doc.setFont(baseFont, 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(60, 70, 85);
        const contactLine = `${address} · Helpline: ${phone}${email ? ` · ${email}` : ''}`;
        doc.text(contactLine, alignX, cursorY, alignOpt);
        cursorY += 3.5;

        if (settings?.regDetails) {
          doc.setFontSize(7);
          doc.setTextColor(100, 116, 139);
          doc.text(settings.regDetails, alignX, cursorY, alignOpt);
          cursorY += 3.5;
        }

        const headerDiv = detailedPage?.tableBorder?.headerDivider;
        const showHeaderLine =
          headerDiv?.enabled ?? (detailedReport?.header?.showHeaderLine ?? (pageSetup?.headerBottomLine ?? true));
        if (showHeaderLine && headerDiv?.style !== 'none') {
          const lineRgb: [number, number, number] = isNonColour
            ? [0, 0, 0]
            : hexToRgb(headerDiv?.color || detailedReport?.header?.headerLineColor, [0, 0, 0]);
          doc.setDrawColor(...lineRgb);
          doc.setLineWidth(0.4);
          doc.line(marginLeft, cursorY + 1, pageWidth - marginRight, cursorY + 1);
          cursorY += 2;
        }

        boxY = cursorY + headerToInfoGapMm;
      } else if (isLhEnabled) {
        boxY = Math.min(Math.max(marginTop, letterheadHeight + headerToInfoGapMm), 78);
      } else {
        boxY = marginTop;
      }

      // ==========================================
      // Patient Demographics Information Box
      // ==========================================
      const boxWidthPct = Math.min(Math.max(Number(pageSetup?.patientBoxWidth || 100), 55), 100);
      const boxWidth = (contentWidth * boxWidthPct) / 100;
      const boxX = marginLeft + (contentWidth - boxWidth) / 2;

      const ptBoxBorder = detailedPage?.tableBorder?.patientBox;
      const ptBoxStyle = ptBoxBorder?.style;
      const hasBorder = ptBoxStyle !== 'none';
      const borderRgb: [number, number, number] = isNonColour
        ? [0, 0, 0]
        : hexToRgb(ptBoxBorder?.color, [0, 0, 0]);
      const bgRgb: [number, number, number] =
        isNonColour || !ptBoxBorder?.bgFill || ptBoxBorder.bgFill.toLowerCase() === '#ffffff'
          ? [255, 255, 255]
          : hexToRgb(ptBoxBorder.bgFill, [255, 255, 255]);

      doc.setFillColor(...bgRgb);
      if (hasBorder) {
        doc.setDrawColor(...borderRgb);
        doc.setLineWidth(Math.max(0.25, parseFloat(ptBoxBorder?.thickness) * 0.26 || 0.35));
        doc.roundedRect(boxX, boxY, boxWidth, boxHeight, 1.5, 1.5, 'FD');
      } else {
        doc.rect(boxX, boxY, boxWidth, boxHeight, 'F');
      }

      const qrReservedWidth = showQrCode && qrDataUrl ? safeQrSizeMm + 5.5 : 0;
      const tableWidth = boxWidth - qrReservedWidth - 4;
      const baseX = boxX + 2.5;
      const col1LabelX = baseX;
      const col1ValX = baseX + tableWidth * 0.22;
      const col2LabelX = baseX + tableWidth * 0.51;
      const col2ValX = baseX + tableWidth * 0.71;

      const rowStep = (boxHeight - 4) / 4;
      const ptFontSize = Math.min(9.5, Math.max(6.8, Number(pageSetup?.patientInfoFontSize || 10) * 0.76));
      const rowY = (idx: number) => boxY + 3.2 + idx * rowStep + rowStep * 0.48;

      const drawPatientCell = (
        label: string,
        val: string,
        xLabel: number,
        xVal: number,
        y: number,
        maxValWidth: number,
        boldVal = false
      ) => {
        doc.setFont(baseFont, 'bold');
        doc.setFontSize(ptFontSize - 0.4);
        doc.setTextColor(isNonColour ? 0 : 71, isNonColour ? 0 : 85, isNonColour ? 0 : 105);
        doc.text(label, xLabel, y);

        doc.setFont(baseFont, boldVal ? 'bold' : 'normal');
        doc.setFontSize(ptFontSize);
        doc.setTextColor(0, 0, 0);
        const clipped = doc.splitTextToSize(val || '---', Math.max(18, maxValWidth))[0] || '---';
        doc.text(clipped, xVal, y);
      };

      const col1MaxW = col2LabelX - col1ValX - 2;
      const col2MaxW = baseX + tableWidth - col2ValX - 1;

      drawPatientCell('Registration No.:', report.patientRegNo || report.reportNo, col1LabelX, col1ValX, rowY(0), col1MaxW, true);
      drawPatientCell('Sample Date:', report.sampleDate || new Date().toLocaleDateString(), col2LabelX, col2ValX, rowY(0), col2MaxW, false);

      drawPatientCell(
        'Patient Name:',
        `${report.patientTitle ? `${report.patientTitle} ` : ''}${report.patientName || ''}`.toUpperCase(),
        col1LabelX,
        col1ValX,
        rowY(1),
        col1MaxW,
        true
      );
      drawPatientCell('Report Date:', report.reportDate || new Date().toLocaleDateString(), col2LabelX, col2ValX, rowY(1), col2MaxW, false);

      drawPatientCell('Age/Gender:', `${report.patientAge} ${report.patientAgeUnit} / ${report.patientGender}`, col1LabelX, col1ValX, rowY(2), col1MaxW, false);
      drawPatientCell('Centre:', report.centre || 'Main Lab', col2LabelX, col2ValX, rowY(2), col2MaxW, false);

      drawPatientCell('Referred By:', report.refDoctorName || 'Self', col1LabelX, col1ValX, rowY(3), col1MaxW, false);
      drawPatientCell('Bill. No.:', report.billNo || '---', col2LabelX, col2ValX, rowY(3), col2MaxW, false);

      // Draw Embedded QR Code on right side of Patient Info Box
      if (showQrCode && qrDataUrl) {
        const qrContainerCenterX = boxX + boxWidth - 2.5 - safeQrSizeMm / 2;
        const qrImgX = qrContainerCenterX - safeQrSizeMm / 2;
        const captionH = 2.6;
        const qrImgY = boxY + Math.max(1.5, (boxHeight - (safeQrSizeMm + captionH)) / 2);

        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(isNonColour ? 0 : 203, isNonColour ? 0 : 213, isNonColour ? 0 : 225);
        doc.setLineWidth(0.2);
        doc.rect(qrImgX - 0.6, qrImgY - 0.6, safeQrSizeMm + 1.2, safeQrSizeMm + 1.2, 'FD');
        doc.addImage(qrDataUrl, 'PNG', qrImgX, qrImgY, safeQrSizeMm, safeQrSizeMm);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5);
        doc.setTextColor(isNonColour ? 0 : 71, isNonColour ? 0 : 85, isNonColour ? 0 : 105);
        doc.text('SCAN PDF', qrContainerCenterX, qrImgY + safeQrSizeMm + 2.4, { align: 'center' });
      }

      let afterBoxY = boxY + boxHeight;
      const ptDiv = detailedPage?.tableBorder?.patientDivider;
      if (ptDiv?.enabled !== false && ptDiv?.style !== 'none') {
        const divY = afterBoxY + 1.5;
        doc.setDrawColor(...(isNonColour ? [0, 0, 0] as [number, number, number] : hexToRgb(ptDiv?.color, [203, 213, 225])));
        doc.setLineWidth(0.3);
        doc.line(marginLeft, divY, pageWidth - marginRight, divY);
        afterBoxY = divY + 1.5;
      }

      firstPageContentStartY = afterBoxY + infoToTestGapMm;
    } else {
      // Continuation Mini Header on Subsequent Pages (matches ReportA4Sheet)
      const contTop = Math.min(marginTop, isLhEnabled ? Math.max(14, letterheadHeight * 0.45) : 14);
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.45);
      doc.rect(marginLeft, contTop, contentWidth, 9, 'FD');

      doc.setFont(baseFont, 'bold');
      doc.setFontSize(8);
      doc.setTextColor(0, 0, 0);
      const patientLabel = `Patient: ${report.patientTitle ? `${report.patientTitle.toUpperCase()} ` : ''}${(report.patientName || '').toUpperCase()} (${report.patientAge} ${report.patientAgeUnit} / ${report.patientGender}) | Reg: ${report.patientRegNo} | Date: ${report.reportDate}`;
      doc.text(doc.splitTextToSize(patientLabel, contentWidth - 40)[0], marginLeft + 2.5, contTop + 5.8);
      doc.setFont('courier', 'bold');
      doc.setFontSize(7.5);
      doc.text(`Ref: ${report.refDoctorName || 'Self'}`, pageWidth - marginRight - 2.5, contTop + 5.8, { align: 'right' });
    }
  };

  // Resolve active table columns from settings
  const columns = settings?.columns || {
    parameter: { show: true, width: 35, align: 'left' },
    result: { show: true, width: 22, align: 'left' },
    unit: { show: true, width: 15, align: 'left' },
    referenceRange: { show: true, width: 28, align: 'left' },
    flag: { show: false, width: 0, align: 'center' },
  };
  const showParamCol = columns.parameter?.show !== false;
  const showResultCol = columns.result?.show !== false;
  const showUnitCol = columns.unit?.show !== false;
  const showRefCol = columns.referenceRange?.show !== false;
  const showFlagCol = Boolean(columns.flag?.show && !showResultArrow);

  const rawWidths = [
    showParamCol ? Number(columns.parameter?.width ?? 35) : 0,
    showResultCol ? Number(columns.result?.width ?? 22) : 0,
    showUnitCol ? Number(columns.unit?.width ?? 15) : 0,
    showRefCol ? Number(columns.referenceRange?.width ?? 28) : 0,
    showFlagCol ? Number(columns.flag?.width ?? 10) : 0,
  ];
  const sumWidths = rawWidths.reduce((a, b) => a + b, 0) || 100;
  const colWidthsMm = rawWidths.map((w) => (w / sumWidths) * contentWidth);
  const colStartsMm: number[] = [];
  let accX = marginLeft;
  for (const w of colWidthsMm) {
    colStartsMm.push(accX);
    accX += w;
  }
  const rightBorder = marginLeft + contentWidth;

  const drawCategoryUnderline = (categoryName: string, startY: number): number => {
    doc.setFont(baseFont, 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(0, 0, 0);
    const textWidth = doc.getTextWidth(categoryName);
    const centerX = marginLeft + contentWidth / 2;
    doc.text(categoryName, centerX, startY + 4, { align: 'center' });
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.35);
    doc.line(centerX - textWidth / 2, startY + 5.1, centerX + textWidth / 2, startY + 5.1);
    return startY + 7.5;
  };

  const drawTableHeader = (startY: number): number => {
    const headerCfg =
      detailedPage?.tableBorder?.tableHeaderConfig || detailedPage?.tableHeaderConfig;
    const headerH = 6.2;

    if (
      !isNonColour &&
      headerCfg?.bgColor &&
      headerCfg.bgColor.startsWith('#') &&
      headerCfg.bgColor.toLowerCase() !== '#ffffff'
    ) {
      doc.setFillColor(...hexToRgb(headerCfg.bgColor, [255, 255, 255]));
      doc.rect(marginLeft, startY, contentWidth, headerH, 'F');
    }

    const isBold = headerCfg?.fontWeight !== 'normal';
    doc.setFont(baseFont, isBold ? 'bold' : 'normal');
    doc.setFontSize(
      headerCfg?.fontSize
        ? Math.min(Math.max(headerCfg.fontSize * 0.72, 6.5), 9.5)
        : Math.min(9, Math.max(6.8, Number(pageSetup?.tableHeaderFontSize || 11) * 0.72))
    );

    if (!isNonColour && headerCfg?.textColor) {
      doc.setTextColor(...hexToRgb(headerCfg.textColor, [0, 0, 0]));
    } else {
      doc.setTextColor(0, 0, 0);
    }

    const headerTransform = (s: string) =>
      headerCfg?.textTransform === 'none' ? s : s.toUpperCase();
    const paramLabel = headerTransform(headerCfg?.labels?.parameter || 'INVESTIGATION / PARAMETER');
    const resultLabel = headerTransform(headerCfg?.labels?.result || 'OBSERVED RESULT');
    const unitLabel = headerTransform(headerCfg?.labels?.unit || 'UNIT');
    const refLabel = headerTransform(
      headerCfg?.labels?.referenceRange || `BIOLOGICAL REF. RANGE (${report.patientGender})`
    );

    const drawColText = (text: string, colIdx: number, align?: string) => {
      const w = colWidthsMm[colIdx];
      if (w <= 0) return;
      const startX = colStartsMm[colIdx];
      const textX =
        align === 'center' ? startX + w / 2 : align === 'right' ? startX + w - 2.5 : startX + 2.5;
      doc.text(doc.splitTextToSize(text, w - 4)[0] || text, textX, startY + 4.3, {
        align: (align as any) || 'left',
      });
    };

    if (showParamCol) drawColText(paramLabel, 0, columns.parameter?.align);
    if (showResultCol) drawColText(resultLabel, 1, columns.result?.align);
    if (showUnitCol) drawColText(unitLabel, 2, columns.unit?.align);
    if (showRefCol) drawColText(refLabel, 3, columns.referenceRange?.align);
    if (showFlagCol && !hideFlagTitle) drawColText('FLAG', 4, columns.flag?.align || 'center');

    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.35);
    if (headerCfg?.showTopBorder !== false) {
      doc.line(marginLeft, startY, rightBorder, startY);
    }
    if (headerCfg?.showBottomBorder !== false) {
      doc.line(marginLeft, startY + headerH, rightBorder, startY + headerH);
    }

    return startY + headerH;
  };

  // Start Drawing Page 1
  drawPageHeader(true);

  const cleanReport = filterFilledReport(report);
  const firstCat = (cleanReport.tests?.[0]?.category?.trim() || 'Clinical Pathology').toUpperCase();
  let currentY = firstPageContentStartY;
  currentY = drawCategoryUnderline(firstCat, currentY);
  currentY = drawTableHeader(currentY);

  let previousCategory = firstCat;
  const pageBottomSafeY = pageHeight - Math.max(marginBottom + 14, 34);
  const continuationStartY = (isLhEnabled ? Math.max(25, letterheadHeight * 0.45 + 11) : 25);

  const showRowBorder = Boolean(
    detailedPage?.tableBorder?.showRowBorder || detailedPage?.tableBorder?.parameterWise?.enabled
  );

  for (const group of cleanReport.tests || []) {
    const currentCat = (group.category?.trim() || 'Clinical Pathology').toUpperCase();
    if (currentCat !== previousCategory) {
      previousCategory = currentCat;
      if (currentY > pageBottomSafeY - 12) {
        doc.addPage();
        currentPage++;
        drawPageHeader(false);
        currentY = continuationStartY;
      }
      currentY = drawCategoryUnderline(currentCat, currentY);
      currentY = drawTableHeader(currentY);
    }

    const activeParams = (group.parameters || []).filter((p) => (p as any).active !== false);
    const totalGroupHeight = 6 + activeParams.length * 5.3 + (group.comments && (group as any).showComments !== false ? 10 : 0);

    if (currentY + totalGroupHeight > pageBottomSafeY && currentY > firstPageContentStartY + 14) {
      doc.addPage();
      currentPage++;
      drawPageHeader(false);
      currentY = drawTableHeader(continuationStartY);
    } else if (currentY > pageBottomSafeY - 4) {
      doc.addPage();
      currentPage++;
      drawPageHeader(false);
      currentY = drawTableHeader(continuationStartY);
    }

    // Test Group Title
    const testTitle = pageSetup?.testHeadingUppercase === false ? group.testName : group.testName.toUpperCase();
    doc.setFont(baseFont, 'bold');
    doc.setFontSize(Math.min(9.5, Math.max(7.2, Number(pageSetup?.tableHeaderFontSize || 11) * 0.76)));
    doc.setTextColor(...(isNonColour ? [0, 0, 0] as [number, number, number] : [0, 77, 64] as [number, number, number]));
    doc.text(testTitle, marginLeft + 2.5, currentY + 4.2);
    const titleWidth = doc.getTextWidth(testTitle);
    doc.setDrawColor(...(isNonColour ? [0, 0, 0] as [number, number, number] : [0, 77, 64] as [number, number, number]));
    doc.setLineWidth(0.32);
    doc.line(marginLeft + 2.5, currentY + 5.1, marginLeft + 2.5 + titleWidth, currentY + 5.1);
    currentY += 6;

    const bodyFontSize = Math.min(9.5, Math.max(7, Number(pageSetup?.tableBodyFontSize || 11) * 0.72));
    const resultFontSize = Math.min(10, Math.max(7.2, Number(pageSetup?.resultFontSize || 11) * 0.74));

    for (const param of activeParams) {
      if (currentY > pageBottomSafeY) {
        doc.addPage();
        currentPage++;
        drawPageHeader(false);
        currentY = drawTableHeader(continuationStartY);
      }

      const rowHeight = 5.3;
      const lowerName = param.paramName.trim().toLowerCase();
      if (
        param.resultType === 'Heading' ||
        lowerName.includes('differential leukocyte count') ||
        lowerName === 'rbc indices'
      ) {
        doc.setFont(baseFont, 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(0, 0, 0);
        doc.text(param.paramName.toUpperCase(), marginLeft + 2.5, currentY + 3.8);
        const headingWidth = doc.getTextWidth(param.paramName.toUpperCase());
        doc.setDrawColor(100, 116, 139);
        doc.setLineWidth(0.28);
        doc.line(marginLeft + 2.5, currentY + 4.6, marginLeft + 2.5 + headingWidth, currentY + 4.6);
        currentY += rowHeight;
        continue;
      }

      const drawCellValue = (text: string, colIdx: number, align?: string) => {
        const w = colWidthsMm[colIdx];
        if (w <= 0) return;
        const startX = colStartsMm[colIdx];
        const textX =
          align === 'center' ? startX + w / 2 : align === 'right' ? startX + w - 2.5 : startX + 2.5;
        const clipped = doc.splitTextToSize(text, Math.max(10, w - 4))[0] || text;
        doc.text(clipped, textX, currentY + 3.8, { align: (align as any) || 'left' });
      };

      if (showParamCol) {
        doc.setFont(baseFont, 'normal');
        doc.setFontSize(bodyFontSize);
        doc.setTextColor(isNonColour ? 0 : 15, isNonColour ? 0 : 23, isNonColour ? 0 : 42);
        drawCellValue(param.paramName, 0, columns.parameter?.align);
      }

      if (showResultCol) {
        const valStr = param.result || '-';
        const status = param.status || 'Normal';
        const isAbnormal = status === 'High' || status === 'Low' || status === 'Abnormal';
        doc.setFont(baseFont, isAbnormal ? 'bold' : 'normal');
        doc.setFontSize(resultFontSize);

        if (isNonColour) {
          doc.setTextColor(0, 0, 0);
        } else if (status === 'High') {
          doc.setTextColor(...hexToRgb(detailedPage?.colors?.highResult, [185, 28, 28]));
        } else if (status === 'Low') {
          doc.setTextColor(...hexToRgb(detailedPage?.colors?.lowResult, [194, 65, 12]));
        } else {
          doc.setTextColor(15, 23, 42);
        }

        const arrowSuffix =
          showResultArrow && status === 'High'
            ? ' ↑'
            : showResultArrow && status === 'Low'
            ? ' ↓'
            : showResultArrow && status === 'Abnormal'
            ? ' *'
            : '';
        drawCellValue(`${valStr}${arrowSuffix}`, 1, columns.result?.align);
      }

      if (showUnitCol) {
        doc.setFont(baseFont, 'normal');
        doc.setFontSize(bodyFontSize - 0.3);
        doc.setTextColor(isNonColour ? 0 : 51, isNonColour ? 0 : 65, isNonColour ? 0 : 85);
        drawCellValue(param.unit || '-', 2, columns.unit?.align);
      }

      if (showRefCol) {
        doc.setFont(baseFont, 'normal');
        doc.setFontSize(bodyFontSize - 0.3);
        doc.setTextColor(isNonColour ? 0 : 51, isNonColour ? 0 : 65, isNonColour ? 0 : 85);
        const refText =
          param.referenceRange ||
          (report.patientGender === 'Female' ? param.femaleRange : param.maleRange) ||
          '-';
        drawCellValue(refText, 3, columns.referenceRange?.align);
      }

      if (showFlagCol) {
        const flagLabel =
          param.status === 'High'
            ? 'HIGH'
            : param.status === 'Low'
            ? 'LOW'
            : param.status === 'Abnormal'
            ? 'ABNORMAL'
            : '';
        if (flagLabel) {
          doc.setFont(baseFont, 'bold');
          doc.setFontSize(bodyFontSize - 0.5);
          doc.text(flagLabel, colStartsMm[4] + colWidthsMm[4] / 2, currentY + 3.8, { align: 'center' });
        }
      }

      if (showRowBorder) {
        doc.setDrawColor(isNonColour ? 0 : 203, isNonColour ? 0 : 213, isNonColour ? 0 : 225);
        doc.setLineWidth(0.15);
        doc.line(marginLeft, currentY + rowHeight, rightBorder, currentY + rowHeight);
      }

      currentY += rowHeight;
    }

    if (group.comments && (group as any).showComments !== false) {
      if (currentY > pageBottomSafeY - 6) {
        doc.addPage();
        currentPage++;
        drawPageHeader(false);
        currentY = drawTableHeader(continuationStartY);
      }
      doc.setFont(baseFont, 'italic');
      doc.setFontSize(7);
      doc.setTextColor(isNonColour ? 0 : 71, isNonColour ? 0 : 85, isNonColour ? 0 : 105);
      const splitComment = doc.splitTextToSize(`Interpretation: ${group.comments}`, contentWidth - 5);
      doc.text(splitComment, marginLeft + 2.5, currentY + 3.2);
      currentY += splitComment.length * 3.3 + 1.5;
    }

    currentY += 1.5;
  }

  // Clinical Notes
  if (report.clinicalNotes && report.clinicalNotes.trim()) {
    if (currentY > pageBottomSafeY - 12) {
      doc.addPage();
      currentPage++;
      drawPageHeader(false);
      currentY = continuationStartY;
    }

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.3);
    doc.rect(marginLeft, currentY, contentWidth, 12, 'FD');

    doc.setFont(baseFont, 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(0, 0, 0);
    doc.text('CLINICAL NOTES:', marginLeft + 2.5, currentY + 4.2);

    doc.setFont(baseFont, 'italic');
    doc.setFontSize(7);
    const splitNotes = doc.splitTextToSize(report.clinicalNotes, contentWidth - 5);
    doc.text(splitNotes.slice(0, 2), marginLeft + 2.5, currentY + 8);
    currentY += 14;
  }

  // End of Report marker on final page
  if (currentY <= pageBottomSafeY - 4) {
    const endY = currentY + 4;
    const endBorder = detailedPage?.tableBorder?.endOfReportLine;
    const centerX = marginLeft + contentWidth / 2;
    doc.setFont(baseFont, 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(0, 0, 0);
    doc.text('— END OF REPORT —', centerX, endY, { align: 'center' });
    if (endBorder?.enabled !== false && endBorder?.style !== 'none') {
      doc.setDrawColor(...(isNonColour ? [0, 0, 0] as [number, number, number] : hexToRgb(endBorder?.color, [148, 163, 184])));
      doc.setLineWidth(0.3);
      doc.line(centerX - 45, endY - 1, centerX - 18, endY - 1);
      doc.line(centerX + 18, endY - 1, centerX + 45, endY - 1);
    }
  }

  // Footer & Page Numbers across all pages
  const totalPages = doc.getNumberOfPages();
  const showFooter = pageSetup?.showFooter !== false && !detailedReport?.footer?.hideFooterOnLetterhead;
  const showPageNum = pageSetup?.showPageNumber !== false;
  const footerY = pageHeight - Math.max(marginBottom * 0.65, 10);

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    if (showFooter) {
      doc.setDrawColor(isNonColour ? 0 : 203, isNonColour ? 0 : 213, isNonColour ? 0 : 225);
      doc.setLineWidth(0.25);
      doc.line(marginLeft, footerY - 3.5, rightBorder, footerY - 3.5);

      doc.setFont(baseFont, i === totalPages ? 'normal' : 'italic');
      doc.setFontSize(6.8);
      doc.setTextColor(0, 0, 0);

      const leftFooter =
        i === totalPages
          ? `${settings?.footerNote || ''} ${settings?.footerDisclaimer ? `· ${settings.footerDisclaimer}` : ''}`.trim()
          : `Report continued on next sheet (Page ${i + 1}) →`;
      if (leftFooter) {
        doc.text(doc.splitTextToSize(leftFooter, contentWidth - 32)[0], marginLeft, footerY);
      }

      if (showPageNum) {
        const pageStr =
          pageSetup?.pageNumberFormat === 'Page 1 of 2'
            ? `Page ${i} of ${totalPages}`
            : pageSetup?.pageNumberFormat === '1 / 2'
            ? `${i} / ${totalPages}`
            : `Page ${i}`;
        doc.setFont('courier', 'bold');
        doc.text(pageStr, rightBorder, footerY, { align: 'right' });
      }
    }
  }

  const pdfArrayBuffer = doc.output('arraybuffer');
  return Buffer.from(pdfArrayBuffer);
}
