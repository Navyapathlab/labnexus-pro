/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import QRCode from 'qrcode';
import { resolvePublicCloudOrigin } from '../../utils/cloudSyncQueue';

export interface ReportQRCodeProps {
  reportNo: string;
  sizeMm?: number;
  isNonColour?: boolean;
  baseUrl?: string;
  tenantId?: string;
}

/**
 * Resolves the direct PDF download URL encoded inside the report QR code.
 * Uses the configured public cloud origin when running locally so patients' mobile phones
 * can download the PDF anywhere instead of hitting 127.0.0.1.
 * Includes optional ?u=<tenantId> for strict multi-tenant report isolation.
 */
export function buildReportDirectDownloadUrl(reportNo: string, baseUrl?: string, tenantId?: string): string {
  const origin = resolvePublicCloudOrigin(baseUrl);
  const cleanId = encodeURIComponent(String(reportNo || 'REPORT').trim());
  const cleanTenant = String(tenantId || '').trim();
  const query = cleanTenant ? `?u=${encodeURIComponent(cleanTenant)}` : '';
  return `${origin}/download-report/${cleanId}${query}`;
}

/**
 * Generates a synchronous PNG Data URL for a QR code using QRCode.create + Canvas
 * so html2canvas, window.print(), and offscreen React captures render it immediately on frame 0.
 */
function generateSyncQrDataUrl(text: string): string {
  try {
    const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const quietZone = 1;
    const totalModules = count + quietZone * 2;
    const cellPx = 8;
    const pxSize = totalModules * cellPx;

    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = pxSize;
      canvas.height = pxSize;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, pxSize, pxSize);
        ctx.fillStyle = '#000000';
        for (let row = 0; row < count; row++) {
          for (let col = 0; col < count; col++) {
            if (qr.modules.get(row, col)) {
              ctx.fillRect(
                (col + quietZone) * cellPx,
                (row + quietZone) * cellPx,
                cellPx,
                cellPx
              );
            }
          }
        }
        return canvas.toDataURL('image/png');
      }
    }
  } catch (err) {
    console.warn('QR generation error:', err);
  }
  return '';
}

export const ReportQRCode: React.FC<ReportQRCodeProps> = ({
  reportNo,
  sizeMm = 20,
  isNonColour = true,
  baseUrl,
  tenantId,
}) => {
  const safeSizeMm = Math.min(Math.max(Number(sizeMm) || 20, 12), 28);
  const downloadUrl = useMemo(
    () => buildReportDirectDownloadUrl(reportNo, baseUrl, tenantId),
    [reportNo, baseUrl, tenantId]
  );

  const qrDataUrl = useMemo(() => generateSyncQrDataUrl(downloadUrl), [downloadUrl]);

  if (!qrDataUrl) return null;

  return (
    <div
      className="flex flex-col items-center justify-center shrink-0 select-none"
      style={{
        width: `${safeSizeMm + 2}mm`,
        paddingLeft: '1.5mm',
        borderLeft: isNonColour ? '0.5px solid #cbd5e1' : '0.5px solid #e2e8f0',
      }}
      title={`Scan QR to download PDF (${downloadUrl})`}
    >
      <img
        src={qrDataUrl}
        alt="QR Code to Download Report PDF"
        style={{
          width: `${safeSizeMm}mm`,
          height: `${safeSizeMm}mm`,
          display: 'block',
          imageRendering: 'pixelated',
          backgroundColor: '#ffffff',
        }}
      />
      <span
        style={{
          fontSize: '6.5px',
          lineHeight: 1.1,
          marginTop: '1px',
          fontWeight: 700,
          letterSpacing: '0.2px',
          color: '#000000',
          textTransform: 'uppercase',
          whiteSpace: 'nowrap',
        }}
      >
        Scan PDF
      </span>
    </div>
  );
};
