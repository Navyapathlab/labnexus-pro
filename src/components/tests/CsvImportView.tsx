import React, { useState, useMemo } from 'react';
import { useLab } from '../../context/LabContext';
import { 
  FileSpreadsheet, 
  Upload, 
  Download, 
  CheckCircle2, 
  AlertTriangle, 
  FileText, 
  Layers, 
  ArrowRight, 
  ArrowLeft,
  Check, 
  RefreshCw, 
  Search, 
  IndianRupee,
  FileCode,
  Sparkles,
  HelpCircle,
  X
} from 'lucide-react';
import { LabTest } from '../../types';
import { exportTestsToCSV, parseCSVToTests } from '../../utils/csvHandler';

const SAMPLE_CSV_TEMPLATE = `ID,Type,Category,SubCategory,TestName,ParameterName,Unit,MaleRange,FemaleRange,Price,ParameterOrder,ResultType,ResultOptions,Active
t-cbc,PROFILE,Hematology,,Complete Blood Count (CBC),Hemoglobin (Hb),g/dL,13.0 - 17.0,12.0 - 15.0,350,1,Number,,Yes
t-cbc,PROFILE,Hematology,,Complete Blood Count (CBC),Total Leukocyte Count (TLC),/cumm,4000 - 11000,4000 - 11000,350,2,Number,,Yes
t-cbc,PROFILE,Hematology,,Complete Blood Count (CBC),Platelet Count,lakh/cumm,1.5 - 4.5,1.5 - 4.5,350,3,Number,,Yes
t-kft,PROFILE,Biochemistry,,Kidney Function Test (KFT),Blood Urea,mg/dL,15 - 45,15 - 45,450,1,Number,,Yes
t-kft,PROFILE,Biochemistry,,Kidney Function Test (KFT),Serum Creatinine,mg/dL,0.7 - 1.3,0.6 - 1.1,450,2,Number,,Yes
t-glu-f,TEST,Biochemistry,,Blood Glucose (Fasting),Blood Glucose (Fasting),mg/dL,70 - 99,70 - 99,80,1,Number,,Yes
t-hba1c,TEST,Biochemistry,,HbA1c (Glycated Hemoglobin),HbA1c,%,4.0 - 5.6,4.0 - 5.6,450,1,Number,,Yes
t-bgroup,TEST,Hematology,,Blood Group & Rh Type,Blood Group,,A+ / B+ / O+ / AB+,A+ / B+ / O+ / AB+,100,1,Dropdown,"A+;A-;B+;B-;AB+;AB-;O+;O-",Yes
t-dengue,TEST,Serology,,Dengue NS1 Antigen,Dengue NS1 Antigen,,Negative,Negative,600,1,Positive/Negative,"Negative;Positive",Yes`;

