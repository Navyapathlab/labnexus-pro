/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft, 
  Save, 
  Plus, 
  Trash2, 
  GripVertical, 
  ArrowUp, 
  ArrowDown, 
  Check, 
  FlaskConical, 
  AlertCircle,
  Calculator,
  Copy,
  Layers,
  Sparkles,
  Tag,
  Info,
  CheckCircle2
} from 'lucide-react';
import { LabTest, TestParameter, TestItemType, ResultType } from '../../types';
import { getParamFormulaDescription } from '../../utils/autoCalculator';
import { DropdownOptionsEditor } from './DropdownOptionsEditor';

interface TestEditorViewProps {
  test?: LabTest | null;
  onSave: (test: LabTest) => void;
  onCancel: () => void;
  existingCategories: string[];
  currencySymbol?: string;
}

const COMMON_CATEGORIES = [
  'Biochemistry',
  'Hematology',
  'Clinical Pathology',
  'Serology',
  'Microbiology',
  'Immunology',
  'Endocrinology / Hormones',
  'Urine Analysis',
  'Cytology',
  'Histopathology',
  'Cardiac Markers',
  'Coagulation',
  'Stool Examination',
];

const COMMON_UNITS = [
  'mg/dL',
  'g/dL',
  'cells/cu.mm',
  '%',
  'U/L',
  'mmol/L',
  'fl',
  'pg',
  'sec',
  'mg/L',
  'ng/mL',
  'mIU/L',
  'copies/mL',
  'unitless'
];

