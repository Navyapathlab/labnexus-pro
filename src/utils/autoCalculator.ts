/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ReportParameterResult, Gender } from '../types/index.ts';
import { evaluateResult } from './rangeEvaluator.ts';

export interface CalculationResult {
  paramId?: string;
  paramName: string;
  oldValue: string;
  newValue: string;
  formula: string;
}

export interface AutoCalculationSummary {
  updatedParameters: ReportParameterResult[];
  calculations: CalculationResult[];
  hasChanges: boolean;
}

// Normalize parameter names for robust matching
export function normalizeParamName(name: unknown): string {
  if (typeof name !== 'string') return '';
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Find parameter value by matching name patterns
function findParamValue(params: ReportParameterResult[], patterns: RegExp[]): { param: ReportParameterResult; val: number } | null {
  for (const p of params) {
    const norm = normalizeParamName(p.paramName);
    for (const pat of patterns) {
      if (pat.test(norm)) {
        const num = parseFloat(p.result);
        if (!isNaN(num)) {
          return { param: p, val: num };
        }
      }
    }
  }
  return null;
}

// Find differential leukocyte count parameter (Neutrophils%, Lymphocytes%, etc.) while strictly ignoring Absolute count parameters (ANC, ALC, etc.)
function findDifferentialParam(params: ReportParameterResult[], pattern: RegExp): { param: ReportParameterResult; val: number } | null {
  for (const p of params) {
    const norm = normalizeParamName(p.paramName);
    if (/absolute|\banc\b|\balc\b|\baec\b|\bamc\b|\babc\b/.test(norm)) continue;
    if (pattern.test(norm)) {
      const num = parseFloat(p.result);
      if (!isNaN(num)) {
        return { param: p, val: num };
      }
    }
  }
  return null;
}

export interface DlcBalanceInfo {
  neutrophils: number | null;
  lymphocytes: number | null;
  eosinophils: number | null;
  monocytes: number | null;
  basophils: number | null;
  enteredSum: number; // N + L + E + M
  dlcTotal: number; // N + L + E + M + B
  mode: 'AUTO' | 'MANUAL';
  isValid: boolean;
  validationMessage: string | null;
  hasAnyEntered: boolean;
  hasAllRequiredEntered: boolean;
  isOverLimit: boolean;
  autoBasophilsValue: number;
  neutParam?: ReportParameterResult;
  lymphParam?: ReportParameterResult;
  eosParam?: ReportParameterResult;
  monoParam?: ReportParameterResult;
  basoParam?: ReportParameterResult;
}

/**
 * Reusable Calculation Engine for DLC Auto-Balance
 * CalculationType: BALANCE
 * TargetParameter = Basophils
 * SourceParameters = Neutrophils, Lymphocytes, Eosinophils, Monocytes
 * Total = 100
 */
export function calculateDlcBalanceInfo(parameters: ReportParameterResult[]): DlcBalanceInfo | null {
  const neutMatch = findDifferentialParam(parameters, /\bneutrophil/);
  const lymphMatch = findDifferentialParam(parameters, /\blymphocyte/);
  const eosMatch = findDifferentialParam(parameters, /\beosinophil/);
  const monoMatch = findDifferentialParam(parameters, /\bmonocyte/);

  let basoMatch: { param: ReportParameterResult; val: number } | null = null;
  let basoParamObj: ReportParameterResult | null = null;

  for (const p of parameters) {
    const norm = normalizeParamName(p.paramName);
    if (/absolute|\babc\b/.test(norm)) continue;
    if (/\bbasophil/.test(norm)) {
      basoParamObj = p;
      const num = parseFloat(p.result);
      if (!isNaN(num)) {
        basoMatch = { param: p, val: num };
      }
      break;
    }
  }

  // If none of the 5 DLC parameters exist in this parameter list, return null
  if (!neutMatch && !lymphMatch && !eosMatch && !monoMatch && !basoParamObj) {
    return null;
  }

  const nVal = neutMatch ? neutMatch.val : null;
  const lVal = lymphMatch ? lymphMatch.val : null;
  const eVal = eosMatch ? eosMatch.val : null;
  const mVal = monoMatch ? monoMatch.val : null;
  const bVal = basoMatch ? basoMatch.val : null;

  const hasAnyEntered = nVal !== null || lVal !== null || eVal !== null || mVal !== null || bVal !== null;
  const hasAllRequiredEntered = nVal !== null && lVal !== null && eVal !== null && mVal !== null;
  const enteredSum = (nVal || 0) + (lVal || 0) + (eVal || 0) + (mVal || 0);
  const mode: 'AUTO' | 'MANUAL' = basoParamObj?.calculationMode === 'MANUAL' ? 'MANUAL' : 'AUTO';

  if (mode === 'AUTO') {
    if (enteredSum <= 100) {
      const autoB = hasAnyEntered ? Math.max(0, 100 - enteredSum) : (bVal || 0);
      return {
        neutrophils: nVal,
        lymphocytes: lVal,
        eosinophils: eVal,
        monocytes: mVal,
        basophils: autoB,
        enteredSum,
        dlcTotal: enteredSum + autoB,
        mode: 'AUTO',
        isValid: true,
        validationMessage: null,
        hasAnyEntered,
        hasAllRequiredEntered,
        isOverLimit: false,
        autoBasophilsValue: autoB,
        neutParam: neutMatch?.param,
        lymphParam: lymphMatch?.param,
        eosParam: eosMatch?.param,
        monoParam: monoMatch?.param,
        basoParam: basoParamObj || undefined,
      };
    } else {
      // enteredSum > 100
      return {
        neutrophils: nVal,
        lymphocytes: lVal,
        eosinophils: eVal,
        monocytes: mVal,
        basophils: 0,
        enteredSum,
        dlcTotal: enteredSum,
        mode: 'AUTO',
        isValid: false,
        validationMessage: 'Invalid DLC total. Entered percentage exceeds 100%.',
        hasAnyEntered,
        hasAllRequiredEntered,
        isOverLimit: true,
        autoBasophilsValue: 0,
        neutParam: neutMatch?.param,
        lymphParam: lymphMatch?.param,
        eosParam: eosMatch?.param,
        monoParam: monoMatch?.param,
        basoParam: basoParamObj || undefined,
      };
    }
  } else {
    // MANUAL mode
    const manualB = bVal || 0;
    const dlcTotal = enteredSum + manualB;
    const isValid = !hasAnyEntered || Math.abs(dlcTotal - 100) < 0.001;
    return {
      neutrophils: nVal,
      lymphocytes: lVal,
      eosinophils: eVal,
      monocytes: mVal,
      basophils: bVal,
      enteredSum,
      dlcTotal,
      mode: 'MANUAL',
      isValid,
      validationMessage: isValid ? null : 'DLC total must equal 100%.',
      hasAnyEntered,
      hasAllRequiredEntered,
      isOverLimit: dlcTotal > 100,
      autoBasophilsValue: Math.max(0, 100 - enteredSum),
      neutParam: neutMatch?.param,
      lymphParam: lymphMatch?.param,
      eosParam: eosMatch?.param,
      monoParam: monoMatch?.param,
      basoParam: basoParamObj || undefined,
    };
  }
}

// Helper to test if a parameter matches any pattern
function matchesPattern(name: string, patterns: RegExp[]): boolean {
  const norm = normalizeParamName(name);
  return patterns.some((pat) => pat.test(norm));
}

/**
 * Returns formula explanation if the parameter is auto-calculable
 */
export function getParamFormulaDescription(paramName: unknown): string | null {
  const norm = normalizeParamName(paramName);
  if (!norm) return null;

  // Lipid Profile
  if (/vldl/.test(norm)) return 'Triglycerides ÷ 5';
  if (/ldl.*hdl.*ratio|ldl.*ratio/.test(norm) && !/chol.*hdl/.test(norm)) return 'LDL ÷ HDL';
  if (/chol.*hdl.*ratio|tc.*hdl.*ratio|total.*chol.*hdl/.test(norm)) return 'Total Cholesterol ÷ HDL';
  if (/^ldl|ldl.*chol/.test(norm)) return 'Total Chol - HDL - VLDL (Friedewald)';
  if (/non.*hdl/.test(norm)) return 'Total Cholesterol - HDL';

  // LFT (Liver Function Test)
  if (/indirect.*bili|bilirubin.*indirect|bili.*ind/.test(norm)) return 'Total Bilirubin - Direct Bilirubin';
  if (/globulin/.test(norm) && !/ratio/.test(norm)) return 'Total Protein - Albumin';
  if (/a.*g.*ratio|alb.*glob.*ratio|albumin.*globulin.*ratio/.test(norm)) return 'Albumin ÷ Globulin';
  if (/sgot.*sgpt.*ratio|de.*ritis|ast.*alt.*ratio/.test(norm)) return 'SGOT ÷ SGPT';

  // KFT (Kidney Function Test)
  if (/bun|blood.*urea.*nitrogen/.test(norm)) return 'Blood Urea ÷ 2.14';
  if (/bun.*creat.*ratio|bun.*creatinine.*ratio/.test(norm)) return 'BUN ÷ Creatinine';
  if (/urea.*creat.*ratio|urea.*creatinine.*ratio/.test(norm)) return 'Blood Urea ÷ Serum Creatinine';

  // CBC (Complete Blood Count)
  if (/\bmcv\b|mean.*corp.*vol/.test(norm)) return '(PCV × 10) ÷ RBC';
  if (/\bmchc\b|mean.*corp.*(hemoglobin|hb).*conc/.test(norm)) return '(Hemoglobin × 100) ÷ PCV';
  if (!/conc|mchc/.test(norm) && (/\bmch\b/.test(norm) || /mean.*corp.*(hemoglobin|hb)/.test(norm))) return '(Hemoglobin × 10) ÷ RBC';
  if (/mentzer/.test(norm)) return 'MCV ÷ RBC (<13: Thalassemia, >13: Iron Def)';
  if (/nlr|neutrophil.*lymphocyte.*ratio/.test(norm)) return 'Neutrophil% ÷ Lymphocyte%';
  if (/\bbasophil/i.test(norm) && !/absolute|\babc\b/i.test(norm)) return '100 - (N + L + E + M)';
  if (/absolute.*neutrophil|\banc\b/.test(norm)) return '(TLC × Neutrophil%) ÷ 100';
  if (/absolute.*lymphocyte|\balc\b/.test(norm)) return '(TLC × Lymphocyte%) ÷ 100';
  if (/absolute.*eosinophil|\baec\b/.test(norm)) return '(TLC × Eosinophil%) ÷ 100';
  if (/absolute.*monocyte|\bamc\b/.test(norm)) return '(TLC × Monocyte%) ÷ 100';
  if (/absolute.*basophil|\babc\b/.test(norm)) return '(TLC × Basophil%) ÷ 100';

  // Electrolytes
  if (/anion.*gap/.test(norm)) return '(Sodium + Potassium) - (Chloride + Bicarbonate)';
  if (/na.*k.*ratio|sodium.*potassium.*ratio/.test(norm)) return 'Sodium ÷ Potassium';

  // Iron Profile
  if (/transferrin.*sat|trans.*sat|sat.*percent/.test(norm)) return '(Serum Iron ÷ TIBC) × 100';
  if (/uibc|unsaturated.*iron/.test(norm)) return 'TIBC - Serum Iron';

  // Diabetes / HbA1c
  if (/eag|estimated.*avg.*glucose|estimated.*average.*glucose/.test(norm)) return '(28.7 × HbA1c) - 46.7 mg/dL';

  // Bone & Calcium
  if (/corrected.*calcium|corr.*calcium/.test(norm)) return 'Total Calcium + 0.8 × (4.0 - Albumin)';
  if (/calcium.*phosphorus.*ratio|ca.*p.*ratio/.test(norm)) return 'Calcium ÷ Phosphorus';

  // Coagulation
  if (/^inr$|international.*norm.*ratio/.test(norm)) return 'Patient PT ÷ Control PT';

  // Urine / Microalbumin
  if (/uacr|albumin.*creatinine.*ratio/.test(norm)) return '(Microalbumin mg/L ÷ Urine Creatinine g/L)';

  return null;
}

/**
 * Calculates derived clinical parameters in a group of parameters
 */
export function calculateProfileParameters(
  parameters: ReportParameterResult[],
  patientGender: Gender = 'Male',
  forceOverride: boolean = false
): AutoCalculationSummary {
  const updatedParameters = parameters.map((p) => ({ ...p }));
  const calculations: CalculationResult[] = [];

  // Helper to safely apply calculated value
  const applyCalculated = (
    patterns: RegExp[],
    computedVal: number,
    decimals: number,
    formula: string
  ) => {
    if (isNaN(computedVal) || !isFinite(computedVal)) return;

    for (let i = 0; i < updatedParameters.length; i++) {
      const p = updatedParameters[i];
      if (matchesPattern(p.paramName, patterns)) {
        // If forceOverride is false and this parameter was manually modified by the user,
        // preserve the user's manual value!
        if (!forceOverride && (p.calculationMode === 'MANUAL' || p.isOverridden)) {
          continue;
        }

        const formatted = computedVal.toFixed(decimals);

        const oldVal = p.result;
        const evaluation = evaluateResult(
          formatted,
          p.maleRange,
          p.femaleRange,
          patientGender,
          p.resultType
        );

        updatedParameters[i] = {
          ...p,
          result: formatted,
          status: evaluation.status,
          flag: evaluation.flag,
          referenceRange: evaluation.referenceRangeText,
          isCalculated: true,
          calculationFormula: formula,
          calculationMode: 'AUTO',
          isOverridden: false,
        };

        if (oldVal !== formatted) {
          calculations.push({
            paramId: p.paramId,
            paramName: p.paramName,
            oldValue: oldVal,
            newValue: formatted,
            formula,
          });
        }
      }
    }
  };

  // ========================================================
  // 1. LIPID PROFILE CALCULATIONS
  // ========================================================
  const cholMatch = findParamValue(updatedParameters, [/total.*chol/, /^cholesterol$/, /s.*chol/]);
  const trigMatch = findParamValue(updatedParameters, [/triglyceride/, /trig/, /s.*trig/]);
  const hdlMatch = findParamValue(updatedParameters, [/hdl.*chol/, /^hdl$/, /s.*hdl/]);
  let vldlMatch = findParamValue(updatedParameters, [/vldl.*chol/, /^vldl$/, /s.*vldl/]);

  // VLDL = Triglycerides / 5
  if (trigMatch && trigMatch.val > 0) {
    const calcVldl = trigMatch.val / 5;
    applyCalculated([/vldl.*chol/, /^vldl$/, /s.*vldl/], calcVldl, 1, `Triglycerides (${trigMatch.val}) ÷ 5`);
    vldlMatch = { param: {} as any, val: calcVldl };
  }

  // LDL = Total Cholesterol - HDL - VLDL (Friedewald)
  if (cholMatch && hdlMatch && vldlMatch && cholMatch.val > 0 && hdlMatch.val > 0) {
    const calcLdl = cholMatch.val - hdlMatch.val - vldlMatch.val;
    if (calcLdl >= 0) {
      applyCalculated(
        [/^ldl.*chol/, /^ldl$/, /s.*ldl/],
        calcLdl,
        1,
        `Total Chol (${cholMatch.val}) - HDL (${hdlMatch.val}) - VLDL (${vldlMatch.val.toFixed(1)})`
      );
    }
  }

  // Total Cholesterol / HDL Ratio
  if (cholMatch && hdlMatch && hdlMatch.val > 0) {
    const ratio = cholMatch.val / hdlMatch.val;
    applyCalculated(
      [/chol.*hdl.*ratio/, /tc.*hdl.*ratio/, /total.*chol.*hdl/],
      ratio,
      2,
      `Total Chol (${cholMatch.val}) ÷ HDL (${hdlMatch.val})`
    );
  }

  // LDL / HDL Ratio
  const ldlCurrent = findParamValue(updatedParameters, [/^ldl.*chol/, /^ldl$/, /s.*ldl/]);
  if (ldlCurrent && hdlMatch && hdlMatch.val > 0 && ldlCurrent.val > 0) {
    const ratio = ldlCurrent.val / hdlMatch.val;
    applyCalculated(
      [/ldl.*hdl.*ratio/],
      ratio,
      2,
      `LDL (${ldlCurrent.val}) ÷ HDL (${hdlMatch.val})`
    );
  }

  // Non-HDL Cholesterol
  if (cholMatch && hdlMatch && cholMatch.val > 0 && hdlMatch.val > 0) {
    const nonHdl = cholMatch.val - hdlMatch.val;
    applyCalculated(
      [/non.*hdl/],
      nonHdl,
      1,
      `Total Chol (${cholMatch.val}) - HDL (${hdlMatch.val})`
    );
  }

  // ========================================================
  // 2. LIVER FUNCTION TEST (LFT) CALCULATIONS
  // ========================================================
  const bilTotMatch = findParamValue(updatedParameters, [/bilirubin.*tot/, /total.*bili/]);
  const bilDirMatch = findParamValue(updatedParameters, [/bilirubin.*dir/, /direct.*bili/, /conj.*bili/]);

  // Bilirubin Indirect = Total Bilirubin - Direct Bilirubin
  if (bilTotMatch && bilDirMatch && bilTotMatch.val >= bilDirMatch.val) {
    const ind = bilTotMatch.val - bilDirMatch.val;
    applyCalculated(
      [/bilirubin.*ind/, /indirect.*bili/, /unconj.*bili/],
      ind,
      2,
      `Total Bilirubin (${bilTotMatch.val}) - Direct Bilirubin (${bilDirMatch.val})`
    );
  }

  const protMatch = findParamValue(updatedParameters, [/total.*protein/, /^protein.*tot/, /s.*protein/]);
  const albMatch = findParamValue(updatedParameters, [/serum.*albumin/, /^albumin$/, /s.*alb/]);

  // Globulin = Total Protein - Albumin
  let globMatch = findParamValue(updatedParameters, [/^globulin$/, /serum.*globulin/]);
  if (protMatch && albMatch && protMatch.val >= albMatch.val) {
    const glob = protMatch.val - albMatch.val;
    applyCalculated(
      [/^globulin$/, /serum.*globulin/],
      glob,
      2,
      `Total Protein (${protMatch.val}) - Albumin (${albMatch.val})`
    );
    globMatch = { param: {} as any, val: glob };
  }

  // A/G Ratio = Albumin / Globulin
  if (albMatch && globMatch && globMatch.val > 0) {
    const agRatio = albMatch.val / globMatch.val;
    applyCalculated(
      [/a.*g.*ratio/, /alb.*glob.*ratio/, /albumin.*globulin.*ratio/],
      agRatio,
      2,
      `Albumin (${albMatch.val}) ÷ Globulin (${globMatch.val.toFixed(2)})`
    );
  }

  // SGOT / SGPT Ratio (De Ritis Ratio)
  const sgotMatch = findParamValue(updatedParameters, [/sgot/, /^ast$/, /sgot.*ast/]);
  const sgptMatch = findParamValue(updatedParameters, [/sgpt/, /^alt$/, /sgpt.*alt/]);
  if (sgotMatch && sgptMatch && sgptMatch.val > 0) {
    const deRitis = sgotMatch.val / sgptMatch.val;
    applyCalculated(
      [/sgot.*sgpt.*ratio/, /de.*ritis/, /ast.*alt.*ratio/],
      deRitis,
      2,
      `SGOT (${sgotMatch.val}) ÷ SGPT (${sgptMatch.val})`
    );
  }

  // ========================================================
  // 3. KIDNEY FUNCTION TEST (KFT / RFT) CALCULATIONS
  // ========================================================
  const ureaMatch = findParamValue(updatedParameters, [/blood.*urea/, /^urea$/, /s.*urea/]);
  const creatMatch = findParamValue(updatedParameters, [/serum.*creatinine/, /^creatinine$/, /s.*creat/]);
  let bunMatch = findParamValue(updatedParameters, [/blood.*urea.*nitrogen/, /^bun$/]);

  // BUN = Blood Urea / 2.14
  if (ureaMatch && ureaMatch.val > 0) {
    const bun = ureaMatch.val / 2.14;
    applyCalculated(
      [/blood.*urea.*nitrogen/, /^bun$/],
      bun,
      1,
      `Blood Urea (${ureaMatch.val}) ÷ 2.14`
    );
    bunMatch = { param: {} as any, val: bun };
  }

  // Urea / Creatinine Ratio
  if (ureaMatch && creatMatch && creatMatch.val > 0) {
    const ucRatio = ureaMatch.val / creatMatch.val;
    applyCalculated(
      [/urea.*creat.*ratio/, /urea.*creatinine.*ratio/],
      ucRatio,
      1,
      `Blood Urea (${ureaMatch.val}) ÷ Creatinine (${creatMatch.val})`
    );
  }

  // BUN / Creatinine Ratio
  if (bunMatch && creatMatch && creatMatch.val > 0) {
    const bunCreatRatio = bunMatch.val / creatMatch.val;
    applyCalculated(
      [/bun.*creat.*ratio/, /bun.*creatinine.*ratio/],
      bunCreatRatio,
      1,
      `BUN (${bunMatch.val.toFixed(1)}) ÷ Creatinine (${creatMatch.val})`
    );
  }

  // ========================================================
  // 4. COMPLETE BLOOD COUNT (CBC) CALCULATIONS
  // ========================================================
  // 1. Hemoglobin (Hb) - strictly exclude MCH/MCHC
  const hbMatch = findParamValue(updatedParameters, [/^(hb|hemoglobin)$/, /\bhemoglobin\b(?!.*corp)/, /\bhb\b(?!.*corp)/]);
  // 2. Red Blood Cell Count (RBC)
  const rbcMatch = findParamValue(updatedParameters, [/red.*blood.*cell/, /\brbc\b/]);
  // 3. Packed Cell Volume (PCV / Hematocrit) - manually entered, NOT auto-calculated
  let pcvMatch = findParamValue(updatedParameters, [/packed.*cell.*vol/, /\bpcv\b/, /hematocrit/, /\bhct\b/]);

  // MCV = (PCV in % * 10) / RBC in mil/cumm
  let mcvMatch = findParamValue(updatedParameters, [/mean.*corp.*vol/, /\bmcv\b/]);
  if (pcvMatch && rbcMatch && rbcMatch.val > 0 && pcvMatch.val > 0) {
    const mcv = (pcvMatch.val * 10) / rbcMatch.val;
    applyCalculated(
      [/mean.*corp.*vol/, /\bmcv\b/],
      mcv,
      1,
      `(${pcvMatch.val} × 10) ÷ RBC (${rbcMatch.val})`
    );
    mcvMatch = { param: {} as any, val: mcv };
  }

  // MCH = (Hemoglobin * 10) / RBC (strictly exclude conc / MCHC)
  if (hbMatch && rbcMatch && rbcMatch.val > 0 && hbMatch.val > 0) {
    const mch = (hbMatch.val * 10) / rbcMatch.val;
    for (let i = 0; i < updatedParameters.length; i++) {
      const p = updatedParameters[i];
      const norm = normalizeParamName(p.paramName);
      if (!/conc|mchc/.test(norm) && (/\bmch\b/.test(norm) || /mean.*corp.*(hemoglobin|hb)/.test(norm))) {
        applyCalculated([new RegExp(`^${norm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`)], mch, 1, `(${hbMatch.val} × 10) ÷ RBC (${rbcMatch.val})`);
      }
    }
  }

  // MCHC = (Hemoglobin * 100) / PCV
  if (hbMatch && pcvMatch && pcvMatch.val > 0 && hbMatch.val > 0) {
    const mchc = (hbMatch.val * 100) / pcvMatch.val;
    for (let i = 0; i < updatedParameters.length; i++) {
      const p = updatedParameters[i];
      const norm = normalizeParamName(p.paramName);
      if (/\bmchc\b/.test(norm) || (/mean.*corp.*(hemoglobin|hb)/.test(norm) && /conc/.test(norm))) {
        applyCalculated([new RegExp(`^${norm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`)], mchc, 1, `(${hbMatch.val} × 100) ÷ PCV (${pcvMatch.val})`);
      }
    }
  }

  // Mentzer Index = MCV / RBC
  if (mcvMatch && rbcMatch && rbcMatch.val > 0 && mcvMatch.val > 0) {
    const mentzer = mcvMatch.val / rbcMatch.val;
    applyCalculated(
      [/mentzer.*index/, /\bmentzer\b/],
      mentzer,
      1,
      `MCV (${mcvMatch.val.toFixed(1)}) ÷ RBC (${rbcMatch.val})`
    );
  }

  // ========================================================
  // DLC (Differential Leukocyte Count) Auto-Balance Engine
  // Target: Basophils (B) = 100 - (N + L + E + M) when Mode = AUTO
  // ========================================================
  const dlcInfo = calculateDlcBalanceInfo(updatedParameters);
  let basoFinalVal: number | null = null;

  if (dlcInfo) {
    for (let i = 0; i < updatedParameters.length; i++) {
      const p = updatedParameters[i];
      const norm = normalizeParamName(p.paramName);
      if (/absolute|\babc\b/.test(norm)) continue;
      if (/\bbasophil/.test(norm)) {
        if (!forceOverride && (p.calculationMode === 'MANUAL' || p.isOverridden)) {
          basoFinalVal = parseFloat(p.result) || 0;
          updatedParameters[i] = {
            ...p,
            calculationMode: 'MANUAL',
            isOverridden: true,
            calculationType: 'BALANCE',
          };
          break;
        }

        if (dlcInfo.mode === 'AUTO') {
          if (dlcInfo.hasAnyEntered) {
            const hasDecimals = [dlcInfo.neutrophils, dlcInfo.lymphocytes, dlcInfo.eosinophils, dlcInfo.monocytes]
              .some((v) => v !== null && !Number.isInteger(v));
            const formattedB = hasDecimals ? dlcInfo.autoBasophilsValue.toFixed(1) : dlcInfo.autoBasophilsValue.toFixed(0);

            const oldVal = p.result;
            const evalRes = evaluateResult(formattedB, p.maleRange, p.femaleRange, patientGender, p.resultType);
            updatedParameters[i] = {
              ...p,
              result: formattedB,
              status: evalRes.status,
              flag: evalRes.flag,
              referenceRange: evalRes.referenceRangeText,
              calculationMode: 'AUTO',
              isOverridden: false,
              isCalculated: true,
              calculationType: 'BALANCE',
              calculationFormula: '100 - (N + L + E + M)',
            };
            basoFinalVal = dlcInfo.autoBasophilsValue;

            if (oldVal !== formattedB) {
              calculations.push({
                paramId: p.paramId,
                paramName: p.paramName,
                oldValue: oldVal,
                newValue: formattedB,
                formula: `100 - (${dlcInfo.enteredSum})`,
              });
            }
          } else {
            updatedParameters[i] = {
              ...p,
              calculationMode: 'AUTO',
              isOverridden: false,
              calculationType: 'BALANCE',
            };
            basoFinalVal = dlcInfo.basophils;
          }
        } else {
          // MANUAL mode: preserve user entered value!
          updatedParameters[i] = {
            ...p,
            calculationMode: 'MANUAL',
            isOverridden: true,
            calculationType: 'BALANCE',
          };
          basoFinalVal = dlcInfo.basophils;
        }
        break;
      }
    }
  }

  // Absolute differential counts from TLC
  const tlcMatch = findParamValue(updatedParameters, [/total.*leukocyte/, /\btlc\b/, /\bwbc\b/]);
  // Use findDifferentialParam to never match Absolute counts when searching for differential percentage!
  const neutMatch = findDifferentialParam(updatedParameters, /\bneutrophil/);
  const lymphMatch = findDifferentialParam(updatedParameters, /\blymphocyte/);

  if (tlcMatch && tlcMatch.val > 0) {
    if (neutMatch && neutMatch.val > 0) {
      applyCalculated([/absolute.*neutrophil/, /\banc\b/], Math.round((tlcMatch.val * neutMatch.val) / 100), 0, `(${tlcMatch.val} × ${neutMatch.val}%) ÷ 100`);
    }
    if (lymphMatch && lymphMatch.val > 0) {
      applyCalculated([/absolute.*lymphocyte/, /\balc\b/], Math.round((tlcMatch.val * lymphMatch.val) / 100), 0, `(${tlcMatch.val} × ${lymphMatch.val}%) ÷ 100`);
    }
    const eosMatch = findDifferentialParam(updatedParameters, /\beosinophil/);
    if (eosMatch && eosMatch.val > 0) {
      applyCalculated([/absolute.*eosinophil/, /\baec\b/], Math.round((tlcMatch.val * eosMatch.val) / 100), 0, `(${tlcMatch.val} × ${eosMatch.val}%) ÷ 100`);
    }
    const monoMatch = findDifferentialParam(updatedParameters, /\bmonocyte/);
    if (monoMatch && monoMatch.val > 0) {
      applyCalculated([/absolute.*monocyte/, /\bamc\b/], Math.round((tlcMatch.val * monoMatch.val) / 100), 0, `(${tlcMatch.val} × ${monoMatch.val}%) ÷ 100`);
    }
    const basoMatch = findDifferentialParam(updatedParameters, /\bbasophil/);
    const basoValForAbc = basoFinalVal !== null ? basoFinalVal : (basoMatch?.val);
    if (basoValForAbc !== undefined && basoValForAbc !== null && basoValForAbc >= 0) {
      applyCalculated([/absolute.*basophil/, /\babc\b/], Math.round((tlcMatch.val * basoValForAbc) / 100), 0, `(${tlcMatch.val} × ${basoValForAbc}%) ÷ 100`);
    }
  }

  // NLR (Neutrophil to Lymphocyte Ratio)
  if (neutMatch && lymphMatch && lymphMatch.val > 0 && neutMatch.val > 0) {
    const nlr = neutMatch.val / lymphMatch.val;
    applyCalculated([/\bnlr\b/, /neutrophil.*lymphocyte.*ratio/], nlr, 2, `Neutrophil% (${neutMatch.val}) ÷ Lymphocyte% (${lymphMatch.val})`);
  }

  // ========================================================
  // 5. ELECTROLYTES CALCULATIONS
  // ========================================================
  const naMatch = findParamValue(updatedParameters, [/sodium/, /^na\+?$/]);
  const kMatch = findParamValue(updatedParameters, [/potassium/, /^k\+?$/]);
  const clMatch = findParamValue(updatedParameters, [/chloride/, /^cl\-?$/]);
  const hco3Match = findParamValue(updatedParameters, [/bicarbonate/, /^hco3/]);

  // Anion Gap = (Na + K) - (Cl + HCO3) OR Na - (Cl + HCO3)
  if (naMatch && clMatch && hco3Match && naMatch.val > 0) {
    const kVal = kMatch ? kMatch.val : 0;
    const anionGap = (naMatch.val + kVal) - (clMatch.val + hco3Match.val);
    applyCalculated(
      [/anion.*gap/],
      anionGap,
      1,
      `(${naMatch.val} + ${kVal}) - (${clMatch.val} + ${hco3Match.val})`
    );
  }

  // Na / K Ratio
  if (naMatch && kMatch && kMatch.val > 0 && naMatch.val > 0) {
    const naKRatio = naMatch.val / kMatch.val;
    applyCalculated(
      [/na.*k.*ratio/, /sodium.*potassium.*ratio/],
      naKRatio,
      1,
      `Sodium (${naMatch.val}) ÷ Potassium (${kMatch.val})`
    );
  }

  // ========================================================
  // 6. IRON PROFILE CALCULATIONS
  // ========================================================
  const ironMatch = findParamValue(updatedParameters, [/serum.*iron/, /^iron$/]);
  let tibcMatch = findParamValue(updatedParameters, [/tibc|total.*iron.*binding/]);
  let uibcMatch = findParamValue(updatedParameters, [/uibc|unsaturated.*iron/]);

  // If Iron and UIBC present, TIBC = Iron + UIBC
  if (ironMatch && uibcMatch && ironMatch.val > 0 && uibcMatch.val > 0 && (!tibcMatch || tibcMatch.val === 0)) {
    const calcTibc = ironMatch.val + uibcMatch.val;
    applyCalculated([/tibc|total.*iron.*binding/], calcTibc, 1, `Iron (${ironMatch.val}) + UIBC (${uibcMatch.val})`);
    tibcMatch = { param: {} as any, val: calcTibc };
  }

  // If Iron and TIBC present, UIBC = TIBC - Iron
  if (ironMatch && tibcMatch && tibcMatch.val > ironMatch.val && (!uibcMatch || uibcMatch.val === 0)) {
    const calcUibc = tibcMatch.val - ironMatch.val;
    applyCalculated([/uibc|unsaturated.*iron/], calcUibc, 1, `TIBC (${tibcMatch.val}) - Iron (${ironMatch.val})`);
    uibcMatch = { param: {} as any, val: calcUibc };
  }

  // Transferrin Saturation (%) = (Iron / TIBC) * 100
  if (ironMatch && tibcMatch && tibcMatch.val > 0 && ironMatch.val > 0) {
    const sat = (ironMatch.val / tibcMatch.val) * 100;
    applyCalculated(
      [/transferrin.*sat|trans.*sat|sat.*percent/],
      sat,
      1,
      `(${ironMatch.val} ÷ ${tibcMatch.val}) × 100`
    );
  }

  // ========================================================
  // 7. DIABETES & METABOLIC (HbA1c & eAG)
  // ========================================================
  const hba1cMatch = findParamValue(updatedParameters, [/hba1c|glycated.*hb/]);
  if (hba1cMatch && hba1cMatch.val > 0) {
    // eAG (mg/dL) = (28.7 * HbA1c) - 46.7
    const eag = (28.7 * hba1cMatch.val) - 46.7;
    if (eag > 0) {
      applyCalculated(
        [/eag|estimated.*avg.*glucose|estimated.*average.*glucose/],
        eag,
        0,
        `(28.7 × ${hba1cMatch.val}) - 46.7`
      );
    }
  }

  // ========================================================
  // 8. BONE & CALCIUM PROFILE
  // ========================================================
  const caMatch = findParamValue(updatedParameters, [/serum.*calcium/, /^calcium$/]);
  const phosMatch = findParamValue(updatedParameters, [/phosphorus/, /^phosphate$/]);

  // Corrected Calcium = Total Calcium + 0.8 * (4.0 - Albumin)
  if (caMatch && albMatch && caMatch.val > 0 && albMatch.val > 0) {
    const corrCa = caMatch.val + 0.8 * (4.0 - albMatch.val);
    applyCalculated(
      [/corrected.*calcium|corr.*calcium/],
      corrCa,
      2,
      `Calcium (${caMatch.val}) + 0.8 × (4.0 - Albumin (${albMatch.val}))`
    );
  }

  // Calcium / Phosphorus Ratio
  if (caMatch && phosMatch && phosMatch.val > 0 && caMatch.val > 0) {
    const caPRatio = caMatch.val / phosMatch.val;
    applyCalculated(
      [/calcium.*phosphorus.*ratio|ca.*p.*ratio/],
      caPRatio,
      2,
      `Calcium (${caMatch.val}) ÷ Phosphorus (${phosMatch.val})`
    );
  }

  // ========================================================
  // 9. COAGULATION (PT / INR)
  // ========================================================
  const ptPatientMatch = findParamValue(updatedParameters, [/patient.*pt|prothrombin.*time.*patient|^pt$/]);
  const ptControlMatch = findParamValue(updatedParameters, [/control.*pt|prothrombin.*time.*control/]);
  if (ptPatientMatch && ptControlMatch && ptControlMatch.val > 0 && ptPatientMatch.val > 0) {
    const inr = ptPatientMatch.val / ptControlMatch.val;
    applyCalculated(
      [/^inr$|international.*norm.*ratio/],
      inr,
      2,
      `Patient PT (${ptPatientMatch.val}) ÷ Control PT (${ptControlMatch.val})`
    );
  }

  // ========================================================
  // 10. URINE MICROALBUMIN & UACR
  // ========================================================
  const microAlbMatch = findParamValue(updatedParameters, [/microalbumin/, /urine.*albumin/]);
  const uCreatMatch = findParamValue(updatedParameters, [/urine.*creatinine/]);
  if (microAlbMatch && uCreatMatch && uCreatMatch.val > 0 && microAlbMatch.val > 0) {
    const uacr = (microAlbMatch.val / uCreatMatch.val) * 100;
    applyCalculated(
      [/uacr|albumin.*creatinine.*ratio/],
      uacr,
      1,
      `(${microAlbMatch.val} ÷ ${uCreatMatch.val}) × 100`
    );
  }

  return {
    updatedParameters,
    calculations,
    hasChanges: calculations.length > 0,
  };
}

/**
 * Helper to check whether a parameter name corresponds to an auto-calculable formula
 */
export function isAutoCalculableParameter(paramName: string): boolean {
  return getParamFormulaDescription(paramName) !== null;
}

