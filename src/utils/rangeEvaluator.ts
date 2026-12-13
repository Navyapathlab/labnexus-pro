import type { Gender, ResultType } from '../types/index.ts';

export interface EvaluationResult {
  status: 'Normal' | 'High' | 'Low' | 'Abnormal' | 'Neutral';
  flag: string; // '↑ High', '↓ Low', 'Abnormal', ''
  isAbnormal: boolean;
  referenceRangeText: string;
}

/**
 * Parses numeric reference interval string, e.g.:
 * "13 - 17", "13-17", "13.0 - 17.5", "< 150", "> 40", "4000 - 11000", "0.6-1.2"
 */
export function parseRange(rangeStr: string): { min?: number; max?: number } | null {
  if (!rangeStr || typeof rangeStr !== 'string') return null;
  const trimmed = rangeStr.trim();
  if (!trimmed || trimmed === '-' || trimmed.toLowerCase() === 'n/a') return null;

  // Pattern: "< 150" or "<= 150"
  const lessThanMatch = trimmed.match(/^<=\s*([0-9.]+)|^<\s*([0-9.]+)/);
  if (lessThanMatch) {
    const val = parseFloat(lessThanMatch[1] || lessThanMatch[2]);
    if (!isNaN(val)) return { max: val };
  }

  // Pattern: "> 40" or ">= 40"
  const greaterThanMatch = trimmed.match(/^>=\s*([0-9.]+)|^>\s*([0-9.]+)/);
  if (greaterThanMatch) {
    const val = parseFloat(greaterThanMatch[1] || greaterThanMatch[2]);
    if (!isNaN(val)) return { min: val };
  }

  // Pattern: "13 - 17", "13 to 17", "13-17"
  const rangeMatch = trimmed.match(/^([0-9.]+)\s*(?:-|–|to)\s*([0-9.]+)$/i);
  if (rangeMatch) {
    const min = parseFloat(rangeMatch[1]);
    const max = parseFloat(rangeMatch[2]);
    if (!isNaN(min) && !isNaN(max)) {
      return { min, max };
    }
  }

  return null;
}

/**
 * Evaluates a test parameter result against the reference range for the given patient gender
 */
export function evaluateResult(
  resultVal: string | number,
  maleRange: string,
  femaleRange: string,
  gender: Gender,
  resultType: ResultType
): EvaluationResult {
  // Choose gender range
  let chosenRange = gender === 'Female' ? femaleRange : maleRange;
  if (!chosenRange || chosenRange.trim() === '') {
    chosenRange = maleRange || femaleRange || '-';
  }

  const rawResult = String(resultVal || '').trim();
  if (!rawResult) {
    return {
      status: 'Neutral',
      flag: '',
      isAbnormal: false,
      referenceRangeText: chosenRange,
    };
  }

  // Positive / Negative evaluation
  if (resultType === 'Positive/Negative') {
    const lower = rawResult.toLowerCase();
    if (lower.includes('positive') || lower.includes('reactive') || lower === 'pos') {
      return {
        status: 'Abnormal',
        flag: 'Positive',
        isAbnormal: true,
        referenceRangeText: chosenRange || 'Negative',
      };
    }
    return {
      status: 'Normal',
      flag: '',
      isAbnormal: false,
      referenceRangeText: chosenRange || 'Negative',
    };
  }

  // Dropdown or Text results
  if (resultType === 'Text' || resultType === 'Dropdown') {
    const lower = rawResult.toLowerCase();
    const abnormalWords = ['positive', 'reactive', 'trace', '1+', '2+', '3+', '4+', 'turbid', 'hazy', 'cloudy'];
    const isAbn = abnormalWords.some((word) => lower.includes(word));
    return {
      status: isAbn ? 'Abnormal' : 'Normal',
      flag: isAbn ? 'Abnormal' : '',
      isAbnormal: isAbn,
      referenceRangeText: chosenRange,
    };
  }

  // Numeric evaluation
  const numResult = parseFloat(rawResult);
  if (isNaN(numResult)) {
    return {
      status: 'Neutral',
      flag: '',
      isAbnormal: false,
      referenceRangeText: chosenRange,
    };
  }

  const bounds = parseRange(chosenRange);
  if (!bounds) {
    return {
      status: 'Neutral',
      flag: '',
      isAbnormal: false,
      referenceRangeText: chosenRange,
    };
  }

  if (bounds.min !== undefined && numResult < bounds.min) {
    return {
      status: 'Low',
      flag: '↓ Low',
      isAbnormal: true,
      referenceRangeText: chosenRange,
    };
  }

  if (bounds.max !== undefined && numResult > bounds.max) {
    return {
      status: 'High',
      flag: '↑ High',
      isAbnormal: true,
      referenceRangeText: chosenRange,
    };
  }

  return {
    status: 'Normal',
    flag: '',
    isAbnormal: false,
    referenceRangeText: chosenRange,
  };
}
