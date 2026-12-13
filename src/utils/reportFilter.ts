import type { PathologyReport, ReportTestGroup, ReportParameterResult } from '../types/index.ts';

/**
 * Checks if a parameter has a non-empty, meaningful result entered.
 */
export function isParameterFilled(param: ReportParameterResult): boolean {
  if (!param) return false;
  if (param.resultType === 'Heading') return false;
  if (param.result === undefined || param.result === null) return false;
  const val = String(param.result).trim();
  return val !== '' && val !== '-';
}

/**
 * Checks if a parameter is the Differential Leukocyte Count (DLC) heading
 */
export function isDlcHeadingParam(param: ReportParameterResult): boolean {
  if (!param) return false;
  return (
    param.resultType === 'Heading' ||
    /differential\s+leuko?cytes?\s+count/i.test(param.paramName)
  );
}

/**
 * Checks if a parameter is one of the 5 standard DLC parameters:
 * Neutrophils, Lymphocytes, Eosinophils, Monocytes, Basophils
 */
export function isDlcComponentParam(param: ReportParameterResult): boolean {
  if (!param) return false;
  const name = param.paramName.toLowerCase();
  const isDlcName = /\b(neutrophil|lymphocyte|eosinophil|monocyte|basophil)/i.test(name);
  const isAbsolute = /absolute|\banc\b|\balc\b|\baec\b|\bamc\b|\babc\b/i.test(name);
  return isDlcName && !isAbsolute;
}

/**
 * Filters a list of parameters from an added test:
 * - Omits unfilled parameters (empty string / blank).
 * - Retains headings (like "Differential Leukocyte Count (DLC)") ONLY if at least one sub-parameter is filled.
 * - Injects "Differential Leukocyte Count (DLC)" above Neutrophils if DLC parameters are present without a heading.
 */
export function filterFilledParameters(params: ReportParameterResult[]): ReportParameterResult[] {
  if (!params || params.length === 0) return [];

  const result: ReportParameterResult[] = [];

  for (let i = 0; i < params.length; i++) {
    const param = params[i];
    const isHeading = param.resultType === 'Heading' || isDlcHeadingParam(param);

    if (isHeading) {
      // Look ahead to check if ANY subsequent parameters (before the next heading) are filled
      let hasFilledChild = false;
      for (let j = i + 1; j < params.length; j++) {
        const nextParam = params[j];
        const isNextHeading = nextParam.resultType === 'Heading' || isDlcHeadingParam(nextParam);
        if (isNextHeading) break;
        if (isParameterFilled(nextParam)) {
          hasFilledChild = true;
          break;
        }
      }
      if (hasFilledChild) {
        result.push(param);
      }
    } else if (isParameterFilled(param)) {
      result.push(param);
    }
  }

  return result;
}

/**
 * Filters an entire PathologyReport so that:
 * 1. Only filled parameters (and relevant headings) are kept.
 * 2. Any test group with zero filled parameters is omitted.
 */
export function filterFilledReport(report: PathologyReport): PathologyReport {
  if (!report || !report.tests) return report;

  const filteredTests: ReportTestGroup[] = [];

  for (const testGroup of report.tests) {
    const filledParams = filterFilledParameters(testGroup.parameters || []);
    // Include test group only if it has at least one actual parameter with a result
    const hasActualResult = filledParams.some(
      (p) => p.resultType !== 'Heading' && isParameterFilled(p)
    );
    if (hasActualResult) {
      const hasComment = Boolean(testGroup.comments?.trim());
      filteredTests.push({
        ...testGroup,
        parameters: filledParams,
        comments: testGroup.comments,
        showComments: hasComment ? (testGroup.showComments !== false) : false,
      });
    }
  }

  return {
    ...report,
    tests: filteredTests,
  };
}
