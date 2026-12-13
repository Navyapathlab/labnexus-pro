/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ReportParameterResult, Gender, PathologyReport, ReportTestGroup } from '../types/index.ts';
import { calculateProfileParameters, getParamFormulaDescription } from '../utils/autoCalculator.ts';
import { evaluateResult } from '../utils/rangeEvaluator.ts';

export interface BackendCalculationResponse {
  success: boolean;
  engine: string;
  calculatedAt: string;
  patientGender: Gender;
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
 * Backend Auto-Calculation Service
 * Executes clinical medical mathematics for derived pathology parameters on the server
 */
export function processBackendCalculation(
  parameters: ReportParameterResult[],
  patientGender: Gender = 'Male',
  forceOverride: boolean = false
): BackendCalculationResponse {
  if (!Array.isArray(parameters)) {
    return {
      success: false,
      engine: 'LabNexus Pro Server Calculation Engine v2.0',
      calculatedAt: new Date().toISOString(),
      patientGender,
      updatedParameters: [],
      calculations: [],
      hasChanges: false,
    };
  }

  // Evaluate any un-evaluated parameters first
  const sanitizedParams = parameters.map((param) => {
    if (!param.status || !param.referenceRange) {
      const evaluation = evaluateResult(
        param.result || '',
        param.maleRange || '',
        param.femaleRange || '',
        patientGender,
        param.resultType || 'Number'
      );
      return {
        ...param,
        status: evaluation.status,
        flag: evaluation.flag,
        referenceRange: evaluation.referenceRangeText,
      };
    }
    return param;
  });

  // Run clinical auto-calculation on the server
  const result = calculateProfileParameters(sanitizedParams, patientGender, forceOverride);

  return {
    success: true,
    engine: 'LabNexus Pro Server Calculation Engine v2.0',
    calculatedAt: new Date().toISOString(),
    patientGender,
    updatedParameters: result.updatedParameters,
    calculations: result.calculations,
    hasChanges: result.hasChanges,
  };
}

/**
 * Process entire pathology report across all test groups on the backend
 */
export function processBackendReportCalculation(
  report: PathologyReport
): {
  success: boolean;
  updatedReport: PathologyReport;
  totalCalculations: number;
  summary: string[];
} {
  let totalCalculations = 0;
  const summary: string[] = [];

  const updatedTests: ReportTestGroup[] = (report.tests || []).map((group) => {
    const calcResult = processBackendCalculation(
      group.parameters,
      report.patientGender,
      false
    );

    if (calcResult.calculations.length > 0) {
      totalCalculations += calcResult.calculations.length;
      calcResult.calculations.forEach((c) => {
        summary.push(`${group.testName} -> ${c.paramName}: ${c.newValue} (${c.formula})`);
      });
    }

    return {
      ...group,
      parameters: calcResult.updatedParameters,
    };
  });

  return {
    success: true,
    updatedReport: {
      ...report,
      tests: updatedTests,
      updatedAt: new Date().toISOString(),
    },
    totalCalculations,
    summary,
  };
}
