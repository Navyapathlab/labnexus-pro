/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PathologyReport, ReportParameterResult, Gender, LabSettings } from '../types';

export interface BackendCalcResult {
  success: boolean;
  engine: string;
  updatedParameters: ReportParameterResult[];
  calculations: Array<{
    paramId?: string;
    paramName: string;
    oldValue: string;
    newValue: string;
    formula: string;
  }>;
  hasChanges: boolean;
}

/**
 * Call backend to calculate derived pathology parameters
 */
export async function callBackendCalculate(
  parameters: ReportParameterResult[],
  patientGender: Gender = 'Male',
  forceOverride: boolean = false
): Promise<BackendCalcResult | null> {
  try {
    const response = await fetch('/api/calculate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        parameters,
        patientGender,
        forceOverride,
      }),
    });

    if (!response.ok) {
      throw new Error(`Server returned ${response.status}`);
    }

    const data: BackendCalcResult = await response.json();
    return data;
  } catch (err) {
    console.warn('[Backend Calculation] Backend offline or request failed, fallback to local engine:', err);
    return null;
  }
}

/**
 * Call backend to calculate an entire report with all test profiles
 */
export async function callBackendReportCalculate(
  report: PathologyReport
): Promise<{ success: boolean; updatedReport: PathologyReport; totalCalculations: number } | null> {
  try {
    const response = await fetch('/api/calculate/report', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ report }),
    });

    if (!response.ok) {
      throw new Error(`Server returned ${response.status}`);
    }

    return await response.json();
  } catch (err) {
    console.warn('[Backend Report Calc] Request failed:', err);
    return null;
  }
}

/**
 * Download high-resolution vector PDF generated directly on the backend server
 */
export async function downloadServerReportPdf(
  report: PathologyReport,
  settings: Partial<LabSettings>,
  customFilename?: string
): Promise<boolean> {
  try {
    const cleanName = (report.patientName || 'Patient').replace(/[^a-zA-Z0-9]/g, '_');
    const safeFilename = customFilename || `${cleanName}_Report_${report.reportNo || report.id.slice(-6)}.pdf`;

    const response = await fetch('/api/reports/generate-pdf', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        report,
        settings,
        format: 'binary',
        filename: safeFilename,
      }),
    });

    if (!response.ok) {
      throw new Error(`PDF generation failed with status ${response.status}`);
    }

    const blob = await response.blob();
    const blobUrl = window.URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = safeFilename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => {
      window.URL.revokeObjectURL(blobUrl);
    }, 5000);

    return true;
  } catch (err) {
    console.error('[Backend PDF Generation] Failed:', err);
    throw err;
  }
}

/**
 * Get PDF Blob from backend for sharing (e.g. WhatsApp, Email, or Print preview)
 */
export async function getServerReportPdfBlob(
  report: PathologyReport,
  settings: Partial<LabSettings>
): Promise<Blob> {
  const cleanName = (report.patientName || 'Patient').replace(/[^a-zA-Z0-9]/g, '_');
  const safeFilename = `${cleanName}_Report_${report.reportNo || report.id.slice(-6)}.pdf`;

  const response = await fetch('/api/reports/generate-pdf', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      report,
      settings,
      format: 'binary',
      filename: safeFilename,
    }),
  });

  if (!response.ok) {
    throw new Error(`Server PDF generation failed: ${response.status}`);
  }

  return await response.blob();
}