export const CsvImportView: React.FC<{ onComplete?: () => void }> = ({ onComplete }) => {
  const { tests, importTestsList, settings, setActiveTab, t } = useLab();

  const [inputMode, setInputMode] = useState<'upload' | 'paste'>('upload');
  const [csvContent, setCsvContent] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [replaceMode, setReplaceMode] = useState<boolean>(false);
  const [searchPreview, setSearchPreview] = useState<string>('');
  const [importSuccessMessage, setImportSuccessMessage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Parse CSV in real time whenever csvContent changes
  const { parsedTests, errors, totalRows } = useMemo(() => {
    if (!csvContent.trim()) {
      return { parsedTests: [] as LabTest[], errors: [] as string[], totalRows: 0 };
    }
    const lines = csvContent.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const { tests: pTests, errors: pErrors } = parseCSVToTests(csvContent);
    return {
      parsedTests: pTests,
      errors: pErrors,
      totalRows: lines.length > 0 ? lines.length - 1 : 0, // exclude header
    };
  }, [csvContent]);

  // Flatten parameters for row-by-row preview
  const flatParameters = useMemo(() => {
    const list: Array<{
      testId: string;
      testName: string;
      category: string;
      type: string;
      price: number;
      paramName: string;
      unit: string;
      maleRange: string;
      femaleRange: string;
      resultType: string;
      isUpdate: boolean;
    }> = [];

    const existingTestNames = new Set(tests.filter(t => t.active).map(t => t.testName.toLowerCase()));

    parsedTests.forEach((test) => {
      const isUpdate = existingTestNames.has(test.testName.toLowerCase());
      test.parameters.forEach((param) => {
        list.push({
          testId: test.id,
          testName: test.testName,
          category: test.category,
          type: test.type,
          price: test.price,
          paramName: param.parameterName,
          unit: param.unit,
          maleRange: param.maleRange,
          femaleRange: param.femaleRange,
          resultType: param.resultType,
          isUpdate,
        });
      });
    });

    return list;
  }, [parsedTests, tests]);

  const filteredPreviewList = useMemo(() => {
    if (!searchPreview.trim()) return flatParameters;
    const q = searchPreview.toLowerCase();
    return flatParameters.filter(
      (item) =>
        item.testName.toLowerCase().includes(q) ||
        item.paramName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [flatParameters, searchPreview]);

  const handleFileUpload = (file: File) => {
    setFileName(file.name);
    setImportSuccessMessage(null);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      setCsvContent(text);
    };
    reader.readAsText(file);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileUpload(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileUpload(file);
  };

  const handleLoadSample = () => {
    setCsvContent(SAMPLE_CSV_TEMPLATE);
    setFileName('LabNexusPro_Standard_Tests_Pack.csv');
    setImportSuccessMessage(null);
  };

  const handleExportCurrent = () => {
    const csvStr = exportTestsToCSV(tests.filter(t => t.active));
    const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LabNexusPro_Live_Database_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([SAMPLE_CSV_TEMPLATE], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LabNexusPro_CSV_Template.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCommitImport = () => {
    if (parsedTests.length === 0) return;

    if (replaceMode) {
      if (!window.confirm('Replace entire active test catalog with this CSV? Previous custom tests not in this file will be replaced.')) {
        return;
      }
    }

    importTestsList(parsedTests, replaceMode);
    const totalParams = parsedTests.reduce((acc, t) => acc + t.parameters.length, 0);
    setImportSuccessMessage(
      `Successfully ${replaceMode ? 'replaced catalog with' : 'updated/merged'} ${parsedTests.length} tests & profiles (${totalParams} parameters).`
    );

    if (onComplete) {
      setTimeout(() => onComplete(), 1800);
    }
  };

  return (
    <div className="space-y-5 pb-20 md:pb-8 max-w-6xl mx-auto">
      {/* Top Banner & Header */}
      <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
              Bulk Database Management
            </span>
            <span className="text-xs text-slate-400 font-mono">
              Live Database: {tests.filter(t => t.active).length} tests
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 mt-1 flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-teal-700" />
            <span>Pathology Tests & Reference Ranges CSV Import</span>
          </h2>
          <p className="text-xs text-slate-500 max-w-2xl">
            Import, validate, and bulk update test parameters, pricing, units, and male/female reference intervals using standard spreadsheet CSV format.
          </p>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => {
              if (onComplete) onComplete();
              else setActiveTab('tests');
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Tests</span>
          </button>

          <button
            onClick={handleDownloadTemplate}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold transition-colors"
            title="Download CSV format template"
          >
            <Download className="w-3.5 h-3.5 text-teal-700" />
            <span>Template</span>
          </button>

          <button
            onClick={handleExportCurrent}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold transition-colors"
            title="Export all current tests to CSV"
          >
            <Download className="w-3.5 h-3.5 text-slate-600" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Success Notification */}
      {importSuccessMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 flex items-center justify-between animate-in fade-in duration-200">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <p className="text-xs font-bold">{importSuccessMessage}</p>
              <p className="text-[11px] text-emerald-700">The local pathology database has been updated immediately.</p>
            </div>
          </div>
          <button
            onClick={() => setActiveTab('tests')}
            className="px-3 py-1 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700"
          >
            View in Test Catalog
          </button>
        </div>
      )}

      {/* Two-Column Top Controls: Upload/Input on Left, Import Settings & Validation on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: File Selection / Paste (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <span className="font-bold text-xs text-slate-800">1. Select CSV Data Source</span>
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg text-xs font-medium">
              <button
                type="button"
                onClick={() => setInputMode('upload')}
                className={`px-3 py-1 rounded-md transition-colors ${
                  inputMode === 'upload' ? 'bg-white font-semibold text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Upload File
              </button>
              <button
                type="button"
                onClick={() => setInputMode('paste')}
                className={`px-3 py-1 rounded-md transition-colors ${
                  inputMode === 'paste' ? 'bg-white font-semibold text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Paste Text
              </button>
            </div>
          </div>

          {inputMode === 'upload' ? (
            <div>
              {/* Drag and Drop Box */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer ${
                  isDragging
                    ? 'border-teal-600 bg-teal-50/60'
                    : 'border-slate-300 hover:border-teal-500 bg-slate-50/50 hover:bg-slate-50'
                }`}
                onClick={() => document.getElementById('csv-file-input')?.click()}
              >
                <input
                  id="csv-file-input"
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileInputChange}
                  className="hidden"
                />
                <div className="w-12 h-12 mx-auto rounded-full bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 mb-2">
                  <Upload className="w-6 h-6" />
                </div>
                <p className="text-xs font-bold text-slate-800">
                  {fileName ? fileName : 'Click to select CSV or drag and drop file here'}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Supports comma-separated values (.csv) with headers
                </p>
              </div>

              {/* Sample Loader */}
              <div className="flex items-center justify-between pt-2">
                <span className="text-[11px] text-slate-400">Want to test with standard lab tests?</span>
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="flex items-center gap-1 text-[11px] font-semibold text-[#00695C] hover:text-[#004D40]"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Load Sample Test Pack</span>
                </button>
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-slate-700 text-xs font-semibold mb-1">
                Paste CSV Rows Directly
              </label>
              <textarea
                rows={6}
                value={csvContent || ''}
                onChange={(e) => setCsvContent(e.target.value)}
                placeholder="ID,Type,Category,SubCategory,TestName,ParameterName,Unit,MaleRange,FemaleRange,Price,ParameterOrder,ResultType,ResultOptions,Active..."
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-mono text-[11px] focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
              <div className="flex justify-between items-center mt-1">
                <span className="text-[10px] text-slate-400 font-mono">
                  {csvContent.length} characters
                </span>
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="flex items-center gap-1 text-[11px] font-semibold text-[#00695C]"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Insert Sample CSV Template</span>
                </button>
              </div>
            </div>
          )}

          {/* Expected CSV Header Reference */}
          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 mb-1">
              <span>Required CSV Header Schema:</span>
              <span className="text-teal-700 font-normal">14 Columns</span>
            </div>
            <code className="text-[9.5px] font-mono text-slate-600 block bg-white p-2 rounded border border-slate-200 overflow-x-auto whitespace-nowrap">
              ID, Type, Category, SubCategory, TestName, ParameterName, Unit, MaleRange, FemaleRange, Price, ParameterOrder, ResultType, ResultOptions, Active
            </code>
          </div>
        </div>

        {/* Right Column: Validation Summary & Mode Options (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-xl p-5 border border-slate-200 shadow-xs flex flex-col justify-between space-y-4">
          <div>
            <div className="border-b border-slate-100 pb-3">
              <span className="font-bold text-xs text-slate-800">2. Validation & Mode Options</span>
            </div>

            {/* Validation Metrics */}
            <div className="grid grid-cols-2 gap-2.5 mt-3">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-[10px] text-slate-500 block uppercase">Parsed Tests</span>
                <span className="text-xl font-bold font-mono text-slate-900">
                  {parsedTests.length}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  {parsedTests.filter(t => t.type === 'PROFILE').length} profiles, {parsedTests.filter(t => t.type === 'TEST').length} single
                </span>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-[10px] text-slate-500 block uppercase">Total Parameters</span>
                <span className="text-xl font-bold font-mono text-teal-800">
                  {flatParameters.length}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  Across {totalRows} CSV lines
                </span>
              </div>
            </div>

            {/* Import Mode Radio selection */}
            <div className="mt-4 space-y-2">
              <span className="text-xs font-semibold text-slate-700 block">Import Mode:</span>

              <label
                className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                  !replaceMode
                    ? 'border-teal-600 bg-teal-50/50'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="import-mode"
                  checked={!replaceMode}
                  onChange={() => setReplaceMode(false)}
                  className="mt-0.5 text-teal-600 focus:ring-teal-500"
                />
                <div className="text-xs">
                  <span className="font-bold text-slate-900 block">Update & Merge (Recommended)</span>
                  <span className="text-[11px] text-slate-500">
                    Updates existing tests with new prices/ranges and adds newly introduced tests without deleting existing tests.
                  </span>
                </div>
              </label>

              <label
                className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                  replaceMode
                    ? 'border-rose-500 bg-rose-50/50'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="import-mode"
                  checked={replaceMode}
                  onChange={() => setReplaceMode(true)}
                  className="mt-0.5 text-rose-600 focus:ring-rose-500"
                />
                <div className="text-xs">
                  <span className="font-bold text-slate-900 block">Replace Entire Database</span>
                  <span className="text-[11px] text-slate-500">
                    Wipes the test catalog and initializes solely with the tests present in this CSV file.
                  </span>
                </div>
              </label>
            </div>

            {/* Error notifications */}
            {errors.length > 0 && (
              <div className="mt-3 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-xs">
                <div className="flex items-center gap-1.5 font-bold mb-1">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  <span>Validation Warnings ({errors.length}):</span>
                </div>
                <ul className="list-disc pl-4 text-[11px] space-y-0.5 max-h-24 overflow-y-auto">
                  {errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Commit Button */}
          <div className="pt-3 border-t border-slate-100">
            <button
              type="button"
              disabled={parsedTests.length === 0}
              onClick={handleCommitImport}
              className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-bold shadow-sm transition-all ${
                parsedTests.length === 0
                  ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                  : replaceMode
                  ? 'bg-rose-600 hover:bg-rose-700 text-white active:scale-98'
                  : 'bg-[#00695C] hover:bg-[#004D40] text-white active:scale-98'
              }`}
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>
                Commit Import ({parsedTests.length} Tests · {flatParameters.length} Parameters)
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Row-by-Row Validation & Database Preview */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <span>3. CSV Validation & Parameter Preview</span>
              <span className="text-xs font-mono font-normal px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                {flatParameters.length} total rows
              </span>
            </h3>
            <p className="text-[11px] text-slate-500">
              Inspect test parameters, male/female limits, pricing, and update status before applying changes.
            </p>
          </div>

          <div className="relative min-w-[240px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter preview rows..."
              value={searchPreview || ''}
              onChange={(e) => setSearchPreview(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-teal-600"
            />
          </div>
        </div>

        {flatParameters.length === 0 ? (
          <div className="text-center py-12 px-4 text-slate-400 text-xs">
            <FileSpreadsheet className="w-10 h-10 mx-auto mb-2 text-slate-300" />
            <p className="font-semibold text-slate-700">No CSV Data Loaded</p>
            <p className="mt-1">Upload a CSV file or load the sample test pack above to view validation preview.</p>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 bg-slate-100/95 backdrop-blur-xs text-slate-600 font-semibold border-b border-slate-200 z-10">
                <tr>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Test Name</th>
                  <th className="py-2.5 px-3">Parameter Name</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Unit</th>
                  <th className="py-2.5 px-3">Male Range</th>
                  <th className="py-2.5 px-3">Female Range</th>
                  <th className="py-2.5 px-3">Result Type</th>
                  <th className="py-2.5 px-3 text-right">Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPreviewList.map((row, idx) => (
                  <tr key={`${row.testId}-${idx}`} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2 px-3 whitespace-nowrap">
                      {row.isUpdate ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                          <RefreshCw className="w-2.5 h-2.5" />
                          <span>Update</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          <Check className="w-2.5 h-2.5" />
                          <span>New</span>
                        </span>
                      )}
                    </td>

                    <td className="py-2 px-3 font-semibold text-slate-900 whitespace-nowrap">
                      {row.testName}
                    </td>

                    <td className="py-2 px-3 font-medium text-slate-800">
                      {row.paramName}
                    </td>

                    <td className="py-2 px-3 whitespace-nowrap text-slate-600">
                      {row.category}
                    </td>

                    <td className="py-2 px-3 whitespace-nowrap">
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        row.type === 'PROFILE' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
                      }`}>
                        {row.type}
                      </span>
                    </td>

                    <td className="py-2 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {row.unit || '-'}
                    </td>

                    <td className="py-2 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                      {row.maleRange || '-'}
                    </td>

                    <td className="py-2 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                      {row.femaleRange || '-'}
                    </td>

                    <td className="py-2 px-3 whitespace-nowrap text-slate-600 text-[11px]">
                      {row.resultType}
                    </td>

                    <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                      {settings.currencySymbol}{row.price}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