export const TestEditorView: React.FC<TestEditorViewProps> = ({
  test,
  onSave,
  onCancel,
  existingCategories,
  currencySymbol = '₹',
}) => {
  const isEditMode = Boolean(test && test.id);

  // Form State
  const [testName, setTestName] = useState(test?.testName || '');
  const [category, setCategory] = useState(test?.category || 'Biochemistry');
  const [customCategory, setCustomCategory] = useState('');
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [type, setType] = useState<TestItemType>(test?.type || 'TEST');
  const [price, setPrice] = useState(test?.price !== undefined ? test.price.toString() : '150');
  const [active, setActive] = useState<boolean>(test?.active !== undefined ? test.active : true);
  const [comments, setComments] = useState(test?.comments || '');

  // Parameters list
  const [parameters, setParameters] = useState<TestParameter[]>(() => {
    if (test && test.parameters && test.parameters.length > 0) {
      return [...test.parameters].sort((a, b) => (a.parameterOrder || 0) - (b.parameterOrder || 0));
    }
    // Default 1 parameter for new test
    return [
      {
        id: `param-${Date.now()}-1`,
        testId: test?.id || `test-${Date.now()}`,
        parameterName: '',
        unit: 'mg/dL',
        maleRange: '70 - 110',
        femaleRange: '70 - 110',
        resultType: 'Number',
        parameterOrder: 1,
        active: true,
      },
    ];
  });

  // Drag and drop state
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Validation / Error state
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Merged categories list
  const allCategories = React.useMemo(() => {
    const set = new Set([...COMMON_CATEGORIES, ...existingCategories.filter((c) => c !== 'All')]);
    return Array.from(set).sort();
  }, [existingCategories]);

  // Sync when `test` prop changes
  useEffect(() => {
    if (test) {
      setTestName(test.testName || '');
      if (allCategories.includes(test.category)) {
        setCategory(test.category);
        setIsCustomCategory(false);
      } else {
        setCategory('CUSTOM');
        setCustomCategory(test.category);
        setIsCustomCategory(true);
      }
      setType(test.type || 'TEST');
      setPrice(test.price !== undefined ? test.price.toString() : '150');
      setActive(test.active !== undefined ? test.active : true);
      setComments(test.comments || '');
      setParameters([...test.parameters].sort((a, b) => (a.parameterOrder || 0) - (b.parameterOrder || 0)));
    }
  }, [test]);

  // Move parameter up or down
  const moveParam = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= parameters.length) return;
    const updated = [...parameters];
    const [moved] = updated.splice(fromIndex, 1);
    updated.splice(toIndex, 0, moved);

    const reindexed = updated.map((p, idx) => ({
      ...p,
      parameterOrder: idx + 1,
    }));
    setParameters(reindexed);
  };

  // Drag handlers
  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (draggedIndex !== null && draggedIndex !== dropIndex) {
      moveParam(draggedIndex, dropIndex);
    }
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  // Add new parameter
  const handleAddParameter = () => {
    const newOrder = parameters.length + 1;
    const newParam: TestParameter = {
      id: `param-${Date.now()}-${newOrder}`,
      testId: test?.id || `test-${Date.now()}`,
      parameterName: '',
      unit: '',
      maleRange: '',
      femaleRange: '',
      resultType: 'Number',
      parameterOrder: newOrder,
      active: true,
    };
    const updated = [...parameters, newParam];
    setParameters(updated);

    // Auto-switch to PROFILE type if multiple parameters added
    if (updated.length > 1 && type === 'TEST') {
      setType('PROFILE');
    }
  };

  // Duplicate a parameter
  const handleDuplicateParameter = (index: number) => {
    const source = parameters[index];
    const newParam: TestParameter = {
      ...source,
      id: `param-${Date.now()}-${parameters.length + 1}`,
      parameterName: source.parameterName ? `${source.parameterName} (Copy)` : '',
      parameterOrder: index + 2,
    };

    const updated = [...parameters];
    updated.splice(index + 1, 0, newParam);
    const reindexed = updated.map((p, idx) => ({ ...p, parameterOrder: idx + 1 }));
    setParameters(reindexed);

    if (reindexed.length > 1 && type === 'TEST') {
      setType('PROFILE');
    }
  };

  // Delete parameter
  const handleDeleteParameter = (index: number) => {
    if (parameters.length <= 1) {
      setErrorMessage('A minimum of 1 parameter is mandatory for each test.');
      setTimeout(() => setErrorMessage(null), 3000);
      return;
    }
    const updated = parameters.filter((_, idx) => idx !== index);
    const reindexed = updated.map((p, idx) => ({ ...p, parameterOrder: idx + 1 }));
    setParameters(reindexed);
  };

  // Update a single parameter field
  const handleUpdateParameter = (index: number, updates: Partial<TestParameter>) => {
    setParameters((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], ...updates };
      return copy;
    });
  };

  // Save form
  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanName = testName.trim();
    if (!cleanName) {
      setErrorMessage('Test Name is required. Please enter a valid test name.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const finalCategory = isCustomCategory ? customCategory.trim() || 'General' : category;

    if (parameters.length === 0) {
      setErrorMessage('Please configure at least 1 parameter for this test.');
      return;
    }

    // Ensure parameters have valid order and testId
    const testId = test?.id || `test-${Date.now()}`;
    const cleanParams: TestParameter[] = parameters.map((p, idx) => ({
      ...p,
      testId,
      parameterName: p.parameterName.trim() || cleanName,
      unit: p.unit ? p.unit.trim() : '',
      maleRange: p.maleRange ? p.maleRange.trim() : '',
      femaleRange: p.femaleRange ? p.femaleRange.trim() : '',
      parameterOrder: idx + 1,
      resultType: p.resultType || 'Number',
      resultOptions: p.resultType === 'Dropdown' ? (p.resultOptions?.length ? p.resultOptions : ['Normal', 'Abnormal']) : undefined,
      active: p.active !== false,
    }));

    const finalTest: LabTest = {
      id: testId,
      testName: cleanName,
      category: finalCategory,
      type: cleanParams.length > 1 ? type : type,
      price: parseFloat(price) || 0,
      active: active !== false,
      comments: comments.trim() || `Clinical correlation is recommended for ${cleanName}. Results to be evaluated in clinical context.`,
      parameters: cleanParams,
    };

    setSaveSuccess(true);
    setTimeout(() => {
      onSave(finalTest);
    }, 300);
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-150">
      
      {/* Top Header & Breadcrumb Bar */}
      <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors flex items-center justify-center shrink-0"
            title="Back to Test Inventory"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold uppercase tracking-wider text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                {isEditMode ? 'Edit Test Mode' : 'New Test Mode'}
              </span>
              {isEditMode && test?.id && (
                <span className="text-xs font-mono text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                  ID: {test.id}
                </span>
              )}
              <span className={`text-xs font-bold px-2 py-0.5 rounded ${
                type === 'PROFILE' ? 'bg-amber-100 text-amber-800' : 'bg-teal-100 text-teal-800'
              }`}>
                {type === 'PROFILE' ? 'Multi-Parameter Profile' : 'Single Test'}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 mt-1">
              {isEditMode ? `Edit Test: ${testName || test?.testName || 'Untitled'}` : 'Create New Test / Profile'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Set test name, department category, pricing, biological reference ranges, units, and auto-calculation formulas.
            </p>
          </div>
        </div>

        {/* Top Action Buttons */}
        <div className="flex items-center gap-2 self-end md:self-auto">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleFormSubmit}
            disabled={saveSuccess}
            className="px-5 py-2 bg-[#00695C] hover:bg-[#004D40] text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all"
          >
            {saveSuccess ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-200 animate-bounce" />
                <span>Saved Successfully!</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Save Test & Parameters</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Error Alert if any */}
      {errorMessage && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2 animate-in fade-in">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span className="font-medium">{errorMessage}</span>
        </div>
      )}

      {/* Main Form */}
      <form onSubmit={handleFormSubmit} className="space-y-6">
        
        {/* SECTION 1: Test Basic Details */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="bg-slate-50/80 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-teal-700" />
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                1. Test / Profile General Details
              </h3>
            </div>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="w-4 h-4 text-teal-600 rounded border-slate-300 focus:ring-teal-500 cursor-pointer"
              />
              <span className={`text-xs font-bold ${active ? 'text-teal-700' : 'text-slate-400'}`}>
                {active ? 'Active (Ready for billing & reports)' : 'Inactive (Hidden)'}
              </span>
            </label>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              
              {/* Test Name */}
              <div className="md:col-span-6 space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  Test / Profile Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Complete Blood Count (CBC) or Serum Creatinine"
                  value={testName}
                  onChange={(e) => setTestName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
                <span className="text-[10px] text-slate-400">
                  This title will be printed as the primary header on reports and patient bills.
                </span>
              </div>

              {/* Category */}
              <div className="md:col-span-3 space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  Category / Department
                </label>
                {!isCustomCategory ? (
                  <select
                    value={category}
                    onChange={(e) => {
                      if (e.target.value === 'CUSTOM') {
                        setIsCustomCategory(true);
                        setCustomCategory('');
                      } else {
                        setCategory(e.target.value);
                      }
                    }}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {allCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value="CUSTOM">+ Add New Custom Category...</option>
                  </select>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      placeholder="Enter new category..."
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-teal-500 rounded-lg text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-teal-600"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomCategory(false);
                        setCategory('Biochemistry');
                      }}
                      className="text-[10px] text-slate-500 hover:text-slate-800 px-2 py-1 bg-slate-100 rounded border border-slate-200"
                    >
                      Cancel
                    </button>
                  </div>
                )}
                <span className="text-[10px] text-slate-400">
                  Department under which this test is classified.
                </span>
              </div>

              {/* Price */}
              <div className="md:col-span-3 space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  Standard Price ({currencySymbol})
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-xs font-bold text-slate-400">
                    {currencySymbol}
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    placeholder="150"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full pl-7 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-mono font-bold focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <span className="text-[10px] text-slate-400">
                  Default charge in patient billing.
                </span>
              </div>
            </div>

            {/* Test Type Selector & Auto-Switched Hint */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-1">
              <div className="md:col-span-6 space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  Test Item Structure
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setType('TEST')}
                    className={`p-2.5 rounded-lg border text-left flex items-start gap-2.5 transition-all ${
                      type === 'TEST'
                        ? 'border-teal-600 bg-teal-50/70 text-teal-950 ring-1 ring-teal-500'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center shrink-0 ${
                      type === 'TEST' ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-300'
                    }`}>
                      {type === 'TEST' && <Check className="w-2.5 h-2.5" />}
                    </div>
                    <div>
                      <div className="text-xs font-bold">Single Test (TEST)</div>
                      <div className="text-[10px] text-slate-500">Standalone test with 1 or direct parameters</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setType('PROFILE')}
                    className={`p-2.5 rounded-lg border text-left flex items-start gap-2.5 transition-all ${
                      type === 'PROFILE'
                        ? 'border-amber-600 bg-amber-50/70 text-amber-950 ring-1 ring-amber-500'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center shrink-0 ${
                      type === 'PROFILE' ? 'border-amber-700 bg-amber-700 text-white' : 'border-slate-300'
                    }`}>
                      {type === 'PROFILE' && <Check className="w-2.5 h-2.5" />}
                    </div>
                    <div>
                      <div className="text-xs font-bold">Profile / Panel (PROFILE)</div>
                      <div className="text-[10px] text-slate-500">Grouped battery (e.g. CBC, LFT, KFT, Lipid Profile)</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Clinical Interpretation / Comments */}
              <div className="md:col-span-6 space-y-1">
                <label className="block text-xs font-bold text-slate-700 flex items-center justify-between">
                  <span>Clinical Comments / Remarks / Interpretation (Optional)</span>
                  <span className="text-[10px] text-slate-400 font-normal">Printed below test on report</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Method: GOD-POD method. Clinical correlation is recommended. Sample: Fasting plasma."
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 2: Parameters Configuration ("All Features") */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="bg-slate-50/80 px-4 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-teal-700" />
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                2. Test Parameters & Reference Intervals
              </h3>
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
                {parameters.length} {parameters.length === 1 ? 'Parameter' : 'Parameters'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAddParameter}
                className="px-3 py-1.5 bg-[#00695C] hover:bg-[#004D40] text-white rounded-lg text-xs font-bold shadow-2xs flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Parameter</span>
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            {/* Helpful instructions notice */}
            <div className="bg-teal-50/60 border border-teal-200/80 rounded-lg p-2.5 text-xs text-teal-900 flex items-start gap-2">
              <Info className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Reorder Tip:</span> Use the grip handles (<GripVertical className="w-3 h-3 inline text-slate-400" />) or click <strong>Up (↑) / Down (↓)</strong> to set the sequence in which parameters appear on clinical reports. Reference ranges automatically trigger high/low flags during patient reporting.
              </div>
            </div>

            {/* Parameter Cards List */}
            <div className="space-y-4">
              {parameters.map((param, index) => {
                const isFirst = index === 0;
                const isLast = index === parameters.length - 1;
                const formula = getParamFormulaDescription(param.parameterName);
                const isDragging = draggedIndex === index;
                const isOver = dragOverIndex === index;

                return (
                  <div
                    key={param.id || `param-idx-${index}`}
                    draggable
                    onDragStart={(e) => handleDragStart(e, index)}
                    onDragOver={(e) => handleDragOver(e, index)}
                    onDrop={(e) => handleDrop(e, index)}
                    onDragEnd={handleDragEnd}
                    className={`rounded-xl border transition-all ${
                      param.active === false
                        ? 'bg-slate-50/70 border-dashed border-slate-300 opacity-75'
                        : isDragging
                        ? 'opacity-40 border-teal-500 bg-teal-50'
                        : isOver
                        ? 'border-teal-600 bg-teal-50/80 ring-2 ring-teal-500'
                        : 'bg-white border-slate-200 shadow-2xs hover:border-slate-300'
                    }`}
                  >
                    {/* Card Top Strip */}
                    <div className="px-3.5 py-2.5 bg-slate-50/80 border-b border-slate-200/90 rounded-t-xl flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {/* Drag Handle */}
                        <div
                          className="cursor-grab active:cursor-grabbing p-1 rounded hover:bg-slate-200 text-slate-400 hover:text-slate-700 transition-colors"
                          title="Drag to reorder parameter"
                        >
                          <GripVertical className="w-4 h-4" />
                        </div>

                        {/* Order badge */}
                        <span className="w-6 h-6 rounded-full bg-teal-700 text-white font-mono font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                          {index + 1}
                        </span>

                        {/* Parameter Title preview */}
                        <span className="text-xs font-bold text-slate-800">
                          {param.parameterName ? param.parameterName : `Parameter #${index + 1}`}
                        </span>

                        {/* Active checkbox */}
                        <label
                          className={`flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-bold cursor-pointer select-none transition-all ml-1 ${
                            param.active !== false
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                          }`}
                          title={param.active !== false ? "Active in reports" : "Inactive / Hidden from report"}
                        >
                          <input
                            type="checkbox"
                            checked={param.active !== false}
                            onChange={(e) => handleUpdateParameter(index, { active: e.target.checked })}
                            className="rounded text-teal-600 focus:ring-teal-500 w-3 h-3 cursor-pointer"
                          />
                          <span>{param.active !== false ? 'Active' : 'Inactive'}</span>
                        </label>

                        {/* Auto-Calc Formula Badge */}
                        {formula && (
                          <span
                            className="text-[10px] px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 font-mono font-bold flex items-center gap-1 shadow-2xs"
                            title={`Clinical calculation auto-evaluated during report generation: ${formula}`}
                          >
                            <Calculator className="w-3 h-3 text-amber-600" />
                            <span>Auto-Calc: {formula}</span>
                          </span>
                        )}
                      </div>

                      {/* Card Action Buttons (Up, Down, Duplicate, Delete) */}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isFirst}
                          onClick={() => moveParam(index, index - 1)}
                          className={`p-1 rounded transition-colors ${
                            isFirst
                              ? 'text-slate-200 cursor-not-allowed'
                              : 'text-slate-600 hover:text-teal-800 hover:bg-teal-100 bg-white border border-slate-200'
                          }`}
                          title={isFirst ? 'Already first parameter' : 'Move Up (↑)'}
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isLast}
                          onClick={() => moveParam(index, index + 1)}
                          className={`p-1 rounded transition-colors ${
                            isLast
                              ? 'text-slate-200 cursor-not-allowed'
                              : 'text-slate-600 hover:text-teal-800 hover:bg-teal-100 bg-white border border-slate-200'
                          }`}
                          title={isLast ? 'Already last parameter' : 'Move Down (↓)'}
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicateParameter(index)}
                          className="p-1 rounded text-slate-600 hover:text-teal-800 hover:bg-teal-100 bg-white border border-slate-200 transition-colors ml-1"
                          title="Duplicate parameter"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteParameter(index)}
                          className="p-1 rounded text-rose-500 hover:text-rose-700 hover:bg-rose-50 bg-white border border-slate-200 transition-colors"
                          title="Delete parameter"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Card Content Fields */}
                    <div className="p-3.5 sm:p-4 space-y-3.5">
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                        
                        {/* Parameter Name */}
                        <div className="md:col-span-5 space-y-1">
                          <label className="block text-[11px] font-bold text-slate-700">
                            Parameter Name <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Hemoglobin, Total Leukocytes, Bilirubin Total"
                            value={param.parameterName}
                            onChange={(e) => handleUpdateParameter(index, { parameterName: e.target.value })}
                            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-semibold focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                          />
                        </div>

                        {/* Unit & Quick Unit Badges */}
                        <div className="md:col-span-4 space-y-1">
                          <label className="block text-[11px] font-bold text-slate-700 flex items-center justify-between">
                            <span>Measurement Unit</span>
                            <span className="text-[10px] text-slate-400 font-normal">e.g. mg/dL, g/dL</span>
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. mg/dL or cells/cu.mm"
                            value={param.unit || ''}
                            onChange={(e) => handleUpdateParameter(index, { unit: e.target.value })}
                            className="w-full px-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                          />
                          {/* Common Unit Pills */}
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {COMMON_UNITS.slice(0, 7).map((u) => (
                              <button
                                key={u}
                                type="button"
                                onClick={() => handleUpdateParameter(index, { unit: u === 'unitless' ? '' : u })}
                                className={`text-[10px] font-mono px-1.5 py-0.2 rounded border transition-colors ${
                                  param.unit === u
                                    ? 'bg-teal-700 text-white border-teal-800'
                                    : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
                                }`}
                              >
                                {u}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Result Type */}
                        <div className="md:col-span-3 space-y-1">
                          <label className="block text-[11px] font-bold text-slate-700">
                            Result Entry Type
                          </label>
                          <select
                            value={param.resultType || 'Number'}
                            onChange={(e) => {
                              const val = e.target.value as ResultType;
                              const updates: Partial<TestParameter> = { resultType: val };
                              if (val === 'Dropdown' && (!param.resultOptions || param.resultOptions.length === 0)) {
                                updates.resultOptions = ['Normal', 'Abnormal'];
                              }
                              handleUpdateParameter(index, updates);
                            }}
                            className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-medium focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                          >
                            <option value="Number">Number (Numeric calculation)</option>
                            <option value="Text">Text (Free text entry)</option>
                            <option value="Dropdown">Dropdown (Pick from list)</option>
                            <option value="Descriptive">Descriptive (Multi-line findings)</option>
                          </select>
                        </div>
                      </div>

                      {/* Biological Reference Ranges (Male & Female) */}
                      <div className="bg-slate-50/70 p-3 rounded-lg border border-slate-200/90 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                            <Tag className="w-3.5 h-3.5 text-teal-700" />
                            <span>Biological Reference Ranges (Normal Intervals)</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleUpdateParameter(index, { femaleRange: param.maleRange })}
                            className="text-[10px] font-semibold text-teal-700 hover:text-teal-900 bg-white hover:bg-teal-50 px-2 py-0.5 rounded border border-teal-300 transition-colors"
                            title="Copy Male reference interval into Female reference interval"
                          >
                            Same for Female (Copy Male → Female)
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="block text-[11px] font-medium text-slate-600 flex items-center justify-between">
                              <span>Male Reference Range</span>
                              <span className="text-[10px] font-mono text-slate-400">e.g. 13.0 - 17.0 or &lt; 150</span>
                            </label>
                            <input
                              type="text"
                              placeholder="e.g. 13.0 - 17.0"
                              value={param.maleRange || ''}
                              onChange={(e) => handleUpdateParameter(index, { maleRange: e.target.value })}
                              className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[11px] font-medium text-slate-600 flex items-center justify-between">
                              <span>Female Reference Range</span>
                              <span className="text-[10px] font-mono text-slate-400">e.g. 12.0 - 15.0 or &lt; 150</span>
                            </label>
                            <input
                              type="text"
                              placeholder="e.g. 12.0 - 15.0"
                              value={param.femaleRange || ''}
                              onChange={(e) => handleUpdateParameter(index, { femaleRange: e.target.value })}
                              className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Dropdown Options Editor (if Result Type is Dropdown) */}
                      {param.resultType === 'Dropdown' && (
                        <div className="animate-in fade-in duration-100">
                          <DropdownOptionsEditor
                            options={param.resultOptions || ['Normal', 'Abnormal']}
                            onChange={(opts) => handleUpdateParameter(index, { resultOptions: opts })}
                            label={`Selectable Dropdown Choices for ${param.parameterName || 'Parameter'}`}
                            helperText="Add the possible values user can pick from dropdown during test reporting."
                            compact
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Big Add Parameter Button */}
            <button
              type="button"
              onClick={handleAddParameter}
              className="w-full py-3.5 border-2 border-dashed border-teal-300 hover:border-teal-500 bg-teal-50/40 hover:bg-teal-50/80 rounded-xl text-teal-800 font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-2xs group"
            >
              <div className="w-6 h-6 rounded-full bg-teal-600 text-white flex items-center justify-center group-hover:scale-110 transition-transform">
                <Plus className="w-4 h-4" />
              </div>
              <span>Add Another Parameter to this Test / Profile</span>
            </button>
          </div>
        </div>

        {/* Sticky Bottom Save / Summary Bar */}
        <div className="sticky bottom-0 z-30 bg-white/95 backdrop-blur-md p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-slate-800 truncate max-w-[200px] sm:max-w-xs">
              {testName || 'Untitled Test'}
            </span>
            <span className="text-slate-400">·</span>
            <span className="font-mono text-teal-700 font-bold">
              {parameters.length} parameter{parameters.length !== 1 ? 's' : ''}
            </span>
            <span className="text-slate-400">·</span>
            <span className="font-bold text-slate-900">
              {currencySymbol}{price || '0'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveSuccess}
              className="px-6 py-2 bg-[#00695C] hover:bg-[#004D40] text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all"
            >
              {saveSuccess ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-200 animate-bounce" />
                  <span>Saved Successfully!</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>{isEditMode ? 'Save & Update Test' : 'Create & Save Test'}</span>
                </>
              )}
            </button>
          </div>
        </div>

      </form>
    </div>
  );
};
