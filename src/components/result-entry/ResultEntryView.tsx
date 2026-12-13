/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { useLab } from '../../context/LabContext';
import { 
  ArrowLeft, 
  Save, 
  Printer, 
  CheckCircle2, 
  AlertTriangle, 
  ArrowUp, 
  ArrowDown, 
  CreditCard, 
  FileCheck, 
  Building, 
  User, 
  Calendar,
  Edit3,
  Check,
  X,
  Phone,
  Stethoscope,
  Sparkles,
  Cpu,
  FlaskConical,
  GripVertical,
  Trash2,
  Plus,
  MessageSquare,
  RotateCcw
} from 'lucide-react';
import { PathologyReport, ReportStatus, PaymentMode, Gender, PatientTitle, AgeUnit } from '../../types';
import { evaluateResult } from '../../utils/rangeEvaluator';
import { 
  calculateProfileParameters, 
  calculateDlcBalanceInfo,
  getParamFormulaDescription,
  isAutoCalculableParameter,
} from '../../utils/autoCalculator';
import { callBackendCalculate } from '../../utils/backendApi';
import { filterFilledReport } from '../../utils/reportFilter';

export const ResultEntryView: React.FC = () => {
  const { 
    activeReportForEditing, 
    setActiveReportForEditing, 
    saveReport, 
    setActiveReportForPreview, 
    setActiveTab, 
    updatePatient,
    patients,
    setSelectedPatientForTest,
    setIsTestSelectionOpen,
    doctors,
    tests: catalogTests,
    settings,
    t 
  } = useLab();

  // Local state initialized with current active report
  const [report, setReport] = useState<PathologyReport | null>(activeReportForEditing);
  const inputRefs = useRef<{ [key: string]: HTMLInputElement | HTMLSelectElement | null }>({});

  // Patient editing state
  const [isEditingPatient, setIsEditingPatient] = useState(false);

  // Save feedback state
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [dlcValidationError, setDlcValidationError] = useState<string | null>(null);

  // Left-side added tests visibility filter state
  const [visibleTestIds, setVisibleTestIds] = useState<string[]>([]);

  useEffect(() => {
    if (activeReportForEditing?.tests) {
      setVisibleTestIds(activeReportForEditing.tests.map((t) => t.testId));
    }
  }, [activeReportForEditing?.id, activeReportForEditing?.reportNo]);

  const toggleTestVisibility = (testId: string) => {
    setVisibleTestIds((prev) => {
      if (prev.includes(testId)) {
        if (prev.length === 1) return prev; // Keep at least one test visible
        return prev.filter((id) => id !== testId);
      } else {
        return [...prev, testId];
      }
    });
  };

  const toggleAllTests = () => {
    if (!report?.tests) return;
    if (visibleTestIds.length === report.tests.length) {
      setVisibleTestIds([report.tests[0].testId]);
    } else {
      setVisibleTestIds(report.tests.map((t) => t.testId));
    }
  };

  const scrollToTest = (testId: string) => {
    if (!visibleTestIds.includes(testId)) {
      setVisibleTestIds((prev) => [...prev, testId]);
    }
    setTimeout(() => {
      const el = document.getElementById(`test-section-${testId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 50);
  };

  // State for confirming deletion of a test from report
  const [testToDeleteId, setTestToDeleteId] = useState<string | null>(null);

  // Open Test Selection Modal to reselect, add or remove tests for current patient
  const handleOpenReselectTests = () => {
    if (!report) return;
    const pt = patients.find((p) => p.id === report.patientId || p.regNo === report.patientRegNo) || {
      id: report.patientId,
      regNo: report.patientRegNo,
      title: report.patientTitle,
      name: report.patientName,
      age: report.patientAge,
      ageUnit: report.patientAgeUnit,
      gender: report.patientGender,
      mobile: report.patientMobile,
      refDoctorId: report.refDoctorId,
      refDoctorName: report.refDoctorName,
      centre: report.centre,
      patientType: 'General' as const,
      active: true,
      createdAt: report.createdAt,
    };
    setSelectedPatientForTest(pt);
    setIsTestSelectionOpen(true);
  };

  // Confirm and execute test removal from report
  const confirmDeleteTest = () => {
    if (!testToDeleteId || !report) return;
    if (report.tests.length <= 1) {
      setDlcValidationError('Cannot remove test: A pathology report must have at least one test.');
      setTimeout(() => setDlcValidationError(null), 4000);
      setTestToDeleteId(null);
      return;
    }
    const targetTest = report.tests.find((t) => t.testId === testToDeleteId);
    const updatedTests = report.tests.filter((t) => t.testId !== testToDeleteId);
    const newTotal = updatedTests.reduce((sum, t) => sum + (t.price || 0), 0);
    const newDue = Math.max(0, newTotal - (report.discount || 0) - (report.paidAmount || 0));
    const updatedReport: PathologyReport = {
      ...report,
      tests: updatedTests,
      totalAmount: newTotal,
      dueAmount: newDue,
      updatedAt: new Date().toISOString(),
    };
    setReport(updatedReport);
    saveReport(updatedReport);
    setActiveReportForEditing(updatedReport);
    setVisibleTestIds((prev) => prev.filter((id) => id !== testToDeleteId));
    setTestToDeleteId(null);
    setSaveSuccessMsg(`Test "${targetTest?.testName || ''}" removed successfully from report!`);
    setTimeout(() => setSaveSuccessMsg(null), 3500);
  };

  // Handle updating clinical comments for a specific test
  const handleUpdateTestComment = (testId: string, comments: string) => {
    if (!report) return;
    const updatedTests = report.tests.map((t) => {
      if (t.testId === testId) {
        return {
          ...t,
          comments,
          showComments: Boolean(comments.trim()),
        };
      }
      return t;
    });
    const updatedReport = { ...report, tests: updatedTests };
    setReport(updatedReport);
    setActiveReportForEditing(updatedReport);
    saveReport(updatedReport);
  };

  // Toggle whether comment is shown on report sheet
  const handleToggleTestShowComment = (testId: string, show: boolean) => {
    if (!report) return;
    const updatedTests = report.tests.map((t) => {
      if (t.testId === testId) {
        return {
          ...t,
          showComments: show,
        };
      }
      return t;
    });
    const updatedReport = { ...report, tests: updatedTests };
    setReport(updatedReport);
    setActiveReportForEditing(updatedReport);
    saveReport(updatedReport);
  };

  // Ensure all parameters from the test catalog are available for entry
  useEffect(() => {
    if (!activeReportForEditing) return;

    const mergedTests = activeReportForEditing.tests.map((group) => {
      const catalogTest = catalogTests?.find((t) => t.id === group.testId);
      let combinedParams = [...group.parameters];

      if (catalogTest) {
        const existingParamIds = new Set(group.parameters.map((p) => p.paramId));
        const missingParams = catalogTest.parameters
          .filter((cp) => cp.active && !existingParamIds.has(cp.id))
          .map((cp) => {
            const evalRes = evaluateResult('', cp.maleRange, cp.femaleRange, activeReportForEditing.patientGender, cp.resultType);
            return {
              paramId: cp.id,
              paramName: cp.parameterName,
              unit: cp.unit,
              result: '',
              maleRange: cp.maleRange,
              femaleRange: cp.femaleRange,
              referenceRange: evalRes.referenceRangeText,
              resultType: cp.resultType,
              resultOptions: cp.resultOptions,
              status: 'Neutral' as const,
              flag: '',
              calculationType: cp.calculationType,
            };
          });
        combinedParams = [...combinedParams, ...missingParams];
      }

      const autoResult = calculateProfileParameters(
        combinedParams,
        activeReportForEditing.patientGender,
        false
      );

      const testComments = (group.comments !== undefined && group.comments !== null && group.comments.trim() !== '')
        ? group.comments.trim()
        : (catalogTest?.comments?.trim() || `Clinical correlation is recommended for ${group.testName}. Results to be evaluated in clinical context.`);
      const showComments = group.showComments !== false;

      return { 
        ...group, 
        parameters: autoResult.updatedParameters,
        comments: testComments,
        showComments: showComments,
      };
    });

    setReport({ ...activeReportForEditing, tests: mergedTests });
  }, [activeReportForEditing, catalogTests]);

  if (!report) {
    return (
      <div className="p-8 text-center text-slate-500">
        <p>No active report in editor. Please select or register a patient.</p>
        <button
          onClick={() => setActiveTab('dashboard')}
          className="mt-3 px-4 py-2 bg-teal-600 text-white rounded-lg text-xs font-semibold"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  // Handle single parameter change with continuous real-time live auto-calculation and manual override support
  const handleParameterChange = (
    testIndex: number,
    paramIndex: number,
    val: string
  ) => {
    const updatedTests = [...report.tests];
    const targetGroup = { ...updatedTests[testIndex] };
    const targetParams = [...targetGroup.parameters];
    const param = { ...targetParams[paramIndex] };

    // Check if this parameter is auto-calculable
    const formulaDesc = getParamFormulaDescription(param.paramName);
    const isAutoCalculable = Boolean(formulaDesc || param.calculationType || param.isCalculated);

    // Evaluate range dynamically against patient's gender
    const evaluation = evaluateResult(
      val,
      param.maleRange,
      param.femaleRange,
      report.patientGender,
      param.resultType
    );

    param.result = val;
    param.status = evaluation.status;
    param.flag = evaluation.flag;
    param.referenceRange = evaluation.referenceRangeText;

    // When an auto-calculated parameter is directly edited by the user, mark it as manual override!
    if (isAutoCalculable) {
      param.calculationMode = 'MANUAL';
      param.isOverridden = true;
    }

    targetParams[paramIndex] = param;

    // 1. Run immediate local calculation with forceOverride: false to protect manually edited parameters
    const autoResult = calculateProfileParameters(
      targetParams,
      report.patientGender,
      false
    );

    targetGroup.parameters = autoResult.updatedParameters;
    updatedTests[testIndex] = targetGroup;

    setReport({ ...report, tests: updatedTests });

    // 2. Call backend auto-calculation service with forceOverride: false
    callBackendCalculate(targetParams, report.patientGender, false).then((backendRes) => {
      if (backendRes && backendRes.success && backendRes.hasChanges) {
        setReport((prev) => {
          if (!prev) return null;
          const fresh = [...prev.tests];
          if (fresh[testIndex]) {
            fresh[testIndex] = {
              ...fresh[testIndex],
              parameters: backendRes.updatedParameters,
            };
            return { ...prev, tests: fresh };
          }
          return prev;
        });
      }
    });
  };

  // Reset a manually overridden parameter back to formula calculation mode
  const handleResetParamToAuto = (testIndex: number, paramIndex: number) => {
    const updatedTests = [...report.tests];
    const targetGroup = { ...updatedTests[testIndex] };
    const targetParams = [...targetGroup.parameters];
    const param = { ...targetParams[paramIndex] };

    param.calculationMode = 'AUTO';
    param.isOverridden = false;
    param.result = ''; // Clear to allow formula re-calculation
    targetParams[paramIndex] = param;

    // Force override recalculation for this reset
    const autoResult = calculateProfileParameters(
      targetParams,
      report.patientGender,
      true
    );

    targetGroup.parameters = autoResult.updatedParameters;
    updatedTests[testIndex] = targetGroup;

    setReport({ ...report, tests: updatedTests });
    callBackendCalculate(autoResult.updatedParameters, report.patientGender, false);
  };



  // Keyboard navigation: Enter key jumps to next parameter
  const handleKeyDown = (e: React.KeyboardEvent, flatIndex: number) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const nextKey = `param-input-${flatIndex + 1}`;
      if (inputRefs.current[nextKey]) {
        inputRefs.current[nextKey]?.focus();
      }
    }
  };

  // Patient detail edit handlers
  const handleGenderChange = (newGender: Gender) => {
    const updatedTests = report.tests.map((group) => {
      const updatedParams = group.parameters.map((param) => {
        const evaluation = evaluateResult(
          param.result,
          param.maleRange,
          param.femaleRange,
          newGender,
          param.resultType
        );
        return {
          ...param,
          referenceRange: evaluation.referenceRangeText,
          status: evaluation.status,
          flag: evaluation.flag,
        };
      });
      return { ...group, parameters: updatedParams };
    });

    const updated = {
      ...report,
      patientGender: newGender,
      tests: updatedTests,
    };
    setReport(updated);
    if (report.patientId) {
      updatePatient(report.patientId, { gender: newGender });
    }
  };

  const handlePatientFieldUpdate = (field: string, val: any) => {
    const updated = { ...report, [field]: val };
    setReport(updated);
    if (report.patientId) {
      const patientFieldMap: { [key: string]: string } = {
        patientName: 'name',
        patientTitle: 'title',
        patientAge: 'age',
        patientAgeUnit: 'ageUnit',
        patientMobile: 'mobile',
        refDoctorName: 'refDoctorName',
        refDoctorId: 'refDoctorId',
        centre: 'centre'
      };
      const pKey = patientFieldMap[field];
      if (pKey) {
        updatePatient(report.patientId, { [pKey]: val });
      }
    }
  };

  // Billing updates
  const handleDiscountChange = (discStr: string) => {
    const discount = Math.max(0, parseFloat(discStr) || 0);
    const due = Math.max(0, report.totalAmount - discount - report.paidAmount);
    setReport({
      ...report,
      discount,
      dueAmount: due,
    });
  };

  const handlePaidChange = (paidStr: string) => {
    const paid = Math.max(0, parseFloat(paidStr) || 0);
    const due = Math.max(0, report.totalAmount - report.discount - paid);
    setReport({
      ...report,
      paidAmount: paid,
      dueAmount: due,
    });
  };

  // Unified Save & Preview Handler - ONLY filled parameters are in created report, unfilled ignored!
  const handleSave = (andPreview: boolean = false) => {
    if (!report) return;

    setDlcValidationError(null);

    // Validate DLC total for all added tests
    for (const group of report.tests) {
      const dlcInfo = calculateDlcBalanceInfo(group.parameters);
      if (dlcInfo && dlcInfo.hasAnyEntered && !dlcInfo.isValid) {
        setDlcValidationError(
          dlcInfo.validationMessage || 'Invalid DLC total! Differential Leukocyte Count (Neutrophils + Lymphocytes + Eosinophils + Monocytes) exceeds 100%. DLC total must equal 100%.'
        );
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
    }

    // Filter only filled parameters from added tests - ignore unfilled!
    const cleanReport = filterFilledReport(report);
    const finalReport: PathologyReport = {
      ...cleanReport,
      status: cleanReport.status === 'Draft' ? ('Completed' as ReportStatus) : cleanReport.status,
    };
    
    // Save report to state and storage
    saveReport(finalReport);
    setActiveReportForEditing(finalReport);

    if (andPreview) {
      setActiveReportForPreview(finalReport);
      setSaveSuccessMsg('Report saved! Opening authentic A4 preview...');
      setTimeout(() => setSaveSuccessMsg(null), 3500);
    } else {
      setSaveSuccessMsg(`Report ${finalReport.reportNo} saved successfully!`);
    }
  };

  // Reorder tests within the report
  const handleMoveTestUp = (index: number) => {
    if (index <= 0) return;
    const updatedTests = [...report.tests];
    const temp = updatedTests[index - 1];
    updatedTests[index - 1] = updatedTests[index];
    updatedTests[index] = temp;
    const updatedReport = { ...report, tests: updatedTests };
    setReport(updatedReport);
    saveReport(updatedReport);
  };

  const handleMoveTestDown = (index: number) => {
    if (index >= report.tests.length - 1) return;
    const updatedTests = [...report.tests];
    const temp = updatedTests[index + 1];
    updatedTests[index + 1] = updatedTests[index];
    updatedTests[index] = temp;
    const updatedReport = { ...report, tests: updatedTests };
    setReport(updatedReport);
    saveReport(updatedReport);
  };

  // Drag and drop reordering for tests list
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === targetIndex || !report?.tests) return;
    const updatedTests = [...report.tests];
    const [draggedItem] = updatedTests.splice(draggedIndex, 1);
    updatedTests.splice(targetIndex, 0, draggedItem);
    const updatedReport = { ...report, tests: updatedTests };
    setReport(updatedReport);
    saveReport(updatedReport);
    setDraggedIndex(null);
  };

  let globalParamCounter = 0;

  return (
    <div className="space-y-4 pb-20 md:pb-8 w-full">
      {/* Top Action Ribbon */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setActiveTab('reports')}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors"
            title="Back to Reports"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <span>{t('resultEntry')}</span>
              <span className="text-xs font-mono font-normal px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200">
                {report.reportNo}
              </span>
            </h2>
            <p className="text-[11px] text-slate-500">
              Enter findings. Normal ranges and High/Low arrows evaluate live based on age and gender.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Status selector */}
          <select
            value={report.status || 'Draft'}
            onChange={(e) => setReport({ ...report, status: e.target.value as ReportStatus })}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-600"
          >
            <option value="Draft">{t('draft')}</option>
            <option value="Pending">{t('pending')}</option>
            <option value="Completed">{t('completed')}</option>
            <option value="Verified">{t('verified')}</option>
          </select>

          {/* Save Button */}
          <button
            onClick={() => handleSave(false)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 border border-teal-600 text-teal-800 hover:bg-teal-50 rounded-lg text-xs font-bold transition-all active:scale-95"
            title="Save report results"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{t('save')}</span>
          </button>

          {/* Preview & Print Button */}
          <button
            onClick={() => handleSave(true)}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-[#00695C] hover:bg-[#004D40] text-white rounded-lg text-xs font-bold shadow-xs transition-all active:scale-95"
            title="Save results and preview report (Ctrl+P)"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('previewReport')}</span>
          </button>
        </div>
      </div>

      {/* Prominent Success Notification Banner when Saved */}
      {saveSuccessMsg && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-950 p-3.5 rounded-xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-150">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <div className="font-bold text-xs">{saveSuccessMsg}</div>
              <div className="text-[11px] text-emerald-800">
                All test parameters and billing records are stored in the database.
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => handleSave(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#00695C] hover:bg-[#004D40] text-white rounded-lg text-xs font-bold shadow-2xs transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Preview Report</span>
            </button>
            <button
              onClick={() => setActiveTab('reports')}
              className="px-3 py-1.5 bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 rounded-lg text-xs font-semibold transition-colors"
            >
              Go to Reports
            </button>
            <button
              onClick={() => setSaveSuccessMsg(null)}
              className="p-1 text-emerald-700 hover:text-emerald-950 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Prominent DLC Validation Error Banner */}
      {dlcValidationError && (
        <div className="bg-rose-50 border-2 border-rose-400 text-rose-950 p-3.5 rounded-xl shadow-xs flex items-center justify-between gap-3 animate-in fade-in duration-150">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
            <div>
              <div className="font-bold text-xs text-rose-900">DLC Validation Warning</div>
              <div className="text-xs font-semibold text-rose-800">
                {dlcValidationError}
              </div>
            </div>
          </div>
          <button
            onClick={() => setDlcValidationError(null)}
            className="p-1 text-rose-700 hover:text-rose-950 rounded hover:bg-rose-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Patient Information Strip with "Edit Patient Details" functionality */}
      <div className="bg-white border border-slate-200 text-slate-900 rounded-xl shadow-xs overflow-hidden">
        {/* Patient Summary Header */}
        <div className="p-4 bg-teal-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-teal-200/80">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs w-full">
            <div>
              <span className="text-[10px] text-teal-700 font-semibold block uppercase">Patient Name</span>
              <span className="font-bold text-sm text-slate-900 uppercase tracking-wide">
                {report.patientTitle ? `${report.patientTitle.toUpperCase()} ` : ''}{(report.patientName || '').toUpperCase()}
              </span>
              <div className="text-[11px] text-slate-600 font-mono">
                Reg: {report.patientRegNo}
              </div>
            </div>

            <div>
              <span className="text-[10px] text-teal-700 font-semibold block uppercase">Age / Gender</span>
              <span className="font-semibold text-slate-900">
                {report.patientAge} {report.patientAgeUnit} / {report.patientGender}
              </span>
              <div className="text-[11px] text-slate-600">
                Phone: {report.patientMobile || 'N/A'}
              </div>
            </div>

            <div>
              <span className="text-[10px] text-teal-700 font-semibold block uppercase">Ref. By Doctor</span>
              <span className="font-semibold text-slate-900 truncate block">
                {report.refDoctorName}
              </span>
              <div className="text-[11px] text-slate-600 truncate">
                {report.centre}
              </div>
            </div>

            <div>
              <span className="text-[10px] text-teal-700 font-semibold block uppercase">Sample Date / Bill</span>
              <span className="font-medium text-slate-900 truncate block">
                {report.sampleDate}
              </span>
              <div className="text-[11px] text-teal-800 font-mono">
                Bill: {report.billNo}
              </div>
            </div>
          </div>

          <div className="shrink-0 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleOpenReselectTests}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-teal-50 text-teal-800 border border-teal-300 text-xs font-bold transition-all shadow-xs"
              title="Reselect Tests (Add or remove tests for this patient)"
            >
              <FlaskConical className="w-3.5 h-3.5 text-teal-700" />
              <span>Reselect Tests</span>
            </button>

            <button
              type="button"
              onClick={() => setIsEditingPatient(!isEditingPatient)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-xs ${
                isEditingPatient
                  ? 'bg-amber-400 text-amber-950 border border-amber-300'
                  : 'bg-[#00695C] hover:bg-[#004D40] text-white border border-teal-700'
              }`}
              title="Edit Patient Details"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{isEditingPatient ? 'Done Editing' : 'Edit Patient Details'}</span>
            </button>
          </div>
        </div>

        {/* Editable Patient Form Fields (Expanded when Edit clicked) */}
        {isEditingPatient && (
          <div className="bg-teal-900/90 p-4 border-t border-teal-700/60 text-xs text-teal-100 animate-in fade-in duration-100 space-y-3">
            <div className="flex items-center justify-between pb-1 border-b border-teal-700/50">
              <span className="font-bold text-amber-300 flex items-center gap-1.5">
                <Edit3 className="w-3.5 h-3.5" />
                Edit Patient Info (Changes instantly update this report & patient record)
              </span>
              <button
                type="button"
                onClick={() => setIsEditingPatient(false)}
                className="text-[11px] font-semibold text-teal-200 hover:text-white"
              >
                Done
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
              <div>
                <label className="block text-[10px] font-semibold text-teal-200 mb-1">Title</label>
                <select
                  value={report.patientTitle || 'Mr.'}
                  onChange={(e) => handlePatientFieldUpdate('patientTitle', e.target.value as PatientTitle)}
                  className="w-full p-1.5 bg-teal-950 border border-teal-600 rounded text-white font-semibold text-xs focus:outline-none focus:ring-1 focus:ring-amber-400"
                >
                  <option value="Mr.">Mr.</option>
                  <option value="Mrs.">Mrs.</option>
                  <option value="Miss">Miss</option>
                  <option value="Master">Master</option>
                  <option value="Baby">Baby</option>
                  <option value="Smt.">Smt.</option>
                  <option value="Shri">Shri</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] font-semibold text-teal-200 mb-1">Patient Name</label>
                <input
                  type="text"
                  value={report.patientName || ''}
                  onChange={(e) => handlePatientFieldUpdate('patientName', e.target.value.toUpperCase())}
                  className="w-full p-1.5 bg-teal-950 border border-teal-600 rounded text-white font-bold uppercase text-xs focus:outline-none focus:ring-1 focus:ring-amber-400"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-teal-200 mb-1">Age</label>
                <input
                  type="number"
                  value={report.patientAge ?? ''}
                  autoComplete="off"
                  data-lpignore="true"
                  onChange={(e) => handlePatientFieldUpdate('patientAge', parseInt(e.target.value) || 0)}
                  className="w-full p-1.5 bg-teal-950 border border-teal-600 rounded text-white font-semibold text-xs focus:outline-none focus:ring-1 focus:ring-amber-400"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-teal-200 mb-1">Age Unit</label>
                <select
                  value={report.patientAgeUnit || 'Years'}
                  onChange={(e) => handlePatientFieldUpdate('patientAgeUnit', e.target.value as AgeUnit)}
                  className="w-full p-1.5 bg-teal-950 border border-teal-600 rounded text-white font-semibold text-xs focus:outline-none focus:ring-1 focus:ring-amber-400"
                >
                  <option value="Years">Years</option>
                  <option value="Months">Months</option>
                  <option value="Days">Days</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-teal-200 mb-1">
                  Gender <span className="text-amber-300 font-normal">(updates normal ranges)</span>
                </label>
                <select
                  value={report.patientGender || 'Male'}
                  onChange={(e) => handleGenderChange(e.target.value as Gender)}
                  className="w-full p-1.5 bg-teal-950 border border-amber-400 rounded text-white font-bold text-xs focus:outline-none focus:ring-1 focus:ring-amber-400"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-teal-200 mb-1">Mobile Phone</label>
                <input
                  type="text"
                  value={report.patientMobile || ''}
                  onChange={(e) => handlePatientFieldUpdate('patientMobile', e.target.value)}
                  className="w-full p-1.5 bg-teal-950 border border-teal-600 rounded text-white font-mono text-xs focus:outline-none focus:ring-1 focus:ring-amber-400"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] font-semibold text-teal-200 mb-1">Ref. By Doctor</label>
                <select
                  value={report.refDoctorName || ''}
                  onChange={(e) => {
                    const doc = doctors.find(d => d.name === e.target.value);
                    const updated = {
                      ...report,
                      refDoctorName: e.target.value,
                      refDoctorId: doc ? doc.id : report.refDoctorId
                    };
                    setReport(updated);
                    if (report.patientId) {
                      updatePatient(report.patientId, {
                        refDoctorName: e.target.value,
                        refDoctorId: doc ? doc.id : report.refDoctorId
                      });
                    }
                  }}
                  className="w-full p-1.5 bg-teal-950 border border-teal-600 rounded text-white font-semibold text-xs focus:outline-none focus:ring-1 focus:ring-amber-400"
                >
                  {doctors.filter(d => d.active).map((doc) => (
                    <option key={doc.id} value={doc.name}>{doc.name} ({doc.qualification})</option>
                  ))}
                  <option value="Self / Direct Walk-in">Self / Direct Walk-in</option>
                </select>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[10px] font-semibold text-teal-200 mb-1">Centre / Branch Location</label>
                <input
                  type="text"
                  value={report.centre || ''}
                  onChange={(e) => handlePatientFieldUpdate('centre', e.target.value)}
                  className="w-full p-1.5 bg-teal-950 border border-teal-600 rounded text-white text-xs focus:outline-none focus:ring-1 focus:ring-amber-400"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-teal-700/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-[11px] text-teal-200">
                Current Booked Tests: <strong className="text-white font-mono">{report.tests.length} tests/profiles</strong> (Total: {settings.currencySymbol}{report.totalAmount})
              </div>
              <button
                type="button"
                onClick={handleOpenReselectTests}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-amber-950 font-bold text-xs shadow-xs transition-colors self-start sm:self-auto"
              >
                <FlaskConical className="w-3.5 h-3.5" />
                <span>Reselect Tests (Add / Delete / Reorder)</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Workspace: Left Side Added Tests (~60mm width, height tests-wise) + Right Side Parameter Tables & Settlement */}
      <div className="flex flex-col lg:flex-row items-start gap-4">
        
        {/* LEFT SIDE: Tests List View: checkbox | Test Name | drag arrow (up-down) */}
        <div 
          className="w-full lg:w-[250px] lg:min-w-[250px] lg:max-w-[250px] shrink-0 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden h-fit lg:sticky lg:top-4"
        >
          {/* Header */}
          <div className="bg-teal-50/80 text-slate-900 px-3 py-2.5 flex items-center justify-between border-b border-teal-200/80">
            <div className="flex items-center gap-1.5 min-w-0">
              <FlaskConical className="w-4 h-4 text-teal-700 shrink-0" />
              <span className="font-bold text-xs uppercase tracking-wide truncate">
                Tests List
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[10px] bg-white border border-teal-200 px-1.5 py-0.5 rounded font-mono font-bold text-teal-800">
                {visibleTestIds.length}/{report.tests.length}
              </span>
              <button
                type="button"
                onClick={toggleAllTests}
                className="text-[10px] text-teal-700 hover:text-teal-900 underline font-semibold ml-1"
                title={visibleTestIds.length === report.tests.length ? "Minimize to 1 test" : "Show all tests"}
              >
                {visibleTestIds.length === report.tests.length ? "Min" : "All"}
              </button>
            </div>
          </div>

          {/* Quick Add / Reselect Tests Bar */}
          <div className="p-1.5 bg-teal-50/70 border-b border-teal-100">
            <button
              type="button"
              onClick={handleOpenReselectTests}
              className="w-full flex items-center justify-center gap-1.5 py-1 px-2 bg-[#00695C] hover:bg-[#004D40] text-white rounded-md text-[11px] font-bold shadow-2xs transition-colors"
              title="Add or remove tests for this patient"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add / Reselect Tests</span>
            </button>
          </div>

          {/* List View: Checkbox | Test Name | Drag Arrow (Up-Down) | Delete */}
          <div className="divide-y divide-slate-100 p-1">
            {report.tests.map((testGroup, tIdx) => {
              const isChecked = visibleTestIds.includes(testGroup.testId);
              const activeParams = testGroup.parameters.filter((p) => (p as any).active !== false);
              const filledParams = activeParams.filter((p) => p.result && p.result.trim() !== '');
              const isComplete = activeParams.length > 0 && filledParams.length === activeParams.length;

              return (
                <div
                  key={testGroup.testId}
                  draggable
                  onDragStart={(e) => handleDragStart(e, tIdx)}
                  onDragOver={(e) => handleDragOver(e, tIdx)}
                  onDrop={(e) => handleDrop(e, tIdx)}
                  className={`flex items-center gap-1.5 px-2 py-2 hover:bg-slate-50 transition-colors select-none ${
                    draggedIndex === tIdx ? 'opacity-40 bg-teal-50' : ''
                  } ${
                    isChecked 
                      ? 'text-slate-900' 
                      : 'text-slate-400 opacity-60 bg-slate-50/50'
                  }`}
                >
                  {/* 1. Checkbox */}
                  <input
                    type="checkbox"
                    id={`chk-${testGroup.testId}`}
                    checked={isChecked}
                    onChange={() => toggleTestVisibility(testGroup.testId)}
                    className="w-4 h-4 rounded text-teal-700 focus:ring-0 cursor-pointer accent-teal-600 shrink-0"
                    title={isChecked ? 'Hide test from editor' : 'Show test in editor'}
                  />

                  {/* 2. Test Name */}
                  <div
                    onClick={() => scrollToTest(testGroup.testId)}
                    className="flex-1 min-w-0 cursor-pointer"
                    title={`${testGroup.testName} (Click to scroll)`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span 
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isComplete ? 'bg-emerald-500' : filledParams.length > 0 ? 'bg-amber-500' : 'bg-slate-300'
                        }`} 
                        title={isComplete ? 'Completed' : `${filledParams.length}/${activeParams.length} entered`}
                      />
                      <span className="text-xs font-semibold text-slate-800 truncate leading-snug block">
                        {testGroup.testName}
                      </span>
                    </div>
                  </div>

                  {/* 3. Reorder & Delete Actions */}
                  <div className="flex items-center gap-0.5 shrink-0 text-slate-400">
                    <button
                      type="button"
                      disabled={tIdx === 0}
                      onClick={() => handleMoveTestUp(tIdx)}
                      className="p-0.5 rounded hover:bg-teal-50 hover:text-teal-800 disabled:opacity-20 disabled:hover:bg-transparent transition-colors"
                      title="Move Test Up (↑)"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={tIdx === report.tests.length - 1}
                      onClick={() => handleMoveTestDown(tIdx)}
                      className="p-0.5 rounded hover:bg-teal-50 hover:text-teal-800 disabled:opacity-20 disabled:hover:bg-transparent transition-colors"
                      title="Move Test Down (↓)"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setTestToDeleteId(testGroup.testId)}
                      className="p-0.5 rounded hover:bg-rose-50 hover:text-rose-600 text-slate-400 transition-colors ml-0.5"
                      title={`Remove "${testGroup.testName}" from report`}
                    >
                      <Trash2 className="w-3 h-3 text-rose-500" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT SIDE: Main Test Parameters Entry Tables, Notes, and Settlement */}
        <div className="flex-1 min-w-0 space-y-4 w-full">
          {report.tests.filter((t) => visibleTestIds.includes(t.testId)).length === 0 ? (
            <div className="bg-white rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
              <FlaskConical className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-700">No tests selected in the left list.</p>
              <p className="text-[11px] text-slate-400 mt-1">Check one or more tests in the left panel to display parameter findings entry.</p>
              <button
                type="button"
                onClick={() => setVisibleTestIds(report.tests.map(t => t.testId))}
                className="mt-3 px-3.5 py-1.5 bg-[#00695C] text-white rounded-lg text-xs font-semibold"
              >
                Show All Tests
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {report.tests
                .filter((t) => visibleTestIds.includes(t.testId))
                .map((testGroup) => {
                  const tIdx = report.tests.findIndex((tg) => tg.testId === testGroup.testId);

                  return (
                    <div 
                      key={testGroup.testId} 
                      id={`test-section-${testGroup.testId}`}
                      className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden scroll-mt-6"
                    >
                      {/* Test Group Header */}
                      <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="w-5 h-5 rounded-full bg-teal-100 text-teal-850 text-[10px] font-bold flex items-center justify-center border border-teal-200">
                            {tIdx + 1}
                          </span>
                          <span className="text-xs font-bold text-slate-800 tracking-wide">
                            {testGroup.testName.toUpperCase()}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 font-semibold">
                            {testGroup.category}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          {/* Reorder Up/Down buttons */}
                          <div className="flex items-center bg-white rounded-lg border border-slate-200 p-0.5 shadow-2xs">
                            <button
                              type="button"
                              disabled={tIdx === 0}
                              onClick={() => handleMoveTestUp(tIdx)}
                              className="p-1 rounded text-slate-500 hover:text-teal-800 hover:bg-slate-100 disabled:opacity-25 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors"
                              title="Move Test Up in Report (↑)"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={tIdx === report.tests.length - 1}
                              onClick={() => handleMoveTestDown(tIdx)}
                              className="p-1 rounded text-slate-500 hover:text-teal-800 hover:bg-slate-100 disabled:opacity-25 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors"
                              title="Move Test Down in Report (↓)"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className="text-xs font-mono font-semibold text-slate-600">
                            {settings.currencySymbol}{testGroup.price}
                          </span>
                          <button
                            type="button"
                            onClick={() => setTestToDeleteId(testGroup.testId)}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors ml-1 border border-slate-200"
                            title={`Remove "${testGroup.testName}" from report`}
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                          </button>
                        </div>
                      </div>

                      {/* Parameters Table */}
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-slate-200 text-slate-500 font-semibold bg-white">
                              <th className="py-2 px-3 w-2/5">{t('parameter')}</th>
                              <th className="py-2 px-3 w-1/4">{t('result')}</th>
                              <th className="py-2 px-3 w-1/12">{t('unit')}</th>
                              <th className="py-2 px-3 w-1/4">{t('referenceRange')} ({report.patientGender})</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {(() => {
                              return testGroup.parameters.map((param, pIdx) => {
                                const isHeading = param.resultType === 'Heading' || 
                                  param.paramName.trim().toLowerCase().includes('differential leukocyte count') ||
                                  param.paramName.trim().toLowerCase() === 'rbc indices';
                                if (isHeading) {
                                  return (
                                    <tr key={`heading-${testGroup.testId}-${param.paramId || pIdx}-${pIdx}`} className="bg-[#E0F2F1] border-y-2 border-[#00695C]">
                                      <td colSpan={4} className="py-2.5 px-3">
                                        <div className="flex items-center gap-2">
                                          <span className="w-2.5 h-2.5 rounded-full bg-[#00695C]" />
                                          <span className="font-extrabold text-[#004D40] text-xs uppercase tracking-wider">
                                            {param.paramName}
                                          </span>
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                }

                                const currentIndex = globalParamCounter++;
                                const inputKey = `param-input-${currentIndex}`;

                                const formulaDesc = getParamFormulaDescription(param.paramName) || param.calculationFormula;
                                const isAutoCalculable = Boolean(formulaDesc || param.calculationType || param.isCalculated);
                                const isManualOverride = isAutoCalculable && (param.calculationMode === 'MANUAL' || param.isOverridden);

                                return (
                                  <tr key={`param-${testGroup.testId}-${param.paramId || pIdx}-${pIdx}`} className="hover:bg-slate-50/70 transition-colors">
                                      <td className="py-2 px-3">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                          <span className="font-semibold text-slate-800">{param.paramName}</span>
                                          {isAutoCalculable && (
                                            <div className="flex items-center gap-1 ml-0.5">
                                              {isManualOverride ? (
                                                <span 
                                                  className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300"
                                                  title={`Manual value entered. Originally computed from: ${formulaDesc || 'formula'}. Click 🔄 to reset to auto.`}
                                                >
                                                  <Edit3 className="w-2.5 h-2.5 text-amber-700" />
                                                  <span>Manual</span>
                                                </span>
                                              ) : (
                                                <span 
                                                  className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200"
                                                  title={`Auto-calculated: ${formulaDesc || 'formula'}. Editable anytime.`}
                                                >
                                                  <Cpu className="w-2.5 h-2.5 text-teal-600" />
                                                  <span>fx Auto</span>
                                                </span>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      </td>

                                      {/* Result Input Field with Arrow Symbol on the Right Side */}
                                      <td className="py-1.5 px-3">
                                        <div className="flex items-center gap-1.5">
                                          <div className="relative flex-1 min-w-0">
                                            {param.resultType === 'Dropdown' ? (
                                              <select
                                                ref={(el) => { inputRefs.current[inputKey] = el; }}
                                                value={param.result ?? ''}
                                                onChange={(e) => handleParameterChange(tIdx, pIdx, e.target.value)}
                                                onKeyDown={(e) => handleKeyDown(e, currentIndex)}
                                                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded font-mono text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                                              >
                                                <option value="">-- Select --</option>
                                                {(() => {
                                                  const opts = param.resultOptions && param.resultOptions.length > 0
                                                    ? param.resultOptions
                                                    : ['Normal', 'Abnormal'];
                                                  // If current result isn't in options and isn't empty, include it
                                                  const allOpts = param.result && !opts.includes(param.result)
                                                    ? [param.result, ...opts]
                                                    : opts;
                                                  return allOpts.map((opt) => (
                                                    <option key={opt} value={opt}>{opt}</option>
                                                  ));
                                                })()}
                                              </select>
                                            ) : param.resultType === 'Positive/Negative' ? (
                                              <select
                                                ref={(el) => { inputRefs.current[inputKey] = el; }}
                                                value={param.result ?? ''}
                                                onChange={(e) => handleParameterChange(tIdx, pIdx, e.target.value)}
                                                onKeyDown={(e) => handleKeyDown(e, currentIndex)}
                                                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded font-semibold text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                                              >
                                                <option value="">-- Select --</option>
                                                <option value="Negative">Negative (Non-Reactive)</option>
                                                <option value="Positive">Positive (Reactive)</option>
                                              </select>
                                            ) : (
                                              <div className="relative flex items-center">
                                                <input
                                                  type="text"
                                                  ref={(el) => { inputRefs.current[inputKey] = el; }}
                                                  value={param.result ?? ''}
                                                  placeholder={isAutoCalculable ? `Auto (${formulaDesc || 'formula'})` : "Enter value"}
                                                  onChange={(e) => handleParameterChange(tIdx, pIdx, e.target.value)}
                                                  onKeyDown={(e) => handleKeyDown(e, currentIndex)}
                                                  className={`w-full px-2.5 py-1.5 ${isAutoCalculable ? 'pr-7' : ''} border rounded font-mono text-xs font-semibold transition-all focus:outline-none focus:ring-1 ${
                                                    isManualOverride
                                                      ? 'border-amber-400 bg-amber-50/50 text-slate-900 focus:bg-white focus:ring-amber-500'
                                                      : param.status === 'High'
                                                      ? 'bg-rose-50 border-rose-400 text-rose-900 focus:ring-rose-500 font-bold'
                                                      : param.status === 'Low'
                                                      ? 'bg-amber-50 border-amber-400 text-amber-900 focus:ring-amber-500 font-bold'
                                                      : isAutoCalculable
                                                      ? 'bg-teal-50/40 border-teal-300 text-teal-950 focus:bg-white focus:ring-teal-600'
                                                      : 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:ring-teal-600'
                                                  }`}
                                                />

                                                {/* If overridden manual value, show 1-click Reset to Auto button inside the input */}
                                                {isManualOverride && (
                                                  <button
                                                    type="button"
                                                    onClick={() => handleResetParamToAuto(tIdx, pIdx)}
                                                    className="absolute right-1.5 p-1 rounded hover:bg-amber-200/80 text-amber-800 transition-colors"
                                                    title={`Reset to Auto-Calculation: ${formulaDesc || 'formula'}`}
                                                  >
                                                    <RotateCcw className="w-3 h-3 text-amber-800" />
                                                  </button>
                                                )}
                                                {/* If auto calculated and not overridden, show subtle fx indicator */}
                                                {isAutoCalculable && !isManualOverride && (
                                                  <span 
                                                    className="absolute right-2 text-[10px] font-bold font-mono text-teal-600/80 pointer-events-none select-none"
                                                    title={`Auto calculated via: ${formulaDesc}`}
                                                  >
                                                    fx
                                                  </span>
                                                )}
                                              </div>
                                            )}
                                          </div>

                                          {/* Arrow symbols on the right side of the result entry */}
                                          <div className="w-6 shrink-0 flex items-center justify-center">
                                            {param.status === 'High' ? (
                                              <span 
                                                className="w-6 h-6 rounded flex items-center justify-center font-black text-sm bg-rose-100 text-rose-700 border border-rose-300 shadow-2xs animate-in zoom-in-75 duration-100"
                                                title="High / Above Reference Range (↑)"
                                              >
                                                ↑
                                              </span>
                                            ) : param.status === 'Low' ? (
                                              <span 
                                                className="w-6 h-6 rounded flex items-center justify-center font-black text-sm bg-amber-100 text-amber-700 border border-amber-300 shadow-2xs animate-in zoom-in-75 duration-100"
                                                title="Low / Below Reference Range (↓)"
                                              >
                                                ↓
                                              </span>
                                            ) : null}
                                          </div>
                                        </div>
                                      </td>

                                      <td className="py-2 px-3 font-mono text-slate-600">
                                        {param.unit || '-'}
                                      </td>

                                      <td className="py-2 px-3 font-mono text-slate-600">
                                        {param.referenceRange || '-'}
                                      </td>
                                    </tr>
                                );
                              });
                            })()}
                          </tbody>
                        </table>
                      </div>

                      {/* Test-specific Comments / Clinical Interpretation */}
                      <div className="p-3 bg-slate-50/80 border-t border-slate-200">
                        <div className="flex items-center justify-between mb-1.5 flex-wrap gap-2">
                          <label className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                            <MessageSquare className="w-3.5 h-3.5 text-teal-700" />
                            <span>Clinical Interpretation & Comments ({testGroup.testName})</span>
                          </label>
                          <label className="flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={testGroup.showComments !== false && Boolean(testGroup.comments?.trim())}
                              onChange={(e) => handleToggleTestShowComment(testGroup.testId, e.target.checked)}
                              className="w-3.5 h-3.5 rounded text-teal-700 accent-teal-600 cursor-pointer"
                            />
                            <span className="font-medium text-slate-700">Include comment in report sheet</span>
                          </label>
                        </div>
                        <textarea
                          rows={2}
                          value={testGroup.comments || ''}
                          onChange={(e) => handleUpdateTestComment(testGroup.testId, e.target.value)}
                          placeholder={`Enter clinical advice, microscopic impression, or comment for ${testGroup.testName}...`}
                          className="w-full p-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          )}

          {/* Clinical Notes & Interpretation */}
          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs space-y-2">
            <label className="block text-xs font-bold text-slate-800">
              Clinical Interpretation & Pathologist Notes
            </label>
            <textarea
              rows={3}
              value={report.clinicalNotes || ''}
              onChange={(e) => setReport({ ...report, clinicalNotes: e.target.value })}
              placeholder="Enter microcytic red cell impressions, suggested repeat intervals, or clinical comments..."
              className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
            />
          </div>
        </div>
      </div>

      {/* Floating Bottom Action Bar for Easy Mobile & Desktop Access */}
      <div className="fixed bottom-0 left-0 right-0 md:static bg-white/95 backdrop-blur-xs p-3 border-t border-slate-200 md:border-0 md:bg-transparent flex items-center justify-between gap-3 z-30">
        <button
          onClick={() => setActiveTab('reports')}
          className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100 font-semibold text-xs"
        >
          Back to Reports
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={() => handleSave(false)}
            className="px-4 py-2 border border-teal-600 text-teal-800 hover:bg-teal-50 rounded-lg font-bold text-xs shadow-2xs transition-all active:scale-95"
          >
            {t('saveReport')}
          </button>
          <button
            onClick={() => handleSave(true)}
            className="flex items-center gap-1.5 px-5 py-2 bg-[#00695C] hover:bg-[#004D40] text-white rounded-lg font-bold text-xs shadow-md transition-all active:scale-95"
          >
            <Printer className="w-4 h-4" />
            <span>{t('previewReport')}</span>
          </button>
        </div>
      </div>
      {/* Delete Test Confirmation Modal */}
      {testToDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-2xs animate-in fade-in duration-100">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl border border-slate-200 p-5 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-bold text-slate-900">
                  Remove Test from Report?
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Are you sure you want to remove <strong className="text-slate-900 font-semibold">{report.tests.find(t => t.testId === testToDeleteId)?.testName}</strong> from this report?
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Other tests and entered results will be kept intact.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setTestToDeleteId(null)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteTest}
                className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition-colors"
              >
                Remove Test
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
