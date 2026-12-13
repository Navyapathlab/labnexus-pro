/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useLab } from '../../context/LabContext';
import { 
  X, 
  Search, 
  FlaskConical, 
  Check, 
  ArrowRight, 
  AlertCircle,
  IndianRupee,
  Layers,
  Sparkles,
  Calculator,
  Edit3,
  CreditCard,
  User,
  Phone,
  Stethoscope,
  Save,
  ChevronDown,
  Trash2,
  Plus,
  CheckCircle2,
  ArrowUp,
  ArrowDown
} from 'lucide-react';
import { LabTest, Patient, PaymentMode, PatientTitle, Gender, AgeUnit, ReportTestGroup, ReportParameterResult, PathologyReport } from '../../types';
import { APP_THEMES, AppThemeId } from '../../types/theme';
import { getParamFormulaDescription } from '../../utils/autoCalculator';
import { evaluateResult } from '../../utils/rangeEvaluator';
import {
  addTestToSelection,
  filterAndSortTestSelectionCatalog,
  getPopularUnselectedTests,
} from '../../utils/testSelection';

export const TestSelectionModal: React.FC = () => {
  const { 
    isTestSelectionOpen, 
    setIsTestSelectionOpen, 
    selectedPatientForTest, 
    setSelectedPatientForTest,
    updatePatient,
    doctors,
    tests, 
    reports,
    saveReport,
    createDraftReport, 
    setActiveReportForEditing,
    setActiveTab,
    settings,
    loadStandardTests,
    canCreateReport,
    setIsActivationModalOpen,
    t 
  } = useLab();

  const currentThemeId = (settings.theme || 'emerald-teal') as AppThemeId;
  const currentThemeObj = APP_THEMES[currentThemeId] || APP_THEMES['emerald-teal'];

  // Search & Auto-Suggest Dropdown State
  const [searchQuery, setSearchQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedTestIds, setSelectedTestIds] = useState<string[]>([]);

  // Refs for keyboard navigation & click-outside detection
  const searchInputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Editable Patient Details State
  const [isEditingPatient, setIsEditingPatient] = useState(false);
  const [editedPatient, setEditedPatient] = useState<Patient | null>(null);

  // Billing State inside Test Selection
  const [discount, setDiscount] = useState<number>(0);
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Cash');
  const [paidInitialized, setPaidInitialized] = useState<boolean>(false);

  // Sync editedPatient and existing booked tests when selectedPatientForTest opens
  useEffect(() => {
    if (selectedPatientForTest) {
      setEditedPatient({ ...selectedPatientForTest });
      setIsEditingPatient(false);

      // Check if patient already has an active report!
      const existingReport = reports.find(
        (r) => r.active && (r.patientId === selectedPatientForTest.id || r.patientRegNo === selectedPatientForTest.regNo)
      );

      if (existingReport && existingReport.tests && existingReport.tests.length > 0) {
        setSelectedTestIds(existingReport.tests.map((t) => t.testId));
        setDiscount(existingReport.discount || 0);
        setPaidAmount(existingReport.paidAmount || 0);
        setPaymentMode(existingReport.paymentMode || 'Cash');
        setPaidInitialized(true);
      } else {
        setSelectedTestIds([]);
        setDiscount(0);
        setPaidInitialized(false);
      }

      setSearchQuery('');
      setIsDropdownOpen(false);
    }
  }, [selectedPatientForTest, reports]);

  // Handle clicking outside to close the dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current && 
        !dropdownRef.current.contains(e.target as Node) &&
        searchInputRef.current &&
        !searchInputRef.current.contains(e.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Unique categories from active tests
  const categories = useMemo(() => {
    const set = new Set<string>();
    tests.filter(t => t.active).forEach((t) => {
      if (t.category) set.add(t.category);
    });
    return ['All', ...Array.from(set)];
  }, [tests]);

  const activeTests = useMemo(() => tests.filter((t) => t.active), [tests]);

  // CRITICAL REQUIREMENT: "added test not suggest"
  // Unselected tests strictly exclude any test that has already been added to selectedTestIds!
  const unselectedTests = useMemo(() => {
    return activeTests.filter((t) => !selectedTestIds.includes(t.id));
  }, [activeTests, selectedTestIds]);

  // Filtered auto-suggest suggestions
  const suggestedTests = useMemo(() => {
    return filterAndSortTestSelectionCatalog(unselectedTests, searchQuery, selectedCategory);
  }, [unselectedTests, searchQuery, selectedCategory]);

  // Currently selected tests list (Order Basket - preserves exact user reorder sequence!)
  const selectedTestsList = useMemo(() => {
    return selectedTestIds
      .map((id) => activeTests.find((t) => t.id === id))
      .filter((t): t is LabTest => t !== undefined);
  }, [activeTests, selectedTestIds]);

  // Reorder tests: Move Up
  const handleMoveUp = (index: number) => {
    if (index <= 0) return;
    const next = [...selectedTestIds];
    const temp = next[index - 1];
    next[index - 1] = next[index];
    next[index] = temp;
    setSelectedTestIds(next);
  };

  // Reorder tests: Move Down
  const handleMoveDown = (index: number) => {
    if (index >= selectedTestIds.length - 1) return;
    const next = [...selectedTestIds];
    const temp = next[index + 1];
    next[index + 1] = next[index];
    next[index] = temp;
    setSelectedTestIds(next);
  };

  // Billing calculations
  const totalAmount = useMemo(() => {
    return selectedTestsList.reduce((sum, t) => sum + t.price, 0);
  }, [selectedTestsList]);

  const netPayable = Math.max(0, totalAmount - discount);
  const dueAmount = Math.max(0, netPayable - paidAmount);

  // Auto-fill paidAmount on initial test selection
  useEffect(() => {
    if (!paidInitialized && netPayable > 0) {
      setPaidAmount(netPayable);
      setPaidInitialized(true);
    }
  }, [netPayable, paidInitialized]);

  if (!isTestSelectionOpen || !selectedPatientForTest || !editedPatient) return null;

  // Add test from dropdown to order
  const handleAddTest = (testId: string) => {
    const nextIds = addTestToSelection(selectedTestIds, testId);
    if (nextIds === selectedTestIds) return;

    setSelectedTestIds(nextIds);
    
    // Update default payment if user hasn't explicitly customized
    const newTotal = activeTests.filter((t) => nextIds.includes(t.id)).reduce((sum, t) => sum + t.price, 0);
    const newNet = Math.max(0, newTotal - discount);
    setPaidAmount(newNet);

    // Keep focus on search input so user can quickly type next test
    setSearchQuery('');
    setHighlightedIndex(-1);
    if (searchInputRef.current) {
      searchInputRef.current.focus();
    }
  };

  // Remove test from order (immediately returns to auto-suggest list!)
  const handleRemoveTest = (testId: string) => {
    const nextIds = selectedTestIds.filter((id) => id !== testId);
    setSelectedTestIds(nextIds);

    const newTotal = activeTests.filter((t) => nextIds.includes(t.id)).reduce((sum, t) => sum + t.price, 0);
    const newNet = Math.max(0, newTotal - discount);
    setPaidAmount(newNet);
  };

  // Keyboard navigation inside search dropdown
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isDropdownOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        setIsDropdownOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < suggestedTests.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : suggestedTests.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < suggestedTests.length) {
        handleAddTest(suggestedTests[highlightedIndex].id);
      } else if (suggestedTests.length > 0) {
        handleAddTest(suggestedTests[0].id);
      }
    } else if (e.key === 'Escape') {
      setIsDropdownOpen(false);
    }
  };

  const handleSavePatientDetails = () => {
    if (!editedPatient) return;
    updatePatient(editedPatient.id, editedPatient);
    setSelectedPatientForTest({ ...editedPatient });
    setIsEditingPatient(false);
  };

  const handleProceed = () => {
    if (selectedTestsList.length === 0) return;
    
    // Save any pending patient detail edits
    const patientToUse = editedPatient || selectedPatientForTest;
    if (!patientToUse) return;
    updatePatient(patientToUse.id, patientToUse);

    const existingReport = reports.find(
      (r) => r.active && (r.patientId === patientToUse.id || r.patientRegNo === patientToUse.regNo)
    );

    let targetReport: PathologyReport;

    if (existingReport) {
      let subtotal = 0;
      const updatedGroups: ReportTestGroup[] = selectedTestsList.map((t) => {
        subtotal += t.price;
        const alreadyPresent = existingReport.tests.find((g) => g.testId === t.id);
        if (alreadyPresent) {
          return {
            ...alreadyPresent,
            price: t.price,
            testName: t.testName,
            category: t.category,
            type: t.type,
            comments: alreadyPresent.comments?.trim() || t.comments?.trim() || `Clinical correlation is recommended for ${t.testName}. Results to be evaluated in clinical context.`,
            showComments: true,
          };
        }
        // Newly added test
        const initialParams: ReportParameterResult[] = t.parameters
          .filter((p) => p.active)
          .sort((a, b) => a.parameterOrder - b.parameterOrder)
          .map((p) => {
            const evalRes = evaluateResult('', p.maleRange, p.femaleRange, patientToUse.gender, p.resultType);
            return {
              paramId: p.id,
              paramName: p.parameterName,
              unit: p.unit,
              result: '',
              maleRange: p.maleRange,
              femaleRange: p.femaleRange,
              referenceRange: evalRes.referenceRangeText,
              resultType: p.resultType,
              resultOptions: p.resultOptions,
              status: 'Neutral',
              flag: '',
              calculationType: p.calculationType,
            };
          });

        const testComment = t.comments?.trim() || `Clinical correlation is recommended for ${t.testName}. Results to be evaluated in clinical context.`;

        return {
          testId: t.id,
          testName: t.testName,
          category: t.category,
          type: t.type,
          price: t.price,
          parameters: initialParams,
          comments: testComment,
          showComments: true,
        };
      });

      const updatedDiscount = discount;
      const updatedPaid = paidAmount;
      const updatedDue = Math.max(0, subtotal - updatedDiscount - updatedPaid);

      targetReport = {
        ...existingReport,
        patientTitle: patientToUse.title,
        patientName: patientToUse.name,
        patientAge: patientToUse.age,
        patientAgeUnit: patientToUse.ageUnit,
        patientGender: patientToUse.gender,
        patientMobile: patientToUse.mobile,
        refDoctorId: patientToUse.refDoctorId,
        refDoctorName: patientToUse.refDoctorName,
        centre: patientToUse.centre || existingReport.centre,
        tests: updatedGroups,
        totalAmount: subtotal,
        discount: updatedDiscount,
        paidAmount: updatedPaid,
        dueAmount: updatedDue,
        paymentMode,
        updatedAt: new Date().toISOString(),
      };

      saveReport(targetReport);
    } else {
      if (!canCreateReport) {
        setIsActivationModalOpen(true);
        return;
      }
      targetReport = createDraftReport(patientToUse, selectedTestsList, {
        discount,
        paidAmount,
        dueAmount,
        paymentMode
      });
    }

    setIsTestSelectionOpen(false);
    setSelectedPatientForTest(null);
    setActiveReportForEditing(targetReport);
    setActiveTab('result-entry');
  };

  // Popular standard tests for 1-click quick add (only showing those NOT already added)
  const popularUnselectedTests = getPopularUnselectedTests(unselectedTests);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl w-full max-w-4xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[94vh] animate-in zoom-in-95 duration-150">
        
        {/* Modal Header */}
        <div 
          style={{ backgroundColor: currentThemeObj.primaryDark || currentThemeObj.topbarBg }}
          className="text-white px-5 py-3 flex items-center justify-between shrink-0 shadow-xs transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-white/20 border border-white/25">
              <FlaskConical className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-sm font-bold">{t('selectTestsAndProfiles')}</h3>
              <p className="text-[11px] text-white/85">
                Patient: <span className="font-semibold text-white">{editedPatient.title} {editedPatient.name}</span> ({editedPatient.age} {editedPatient.ageUnit} / {editedPatient.gender}) · {editedPatient.regNo}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsEditingPatient(!isEditingPatient)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                isEditingPatient 
                  ? 'bg-amber-400 text-amber-950 border-amber-300' 
                  : 'bg-white/15 hover:bg-white/25 text-white border-white/25'
              }`}
              title="Edit Patient Details"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{isEditingPatient ? 'Done Editing' : 'Edit Patient'}</span>
            </button>
            <button
              onClick={() => {
                setIsTestSelectionOpen(false);
                setSelectedPatientForTest(null);
              }}
              className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/20 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Patient Details Editable Strip (When Toggled) */}
        {isEditingPatient && (
          <div className="bg-amber-50/90 border-b border-amber-200 p-3.5 text-xs text-amber-900 shrink-0 animate-in fade-in duration-100">
            <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-amber-200/60">
              <span className="font-bold flex items-center gap-1.5 text-amber-950">
                <User className="w-3.5 h-3.5 text-amber-700" />
                Edit Patient Information for this Investigation
              </span>
              <button
                type="button"
                onClick={handleSavePatientDetails}
                className="flex items-center gap-1 px-2.5 py-1 bg-[#00695C] hover:bg-[#004D40] text-white rounded font-bold text-xs shadow-2xs"
              >
                <Save className="w-3 h-3" />
                <span>Save Patient Changes</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
              <div>
                <label className="block text-[10px] font-semibold text-amber-900 mb-0.5">Title</label>
                <select
                  value={editedPatient?.title || 'Mr.'}
                  onChange={(e) => setEditedPatient({ ...editedPatient, title: e.target.value as PatientTitle })}
                  className="w-full p-1.5 bg-white border border-amber-300 rounded font-semibold text-xs"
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
                <label className="block text-[10px] font-semibold text-amber-900 mb-0.5">Full Name</label>
                <input
                  type="text"
                  value={editedPatient?.name || ''}
                  onChange={(e) => setEditedPatient({ ...editedPatient, name: e.target.value })}
                  className="w-full p-1.5 bg-white border border-amber-300 rounded font-semibold text-xs"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-amber-900 mb-0.5">Age</label>
                <input
                  type="number"
                  value={editedPatient?.age ?? ''}
                  autoComplete="off"
                  data-lpignore="true"
                  onChange={(e) => setEditedPatient({ ...editedPatient, age: parseInt(e.target.value) || 0 })}
                  className="w-full p-1.5 bg-white border border-amber-300 rounded font-semibold text-xs"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-amber-900 mb-0.5">Gender</label>
                <select
                  value={editedPatient?.gender || 'Male'}
                  onChange={(e) => setEditedPatient({ ...editedPatient, gender: e.target.value as Gender })}
                  className="w-full p-1.5 bg-white border border-amber-300 rounded font-semibold text-xs"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-amber-900 mb-0.5">Mobile</label>
                <input
                  type="text"
                  value={editedPatient?.mobile || ''}
                  onChange={(e) => setEditedPatient({ ...editedPatient, mobile: e.target.value })}
                  className="w-full p-1.5 bg-white border border-amber-300 rounded font-mono text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] font-semibold text-amber-900 mb-0.5">Ref. By Doctor</label>
                <select
                  value={editedPatient?.refDoctorName || ''}
                  onChange={(e) => {
                    const doc = doctors.find(d => d.name === e.target.value);
                    setEditedPatient({
                      ...editedPatient,
                      refDoctorName: e.target.value,
                      refDoctorId: doc ? doc.id : editedPatient.refDoctorId
                    });
                  }}
                  className="w-full p-1.5 bg-white border border-amber-300 rounded font-semibold text-xs"
                >
                  {doctors.filter(d => d.active).map((doc) => (
                    <option key={doc.id} value={doc.name}>{doc.name} ({doc.qualification})</option>
                  ))}
                  <option value="Self / Direct Walk-in">Self / Direct Walk-in</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] font-semibold text-amber-900 mb-0.5">Centre / Branch Location</label>
                <input
                  type="text"
                  value={editedPatient?.centre || ''}
                  onChange={(e) => setEditedPatient({ ...editedPatient, centre: e.target.value })}
                  className="w-full p-1.5 bg-white border border-amber-300 rounded text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] font-semibold text-amber-900 mb-0.5">Registration / Sample Date</label>
                <input
                  type="date"
                  value={editedPatient?.registrationDate || (editedPatient?.createdAt ? editedPatient.createdAt.slice(0, 10) : new Date().toISOString().slice(0, 10))}
                  onChange={(e) => setEditedPatient({ ...editedPatient, registrationDate: e.target.value })}
                  className="w-full p-1.5 bg-white border border-amber-300 rounded text-xs font-medium"
                />
              </div>
            </div>
          </div>
        )}

        {/* Search & Auto-Suggest Dropdown Section */}
        <div className="p-3.5 border-b border-slate-200 bg-slate-50 space-y-2.5 shrink-0 relative">
          
          {/* Main Search Input with Auto-Suggest Dropdown */}
          <div className="relative">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-teal-700 absolute left-3.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery || ''}
                onFocus={() => setIsDropdownOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsDropdownOpen(true);
                  setHighlightedIndex(0);
                }}
                onKeyDown={handleKeyDown}
                placeholder="Type test name or profile (e.g., CBC, Lipid, HbA1c, LFT, Creatinine, Sugar, Widal)..."
                className="w-full pl-10 pr-24 py-2.5 bg-white border-2 border-teal-600/60 rounded-xl text-xs sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 shadow-xs focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-500/20 transition-all"
              />
              
              <div className="absolute right-2 flex items-center gap-1.5">
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      if (searchInputRef.current) searchInputRef.current.focus();
                    }}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded-full"
                    title="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                
                <button
                  type="button"
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  className="flex items-center gap-1 px-2 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 rounded-lg text-xs font-semibold border border-teal-200 transition-colors"
                >
                  <span className="hidden sm:inline">Browse</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-150 ${isDropdownOpen ? 'rotate-180' : ''}`} />
                </button>
              </div>
            </div>

            {/* Auto-Suggest Dropdown Menu (Strictly excludes already-added tests!) */}
            {isDropdownOpen && (
              <div 
                ref={dropdownRef}
                className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-xl shadow-2xl border border-slate-300 max-h-72 overflow-y-auto z-50 divide-y divide-slate-100 animate-in fade-in-50 zoom-in-95 duration-100"
              >
                {suggestedTests.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500 space-y-1">
                    {unselectedTests.length === 0 ? (
                      <div className="py-2 text-emerald-700 font-semibold flex items-center justify-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>All available tests in this category have already been added!</span>
                      </div>
                    ) : (
                      <>
                        <p className="font-semibold text-slate-700">No unselected test found matching &quot;{searchQuery}&quot;</p>
                        <p className="text-[11px] text-slate-400">
                          {selectedTestIds.length > 0 && 'Note: Tests already in your order are hidden from suggestions.'}
                        </p>
                      </>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="p-2 bg-slate-50 text-[11px] font-semibold text-slate-500 flex items-center justify-between border-b border-slate-200">
                      <span>
                        Suggested Tests ({suggestedTests.length} available · added tests are hidden)
                      </span>
                      <span className="text-[10px] text-teal-700">Press Enter or click to add</span>
                    </div>

                    {suggestedTests.map((test, index) => {
                      const isHighlighted = highlightedIndex === index;
                      const hasCalc = test.parameters.some((p) => getParamFormulaDescription(p.parameterName));

                      return (
                        <div
                          key={test.id}
                          onClick={() => handleAddTest(test.id)}
                          onMouseEnter={() => setHighlightedIndex(index)}
                          className={`p-2.5 sm:px-3.5 cursor-pointer flex items-center justify-between gap-3 transition-colors ${
                            isHighlighted ? 'bg-teal-50/80 text-teal-950' : 'hover:bg-slate-50 text-slate-900'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-xs sm:text-sm text-slate-900">
                                {test.testName}
                              </span>
                              <span className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${
                                test.type === 'PROFILE' ? 'bg-amber-100 text-amber-900 border border-amber-200' : 'bg-slate-100 text-slate-700'
                              }`}>
                                {test.type === 'PROFILE' ? 'Profile' : 'Test'}
                              </span>
                              {hasCalc && (
                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-teal-100 text-teal-900 font-bold flex items-center gap-0.5">
                                  <Calculator className="w-2.5 h-2.5" />
                                  <span>Auto-Calc</span>
                                </span>
                              )}
                            </div>
                            
                            <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                              <span className="font-medium text-slate-600">{test.category}</span>
                              <span>·</span>
                              <span>{test.parameters.length} {test.parameters.length === 1 ? 'parameter' : 'parameters'}</span>
                              {test.parameters.length > 1 && (
                                <>
                                  <span>·</span>
                                  <span className="truncate max-w-[280px] text-slate-400">
                                    {test.parameters.map(p => p.parameterName).join(', ')}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono font-bold text-sm text-slate-900">
                              {settings.currencySymbol}{test.price}
                            </span>
                            <button
                              type="button"
                              className="flex items-center gap-1 px-2.5 py-1 bg-[#00695C] hover:bg-[#004D40] text-white rounded-lg text-xs font-bold shadow-2xs"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Add</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs no-scrollbar">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  setSelectedCategory(cat);
                  setIsDropdownOpen(true);
                }}
                className={`px-3 py-1 rounded-full whitespace-nowrap text-xs font-medium transition-colors ${
                  selectedCategory === cat
                    ? 'bg-teal-800 text-white font-semibold shadow-2xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Quick Popular Test Chips (Only showing those not yet added!) */}
          {popularUnselectedTests.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                Quick Add:
              </span>
              {popularUnselectedTests.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleAddTest(t.id)}
                  className="flex items-center gap-1 px-2 py-0.5 bg-white hover:bg-teal-50 border border-slate-300 hover:border-teal-400 rounded-md text-[11px] font-semibold text-slate-700 hover:text-teal-900 transition-colors shadow-2xs"
                >
                  <Plus className="w-3 h-3 text-teal-700" />
                  <span>{t.testName.split('(')[0].trim()}</span>
                  <span className="font-mono text-slate-400 text-[10px]">({settings.currencySymbol}{t.price})</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Selected Tests in Investigation Order Basket */}
        <div className="flex-1 overflow-y-auto p-4 bg-slate-100/70 space-y-3">
          
          <div className="flex items-center justify-between pb-1">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-teal-700" />
              <span>Selected Tests in Order ({selectedTestsList.length})</span>
            </h4>
            {selectedTestsList.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedTestIds([])}
                className="text-xs text-rose-600 hover:text-rose-800 font-semibold"
              >
                Clear All Tests
              </button>
            )}
          </div>

          {selectedTestsList.length === 0 ? (
            <div className="text-center py-10 bg-white rounded-xl border border-dashed border-slate-300 p-6 space-y-2">
              <FlaskConical className="w-10 h-10 text-slate-400 mx-auto opacity-50" />
              <p className="text-xs font-semibold text-slate-700">No tests selected yet</p>
              <p className="text-[11px] text-slate-500 max-w-md mx-auto">
                Use the search dropdown above or click any of the &quot;Quick Add&quot; buttons to add investigations to this patient&apos;s report.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {selectedTestsList.map((test, index) => {
                const hasCalc = test.parameters.some((p) => getParamFormulaDescription(p.parameterName));
                return (
                  <div
                    key={test.id}
                    className="p-3 bg-white rounded-xl border border-teal-200/80 shadow-xs flex items-center justify-between gap-3 animate-in fade-in-50 duration-100"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-6 h-6 rounded-full bg-teal-100 text-teal-900 flex items-center justify-center font-bold text-xs shrink-0">
                        {index + 1}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-xs sm:text-sm text-slate-900">
                            {test.testName}
                          </span>
                          <span className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${
                            test.type === 'PROFILE' ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-700'
                          }`}>
                            {test.type === 'PROFILE' ? 'Profile' : 'Single Test'}
                          </span>
                          {hasCalc && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-teal-100 text-teal-900 font-bold flex items-center gap-0.5">
                              <Calculator className="w-2.5 h-2.5" />
                              <span>Auto-Calc</span>
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                          <span className="font-medium text-teal-800">{test.category}</span>
                          <span>·</span>
                          <span>{test.parameters.length} parameters</span>
                          <span className="text-slate-400 truncate hidden sm:inline">
                            ({test.parameters.map(p => p.parameterName).slice(0, 4).join(', ')}{test.parameters.length > 4 ? '...' : ''})
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {/* Move Up & Move Down Buttons */}
                      <div className="flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => handleMoveUp(index)}
                          className="p-1 rounded text-slate-600 hover:text-teal-900 hover:bg-white disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors"
                          title="Move Test Up (↑)"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={index === selectedTestsList.length - 1}
                          onClick={() => handleMoveDown(index)}
                          className="p-1 rounded text-slate-600 hover:text-teal-900 hover:bg-white disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors"
                          title="Move Test Down (↓)"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="text-right px-1 min-w-[55px]">
                        <span className="font-mono font-bold text-sm text-slate-900">
                          {settings.currencySymbol}{test.price}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveTest(test.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        title="Remove test from order"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Integrated Test Billing Section */}
        <div className="bg-white border-t border-slate-200 p-3 sm:p-4 shrink-0 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-teal-700" />
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                Investigation Billing & Payment Details
              </h4>
            </div>
            <div className="text-[11px] font-semibold text-slate-500">
              Selected: <span className="font-bold text-teal-900">{selectedTestIds.length} Tests</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            {/* 1. Subtotal */}
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Total Test Price</label>
              <div className="w-full py-1.5 px-2 bg-slate-50 border border-slate-200 rounded font-mono font-bold text-slate-800">
                {settings.currencySymbol}{totalAmount}
              </div>
            </div>

            {/* 2. Discount */}
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Discount ({settings.currencySymbol})</label>
              <input
                type="number"
                min="0"
                max={totalAmount}
                value={discount ?? 0}
                onChange={(e) => {
                  const d = Math.max(0, parseFloat(e.target.value) || 0);
                  setDiscount(d);
                  const net = Math.max(0, totalAmount - d);
                  setPaidAmount(net);
                }}
                className="w-full py-1.5 px-2 bg-slate-50 border border-slate-300 rounded font-mono font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                placeholder="0"
              />
            </div>

            {/* 3. Net Payable */}
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Net Payable</label>
              <div className="w-full py-1.5 px-2 bg-teal-50 border border-teal-200 rounded font-mono font-bold text-teal-900">
                {settings.currencySymbol}{netPayable}
              </div>
            </div>

            {/* 4. Paid Amount */}
            <div>
              <div className="flex items-center justify-between mb-0.5">
                <label className="block text-[10px] font-semibold text-slate-500">Paid ({settings.currencySymbol})</label>
                <button
                  type="button"
                  onClick={() => setPaidAmount(netPayable)}
                  className="text-[9px] font-bold text-teal-700 hover:underline"
                >
                  Full
                </button>
              </div>
              <input
                type="number"
                min="0"
                max={netPayable}
                value={paidAmount ?? 0}
                onChange={(e) => setPaidAmount(Math.max(0, parseFloat(e.target.value) || 0))}
                className="w-full py-1.5 px-2 bg-slate-50 border border-slate-300 rounded font-mono font-bold text-emerald-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                placeholder="0"
              />
            </div>

            {/* 5. Due Balance & Payment Mode */}
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                Balance Due: <span className={`font-mono font-bold ${dueAmount > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{settings.currencySymbol}{dueAmount}</span>
              </label>
              <select
                value={paymentMode || 'Cash'}
                onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                className="w-full py-1.5 px-2 bg-slate-50 border border-slate-300 rounded font-semibold text-slate-800 text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
              >
                <option value="Cash">Cash</option>
                <option value="UPI">UPI / Online Transfer</option>
                <option value="Card">Card / Debit</option>
                <option value="Other">Credit / Other</option>
              </select>
            </div>
          </div>

          {/* Action Row */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
            <button
              onClick={() => {
                setIsTestSelectionOpen(false);
                setSelectedPatientForTest(null);
              }}
              className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100 font-semibold text-xs"
            >
              {t('cancel')}
            </button>

            <button
              disabled={selectedTestIds.length === 0}
              onClick={handleProceed}
              className={`flex items-center justify-center gap-2 px-6 py-2 rounded-lg text-xs font-bold shadow-xs transition-all ${
                selectedTestIds.length === 0
                  ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                  : 'bg-[#00695C] hover:bg-[#004D40] text-white active:scale-95'
              }`}
            >
              <span>{t('proceedToResults')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
