/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  ArrowUp, 
  ArrowDown, 
  ShieldCheck 
} from 'lucide-react';
import { 
  PathologyReport, 
  LabSettings, 
  PageSetupConfig, 
  ColumnConfig, 
  WatermarkConfig, 
  SignatureConfig, 
  PatientFieldVisibility 
} from '../../types';
import { ReportPageData, resolveTestCategory } from '../../utils/reportPaginator';
import { getHydratedPageSetup, getHydratedReportSettings } from '../../data/defaultErpSettings';
import { ReportQRCode } from '../common/ReportQRCode';

export interface ReportA4SheetProps {
  page: ReportPageData;
  report: PathologyReport;
  settings: LabSettings;
  isPrintOrCapture?: boolean;
}

export const getFontFamilyStyle = (font?: string): string => {
  switch (font) {
    case 'times':
      return '"Times New Roman", Times, Georgia, serif';
    case 'georgia':
    case 'serif':
      return 'Georgia, Cambria, "Times New Roman", serif';
    case 'arial':
      return 'Arial, Helvetica, sans-serif';
    case 'mono':
      return '"JetBrains Mono", Courier, monospace';
    case 'calibri':
      return 'Calibri, Candara, Segoe, sans-serif';
    case 'sans':
    default:
      return '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  }
};

export const ReportA4Sheet: React.FC<ReportA4SheetProps> = ({
  page,
  report,
  settings,
  isPrintOrCapture = false,
}) => {
  const detailed = getHydratedPageSetup(settings);
  const detailedReport = getHydratedReportSettings(settings);
  const pageSetup: PageSetupConfig = settings.pageSetup || ({} as PageSetupConfig);
  const patientFields: PatientFieldVisibility = settings.patientFields || ({} as PatientFieldVisibility);
  const columns: ColumnConfig = settings.columns || {
    parameter: { show: true, width: 35, align: 'left' },
    result: { show: true, width: 22, align: 'left' },
    unit: { show: true, width: 15, align: 'left' },
    referenceRange: { show: true, width: 28, align: 'left' },
    flag: { show: false, width: 0, align: 'center' },
  };
  const watermark: WatermarkConfig = settings.watermark || { enabled: false, type: 'None', text: '', opacity: 0.1, rotation: -35 };
  const signatures: SignatureConfig[] = settings.signatures || [];

  const rawLetterheadUrl = 
    detailedReport.header?.letterheadUrl || 
    detailed.headerFooter?.letterheadUrl || 
    settings.letterheadUrl || 
    (settings as any).letterhead ||
    detailedReport.header?.letterheadFooterUrl || '';

  const cleanLetterheadUrl = (
    rawLetterheadUrl && 
    typeof rawLetterheadUrl === 'string' &&
    rawLetterheadUrl !== '__INDEXED_DB__' && 
    rawLetterheadUrl !== '__SAVED_IN_SETTINGS__' &&
    rawLetterheadUrl.trim().length > 0
  ) ? rawLetterheadUrl.trim() : '';

  // If a valid letterheadUrl exists, it is enabled by default unless mode is explicitly 'none'
  const isLetterheadEnabled = Boolean(
    cleanLetterheadUrl && (
      detailedReport.header?.useLetterhead === true ||
      detailed.headerFooter?.useLetterhead === true ||
      settings.useLetterhead === true ||
      pageSetup.useLetterhead === true ||
      detailedReport.header?.letterheadMode === 'digital' ||
      detailedReport.header?.letterheadMode !== 'none'
    )
  );

  const shouldRenderLetterheadOnThisPage = isLetterheadEnabled && Boolean(cleanLetterheadUrl) && (
    page.pageNumber === 1 || 
    detailedReport.header?.repeatLetterheadOnContinuation !== false
  );

  const isNonColour = Boolean(
    pageSetup.previewColorMode === 'non-colour' ||
    (settings as any).previewColorMode === 'non-colour'
  );
  const hideFlagTitle = settings.hideFlagTitle !== false && pageSetup.hideFlagTitle !== false;
  const showResultArrow = settings.showResultArrow !== false && pageSetup.showResultArrow !== false;

  const firstCategory = page.testGroups && page.testGroups.length > 0
    ? resolveTestCategory(page.testGroups[0], (settings as any).tests).toUpperCase()
    : 'CLINICAL PATHOLOGY';

  const isA5 = (detailed.paper?.paperSize || pageSetup.paperSize) === 'A5';
  const sheetWidthClass = isA5 ? 'max-w-[560px]' : 'max-w-[794px]';

  const renderHighLowFlag = (status: string) => {
    const abnormal = detailedReport.abnormalCritical;
    const highColor = isNonColour ? '#000000' : (abnormal?.highTextColor || detailed.colors?.highResult || '#DC2626');
    const lowColor = isNonColour ? '#000000' : (abnormal?.lowTextColor || detailed.colors?.lowResult || '#2563EB');

    if (status === 'High') {
      if (settings.highLowStyle === 'ArrowWithText') {
        return (
          <span className="font-bold inline-flex items-center gap-0.5" style={{ color: highColor }}>
            <ArrowUp className="w-3 h-3 stroke-[3]" />
            <span>HIGH</span>
          </span>
        );
      }
      if (settings.highLowStyle === 'TextOnly') {
        return <span className="font-bold" style={{ color: highColor }}>H</span>;
      }
      return <span className="font-bold text-sm" style={{ color: highColor }}>↑</span>;
    }

    if (status === 'Low') {
      if (settings.highLowStyle === 'ArrowWithText') {
        return (
          <span className="font-bold inline-flex items-center gap-0.5" style={{ color: lowColor }}>
            <ArrowDown className="w-3 h-3 stroke-[3]" />
            <span>LOW</span>
          </span>
        );
      }
      if (settings.highLowStyle === 'TextOnly') {
        return <span className="font-bold" style={{ color: lowColor }}>L</span>;
      }
      return <span className="font-bold text-sm" style={{ color: lowColor }}>↓</span>;
    }

    if (status === 'Abnormal') {
      return <span className="font-bold text-rose-700">* ABNORMAL</span>;
    }

    return null;
  };

  return (
    <div 
      className={`report-a4-page w-full ${isPrintOrCapture ? '' : sheetWidthClass} bg-white ${
        isPrintOrCapture ? '' : 'shadow-md'
      } border flex flex-col justify-between text-xs rounded-xs relative overflow-hidden transition-all print:shadow-none print:border-none print:m-0 print:p-0 ${
        page.isLastPage ? 'last-page' : ''
      }`}
      style={{
        width: isA5 ? '560px' : '794px',
        minWidth: isA5 ? '560px' : '794px',
        maxWidth: isA5 ? '560px' : '794px',
        height: isPrintOrCapture ? (isA5 ? '794px' : '1123px') : undefined,
        maxHeight: isPrintOrCapture ? (isA5 ? '794px' : '1123px') : undefined,
        minHeight: isA5 ? '794px' : '1123px',
        fontFamily: getFontFamilyStyle(pageSetup.fontFamily || 'times'),
        color: isNonColour ? '#000000' : '#0f172a',
        paddingTop: `${(detailed.margins?.top ?? pageSetup.marginTop ?? 15) * 3.78}px`,
        paddingBottom: `${(detailed.margins?.bottom ?? pageSetup.marginBottom ?? 15) * 3.78}px`,
        paddingLeft: `${(detailed.margins?.left ?? pageSetup.marginLeft ?? 12) * 3.78}px`,
        paddingRight: `${(detailed.margins?.right ?? pageSetup.marginRight ?? 12) * 3.78}px`,
        border: (() => {
          if (pageSetup.borderType !== 'Full' || detailed.tableBorder?.fullPage?.style === 'none') {
            return 'none';
          }
          const fp = detailed.tableBorder?.fullPage;
          const style = fp?.style === 'frame' ? 'double' : (fp?.style || pageSetup.borderStyle || 'solid');
          const thick = fp?.thickness || `${pageSetup.borderThickness || 1}px`;
          const col = isNonColour ? '#000000' : (fp?.color || '#004D40');
          return `${thick} ${style} ${col}`;
        })(),
        borderRadius: (() => {
          const r = detailed.tableBorder?.fullPage?.radius ?? detailed.tableBorder?.borderRadius ?? 0;
          return r > 0 ? `${r}px` : undefined;
        })(),
        boxShadow: (detailed.tableBorder?.borderShadow || detailed.tableBorder?.fullPage?.shadow)
          ? '0 0 0 1px rgba(0,77,64,0.1), 0 4px 16px -2px rgba(0,0,0,0.1)'
          : undefined,
        boxSizing: 'border-box',
        backgroundColor: '#ffffff',
      }}
    >
      {/* Watermark Security Layer */}
      {watermark.enabled && watermark.text && (
        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none select-none z-0"
          style={{
            opacity: watermark.opacity,
            transform: `rotate(${watermark.rotation}deg)`,
          }}
        >
          <span className="text-5xl sm:text-6xl font-black font-sans uppercase tracking-widest text-slate-950">
            {watermark.text}
          </span>
        </div>
      )}

      {/* Full-Page / Top Letterhead Stationary Background Layer (Native <img> guarantees 100% print display without background graphics checkbox, and accurate html2canvas capture) */}
      {shouldRenderLetterheadOnThisPage && cleanLetterheadUrl && (
        <img 
          src={cleanLetterheadUrl}
          crossOrigin="anonymous"
          alt="Letterhead Stationary Background"
          className="absolute inset-0 w-full pointer-events-none z-0 print:block"
          style={{
            objectFit: detailedReport.header?.letterheadPosition === 'top' ? 'contain' : 'fill',
            objectPosition: 'top center',
            height: detailedReport.header?.letterheadPosition === 'top' 
              ? `${Math.max((detailedReport.header?.letterheadHeight || 35) * 3.78, 140)}px` 
              : '100%',
            opacity: detailedReport.header?.letterheadOpacity ?? 1,
            maxWidth: 'none',
            display: 'block',
          }}
          aria-hidden="true"
        />
      )}

      <div className="relative z-10 flex flex-col justify-between flex-1 w-full min-h-full space-y-3">
        <div className="flex-1 flex flex-col">
          {/* Clinical Lab Header / Uploaded Letterhead (Only on Page 1) */}
          {(() => {
            if (!page.hasFullHeader) return null;

            const isLabHeaderTicked = Boolean(
              (detailedReport.header?.printLabHeader ?? false) && (pageSetup.showHeader !== false)
            );
            const letterheadHeight = detailedReport.header?.letterheadHeight || detailed.headerFooter?.headerHeight || 35;

            // When neither lab header nor letterhead is ticked: DO NOT render any extra spacer or empty block!
            // The top page margin (default 30mm) is already applied via sheet paddingTop.
            if (!isLabHeaderTicked && !isLetterheadEnabled) {
              return null;
            }

            // When Lab Details is unticked but letterhead is enabled:
            // Maintain reserved top height so text starts below top letterhead artwork
            if (!isLabHeaderTicked && isLetterheadEnabled) {
              return (
                <div 
                  style={{
                    height: `${letterheadHeight * 3.78}px`,
                    minHeight: `${letterheadHeight * 3.78}px`,
                    marginBottom: `${pageSetup.headerToInfoGap || 10}px`,
                  }}
                  aria-hidden="true"
                />
              );
            }

            // Standard Lab Header Mode
            const headerDiv = detailed.tableBorder?.headerDivider;
            const showHeaderLine = headerDiv?.enabled ?? (detailedReport.header?.showHeaderLine ?? (pageSetup.headerBottomLine ?? true));
            const headerLineThickness = headerDiv?.thickness || (detailedReport.header?.headerLineThickness ? `${detailedReport.header.headerLineThickness}px` : '1.5px');
            const headerLineStyle = headerDiv?.style || (detailedReport.header?.headerLineStyle?.toLowerCase() as any) || 'solid';
            const headerLineColor = isNonColour ? '#000000' : (headerDiv?.color || detailedReport.header?.headerLineColor || '#000000');
            const headerGapAbove = headerDiv?.gapAbove ?? 2;
            const headerGapBelow = headerDiv?.gapBelow ?? (pageSetup.headerToInfoGap || 8);

            return (
              <div 
                className="pb-0"
                style={{
                  textAlign: settings.headerAlignment || 'center',
                }}
              >
                <div className={`flex flex-col ${
                  settings.headerAlignment === 'left' ? 'items-start text-left' :
                  settings.headerAlignment === 'right' ? 'items-end text-right' :
                  'items-center text-center'
                } justify-between gap-1`}>
                  <div className="w-full">
                    <h1 
                      className={`font-black uppercase tracking-tight leading-tight ${
                        isNonColour ? 'text-black' : 'text-teal-950 font-serif'
                      }`}
                      style={{ fontSize: `${pageSetup.headerFontSize || 24}px` }}
                    >
                      {settings.labName}
                    </h1>
                    <p className={`text-xs font-semibold tracking-wider uppercase mt-0.5 ${
                      isNonColour ? 'text-black' : 'text-teal-700'
                    }`}>
                      {settings.tagline}
                    </p>
                    <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                      {settings.address} · Helpline: {settings.phone} {settings.email ? `· ${settings.email}` : ''}
                    </p>
                    {settings.regDetails && (
                      <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                        ISO 9001:2015 & NABL Compliant Quality Diagnostic Center · {settings.regDetails}
                      </p>
                    )}
                  </div>
                </div>

                {/* Explicit Header Divider Line rendered for screen preview and PDF capture */}
                {showHeaderLine && headerLineStyle !== 'none' ? (() => {
                  const isSolid = headerLineStyle === 'solid';
                  return (
                    <div 
                      className="w-full report-divider-header"
                      style={{
                        height: isSolid ? headerLineThickness : `${Math.max(1, parseFloat(headerLineThickness) || 1)}px`,
                        backgroundColor: isSolid ? headerLineColor : 'transparent',
                        borderBottom: !isSolid ? `${headerLineThickness} ${headerLineStyle} ${headerLineColor}` : 'none',
                        marginTop: `${headerGapAbove}px`,
                        marginBottom: `${headerGapBelow}px`,
                        boxSizing: 'border-box',
                        display: 'block',
                        width: '100%',
                      }}
                    />
                  );
                })() : (
                  <div style={{ height: `${headerGapBelow}px` }} />
                )}
              </div>
            );
          })()}

          {/* Subsequent Page Mini Header (For Page 2, 3...) */}
          {page.hasMiniHeader && (
            <div className="p-2 mb-3 rounded-none flex items-center justify-between border-2 border-black bg-white text-black" style={{ fontSize: `${pageSetup.patientInfoFontSize || 11}px` }}>
              <div className="flex items-center gap-3 flex-wrap">
                <span>
                  Patient: <strong className="font-bold uppercase tracking-wide text-black" style={{ fontWeight: 800 }}>
                    {report.patientTitle ? `${report.patientTitle.toUpperCase()} ` : ''}{(report.patientName || '').toUpperCase()}
                  </strong>
                  <span className="text-black ml-1">({report.patientAge} {report.patientAgeUnit} / {report.patientGender})</span>
                </span>
                <span>Reg No: <strong className="font-mono">{report.patientRegNo}</strong></span>
                <span>Date: <strong>{report.reportDate}</strong></span>
              </div>
              <div className="font-mono text-right shrink-0">
                <span className="text-black mr-2">Ref: {report.refDoctorName}</span>
                <span className="font-bold">Page {page.pageNumber} of {page.totalPages}</span>
              </div>
            </div>
          )}

          {/* Patient Info Box: Height 30mm & Width Adjustable, Total 4 rows and 4 columns */}
          {page.hasPatientBox && (() => {
            const ptBoxBorder = detailed.tableBorder?.patientBox;
            const ptBoxBorderStyle = ptBoxBorder?.style;
            const ptBoxBorderCss = (ptBoxBorderStyle && ptBoxBorderStyle !== 'none')
              ? `${ptBoxBorder.thickness || '1px'} ${ptBoxBorderStyle} ${ptBoxBorder.color || '#000000'}`
              : (ptBoxBorderStyle === 'none' ? 'none' : '1px solid #000000');

            const ptFont = detailed.fonts?.patientInfo;
            const ptFontFamily = ptFont?.fontFamily ? getFontFamilyStyle(ptFont.fontFamily) : undefined;
            const ptFontSize = `${ptFont?.fontSize || pageSetup.patientInfoFontSize || 10}px`;
            const ptColor = ptFont?.color || '#000000';
            const ptFontWeight = ptFont?.fontWeight === 'bold' || ptFont?.bold ? 700 : ptFont?.fontWeight === 'semibold' ? 600 : ptFont?.fontWeight === 'medium' ? 500 : 400;
            const ptLabelColor = ptFont?.labelColor || ptColor;
            const ptLabelWeight = ptFont?.labelFontWeight === 'bold' ? 700 : ptFont?.labelFontWeight === 'semibold' ? 600 : ptFont?.bold ? 700 : 600;
            const ptFontStyle = ptFont?.italic ? 'italic' : 'normal';
            const ptBoxRadius = ptBoxBorder?.radius ?? (ptBoxBorderCss !== 'none' ? 8 : 0);
            const ptBoxBg = ptBoxBorder?.bgFill || '#ffffff';
            const showQrCode =
              pageSetup.showQrCode !== false &&
              detailed.patientBox?.showQrCode !== false;
            const rawQrSizeMm =
              pageSetup.qrCodeSizeMm ??
              detailed.patientBox?.qrCodeSizeMm ??
              20;
            const boxHeightMm = pageSetup.patientBoxHeight || 30;
            const safeQrSizeMm = Math.min(rawQrSizeMm, Math.max(14, boxHeightMm - 6));

            return (
              <div 
                className="px-2.5 py-1 flex items-center w-full"
                style={{ 
                  height: `${boxHeightMm}mm`,
                  minHeight: `${boxHeightMm}mm`,
                  maxHeight: `${boxHeightMm}mm`,
                  width: `${pageSetup.patientBoxWidth || 100}%`,
                  margin: '0 auto',
                  boxSizing: 'border-box',
                  border: ptBoxBorderCss,
                  borderRadius: `${ptBoxRadius}px`,
                  fontFamily: ptFontFamily,
                  color: ptColor,
                  fontSize: ptFontSize,
                  marginBottom: `${pageSetup.infoToTestGap || 8}px`,
                  overflow: 'hidden',
                  backgroundColor: ptBoxBg,
                  boxShadow: ptBoxBorder?.shadow ? '0 1px 3px 0 rgba(0, 0, 0, 0.1)' : undefined,
                }}
              >
                {/* Patient Details Table + Optional QR Code */}
                <div className="w-full h-full flex items-center justify-between gap-2">
                  <div className="flex-1 min-w-0 h-full flex items-center">
                    <table className="w-full h-full text-left table-fixed border-collapse">
                    <tbody>
                      {/* Row 1: Registration No.: & Sample Date: */}
                      <tr>
                        <td 
                          className="p-0.5 w-[22%] truncate"
                          style={{ color: ptLabelColor, fontSize: ptFontSize, fontFamily: ptFontFamily, fontStyle: ptFontStyle, fontWeight: ptLabelWeight }}
                        >
                          Registration No.:
                        </td>
                        <td 
                          className="p-0.5 font-mono w-[28%] truncate"
                          style={{ color: ptColor, fontSize: ptFontSize, fontFamily: ptFontFamily, fontStyle: ptFontStyle, fontWeight: ptFontWeight }}
                        >
                          {report.patientRegNo}
                        </td>
                        <td 
                          className="p-0.5 w-[20%] truncate"
                          style={{ color: ptLabelColor, fontSize: ptFontSize, fontFamily: ptFontFamily, fontStyle: ptFontStyle, fontWeight: ptLabelWeight }}
                        >
                          Sample Date:
                        </td>
                        <td 
                          className="p-0.5 font-mono w-[30%] truncate"
                          style={{ color: ptColor, fontSize: ptFontSize, fontFamily: ptFontFamily, fontStyle: ptFontStyle, fontWeight: ptFontWeight }}
                        >
                          {report.sampleDate}
                        </td>
                      </tr>

                      {/* Row 2: Patient Name: & Report Date: */}
                      <tr>
                        <td 
                          className="p-0.5 w-[22%] truncate"
                          style={{ color: ptLabelColor, fontSize: ptFontSize, fontFamily: ptFontFamily, fontStyle: ptFontStyle, fontWeight: ptLabelWeight }}
                        >
                          Patient Name:
                        </td>
                        <td 
                          className="p-0.5 uppercase w-[28%] truncate"
                          style={{ 
                            color: ptColor, 
                            fontSize: ptFontSize, 
                            fontFamily: ptFontFamily, 
                            fontStyle: ptFontStyle, 
                            fontWeight: 'bold',
                            textTransform: 'uppercase'
                          }}
                        >
                          <strong className="font-bold uppercase tracking-wide text-black" style={{ fontWeight: 800 }}>
                            {report.patientTitle ? `${report.patientTitle.toUpperCase()} ` : ''}{(report.patientName || '').toUpperCase()}
                          </strong>
                        </td>
                        <td 
                          className="p-0.5 w-[20%] truncate"
                          style={{ color: ptLabelColor, fontSize: ptFontSize, fontFamily: ptFontFamily, fontStyle: ptFontStyle, fontWeight: ptLabelWeight }}
                        >
                          Report Date:
                        </td>
                        <td 
                          className="p-0.5 font-mono w-[30%] truncate"
                          style={{ color: ptColor, fontSize: ptFontSize, fontFamily: ptFontFamily, fontStyle: ptFontStyle, fontWeight: ptFontWeight }}
                        >
                          {report.reportDate}
                        </td>
                      </tr>

                      {/* Row 3: Age/Gender: & Centre: */}
                      <tr>
                        <td 
                          className="p-0.5 w-[22%] truncate"
                          style={{ color: ptLabelColor, fontSize: ptFontSize, fontFamily: ptFontFamily, fontStyle: ptFontStyle, fontWeight: ptLabelWeight }}
                        >
                          Age/Gender:
                        </td>
                        <td 
                          className="p-0.5 w-[28%] truncate"
                          style={{ color: ptColor, fontSize: ptFontSize, fontFamily: ptFontFamily, fontStyle: ptFontStyle, fontWeight: ptFontWeight }}
                        >
                          {report.patientAge} {report.patientAgeUnit} / <span>{report.patientGender}</span>
                        </td>
                        <td 
                          className="p-0.5 w-[20%] truncate"
                          style={{ color: ptLabelColor, fontSize: ptFontSize, fontFamily: ptFontFamily, fontStyle: ptFontStyle, fontWeight: ptLabelWeight }}
                        >
                          Centre:
                        </td>
                        <td 
                          className="p-0.5 w-[30%] truncate"
                          style={{ color: ptColor, fontSize: ptFontSize, fontFamily: ptFontFamily, fontStyle: ptFontStyle, fontWeight: ptFontWeight }}
                        >
                          {report.centre || 'Main Lab'}
                        </td>
                      </tr>

                      {/* Row 4: Referred By: & Bill. No.: */}
                      <tr>
                        <td 
                          className="p-0.5 w-[22%] truncate"
                          style={{ color: ptLabelColor, fontSize: ptFontSize, fontFamily: ptFontFamily, fontStyle: ptFontStyle, fontWeight: ptLabelWeight }}
                        >
                          Referred By:
                        </td>
                        <td 
                          className="p-0.5 w-[28%] truncate"
                          style={{ color: ptColor, fontSize: ptFontSize, fontFamily: ptFontFamily, fontStyle: ptFontStyle, fontWeight: ptFontWeight }}
                        >
                          {report.refDoctorName}
                        </td>
                        <td 
                          className="p-0.5 w-[20%] truncate"
                          style={{ color: ptLabelColor, fontSize: ptFontSize, fontFamily: ptFontFamily, fontStyle: ptFontStyle, fontWeight: ptLabelWeight }}
                        >
                          Bill. No.:
                        </td>
                        <td 
                          className="p-0.5 font-mono w-[30%] truncate"
                          style={{ color: ptColor, fontSize: ptFontSize, fontFamily: ptFontFamily, fontStyle: ptFontStyle, fontWeight: ptFontWeight }}
                        >
                          {report.billNo}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  </div>
                  {showQrCode && (
                    <ReportQRCode
                      reportNo={report.reportNo || report.id}
                      sizeMm={safeQrSizeMm}
                      isNonColour={isNonColour}
                      baseUrl={settings.cloudServerUrl}
                      tenantId={report.userId}
                    />
                  )}
                </div>
              </div>
            );
          })()}

          {/* Patient Divider Line (Optional beneath patient demographics box) */}
          {page.hasPatientBox && detailed.tableBorder?.patientDivider?.enabled !== false && (() => {
            const ptDiv = detailed.tableBorder?.patientDivider;
            const ptThickness = ptDiv?.thickness || '1px';
            const ptStyle = ptDiv?.style || 'solid';
            if (ptStyle === 'none') return null;
            const ptColor = isNonColour ? '#000000' : (ptDiv?.color || '#CBD5E1');
            const ptGapAbove = ptDiv?.gapAbove ?? 4;
            const ptGapBelow = ptDiv?.gapBelow ?? 8;
            const isSolid = ptStyle === 'solid';

            return (
              <div 
                className="w-full report-divider-patient"
                style={{
                  height: isSolid ? ptThickness : `${Math.max(1, parseFloat(ptThickness) || 1)}px`,
                  backgroundColor: isSolid ? ptColor : 'transparent',
                  borderBottom: !isSolid ? `${ptThickness} ${ptStyle} ${ptColor}` : 'none',
                  marginTop: `${ptGapAbove}px`,
                  marginBottom: `${ptGapBelow}px`,
                  boxSizing: 'border-box',
                  display: 'block',
                  width: '100%',
                }}
              />
            );
          })()}

          {/* Test Category Header: Full Width Size Border */}
          {(() => {
            const catBorder = detailed.tableBorder?.testCategory;
            const catBorderStyle = catBorder?.style;
            const defaultBorder = catBorderStyle === 'none' ? 'none' : '1.5px solid #000000';
            const catBorderCss = (catBorderStyle && catBorderStyle !== 'none')
              ? `${catBorder.thickness || '1px'} ${catBorderStyle} ${catBorder.color || '#000000'}`
              : defaultBorder;
            const catRadius = catBorder?.radius ?? (catBorderCss !== 'none' ? 4 : 0);

            const catFont = detailed.fonts?.testCategory;
            const catBg = catBorder?.bgFill || catFont?.bgColor || '#ffffff';
            const catFontFamily = catFont?.fontFamily ? getFontFamilyStyle(catFont.fontFamily) : undefined;
            const catFontSize = `${catFont?.fontSize || 11}px`;
            const catFontColor = catFont?.color || '#000000';
            const catFontWeight = catFont?.fontWeight === 'black' ? 900 : catFont?.fontWeight === 'bold' || catFont?.bold ? 800 : catFont?.fontWeight === 'semibold' ? 600 : 700;
            const catFontStyle = catFont?.italic ? 'italic' : 'normal';
            const catTransform = catFont?.textTransform === 'capitalize' ? 'capitalize' : catFont?.textTransform === 'none' ? 'none' : 'uppercase';
            const catGapAbove = catBorder?.gapAbove ?? 6;
            const catGapBelow = catBorder?.gapBelow ?? 6;

            const isCatUnderlined = detailed.fonts?.testCategory?.underline !== false;
            const hasCatBox = catBorderStyle && catBorderStyle !== 'none';

            return (
              <div 
                className="w-full text-center"
                style={{ marginTop: `${catGapAbove}px`, marginBottom: `${catGapBelow}px` }}
              >
                <div 
                  className="inline-block px-3 py-0.5"
                  style={{
                    border: hasCatBox ? catBorderCss : 'none',
                    borderRadius: `${catRadius}px`,
                    backgroundColor: hasCatBox ? catBg : 'transparent',
                  }}
                >
                  <span 
                    className="tracking-widest inline-block font-bold text-xs"
                    style={{
                      fontFamily: catFontFamily,
                      fontSize: catFontSize,
                      color: catFontColor,
                      fontWeight: catFontWeight,
                      fontStyle: catFontStyle,
                      textTransform: catTransform as any,
                      textDecorationLine: isCatUnderlined ? 'underline' : 'none',
                      textUnderlineOffset: '3px',
                      textDecorationThickness: '1.5px',
                    }}
                  >
                    {firstCategory}
                  </span>
                </div>
              </div>
            );
          })()}

          {/* Test Results Table with Custom Column Settings & Reliable Divider */}
          {(() => {
            const headerCfg = detailed.tableBorder?.tableHeaderConfig || detailed.tableHeaderConfig;
            const tblHeaderBorder = detailed.tableBorder?.tableHeader;
            const showTblHeaderBorder = tblHeaderBorder?.enabled !== false && (detailed.tableBorder?.showHeaderBorder !== false);
            
            // Bottom border
            const hasBottomBorder = headerCfg?.showBottomBorder ?? showTblHeaderBorder;
            const btmThickness = headerCfg?.bottomBorderThickness || tblHeaderBorder?.thickness || '1.5px';
            const btmStyle = headerCfg?.bottomBorderStyle || tblHeaderBorder?.style || 'solid';
            const btmColor = isNonColour ? '#000000' : (headerCfg?.bottomBorderColor || tblHeaderBorder?.color || '#000000');
            const tblHeaderBorderCss = (hasBottomBorder && btmStyle !== 'none')
              ? `${btmThickness} ${btmStyle} ${btmColor}`
              : 'none';

            // Top border
            const hasTopBorder = headerCfg?.showTopBorder ?? true;
            const topThickness = headerCfg?.topBorderThickness || '1px';
            const topStyle = headerCfg?.topBorderStyle || 'solid';
            const topColor = isNonColour ? '#000000' : (headerCfg?.topBorderColor || '#000000');
            const tblHeaderTopBorderCss = (hasTopBorder && topStyle !== 'none')
              ? `${topThickness} ${topStyle} ${topColor}`
              : 'none';

            // Styling & Labels
            const headerBgColor = isNonColour ? '#FFFFFF' : (headerCfg?.bgColor || '#FFFFFF');
            const headerTextColor = isNonColour ? '#000000' : (headerCfg?.textColor || '#000000');
            const headerFontSize = headerCfg?.fontSize || pageSetup.tableHeaderFontSize || 11;
            const headerFontWeight = headerCfg?.fontWeight === 'normal' ? 400 : headerCfg?.fontWeight === 'medium' ? 500 : headerCfg?.fontWeight === 'semibold' ? 600 : 700;
            const headerTransform = headerCfg?.textTransform || 'uppercase';
            const headerPadY = headerCfg?.paddingY ?? 3;

            // Custom labels
            const paramLabel = headerCfg?.labels?.parameter || 'Investigation / Parameter';
            const resultLabel = headerCfg?.labels?.result || 'Observed Result';
            const unitLabel = headerCfg?.labels?.unit || 'Unit';
            const refRangeLabel = headerCfg?.labels?.referenceRange || `Biological Ref. Range (${report.patientGender})`;

            // Column & row line dynamic styles
            const showColLines = Boolean(headerCfg?.showColumnLines || detailed.tableBorder?.borderStyle === 'Full Border');
            const colBorderCss = showColLines
              ? `0.5px solid ${isNonColour ? '#000000' : (detailed.tableBorder?.borderColor || '#CBD5E1')}`
              : 'none';
            const showRowBorder = Boolean(detailed.tableBorder?.showRowBorder || detailed.tableBorder?.parameterWise?.enabled);
            const rowBorderCss = showRowBorder
              ? `${detailed.tableBorder?.parameterWise?.thickness || '0.5px'} solid ${isNonColour ? '#000000' : (detailed.tableBorder?.parameterWise?.color || detailed.tableBorder?.borderColor || '#CBD5E1')}`
              : 'none';
            const showOuterTableBorder = detailed.tableBorder?.borderStyle === 'Full Border' || detailed.tableBorder?.borderStyle === 'Outer Border';
            const outerTableBorderCss = showOuterTableBorder
              ? `${detailed.tableBorder?.borderThickness || '1px'} solid ${isNonColour ? '#000000' : (detailed.tableBorder?.borderColor || '#000000')}`
              : 'none';

            return (
              <table 
                className="w-full text-left" 
                style={{ 
                  fontSize: `${pageSetup.tableBodyFontSize || 11}px`, 
                  borderCollapse: 'collapse', 
                  border: outerTableBorderCss,
                  backgroundColor: '#FFFFFF',
                }}
              >
                <thead>
                  <tr 
                    style={{ 
                      fontSize: `${headerFontSize}px`,
                      backgroundColor: headerBgColor,
                      color: headerTextColor,
                    }}
                  >
                    {columns?.parameter?.show && (
                      <th 
                        className="px-3" 
                        style={{ 
                          width: `${columns.parameter?.width ?? 35}%`, 
                          textAlign: columns.parameter?.align || 'left',
                          borderTop: tblHeaderTopBorderCss,
                          borderBottom: tblHeaderBorderCss,
                          borderRight: showColLines ? colBorderCss : 'none',
                          paddingTop: `${headerPadY}px`,
                          paddingBottom: `${headerPadY + 2}px`,
                          color: headerTextColor,
                          fontWeight: headerFontWeight,
                          textTransform: headerTransform as any,
                        }}
                      >
                        {paramLabel}
                      </th>
                    )}
                    {columns?.result?.show && (
                      <th 
                        className="px-3" 
                        style={{ 
                          width: `${columns.result?.width ?? 22}%`, 
                          textAlign: columns.result?.align || 'left',
                          borderTop: tblHeaderTopBorderCss,
                          borderBottom: tblHeaderBorderCss,
                          borderRight: showColLines ? colBorderCss : 'none',
                          paddingTop: `${headerPadY}px`,
                          paddingBottom: `${headerPadY + 2}px`,
                          color: headerTextColor,
                          fontWeight: headerFontWeight,
                          textTransform: headerTransform as any,
                        }}
                      >
                        {resultLabel}
                      </th>
                    )}
                    {columns?.unit?.show && (
                      <th 
                        className="px-3" 
                        style={{ 
                          width: `${columns.unit?.width ?? 15}%`, 
                          textAlign: columns.unit?.align || 'left',
                          borderTop: tblHeaderTopBorderCss,
                          borderBottom: tblHeaderBorderCss,
                          borderRight: showColLines ? colBorderCss : 'none',
                          paddingTop: `${headerPadY}px`,
                          paddingBottom: `${headerPadY + 2}px`,
                          color: headerTextColor,
                          fontWeight: headerFontWeight,
                          textTransform: headerTransform as any,
                        }}
                      >
                        {unitLabel}
                      </th>
                    )}
                    {columns?.referenceRange?.show && (
                      <th 
                        className="px-3" 
                        style={{ 
                          width: `${columns.referenceRange?.width ?? 28}%`, 
                          textAlign: columns.referenceRange?.align || 'left',
                          borderTop: tblHeaderTopBorderCss,
                          borderBottom: tblHeaderBorderCss,
                          borderRight: (columns?.flag?.show && !hideFlagTitle) && showColLines ? colBorderCss : 'none',
                          paddingTop: `${headerPadY}px`,
                          paddingBottom: `${headerPadY + 2}px`,
                          color: headerTextColor,
                          fontWeight: headerFontWeight,
                          textTransform: headerTransform as any,
                        }}
                      >
                        {refRangeLabel}
                      </th>
                    )}
                    {/* Flag column header */}
                    {columns?.flag?.show && !hideFlagTitle && (
                      <th 
                        className="px-3" 
                        style={{ 
                          width: `${columns.flag?.width ?? 10}%`, 
                          textAlign: columns.flag?.align || 'center',
                          borderTop: tblHeaderTopBorderCss,
                          borderBottom: tblHeaderBorderCss,
                          paddingTop: `${headerPadY}px`,
                          paddingBottom: `${headerPadY + 2}px`,
                          color: headerTextColor,
                          fontWeight: headerFontWeight,
                          textTransform: headerTransform as any,
                        }}
                      >
                        Flag
                      </th>
                    )}
                    {columns?.flag?.show && hideFlagTitle && !showResultArrow && (
                      <th 
                        className="px-3" 
                        style={{ 
                          width: `${columns.flag?.width ?? 10}%`, 
                          textAlign: columns.flag?.align || 'center',
                          borderTop: tblHeaderTopBorderCss,
                          borderBottom: tblHeaderBorderCss,
                          paddingTop: `${headerPadY}px`,
                          paddingBottom: `${headerPadY + 2}px`,
                          backgroundColor: headerBgColor,
                        }}
                      >
                      </th>
                    )}
                  </tr>
                </thead>
            <tbody className="bg-white">
              {page.testGroups.map((testGroup, tIdx) => {
                const currentCategory = resolveTestCategory(testGroup, (settings as any).tests).toUpperCase();
                const prevCategory = tIdx > 0 ? resolveTestCategory(page.testGroups[tIdx - 1], (settings as any).tests).toUpperCase() : firstCategory;
                // If an extra test belongs to another category, repeat category header in box with radius!
                const isDifferentCategory = tIdx > 0 && currentCategory !== prevCategory;

                let colSpan = 0;
                if (columns?.parameter?.show) colSpan++;
                if (columns?.result?.show) colSpan++;
                if (columns?.unit?.show) colSpan++;
                if (columns?.referenceRange?.show) colSpan++;
                if (columns?.flag?.show) colSpan++;
                if (colSpan === 0) colSpan = 4;

                return (
                  <React.Fragment key={`tg-${testGroup.testId}-${tIdx}`}>
                    {/* Category Heading (Underlined text, no box): shown when an extra test is of another category */}
                    {isDifferentCategory && (() => {
                      const catFont = detailed.fonts?.testCategory;
                      const catFontFamily = catFont?.fontFamily ? getFontFamilyStyle(catFont.fontFamily) : undefined;
                      const catFontSize = `${catFont?.fontSize || 11}px`;
                      const catFontColor = catFont?.color || '#000000';
                      const catFontWeight = catFont?.bold ? 800 : 700;
                      const catFontStyle = catFont?.italic ? 'italic' : 'normal';
                      const isCatUnderlined = detailed.fonts?.testCategory?.underline !== false;
                      const catBorder = detailed.tableBorder?.testCategory;
                      const hasCatBox = catBorder?.style && catBorder.style !== 'none';
                      const catBorderCss = hasCatBox ? `${catBorder?.thickness || '1px'} ${catBorder?.style} ${catBorder?.color || '#000000'}` : 'none';
                      const catRadius = catBorder?.radius ?? 4;
                      const catBg = catBorder?.bgFill || '#ffffff';

                      return (
                        <tr className="bg-white" style={{ borderBottom: 'none' }}>
                          <td 
                            colSpan={colSpan} 
                            className="py-2 px-0 text-center bg-white"
                          >
                            <div 
                              className="inline-block px-3 py-0.5"
                              style={{
                                border: hasCatBox ? catBorderCss : 'none',
                                borderRadius: `${catRadius}px`,
                                backgroundColor: hasCatBox ? catBg : 'transparent',
                              }}
                            >
                              <span 
                                className="tracking-widest uppercase inline-block font-bold text-xs"
                                style={{
                                  fontFamily: catFontFamily,
                                  fontSize: catFontSize,
                                  color: catFontColor,
                                  fontWeight: catFontWeight,
                                  fontStyle: catFontStyle,
                                  textDecorationLine: isCatUnderlined ? 'underline' : 'none',
                                  textUnderlineOffset: '3px',
                                  textDecorationThickness: '1.5px',
                                }}
                              >
                                {currentCategory}
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })()}

                    {/* Test Name Heading: clean sub-heading with text underline (no box/row lines) */}
                    {(() => {
                      const headingFont = detailed.fonts?.testHeading || detailed.fonts?.testName;
                      const headingFontFamily = headingFont?.fontFamily ? getFontFamilyStyle(headingFont.fontFamily) : undefined;
                      const headingFontSize = `${headingFont?.fontSize || pageSetup.tableHeaderFontSize || 12}px`;
                      const headingFontColor = headingFont?.color || '#004D40';
                      const headingFontWeight = headingFont?.fontWeight === 'bold' || headingFont?.bold ? 800 : headingFont?.fontWeight === 'semibold' ? 600 : 700;
                      const headingFontStyle = headingFont?.italic ? 'italic' : 'normal';
                      const headingTransform = headingFont?.textTransform === 'none' ? 'none' : headingFont?.textTransform === 'capitalize' ? 'capitalize' : (pageSetup.testHeadingUppercase ? 'uppercase' : 'capitalize');
                      const isHeadingUnderlined = (headingFont?.underline ?? detailed.fonts?.testHeading?.underline ?? true);

                      return (
                        <tr className="bg-white" style={{ borderBottom: 'none' }}>
                          <td 
                            colSpan={colSpan} 
                            className="pt-2 pb-1.5 px-3 tracking-wide bg-white"
                            style={{ 
                              fontSize: headingFontSize,
                              fontFamily: headingFontFamily,
                              color: headingFontColor,
                              fontWeight: headingFontWeight,
                              fontStyle: headingFontStyle,
                              textTransform: headingTransform as any,
                            }}
                          >
                            <span 
                              style={{ 
                                textDecorationLine: isHeadingUnderlined ? 'underline' : 'none', 
                                textUnderlineOffset: '3px', 
                                textDecorationThickness: '1.5px' 
                              }}
                            >
                              {testGroup.testName}
                            </span>
                          </td>
                        </tr>
                      );
                    })()}

                    {/* Test Parameters (clean rows without column or row lines) */}
                    {testGroup.parameters.map((param, pIdx) => {
                      const isHeading = param.resultType === 'Heading' || 
                        param.paramName.trim().toLowerCase().includes('differential leukocyte count') ||
                        param.paramName.trim().toLowerCase() === 'rbc indices';

                      if (isHeading) {
                        return (
                          <tr 
                            key={`heading-${testGroup.testId}-${param.paramId || pIdx}-${pIdx}`}
                            className="bg-white font-bold"
                            style={{ borderBottom: 'none' }}
                          >
                            <td 
                              colSpan={colSpan} 
                              className="pt-1.5 pb-0.5 px-3 text-[11px] font-bold text-black tracking-wide uppercase bg-white underline decoration-slate-400"
                            >
                              {param.paramName}
                            </td>
                          </tr>
                        );
                      }

                      const isAbnormal = param.status === 'High' || param.status === 'Low' || param.status === 'Abnormal';

                      // 1. Parameter Name Font (independent)
                      const paramFont = detailed.fonts?.parameter;
                      const paramFontFamily = paramFont?.fontFamily ? getFontFamilyStyle(paramFont.fontFamily) : undefined;
                      const paramFontSize = `${paramFont?.fontSize || pageSetup.tableBodyFontSize || 11}px`;
                      const paramFontColor = paramFont?.color || '#0F172A';
                      const paramFontStyle = paramFont?.italic ? 'italic' : 'normal';
                      const paramFontWeight = paramFont?.fontWeight === 'bold' || paramFont?.bold ? 700 : paramFont?.fontWeight === 'semibold' ? 600 : 500;

                      // 2. Result Value Font (independent)
                      const resultFont = detailed.fonts?.result;
                      const resultFontFamily = resultFont?.fontFamily ? getFontFamilyStyle(resultFont.fontFamily) : paramFontFamily;
                      const resultFontSize = `${resultFont?.fontSize || pageSetup.resultFontSize || paramFont?.fontSize || 11}px`;
                      const resultFontColor = isAbnormal 
                        ? (param.status === 'High' ? (detailed.colors?.highResult || '#B91C1C') : (detailed.colors?.lowResult || '#C2410C'))
                        : (resultFont?.color || '#0F172A');
                      const resultFontWeight = (isAbnormal && settings.showAbnormalBold) || resultFont?.fontWeight === 'bold' || resultFont?.bold ? 800 : 600;

                      // 3. Unit Font (independent)
                      const unitFont = detailed.fonts?.unit;
                      const unitFontFamily = unitFont?.fontFamily ? getFontFamilyStyle(unitFont.fontFamily) : paramFontFamily;
                      const unitFontSize = `${unitFont?.fontSize || paramFont?.fontSize || 11}px`;
                      const unitFontColor = unitFont?.color || '#334155';
                      const unitFontWeight = unitFont?.fontWeight === 'bold' || unitFont?.bold ? 700 : 400;

                      // 4. Biological Reference Range Font (independent)
                      const rangeFont = detailed.fonts?.referenceRange;
                      const rangeFontFamily = rangeFont?.fontFamily ? getFontFamilyStyle(rangeFont.fontFamily) : paramFontFamily;
                      const rangeFontSize = `${rangeFont?.fontSize || paramFont?.fontSize || 11}px`;
                      const rangeFontColor = rangeFont?.color || '#334155';
                      const rangeFontWeight = rangeFont?.fontWeight === 'bold' || rangeFont?.bold ? 700 : 400;

                      return (
                        <React.Fragment key={`param-frag-${testGroup.testId}-${param.paramId || pIdx}-${pIdx}`}>
                          <tr 
                            className="bg-white"
                            style={{ borderBottom: showRowBorder ? rowBorderCss : 'none' }}
                          >
                            {columns?.parameter?.show && (
                              <td 
                                className="py-1 px-3 bg-white" 
                                style={{ 
                                  textAlign: columns.parameter?.align || 'left',
                                  fontFamily: paramFontFamily,
                                  fontSize: paramFontSize,
                                  color: paramFontColor,
                                  fontStyle: paramFontStyle,
                                  fontWeight: paramFontWeight,
                                  borderRight: showColLines ? colBorderCss : 'none',
                                }}
                              >
                                {param.paramName}
                              </td>
                            )}
                            {columns?.result?.show && (
                              <td 
                                className="py-1 px-3 font-mono bg-white" 
                                style={{ 
                                  textAlign: columns.result?.align || 'left', 
                                  fontFamily: resultFontFamily,
                                  fontSize: resultFontSize,
                                  color: resultFontColor,
                                  fontStyle: paramFontStyle,
                                  fontWeight: resultFontWeight,
                                  borderRight: showColLines ? colBorderCss : 'none',
                                }}
                              >
                                <span>
                                  {param.result || '-'}
                                </span>
                                {/* Arrow symbol right next to the result value */}
                                {showResultArrow && param.status === 'High' && (
                                  <span className="ml-1.5 font-black text-xs inline-block" style={{ color: resultFontColor }}>
                                    ↑
                                  </span>
                                )}
                                {showResultArrow && param.status === 'Low' && (
                                  <span className="ml-1.5 font-black text-xs inline-block" style={{ color: resultFontColor }}>
                                    ↓
                                  </span>
                                )}
                                {showResultArrow && param.status === 'Abnormal' && (
                                  <span className="ml-1.5 font-bold text-xs inline-block" style={{ color: resultFontColor }}>
                                    *
                                  </span>
                                )}
                              </td>
                            )}
                            {columns?.unit?.show && (
                              <td 
                                className="py-1 px-3 font-mono bg-white" 
                                style={{ 
                                  textAlign: columns.unit?.align || 'left',
                                  fontFamily: unitFontFamily,
                                  fontSize: unitFontSize,
                                  color: unitFontColor,
                                  fontStyle: paramFontStyle,
                                  fontWeight: unitFontWeight,
                                  borderRight: showColLines ? colBorderCss : 'none',
                                }}
                              >
                                {param.unit || '-'}
                              </td>
                            )}
                            {columns?.referenceRange?.show && (
                              <td 
                                className="py-1 px-3 font-mono bg-white" 
                                style={{ 
                                  textAlign: columns.referenceRange?.align || 'left',
                                  fontFamily: rangeFontFamily,
                                  fontSize: rangeFontSize,
                                  color: rangeFontColor,
                                  fontStyle: paramFontStyle,
                                  fontWeight: rangeFontWeight,
                                  borderRight: (columns?.flag?.show && !hideFlagTitle) && showColLines ? colBorderCss : 'none',
                                }}
                              >
                                {param.referenceRange || '-'}
                              </td>
                            )}
                            {columns?.flag?.show && !showResultArrow && (
                              <td 
                                className="py-1 px-3 whitespace-nowrap bg-white" 
                                style={{ 
                                  textAlign: columns.flag?.align || 'center',
                                  fontFamily: paramFontFamily,
                                  fontSize: paramFontSize,
                                  color: paramFontColor,
                                  fontStyle: paramFontStyle,
                                  fontWeight: 700,
                                }}
                              >
                                {renderHighLowFlag(param.status)}
                              </td>
                            )}
                          </tr>
                          {/* Parameter-level notes / comment if present */}
                          {Boolean(param.notes?.trim()) && (
                            <tr className="bg-white">
                              <td 
                                colSpan={colSpan}
                                className="py-0.5 px-3 bg-white text-[10px] text-slate-600 italic"
                              >
                                <span className="font-semibold text-slate-700 not-italic mr-1.5">Note:</span>
                                {param.notes}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}

                    {/* Test-specific Comments / Clinical Interpretation */}
                    {Boolean(testGroup.comments?.trim()) && (testGroup.showComments !== false) && (() => {
                      const commentsFont = detailed.fonts?.comments;
                      const commentsFontFamily = commentsFont?.fontFamily ? getFontFamilyStyle(commentsFont.fontFamily) : undefined;
                      const commentsFontSize = `${commentsFont?.fontSize || 10}px`;
                      const commentsFontColor = commentsFont?.color || '#000000';
                      const commentsFontWeight = commentsFont?.bold ? 700 : 400;
                      const commentsFontStyle = commentsFont?.italic !== false ? 'italic' : 'normal';

                      return (
                        <tr className="bg-white">
                          <td 
                            colSpan={colSpan} 
                            className="py-1.5 px-3 leading-snug bg-white"
                            style={{
                              fontFamily: commentsFontFamily,
                              fontSize: commentsFontSize,
                              color: commentsFontColor,
                            }}
                          >
                            <span 
                              className="uppercase mr-1.5 font-bold"
                              style={{
                                fontFamily: commentsFontFamily,
                                fontSize: `${Math.max(8, (commentsFont?.fontSize || 10) - 1)}px`,
                                fontWeight: 700,
                                color: commentsFontColor,
                                letterSpacing: '0.5px',
                              }}
                            >
                              Interpretation / Comment:
                            </span>
                            <span 
                              className="whitespace-pre-line leading-relaxed block mt-0.5"
                              style={{
                                fontFamily: commentsFontFamily,
                                fontSize: commentsFontSize,
                                fontWeight: commentsFontWeight,
                                fontStyle: commentsFontStyle,
                                color: commentsFontColor,
                              }}
                            >
                              {testGroup.comments}
                            </span>
                          </td>
                        </tr>
                      );
                    })()}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        );
      })()}

          {/* Clinical Notes (Displayed on final page) */}
          {page.hasNotes && report.clinicalNotes && (() => {
            const secDiv = detailed.tableBorder?.sectionDivider;
            const secBorderThickness = secDiv?.thickness || '1px';
            const secBorderStyle = secDiv?.style || 'solid';
            const secBorderColor = isNonColour ? '#000000' : (secDiv?.color || '#000000');
            const secBorderCss = `${secBorderThickness} ${secBorderStyle} ${secBorderColor}`;
            const secGapAbove = secDiv?.gapAbove ?? 10;
            const secGapBelow = secDiv?.gapBelow ?? 6;

            const commentsFont = detailed.fonts?.comments;
            const commentsFontFamily = commentsFont?.fontFamily ? getFontFamilyStyle(commentsFont.fontFamily) : undefined;
            const commentsFontSize = `${commentsFont?.fontSize || 10}px`;
            const commentsFontColor = commentsFont?.color || '#000000';
            const commentsFontWeight = commentsFont?.bold ? 700 : 400;
            const commentsFontStyle = commentsFont?.italic !== false ? 'italic' : 'normal';

            return (
              <div 
                className="p-2.5 rounded-none bg-white"
                style={{
                  border: secBorderCss,
                  marginTop: `${secGapAbove}px`,
                  marginBottom: `${secGapBelow}px`,
                  fontFamily: commentsFontFamily,
                  fontSize: commentsFontSize,
                  color: commentsFontColor,
                }}
              >
                <span 
                  className="block uppercase tracking-wide mb-0.5"
                  style={{
                    fontWeight: 700,
                    fontSize: `${Math.max(8, (commentsFont?.fontSize || 10) - 1)}px`,
                    color: commentsFontColor,
                  }}
                >
                  Clinical Notes:
                </span>
                <p 
                  style={{
                    fontStyle: commentsFontStyle,
                    fontWeight: commentsFontWeight,
                    color: commentsFontColor,
                    lineHeight: 1.5,
                  }}
                >
                  {report.clinicalNotes}
                </p>
              </div>
            );
          })()}

          {/* End of Report marker on final page with decorative horizontal lines */}
          {page.isLastPage && (() => {
            const endBorder = detailed.tableBorder?.endOfReportLine;
            const showEndLine = endBorder?.enabled !== false;
            const endThickness = endBorder?.thickness || '1px';
            const endStyle = endBorder?.style || 'solid';
            const endColor = isNonColour ? '#000000' : (endBorder?.color || '#94A3B8');
            const endGapAbove = endBorder?.gapAbove ?? 10;
            const endGapBelow = endBorder?.gapBelow ?? 10;
            const isSolid = endStyle === 'solid';

            return (
              <div 
                className="flex items-center justify-center gap-3"
                style={{ marginTop: `${endGapAbove}px`, marginBottom: `${endGapBelow}px` }}
              >
                {showEndLine && endStyle !== 'none' && (
                  <span 
                    className="flex-1 max-w-[140px]" 
                    style={{ 
                      display: 'inline-block',
                      height: isSolid ? endThickness : `${Math.max(1, parseFloat(endThickness) || 1)}px`,
                      backgroundColor: isSolid ? endColor : 'transparent',
                      borderBottom: !isSolid ? `${endThickness} ${endStyle} ${endColor}` : 'none',
                    }} 
                  />
                )}
                <span className="text-[10px] tracking-widest text-black font-bold uppercase shrink-0">
                  — End of Report —
                </span>
                {showEndLine && endStyle !== 'none' && (
                  <span 
                    className="flex-1 max-w-[140px]" 
                    style={{ 
                      display: 'inline-block',
                      height: isSolid ? endThickness : `${Math.max(1, parseFloat(endThickness) || 1)}px`,
                      backgroundColor: isSolid ? endColor : 'transparent',
                      borderBottom: !isSolid ? `${endThickness} ${endStyle} ${endColor}` : 'none',
                    }} 
                  />
                )}
              </div>
            );
          })()}
        </div>

        {/* Bottom Footer Area - ALWAYS PINNED TO BOTTOM OF PAGE */}
        <div className="mt-auto shrink-0">

          {/* Footer Note, Continuation Note & Page Number */}
          {pageSetup.showFooter && !detailedReport.footer?.hideFooterOnLetterhead && (() => {
            const footerFont = detailed.fonts?.footer;
            const footerFontFamily = footerFont?.fontFamily ? getFontFamilyStyle(footerFont.fontFamily) : undefined;
            const footerFontSize = `${footerFont?.fontSize || 9}px`;
            const footerFontColor = footerFont?.color || '#000000';
            const footerFontWeight = footerFont?.bold ? 700 : 400;
            const footerFontStyle = footerFont?.italic ? 'italic' : 'normal';

            return (
              <div 
                className={`mt-2 pt-1.5 border-t flex items-center justify-between ${isNonColour ? 'border-black' : 'border-slate-200'}`}
                style={{
                  fontFamily: footerFontFamily,
                  color: footerFontColor,
                  fontSize: footerFontSize,
                  fontWeight: footerFontWeight,
                  fontStyle: footerFontStyle,
                }}
              >
                <span className="truncate max-w-md" style={{ color: footerFontColor }}>
                  {page.isLastPage 
                    ? `${settings.footerNote || ''} ${settings.footerDisclaimer ? `· ${settings.footerDisclaimer}` : ''}`
                    : <span className="font-semibold italic" style={{ color: footerFontColor }}>Report continued on next sheet (Page {page.pageNumber + 1}) →</span>
                  }
                </span>
                {pageSetup.showPageNumber && (
                  <span className="font-mono font-bold" style={{ color: footerFontColor }}>
                    {pageSetup.pageNumberFormat === 'Page 1 of 2'
                      ? `Page ${page.pageNumber} of ${page.totalPages}`
                      : pageSetup.pageNumberFormat === '1 / 2'
                      ? `${page.pageNumber} / ${page.totalPages}`
                      : `Page ${page.pageNumber}`}
                  </span>
                )}
              </div>
            );
          })()}

          {/* Letterhead Footer Banner (Digital Uploaded or Blank Margin Reserved for Pre-Printed Pad) */}
          {(() => {
            const footerLetterheadUrl = detailedReport.header?.letterheadFooterUrl || 
              detailedReport.footer?.letterheadFooterUrl || 
              detailed.headerFooter?.letterheadFooterUrl;
            const useFooterLetterhead = detailedReport.header?.useFooterLetterhead || 
              detailedReport.footer?.useLetterheadFooter || 
              detailed.headerFooter?.useFooterLetterhead;
            const footerLetterheadHeight = detailedReport.header?.letterheadFooterHeight || 
              detailedReport.footer?.letterheadFooterHeight || 
              detailed.headerFooter?.letterheadFooterHeight || 
              20;

            if (!useFooterLetterhead && !footerLetterheadUrl) return null;

            if (footerLetterheadUrl) {
              return (
                <div 
                  className="w-full flex items-center justify-center pt-2"
                  style={{ minHeight: `${footerLetterheadHeight * 3.78}px` }}
                >
                  <img 
                    src={footerLetterheadUrl} 
                    alt="Letterhead Footer" 
                    className="w-full object-contain"
                    style={{ maxHeight: `${Math.max(footerLetterheadHeight * 3.78, 80)}px` }}
                  />
                </div>
              );
            }

            // Reserved blank space for physical pre-printed letterhead bottom pad
            return (
              <div 
                style={{ 
                  height: `${footerLetterheadHeight * 3.78}px`,
                  minHeight: `${footerLetterheadHeight * 3.78}px`
                }} 
              />
            );
          })()}
        </div>
      </div>
    </div>
  );
};
