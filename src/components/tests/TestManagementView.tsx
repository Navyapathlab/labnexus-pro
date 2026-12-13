import React, { useState, useMemo } from 'react';
import { useLab } from '../../context/LabContext';
import { 
  FlaskConical, 
  Search, 
  Upload, 
  Download, 
  Plus, 
  Trash2, 
  Edit3, 
  Check, 
  Layers, 
  X,
  FileSpreadsheet,
  AlertCircle,
  Sparkles,
  Calculator,
  GripVertical,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { LabTest, TestItemType, ResultType } from '../../types';
import { exportTestsToCSV, parseCSVToTests } from '../../utils/csvHandler';
import { getParamFormulaDescription } from '../../utils/autoCalculator';
import {
  filterAndSortTestInventory,
  getSafeTestParameters,
  getTestInventoryCategories,
  getTestInventoryLetters,
  safeCatalogString,
} from '../../utils/testInventorySafety';
import { TestEditorView } from './TestEditorView';
import { DropdownOptionsEditor } from './DropdownOptionsEditor';

export const TestManagementView: React.FC = () => {
  const { tests, addTest, updateTest, deleteTest, importTestsList, settings, setActiveTab, t, loadStandardTests } = useLab();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedLetter, setSelectedLetter] = useState<string>('All');
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const [csvRawText, setCsvRawText] = useState('');
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [importSummary, setImportSummary] = useState<string | null>(null);

  // Unified Test Editor State: null = list mode, 'NEW' = create test mode, LabTest = edit test mode
  const [activeEditorTest, setActiveEditorTest] = useState<LabTest | null | 'NEW'>(null);
  const [deleteConfirmTest, setDeleteConfirmTest] = useState<LabTest | null>(null);
  const [deleteSuccessToast, setDeleteSuccessToast] = useState<string | null>(null);
  
  // Inline parameter expanded row state
  const [expandedTestId, setExpandedTestId] = useState<string | null>(null);
  const [draggedParamIndex, setDraggedParamIndex] = useState<number | null>(null);
  const [dragOverParamIndex, setDragOverParamIndex] = useState<number | null>(null);

  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Inactive'>('All');

  const categories = useMemo(() => getTestInventoryCategories(tests), [tests]);
  const availableLetters = useMemo(() => getTestInventoryLetters(tests), [tests]);

  const filteredTests = useMemo(() => {
    return filterAndSortTestInventory(
      tests,
      searchQuery,
      selectedCategory,
      selectedLetter,
      statusFilter
    );
  }, [tests, statusFilter, selectedCategory, selectedLetter, searchQuery]);

  const handleExportCSV = () => {
    const csvData = exportTestsToCSV(tests.filter((t) => t.active !== false));
    const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LabNexusPro_Tests_Library_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setCsvRawText(content);
    };
    reader.readAsText(file);
  };

  const handleProcessCSV = () => {
    if (!csvRawText.trim()) return;

    const { tests: parsedTests, errors } = parseCSVToTests(csvRawText);
    setCsvErrors(errors);

    if (parsedTests.length > 0) {
      importTestsList(parsedTests, replaceExisting);
      setImportSummary(`Successfully imported ${parsedTests.length} tests/profiles with ${parsedTests.reduce((acc, test) => acc + getSafeTestParameters(test).length, 0)} parameters.`);
      setCsvRawText('');
    }
  };

  const handleMoveParamInTest = (testId: string, fromIndex: number, toIndex: number) => {
    const targetTest = tests.find((t) => t.id === testId);
    if (!targetTest) return;
    if (!Array.isArray(targetTest.parameters)) return;
    const validParameters = getSafeTestParameters(targetTest);
    if (
      validParameters.length !== targetTest.parameters.length ||
      toIndex < 0 ||
      toIndex >= targetTest.parameters.length
    ) return;

    const newParams = [...targetTest.parameters];
    const [moved] = newParams.splice(fromIndex, 1);
    newParams.splice(toIndex, 0, moved);

    const reordered = newParams.map((p, idx) => ({
      ...p,
      parameterOrder: idx + 1,
    }));

    updateTest(testId, { parameters: reordered });
  };

  const handleToggleParamActive = (testId: string, paramId: string, active: boolean) => {
    const targetTest = tests.find((t) => t.id === testId);
    if (!targetTest || !Array.isArray(targetTest.parameters) || typeof paramId !== 'string') return;
    const updated = targetTest.parameters.map((parameter) =>
      parameter && typeof parameter === 'object' && parameter.id === paramId
        ? { ...parameter, active }
        : parameter
    );
    updateTest(testId, { parameters: updated });
  };

  const handleDeleteTest = (id: string) => {
    const deletedName = safeCatalogString(deleteConfirmTest?.testName) || 'Test';
    deleteTest(id);
    setDeleteConfirmTest(null);
    setDeleteSuccessToast(`"${deletedName}" has been permanently deleted from catalogue.`);
    setTimeout(() => {
      setDeleteSuccessToast(null);
    }, 4500);
  };

  // If in Add / Edit Test Mode, display the dedicated full-page Test Editor
  if (activeEditorTest !== null) {
    return (
      <TestEditorView
        test={activeEditorTest === 'NEW' ? null : activeEditorTest}
        onSave={(savedTest) => {
          if (activeEditorTest === 'NEW') {
            addTest(savedTest);
          } else {
            updateTest(savedTest.id, savedTest);
          }
          setActiveEditorTest(null);
        }}
        onCancel={() => setActiveEditorTest(null)}
        existingCategories={categories}
        currencySymbol={settings.currencySymbol}
      />
    );
  }

  return (
    <div className="space-y-4 pb-20 md:pb-8">
      {/* Top Header */}
      <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-teal-700" />
            <span>Test Inventory</span>
            <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600">
              {filteredTests.length} tests
            </span>
          </h2>
          <p className="text-xs text-slate-500">
            Pathology tests & profiles catalogue, biological reference ranges, price & active status
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              loadStandardTests();
            }}
            className="flex items-center gap-1.5 px-3 py-2 border border-teal-200 bg-teal-50/70 hover:bg-teal-100/80 text-teal-800 rounded-lg text-xs font-semibold shadow-2xs transition-colors"
            title="Reload or sync standard pathology catalog with all 215 tests and profiles"
          >
            <Sparkles className="w-4 h-4 text-teal-600" />
            <span>Sync Standard Catalog</span>
          </button>

          <button
            onClick={() => setActiveTab('csv-import')}
            className="flex items-center gap-1.5 px-3 py-2 border border-slate-300 hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-700 transition-colors"
          >
            <Upload className="w-4 h-4 text-teal-700" />
            <span>Import CSV</span>
          </button>

          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-2 border border-slate-300 hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-700 transition-colors"
          >
            <Download className="w-4 h-4 text-slate-600" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={() => setActiveEditorTest('NEW')}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#00695C] hover:bg-[#004D40] text-white rounded-lg text-xs font-semibold shadow-xs transition-all active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Add Test / Profile</span>
          </button>
        </div>
      </div>

      {/* Delete Confirmation Toast */}
      {deleteSuccessToast && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-xs text-emerald-800 font-bold flex items-center justify-between shadow-2xs animate-in fade-in">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{deleteSuccessToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setDeleteSuccessToast(null)}
            className="text-emerald-700 hover:text-emerald-900 p-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search test by name, profile, parameter or category..."
              value={searchQuery || ''}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
            />
          </div>

          {/* Active / Inactive Status Filter */}
          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-xs shrink-0 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setStatusFilter('All')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
                statusFilter === 'All' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({tests.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('Active')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
                statusFilter === 'Active' ? 'bg-teal-700 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Active ({tests.filter((t) => t.active !== false).length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('Inactive')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
                statusFilter === 'Inactive' ? 'bg-rose-700 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Inactive ({tests.filter((t) => t.active === false).length})
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                selectedCategory === cat
                  ? 'bg-teal-800 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* A-Z Alphabet Quick Bar */}
        <div className="flex items-center gap-1 overflow-x-auto pt-1.5 border-t border-slate-100 text-[11px] no-scrollbar">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1 shrink-0">A-Z:</span>
          {availableLetters.map((letter) => (
            <button
              key={letter}
              type="button"
              onClick={() => setSelectedLetter(letter)}
              className={`min-w-6 h-6 px-1.5 rounded flex items-center justify-center font-bold transition-colors ${
                selectedLetter === letter
                  ? 'bg-amber-500 text-white shadow-2xs'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {letter}
            </button>
          ))}
        </div>
      </div>

      {/* Tests Listing Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold text-xs">
                <th className="py-2.5 px-3">Test Name</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Parameters & Ref. Range</th>
                <th className="py-2.5 px-3">Price</th>
                <th className="py-2.5 px-3 text-center">Active</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-4 text-center">
                    <div className="max-w-md mx-auto space-y-3">
                      <FlaskConical className="w-10 h-10 text-slate-300 mx-auto" />
                      <div>
                        <h4 className="text-sm font-bold text-slate-700">No Tests in Catalogue</h4>
                        <p className="text-xs text-slate-400 mt-1">
                          {searchQuery
                            ? `No test matching "${searchQuery}"`
                            : 'Test catalogue is empty. You can add custom tests or load the complete standard clinical catalog (215 pathology tests & profiles).'}
                        </p>
                      </div>
                      {!searchQuery && (
                        <div className="flex items-center justify-center gap-2 pt-1">
                          <button
                            onClick={loadStandardTests}
                            className="px-3.5 py-1.5 bg-[#00695C] hover:bg-[#004D40] text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
                          >
                            Load Full Standard Catalog (215 Tests)
                          </button>
                          <button
                            onClick={() => setActiveEditorTest('NEW')}
                            className="px-3.5 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold transition-colors"
                          >
                            + Add Custom Test
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredTests.map((test) => {
                const testName = safeCatalogString(test.testName);
                const category = safeCatalogString(test.category);
                const testParameters = getSafeTestParameters(test);
                return (
                <React.Fragment key={test.id}>
                <tr className={`hover:bg-slate-50/70 transition-colors ${test.active === false ? 'opacity-60 bg-slate-50/40' : ''}`}>
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                      <span>{testName}</span>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        test.type === 'PROFILE' ? 'bg-amber-100 text-amber-800' : 'bg-teal-50 text-teal-800 border border-teal-200'
                      }`}>
                        {test.type}
                      </span>
                      {testParameters.some((parameter) => getParamFormulaDescription(parameter.parameterName)) && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-bold flex items-center gap-1" title="Contains clinical auto-calculations">
                          <Calculator className="w-3 h-3 text-amber-600" />
                          <span>Auto-Calc</span>
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">ID: {test.id}</div>
                  </td>

                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                      {category}
                    </span>
                  </td>

                  <td className="py-2.5 px-3">
                    <div className="space-y-1">
                      {testParameters.slice(0, 4).map((p) => {
                        const formula = getParamFormulaDescription(p.parameterName);
                        return (
                          <div key={p.id} className="text-[11px] text-slate-700 flex flex-wrap items-center gap-1.5">
                            <span className="font-medium">{safeCatalogString(p.parameterName)}</span>
                            <span className="text-slate-400 text-[10px]">({safeCatalogString(p.unit) || 'unitless'})</span>
                            <span className="font-mono text-[10px] text-teal-700">M: {safeCatalogString(p.maleRange) || 'N/A'} | F: {safeCatalogString(p.femaleRange) || 'N/A'}</span>
                            {formula && (
                              <span className="px-1.5 py-0.2 rounded bg-amber-100/80 text-amber-900 text-[9px] font-mono font-semibold" title={`Auto-Calculated formula: ${formula}`}>
                                ⚡ {formula}
                              </span>
                            )}
                          </div>
                        );
                      })}
                      {testParameters.length > 4 && (
                        <div className="text-[10px] text-slate-400 font-medium">
                          + {testParameters.length - 4} more parameters in profile
                        </div>
                      )}
                    </div>
                  </td>

                  <td className="py-2.5 px-3 whitespace-nowrap font-mono font-bold text-slate-900">
                    {settings.currencySymbol}{test.price}
                  </td>

                  <td className="py-2.5 px-3 text-center whitespace-nowrap">
                    <label className="inline-flex items-center justify-center cursor-pointer gap-1.5 select-none" title={test.active !== false ? 'Active (Click to deactivate)' : 'Inactive (Click to activate)'}>
                      <input
                        type="checkbox"
                        checked={test.active !== false}
                        onChange={(e) => updateTest(test.id, { active: e.target.checked })}
                        className="w-4 h-4 text-teal-600 rounded border-slate-300 focus:ring-teal-500 cursor-pointer"
                      />
                      <span className={`text-[11px] font-semibold ${test.active !== false ? 'text-teal-700' : 'text-slate-400'}`}>
                        {test.active !== false ? 'Active' : 'Inactive'}
                      </span>
                    </label>
                  </td>

                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5">
                      {/* View & Reorder Parameters button */}
                      <button
                        type="button"
                        onClick={() => setExpandedTestId(expandedTestId === test.id ? null : test.id)}
                        className={`px-2 py-1 rounded text-xs font-semibold flex items-center gap-1 border transition-colors ${
                          expandedTestId === test.id
                            ? 'bg-teal-700 text-white border-teal-800 shadow-2xs'
                            : 'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100'
                        }`}
                        title="View & Reorder Parameters (Drag / Up - Down)"
                      >
                        <GripVertical className="w-3.5 h-3.5" />
                        <span>Params ({testParameters.length})</span>
                        {expandedTestId === test.id ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      </button>

                      {/* Edit Test & Parameters button */}
                      <button
                        type="button"
                        onClick={() => setActiveEditorTest(test)}
                        className="px-2 py-1 rounded hover:bg-teal-50 text-teal-700 hover:text-teal-900 border border-slate-200 hover:border-teal-300 transition-colors flex items-center gap-1 text-xs font-semibold"
                        title="Edit Test & Parameters"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      {/* Delete Test button */}
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmTest(test)}
                        className="p-1.5 rounded hover:bg-rose-50 text-rose-600 hover:text-rose-800 border border-slate-200 hover:border-rose-300 transition-colors flex items-center gap-1"
                        title="Delete test"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>

                {/* Inline Parameter Reorder Accordion Drawer */}
                {expandedTestId === test.id && (
                  <tr className="bg-slate-50/90 border-b border-teal-200 animate-in fade-in duration-100">
                    <td colSpan={6} className="p-3 sm:p-4">
                      <div className="bg-white rounded-xl border border-teal-200 shadow-xs p-3.5 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                              <Layers className="w-4 h-4 text-teal-700" />
                              <span>Parameters in {testName}</span>
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
                              {testParameters.length} parameters
                            </span>
                            <span className="text-[11px] text-slate-500">
                              · Drag (<GripVertical className="w-3 h-3 inline text-slate-400" />) or click <strong>Up (↑) / Down (↓)</strong> to reorder report sequence
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 self-end sm:self-auto">
                            <button
                              type="button"
                              onClick={() => setActiveEditorTest(test)}
                              className="px-2.5 py-1 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs font-semibold flex items-center gap-1 shadow-2xs transition-colors"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Full Editor</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setExpandedTestId(null)}
                              className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                              title="Close parameter list"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Parameter draggable and up/down list */}
                        <div className="space-y-1.5">
                          {testParameters.map((param, pIdx) => {
                            const isFirst = pIdx === 0;
                            const isLast = pIdx === testParameters.length - 1;
                            const formula = getParamFormulaDescription(param.parameterName);
                            const isDragging = draggedParamIndex === pIdx;
                            const isOver = dragOverParamIndex === pIdx;

                            return (
                              <div
                                key={`tm-param-${test.id}-${param.id || pIdx}-${pIdx}`}
                                draggable
                                onDragStart={(e) => {
                                  setDraggedParamIndex(pIdx);
                                  e.dataTransfer.effectAllowed = 'move';
                                  e.dataTransfer.setData('text/plain', String(pIdx));
                                }}
                                onDragOver={(e) => {
                                  e.preventDefault();
                                  e.dataTransfer.dropEffect = 'move';
                                  if (dragOverParamIndex !== pIdx) setDragOverParamIndex(pIdx);
                                }}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  if (draggedParamIndex !== null && draggedParamIndex !== pIdx) {
                                    handleMoveParamInTest(test.id, draggedParamIndex, pIdx);
                                  }
                                  setDraggedParamIndex(null);
                                  setDragOverParamIndex(null);
                                }}
                                onDragEnd={() => {
                                  setDraggedParamIndex(null);
                                  setDragOverParamIndex(null);
                                }}
                                className={`p-2 rounded-lg border flex items-center justify-between gap-2 text-xs transition-all select-none ${
                                  param.active === false
                                    ? 'opacity-65 bg-slate-50/80 border-dashed border-slate-300'
                                    : isDragging
                                    ? 'opacity-40 border-teal-500 bg-teal-50'
                                    : isOver
                                    ? 'border-teal-600 bg-teal-50 ring-1 ring-teal-500'
                                    : 'bg-slate-50/70 border-slate-200 hover:bg-white hover:border-slate-300'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <div
                                    className="cursor-grab active:cursor-grabbing p-1 rounded hover:bg-slate-200 text-slate-400 hover:text-slate-700 transition-colors"
                                    title="Drag to reorder parameter"
                                  >
                                    <GripVertical className="w-4 h-4" />
                                  </div>
                                  <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 font-mono font-bold text-[10px] flex items-center justify-center shrink-0">
                                    {pIdx + 1}
                                  </span>

                                  {/* Active / Inactive Checkbox */}
                                  <label
                                    className={`flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-bold cursor-pointer select-none transition-all shrink-0 ${
                                      param.active !== false
                                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                        : 'bg-slate-100 text-slate-400 border-slate-200 line-through hover:bg-slate-200'
                                    }`}
                                    title={param.active !== false ? "Active (Included in reports)" : "Inactive (Hidden from reports)"}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={param.active !== false}
                                      onChange={(e) => handleToggleParamActive(test.id, param.id, e.target.checked)}
                                      className="rounded text-teal-600 focus:ring-teal-500 w-3 h-3 cursor-pointer"
                                    />
                                    <span>{param.active !== false ? 'Active' : 'Inactive'}</span>
                                  </label>

                                  <span className={`font-bold truncate ${param.active === false ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                                    {safeCatalogString(param.parameterName)}
                                  </span>
                                  <span className="text-[10px] font-mono text-slate-500 bg-white px-1.5 py-0.2 rounded border border-slate-200 shrink-0">
                                    {safeCatalogString(param.unit) || 'unitless'}
                                  </span>
                                  <span className="text-[10px] font-mono text-teal-800 hidden md:inline truncate">
                                    M: {safeCatalogString(param.maleRange) || 'N/A'} | F: {safeCatalogString(param.femaleRange) || 'N/A'}
                                  </span>
                                  {formula && (
                                    <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 font-mono font-bold hidden sm:flex items-center gap-1 shrink-0" title={formula}>
                                      <Calculator className="w-2.5 h-2.5 text-amber-700" />
                                      <span>Auto-Calc</span>
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    disabled={isFirst}
                                    onClick={() => handleMoveParamInTest(test.id, pIdx, pIdx - 1)}
                                    className={`p-1 rounded transition-colors ${
                                      isFirst
                                        ? 'text-slate-200 cursor-not-allowed'
                                        : 'text-slate-600 hover:text-teal-800 hover:bg-teal-100 bg-white border border-slate-200'
                                    }`}
                                    title={isFirst ? 'Already at top' : 'Move Up (↑)'}
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isLast}
                                    onClick={() => handleMoveParamInTest(test.id, pIdx, pIdx + 1)}
                                    className={`p-1 rounded transition-colors ${
                                      isLast
                                        ? 'text-slate-200 cursor-not-allowed'
                                        : 'text-slate-600 hover:text-teal-800 hover:bg-teal-100 bg-white border border-slate-200'
                                    }`}
                                    title={isLast ? 'Already at bottom' : 'Move Down (↓)'}
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
                </React.Fragment>
              );
              }))}
            </tbody>
          </table>
        </div>
      </div>

      {/* CSV Import Modal */}
      {isCsvModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl w-full max-w-xl shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="bg-[#004D40] text-white px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-teal-300" />
                <h3 className="text-sm font-bold">Import Laboratory Tests (CSV)</h3>
              </div>
              <button
                onClick={() => {
                  setIsCsvModalOpen(false);
                  setImportSummary(null);
                  setCsvErrors([]);
                }}
                className="p-1 rounded-lg text-teal-200 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-slate-600">
                <p className="font-semibold text-slate-800 mb-1">Expected CSV Column Header Format:</p>
                <code className="text-[10px] bg-white p-1 rounded border border-slate-200 block overflow-x-auto font-mono">
                  ID,Type,Category,SubCategory,TestName,ParameterName,Unit,MaleRange,FemaleRange,Price,ParameterOrder,ResultType,ResultOptions,Active
                </code>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Upload CSV File from Device
                </label>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFileUpload}
                  className="block w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-teal-50 file:text-teal-800 hover:file:bg-teal-100 cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Or Paste CSV Data Directly:
                </label>
                <textarea
                  rows={4}
                  value={csvRawText || ''}
                  onChange={(e) => setCsvRawText(e.target.value)}
                  placeholder="Paste CSV rows here..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-mono text-[11px] focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="replace-checkbox"
                  checked={replaceExisting}
                  onChange={(e) => setReplaceExisting(e.target.checked)}
                  className="rounded text-teal-600 focus:ring-teal-500"
                />
                <label htmlFor="replace-checkbox" className="text-slate-700 font-medium">
                  Replace all existing tests (unchecked = merge/update)
                </label>
              </div>

              {importSummary && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 font-medium">
                  {importSummary}
                </div>
              )}

              {csvErrors.length > 0 && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 max-h-32 overflow-y-auto">
                  <p className="font-bold">Errors found in CSV:</p>
                  <ul className="list-disc pl-4 mt-1 space-y-0.5 text-[11px]">
                    {csvErrors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCsvModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 font-semibold"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={!csvRawText.trim()}
                  onClick={handleProcessCSV}
                  className={`px-4 py-2 rounded-lg font-semibold text-white shadow-xs transition-all ${
                    !csvRawText.trim()
                      ? 'bg-slate-300 cursor-not-allowed'
                      : 'bg-[#00695C] hover:bg-[#004D40]'
                  }`}
                >
                  Process & Import
                </button>
              </div>
            </div>
          </div>
        </div>
      )}


      {/* Permanent Delete Test Confirmation Modal */}
      {deleteConfirmTest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-100">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-rose-200 text-center space-y-4 animate-in zoom-in-95 duration-150">
            <div className="w-14 h-14 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto shadow-inner">
              <Trash2 className="w-7 h-7" />
            </div>
            
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                Permanent Delete Warning
              </span>
              <h4 className="text-base font-bold text-slate-900 mt-1.5">
                Are you sure you want to permanently delete this test?
              </h4>
              <p className="text-xs text-slate-600 mt-1">
                This test will be <strong>permanently deleted</strong> from the laboratory catalogue and cannot be recovered.
              </p>
            </div>

            {/* Test Summary Box */}
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-left space-y-1.5 text-xs">
              <div className="flex items-center justify-between font-bold text-slate-900">
                <span className="truncate">{safeCatalogString(deleteConfirmTest.testName)}</span>
                <span className="font-mono text-teal-800">{settings.currencySymbol}{deleteConfirmTest.price}</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <span className="bg-white px-2 py-0.5 rounded border border-slate-200 font-medium">
                  {safeCatalogString(deleteConfirmTest.category)}
                </span>
                <span>·</span>
                <span>{getSafeTestParameters(deleteConfirmTest).length} Parameters</span>
                <span>·</span>
                <span className="font-mono">ID: {deleteConfirmTest.id}</span>
              </div>
            </div>

            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setDeleteConfirmTest(null)}
                className="w-1/2 px-4 py-2.5 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeleteTest(deleteConfirmTest.id)}
                className="w-1/2 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white rounded-xl text-xs font-bold shadow-md shadow-rose-600/20 flex items-center justify-center gap-1.5 transition-all"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Permanently</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
