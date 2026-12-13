/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useRef } from 'react';
import { useLab } from '../../context/LabContext';
import { 
  Users, 
  Stethoscope, 
  Calendar, 
  Search, 
  Printer, 
  FileDown, 
  X, 
  Eye, 
  Phone, 
  Building, 
  Award, 
  IndianRupee, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  Loader2, 
  Filter,
  Check,
  ChevronDown
} from 'lucide-react';
import { PathologyReport, Doctor, Patient } from '../../types';
import { APP_THEMES, AppThemeId } from '../../types/theme';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas-pro';

interface DoctorPatientReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialDoctorId?: string | null;
}

export const DoctorPatientReportModal: React.FC<DoctorPatientReportModalProps> = ({
  isOpen,
  onClose,
  initialDoctorId
}) => {
  const { 
    doctors, 
    patients, 
    reports, 
    settings, 
    setActiveReportForPreview 
  } = useLab();

  const currentThemeId = (settings.theme || 'emerald-teal') as AppThemeId;
  const currentThemeObj = APP_THEMES[currentThemeId] || APP_THEMES['emerald-teal'];

  const printAreaRef = useRef<HTMLDivElement>(null);

  // Default dates: From 1st of current month to Today
  const getInitialDates = () => {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    return {
      from: firstDay.toISOString().slice(0, 10),
      to: today.toISOString().slice(0, 10),
    };
  };

  const initialDates = getInitialDates();
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(initialDoctorId || 'all');
  const [fromDate, setFromDate] = useState<string>(initialDates.from);
  const [toDate, setToDate] = useState<string>(initialDates.to);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Completed' | 'Verified' | 'Pending'>('All');
  const [datePreset, setDatePreset] = useState<'today' | 'yesterday' | 'this_week' | 'this_month' | 'last_30' | 'all'>('this_month');
  
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Update selected doctor when initialDoctorId prop changes
  React.useEffect(() => {
    if (initialDoctorId) {
      setSelectedDoctorId(initialDoctorId);
    }
  }, [initialDoctorId]);

  const activeDoctors = useMemo(() => {
    return doctors.filter((d) => d.active);
  }, [doctors]);

  const selectedDoctor = useMemo(() => {
    if (selectedDoctorId === 'all') return null;
    return activeDoctors.find((d) => d.id === selectedDoctorId) || null;
  }, [selectedDoctorId, activeDoctors]);

  // Handle Quick Date Presets
  const handlePresetChange = (preset: 'today' | 'yesterday' | 'this_week' | 'this_month' | 'last_30' | 'all') => {
    setDatePreset(preset);
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);

    if (preset === 'today') {
      setFromDate(todayStr);
      setToDate(todayStr);
    } else if (preset === 'yesterday') {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      const yStr = y.toISOString().slice(0, 10);
      setFromDate(yStr);
      setToDate(yStr);
    } else if (preset === 'this_week') {
      const startOfWeek = new Date();
      const day = startOfWeek.getDay() || 7;
      startOfWeek.setDate(startOfWeek.getDate() - day + 1);
      setFromDate(startOfWeek.toISOString().slice(0, 10));
      setToDate(todayStr);
    } else if (preset === 'this_month') {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      setFromDate(first.toISOString().slice(0, 10));
      setToDate(todayStr);
    } else if (preset === 'last_30') {
      const past30 = new Date();
      past30.setDate(past30.getDate() - 30);
      setFromDate(past30.toISOString().slice(0, 10));
      setToDate(todayStr);
    } else if (preset === 'all') {
      setFromDate('2020-01-01');
      setToDate(todayStr);
    }
  };

  // Helper to extract date YYYY-MM-DD from report / patient
  const extractDate = (dateStr?: string): string => {
    if (!dateStr) return '';
    if (dateStr.length >= 10 && /^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
      return dateStr.slice(0, 10);
    }
    const parsed = new Date(dateStr);
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
    return '';
  };

  // Filter valid reports matching doctor, date range, search query, and status
  const filteredRecords = useMemo(() => {
    const activePatientIds = new Set(patients.filter((p) => p.active).map((p) => p.id));
    const activePatientRegNos = new Set(patients.filter((p) => p.active).map((p) => p.regNo.toLowerCase().trim()));
    const activePatientNames = new Set(patients.filter((p) => p.active).map((p) => p.name.toLowerCase().trim()));

    return reports.filter((r) => {
      if (!r.active) return false;

      // Patient must still exist in active patients
      const patientValid =
        activePatientIds.has(r.patientId) ||
        (r.patientRegNo && activePatientRegNos.has(r.patientRegNo.toLowerCase().trim())) ||
        (r.patientName && activePatientNames.has(r.patientName.toLowerCase().trim()));
      if (!patientValid) return false;

      // Doctor Filter
      if (selectedDoctorId !== 'all') {
        const matchesDocId = r.refDoctorId === selectedDoctorId;
        const matchesDocName = selectedDoctor && r.refDoctorName && 
          r.refDoctorName.trim().toLowerCase() === selectedDoctor.name.trim().toLowerCase();
        if (!matchesDocId && !matchesDocName) return false;
      }

      // Date Range Filter (compare YYYY-MM-DD)
      const rDate = extractDate(r.sampleDate) || extractDate(r.reportDate) || extractDate(r.createdAt);
      if (rDate) {
        if (fromDate && rDate < fromDate) return false;
        if (toDate && rDate > toDate) return false;
      }

      // Status Filter
      if (statusFilter !== 'All') {
        if (statusFilter === 'Pending') {
          if (r.status !== 'Pending' && r.status !== 'Draft') return false;
        } else if (r.status !== statusFilter) {
          return false;
        }
      }

      // Search Query Filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = (r.patientName || '').toLowerCase().includes(q);
        const matchesReg = (r.patientRegNo || '').toLowerCase().includes(q);
        const matchesReportNo = (r.reportNo || '').toLowerCase().includes(q);
        const matchesMobile = (r.patientMobile || '').includes(q);
        const matchesBill = (r.billNo || '').toLowerCase().includes(q);
        const matchesTest = (r.tests || []).some((t) => t.testName.toLowerCase().includes(q));
        const matchesDoc = (r.refDoctorName || '').toLowerCase().includes(q);

        if (!matchesName && !matchesReg && !matchesReportNo && !matchesMobile && !matchesBill && !matchesTest && !matchesDoc) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      // Sort newest first
      const dateA = a.createdAt || a.reportDate || a.sampleDate;
      const dateB = b.createdAt || b.reportDate || b.sampleDate;
      return dateB.localeCompare(dateA);
    });
  }, [reports, patients, selectedDoctorId, selectedDoctor, fromDate, toDate, statusFilter, searchQuery]);

  // Aggregate statistics
  const summaryStats = useMemo(() => {
    const totalPatients = new Set(filteredRecords.map((r) => r.patientRegNo || r.patientId)).size;
    const totalReports = filteredRecords.length;
    const totalTests = filteredRecords.reduce((sum, r) => sum + (r.tests?.length || 0), 0);
    const totalBilling = filteredRecords.reduce((sum, r) => sum + (r.totalAmount || 0), 0);
    const totalPaid = filteredRecords.reduce((sum, r) => sum + (r.paidAmount || 0), 0);
    const totalDue = filteredRecords.reduce((sum, r) => sum + (r.dueAmount || 0), 0);

    return {
      totalPatients,
      totalReports,
      totalTests,
      totalBilling,
      totalPaid,
      totalDue
    };
  }, [filteredRecords]);

  // Format date nicely for display
  const formatDateDisplay = (dateStr?: string) => {
    if (!dateStr) return '-';
    try {
      const d = new Date(dateStr.split(',')[0]);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  // Print Handler
  const handlePrint = () => {
    window.print();
  };

  // Download PDF Handler
  const handleDownloadPdf = async () => {
    if (!printAreaRef.current) return;
    setIsGeneratingPdf(true);
    setStatusNotice('Generating high-resolution Doctor Statement PDF...');

    try {
      const docName = selectedDoctor ? selectedDoctor.name.replace(/[^a-zA-Z0-9]/g, '_') : 'All_Doctors';
      const filename = `Doctor_Statement_${docName}_${fromDate}_to_${toDate}.pdf`;

      const canvas = await html2canvas(printAreaRef.current, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        logging: false,
        backgroundColor: '#ffffff',
        windowWidth: 794,
      });

      if (canvas.width > 0 && canvas.height > 0) {
        const imgData = canvas.toDataURL('image/jpeg', 0.98);
        const pdf = new jsPDF({
          orientation: 'portrait',
          unit: 'mm',
          format: 'a4',
          compress: true,
        });

        const imgWidthMm = 210;
        const pageHeightMm = 297;
        const imgHeightMm = (canvas.height * imgWidthMm) / canvas.width;

        let heightLeft = imgHeightMm;
        let position = 0;

        pdf.addImage(imgData, 'JPEG', 0, position, imgWidthMm, imgHeightMm, undefined, 'FAST');
        heightLeft -= pageHeightMm;

        while (heightLeft > 0) {
          position = heightLeft - imgHeightMm;
          pdf.addPage('a4', 'portrait');
          pdf.addImage(imgData, 'JPEG', 0, position, imgWidthMm, imgHeightMm, undefined, 'FAST');
          heightLeft -= pageHeightMm;
        }

        pdf.save(filename);
        setStatusNotice('Doctor Statement PDF downloaded successfully!');
        setTimeout(() => setStatusNotice(null), 4000);
      }
    } catch (err) {
      console.error('Doctor Patient PDF error:', err);
      setStatusNotice('PDF generation failed. You can use the Print button as an alternative.');
      setTimeout(() => setStatusNotice(null), 4000);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div id="doctor-patient-modal" className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-slate-100 rounded-2xl w-full max-w-6xl max-h-[92vh] shadow-2xl border border-slate-300 flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        
        {/* MODAL HEADER */}
        <div 
          style={{ backgroundColor: currentThemeObj.primaryDark || currentThemeObj.topbarBg }}
          className="no-print text-white px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 shrink-0 shadow-xs border-b border-white/20 transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/20 border border-white/30 flex items-center justify-center text-white shrink-0">
              <Stethoscope className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-white tracking-tight truncate">
                  Doctor's Patient List & Referral Statement
                </h2>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-black/25 text-white border border-white/20">
                  {filteredRecords.length} Records Found
                </span>
              </div>
              <p className="text-xs text-white/80 truncate">
                View, filter, print and download patients referred by doctor with complete test profiles & billing
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Download PDF Button */}
            <button
              onClick={handleDownloadPdf}
              disabled={isGeneratingPdf || filteredRecords.length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-800 hover:bg-teal-700 text-white text-xs font-semibold border border-teal-600/60 shadow-xs transition-colors disabled:opacity-50"
              title="Download Statement in PDF"
            >
              {isGeneratingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin text-teal-200" />
              ) : (
                <FileDown className="w-4 h-4 text-teal-200" />
              )}
              <span className="hidden sm:inline">Download PDF</span>
            </button>

            {/* Print Button */}
            <button
              onClick={handlePrint}
              disabled={isGeneratingPdf || filteredRecords.length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-[#004D40] text-xs font-bold shadow-xs transition-colors active:scale-95 disabled:opacity-50"
              title="Print Doctor's Patient Statement"
            >
              <Printer className="w-4 h-4 text-[#00695C]" />
              <span>Print</span>
            </button>

            {/* Close Button */}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-teal-800/80 hover:bg-rose-600 text-white transition-colors ml-1 shadow-2xs"
              title="Close (Esc)"
            >
              <X className="w-5 h-5 stroke-[2.5]" />
            </button>
          </div>
        </div>

        {/* STATUS NOTIFICATION BAR */}
        {statusNotice && (
          <div className="no-print bg-emerald-800 text-emerald-100 text-xs py-2 px-4 flex items-center justify-between border-b border-emerald-700 shadow-inner">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>{statusNotice}</span>
            </div>
            <button 
              onClick={() => setStatusNotice(null)} 
              className="text-emerald-300 hover:text-white font-bold ml-2"
            >
              ✕
            </button>
          </div>
        )}

        {/* CONTROLS & FILTERING PANEL */}
        <div className="no-print bg-white border-b border-slate-200 p-3 sm:p-4 space-y-3 shrink-0 shadow-xs">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            
            {/* 1. UPPER COMBO BOX: Select Doctor */}
            <div className="md:col-span-5 space-y-1">
              <label className="block text-xs font-bold text-slate-700 flex items-center gap-1">
                <Stethoscope className="w-3.5 h-3.5 text-teal-700" />
                <span>Select Referring Doctor *</span>
              </label>
              <div className="relative">
                <select
                  value={selectedDoctorId || 'all'}
                  onChange={(e) => setSelectedDoctorId(e.target.value)}
                  className="w-full pl-3 pr-8 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 appearance-none transition-all shadow-2xs cursor-pointer"
                >
                  <option value="all">-- All Referring Doctors --</option>
                  {activeDoctors.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.name} {doc.qualification ? `(${doc.qualification})` : ''} — {doc.centre || 'Clinic'}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* 2. DATE RANGE: From Date */}
            <div className="md:col-span-3 space-y-1">
              <label className="block text-xs font-bold text-slate-700 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-teal-700" />
                <span>From Date</span>
              </label>
              <input
                type="date"
                value={fromDate || ''}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setDatePreset('all');
                }}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 transition-all shadow-2xs"
              />
            </div>

            {/* 3. DATE RANGE: To Date */}
            <div className="md:col-span-3 space-y-1">
              <label className="block text-xs font-bold text-slate-700 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-teal-700" />
                <span>To Date</span>
              </label>
              <input
                type="date"
                value={toDate || ''}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setDatePreset('all');
                }}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 transition-all shadow-2xs"
              />
            </div>

            {/* Reset / Clear */}
            <div className="md:col-span-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedDoctorId('all');
                  handlePresetChange('this_month');
                  setSearchQuery('');
                  setStatusFilter('All');
                }}
                className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1"
                title="Reset Filters"
              >
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Quick Date Presets & Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1 border-t border-slate-100">
            {/* Segmented Preset Controls */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
              <span className="text-[11px] font-bold text-slate-500 mr-1 shrink-0 uppercase tracking-wider">
                Preset:
              </span>
              {[
                { id: 'today', label: 'Today' },
                { id: 'yesterday', label: 'Yesterday' },
                { id: 'this_week', label: 'This Week' },
                { id: 'this_month', label: 'This Month' },
                { id: 'last_30', label: 'Last 30 Days' },
                { id: 'all', label: 'All Time' },
              ].map((p) => (
                <button
                  key={p.id}
                  onClick={() => handlePresetChange(p.id as any)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    datePreset === p.id
                      ? 'bg-teal-800 text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Status & Search Filters */}
            <div className="flex items-center gap-2">
              <select
                value={statusFilter || 'All'}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="px-2.5 py-1 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-600 cursor-pointer"
              >
                <option value="All">All Status</option>
                <option value="Completed">Completed</option>
                <option value="Verified">Verified</option>
                <option value="Pending">Pending / Draft</option>
              </select>

              <div className="relative min-w-[180px] sm:min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search patient, reg no, mobile, test..."
                  value={searchQuery || ''}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                />
              </div>
            </div>
          </div>

          {/* ACTIVE DOCTOR PROFILE SUMMARY STRIP (When a specific doctor is selected) */}
          {selectedDoctor && (
            <div className="bg-teal-50/80 rounded-xl p-2.5 border border-teal-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-teal-800 text-white flex items-center justify-center font-bold text-xs shrink-0">
                  Dr
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-teal-950 text-sm">{selectedDoctor.name}</span>
                    <span className="text-[11px] font-semibold text-teal-800">{selectedDoctor.qualification}</span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-teal-700 flex-wrap">
                    <span>Specialization: <strong>{selectedDoctor.specialization}</strong></span>
                    <span>Clinic/Centre: <strong>{selectedDoctor.centre}</strong></span>
                    {selectedDoctor.mobile && <span>Mobile: <strong className="font-mono">{selectedDoctor.mobile}</strong></span>}
                    {selectedDoctor.regNo && <span>Reg: <strong className="font-mono">{selectedDoctor.regNo}</strong></span>}
                  </div>
                </div>
              </div>

              <div className="text-[11px] font-mono text-teal-900 bg-teal-100/80 px-2 py-1 rounded border border-teal-300/60 font-semibold">
                Period: {formatDateDisplay(fromDate)} — {formatDateDisplay(toDate)}
              </div>
            </div>
          )}
        </div>

        {/* SUMMARY STATS KPI CARDS */}
        <div className="no-print bg-slate-50 px-4 py-3 border-b border-slate-200 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 text-xs shrink-0">
          <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Patients</span>
            <span className="text-base font-extrabold text-slate-900">{summaryStats.totalPatients}</span>
          </div>

          <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Reports</span>
            <span className="text-base font-extrabold text-teal-800">{summaryStats.totalReports}</span>
          </div>

          <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Total Tests</span>
            <span className="text-base font-extrabold text-slate-900">{summaryStats.totalTests}</span>
          </div>

          <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Total Billing</span>
            <span className="text-base font-extrabold text-slate-900 font-mono">
              {settings.currencySymbol}{summaryStats.totalBilling.toLocaleString()}
            </span>
          </div>

          <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
            <span className="text-[10px] text-emerald-700 font-bold uppercase tracking-wider block">Received</span>
            <span className="text-base font-extrabold text-emerald-700 font-mono">
              {settings.currencySymbol}{summaryStats.totalPaid.toLocaleString()}
            </span>
          </div>

          <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
            <span className="text-[10px] text-rose-600 font-bold uppercase tracking-wider block">Balance Due</span>
            <span className={`text-base font-extrabold font-mono ${summaryStats.totalDue > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
              {settings.currencySymbol}{summaryStats.totalDue.toLocaleString()}
            </span>
          </div>
        </div>

        {/* MAIN SCROLLABLE TABLE AREA */}
        <div className="no-print flex-1 overflow-y-auto p-3 sm:p-4 bg-slate-100">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            {filteredRecords.length === 0 ? (
              <div className="py-16 px-4 text-center text-slate-500">
                <AlertCircle className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <h4 className="text-sm font-bold text-slate-800 mb-1">No Patient Records Found</h4>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  No patients or reports matched the selected doctor and date range ({fromDate} to {toDate}).
                  Try selecting "All Time" or picking a different doctor from the upper dropdown.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[11px] uppercase tracking-wider">
                      <th className="py-2.5 px-3 w-10 text-center">#</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Date</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Reg / Bill No</th>
                      <th className="py-2.5 px-3">Patient Details</th>
                      {selectedDoctorId === 'all' && (
                        <th className="py-2.5 px-3">Referring Doctor</th>
                      )}
                      <th className="py-2.5 px-3">Investigations (Tests)</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                      <th className="py-2.5 px-3 text-right">Bill</th>
                      <th className="py-2.5 px-3 text-right">Paid</th>
                      <th className="py-2.5 px-3 text-right">Due</th>
                      <th className="py-2.5 px-3 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRecords.map((report, idx) => (
                      <tr key={report.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-3 text-center font-mono text-slate-400 text-[11px]">
                          {idx + 1}
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-semibold text-slate-900">
                            {formatDateDisplay(report.sampleDate || report.reportDate || report.createdAt)}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {report.sampleDate?.split(',')[1] || ''}
                          </div>
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap font-mono">
                          <div className="font-bold text-teal-900">{report.patientRegNo}</div>
                          <div className="text-[10px] text-slate-500">{report.reportNo}</div>
                          {report.billNo && (
                            <div className="text-[10px] text-slate-400">Bill: {report.billNo}</div>
                          )}
                        </td>

                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900">
                            {report.patientTitle} {report.patientName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {report.patientAge} {report.patientAgeUnit} · {report.patientGender}
                          </div>
                          {report.patientMobile && (
                            <div className="text-[10px] font-mono text-slate-500 flex items-center gap-1 mt-0.5">
                              <Phone className="w-2.5 h-2.5 text-slate-400" />
                              <span>{report.patientMobile}</span>
                            </div>
                          )}
                        </td>

                        {selectedDoctorId === 'all' && (
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-800">
                              {report.refDoctorName || 'Self / General'}
                            </div>
                            <div className="text-[10px] text-slate-400">{report.centre}</div>
                          </td>
                        )}

                        <td className="py-2.5 px-3 max-w-xs">
                          <div className="flex flex-wrap gap-1">
                            {report.tests && report.tests.length > 0 ? (
                              report.tests.map((t) => (
                                <span
                                  key={t.testId}
                                  className="inline-block px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-medium border border-slate-200"
                                >
                                  {t.testName}
                                </span>
                              ))
                            ) : (
                              <span className="text-slate-400 italic text-[11px]">No tests listed</span>
                            )}
                          </div>
                        </td>

                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                              report.status === 'Verified'
                                ? 'bg-teal-50 text-teal-800 border border-teal-300'
                                : report.status === 'Completed' || report.status === 'Printed'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {report.status}
                          </span>
                        </td>

                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                          {settings.currencySymbol}{report.totalAmount}
                        </td>

                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-700 whitespace-nowrap">
                          {settings.currencySymbol}{report.paidAmount}
                        </td>

                        <td className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap">
                          {report.dueAmount > 0 ? (
                            <span className="text-rose-600">
                              {settings.currencySymbol}{report.dueAmount}
                            </span>
                          ) : (
                            <span className="text-slate-400">0</span>
                          )}
                        </td>

                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          <button
                            onClick={() => setActiveReportForPreview(report)}
                            title="Preview & Print Report"
                            className="p-1.5 rounded hover:bg-teal-50 text-teal-800 transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  {/* Table Footer Totals */}
                  <tfoot>
                    <tr className="bg-slate-100/90 border-t-2 border-slate-300 font-bold text-slate-900 text-xs">
                      <td colSpan={selectedDoctorId === 'all' ? 7 : 6} className="py-2.5 px-3 text-right">
                        GRAND TOTALS ({filteredRecords.length} Records):
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-950">
                        {settings.currencySymbol}{summaryStats.totalBilling.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-emerald-800">
                        {settings.currencySymbol}{summaryStats.totalPaid.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-rose-700">
                        {settings.currencySymbol}{summaryStats.totalDue.toLocaleString()}
                      </td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* MODAL FOOTER */}
        <div className="no-print bg-slate-50 border-t border-slate-200 px-4 py-3 flex items-center justify-between text-xs text-slate-600 shrink-0">
          <div className="flex items-center gap-2">
            <span>Showing <strong>{filteredRecords.length}</strong> patient records</span>
            {selectedDoctor && (
              <span>for doctor <strong>{selectedDoctor.name}</strong></span>
            )}
          </div>

          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold rounded-lg shadow-2xs transition-colors"
          >
            Close
          </button>
        </div>

        {/* ============================================================== */}
        {/* HIDDEN AUTHENTIC A4 PRINT & PDF GENERATION TEMPLATE             */}
        {/* ============================================================== */}
        <div
          id="doctor-patient-statement-print"
          ref={printAreaRef}
          className="print-only"
          style={{
            position: 'absolute',
            left: '-9999px',
            top: 0,
            width: '794px',
            minWidth: '794px',
            maxWidth: '794px',
            backgroundColor: '#ffffff',
            color: '#000000',
            fontFamily: '"Plus Jakarta Sans", Arial, sans-serif',
            padding: '28px 32px',
            boxSizing: 'border-box'
          }}
        >
          {/* 1. Lab Official Letterhead Header */}
          <div style={{ textAlign: 'center', borderBottom: '2.5px solid #004D40', paddingBottom: '10px', marginBottom: '14px' }}>
            <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 900, textTransform: 'uppercase', color: '#004D40', letterSpacing: '0.5px' }}>
              {settings.labName}
            </h1>
            <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#00796B', marginTop: '2px', letterSpacing: '1px' }}>
              {settings.tagline || 'Clinical Pathology & Diagnostic Centre'}
            </div>
            <div style={{ fontSize: '10.5px', color: '#334155', marginTop: '4px' }}>
              {settings.address} · Helpline: <strong>{settings.phone}</strong> {settings.email ? `· ${settings.email}` : ''}
            </div>
            {settings.regDetails && (
              <div style={{ fontSize: '9.5px', color: '#64748b', fontFamily: 'monospace', marginTop: '2px' }}>
                {settings.regDetails}
              </div>
            )}
          </div>

          {/* 2. Statement Banner */}
          <div style={{ backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '8px 12px', marginBottom: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '14px', fontWeight: 800, textTransform: 'uppercase', color: '#0f172a', letterSpacing: '0.5px' }}>
                DOCTOR REFERRAL PATIENT STATEMENT & SUMMARY
              </h2>
              <div style={{ fontSize: '10px', color: '#475569', marginTop: '2px' }}>
                Statement Period: <strong>{formatDateDisplay(fromDate)}</strong> to <strong>{formatDateDisplay(toDate)}</strong>
              </div>
            </div>
            <div style={{ textAlign: 'right', fontSize: '9.5px', color: '#64748b', fontFamily: 'monospace' }}>
              <div>Generated: {new Date().toLocaleDateString('en-GB')} {new Date().toLocaleTimeString()}</div>
              <div>Total Records: <strong>{filteredRecords.length}</strong></div>
            </div>
          </div>

          {/* 3. Doctor Particulars Box */}
          <div style={{ border: '1.5px solid #004D40', borderRadius: '4px', padding: '8px 12px', marginBottom: '14px', backgroundColor: '#f0fdf4' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <div style={{ fontSize: '14px', fontWeight: 900, color: '#004D40' }}>
                  {selectedDoctor ? selectedDoctor.name : 'All Referring Doctors (Consolidated)'}
                </div>
                {selectedDoctor && (
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#0f172a', marginTop: '1px' }}>
                    {selectedDoctor.qualification} · {selectedDoctor.specialization}
                  </div>
                )}
                {selectedDoctor && selectedDoctor.centre && (
                  <div style={{ fontSize: '10.5px', color: '#475569', marginTop: '2px' }}>
                    Centre / Clinic: <strong>{selectedDoctor.centre}</strong>
                  </div>
                )}
              </div>

              {selectedDoctor && (
                <div style={{ textAlign: 'right', fontSize: '10px', color: '#334155' }}>
                  {selectedDoctor.mobile && <div>Phone: <strong style={{ fontFamily: 'monospace' }}>{selectedDoctor.mobile}</strong></div>}
                  {selectedDoctor.regNo && <div>Council Reg No: <strong style={{ fontFamily: 'monospace' }}>{selectedDoctor.regNo}</strong></div>}
                </div>
              )}
            </div>
          </div>

          {/* 4. Financial & Patient KPI Statistics */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px', marginBottom: '14px' }}>
            <div style={{ border: '1px solid #cbd5e1', padding: '6px 8px', borderRadius: '4px', textAlign: 'center', backgroundColor: '#f8fafc' }}>
              <div style={{ fontSize: '9px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Patients</div>
              <div style={{ fontSize: '14px', fontWeight: 900, color: '#0f172a' }}>{summaryStats.totalPatients}</div>
            </div>
            <div style={{ border: '1px solid #cbd5e1', padding: '6px 8px', borderRadius: '4px', textAlign: 'center', backgroundColor: '#f8fafc' }}>
              <div style={{ fontSize: '9px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Investigations</div>
              <div style={{ fontSize: '14px', fontWeight: 900, color: '#0f172a' }}>{summaryStats.totalTests}</div>
            </div>
            <div style={{ border: '1px solid #cbd5e1', padding: '6px 8px', borderRadius: '4px', textAlign: 'center', backgroundColor: '#f8fafc' }}>
              <div style={{ fontSize: '9px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Total Billing</div>
              <div style={{ fontSize: '14px', fontWeight: 900, color: '#004D40', fontFamily: 'monospace' }}>
                {settings.currencySymbol}{summaryStats.totalBilling.toLocaleString()}
              </div>
            </div>
            <div style={{ border: '1px solid #cbd5e1', padding: '6px 8px', borderRadius: '4px', textAlign: 'center', backgroundColor: '#f8fafc' }}>
              <div style={{ fontSize: '9px', fontWeight: 700, color: '#059669', textTransform: 'uppercase' }}>Amount Paid</div>
              <div style={{ fontSize: '14px', fontWeight: 900, color: '#059669', fontFamily: 'monospace' }}>
                {settings.currencySymbol}{summaryStats.totalPaid.toLocaleString()}
              </div>
            </div>
            <div style={{ border: '1px solid #cbd5e1', padding: '6px 8px', borderRadius: '4px', textAlign: 'center', backgroundColor: '#f8fafc' }}>
              <div style={{ fontSize: '9px', fontWeight: 700, color: '#b91c1c', textTransform: 'uppercase' }}>Balance Due</div>
              <div style={{ fontSize: '14px', fontWeight: 900, color: '#b91c1c', fontFamily: 'monospace' }}>
                {settings.currencySymbol}{summaryStats.totalDue.toLocaleString()}
              </div>
            </div>
          </div>

          {/* 5. Patient Referral Statement Table */}
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10px', textAlign: 'left', marginBottom: '20px' }}>
            <thead>
              <tr style={{ backgroundColor: '#004D40', color: '#ffffff', fontWeight: 800 }}>
                <th style={{ padding: '6px 8px', width: '30px', textAlign: 'center', border: '1px solid #004D40' }}>#</th>
                <th style={{ padding: '6px 8px', width: '75px', border: '1px solid #004D40' }}>Date</th>
                <th style={{ padding: '6px 8px', width: '85px', border: '1px solid #004D40' }}>Reg No</th>
                <th style={{ padding: '6px 8px', width: '130px', border: '1px solid #004D40' }}>Patient Name</th>
                {selectedDoctorId === 'all' && (
                  <th style={{ padding: '6px 8px', width: '100px', border: '1px solid #004D40' }}>Doctor</th>
                )}
                <th style={{ padding: '6px 8px', border: '1px solid #004D40' }}>Investigations Done</th>
                <th style={{ padding: '6px 8px', width: '60px', textAlign: 'right', border: '1px solid #004D40' }}>Total</th>
                <th style={{ padding: '6px 8px', width: '60px', textAlign: 'right', border: '1px solid #004D40' }}>Paid</th>
                <th style={{ padding: '6px 8px', width: '55px', textAlign: 'right', border: '1px solid #004D40' }}>Due</th>
              </tr>
            </thead>
            <tbody>
              {filteredRecords.map((r, i) => (
                <tr key={`print-row-${r.id}`} style={{ borderBottom: '1px solid #cbd5e1', backgroundColor: i % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                  <td style={{ padding: '5px 8px', textAlign: 'center', fontFamily: 'monospace', color: '#64748b' }}>{i + 1}</td>
                  <td style={{ padding: '5px 8px', fontFamily: 'monospace' }}>
                    {formatDateDisplay(r.sampleDate || r.reportDate || r.createdAt)}
                  </td>
                  <td style={{ padding: '5px 8px', fontFamily: 'monospace', fontWeight: 700 }}>{r.patientRegNo}</td>
                  <td style={{ padding: '5px 8px' }}>
                    <strong>{r.patientTitle} {r.patientName}</strong>
                    <div style={{ fontSize: '9px', color: '#64748b' }}>{r.patientAge} {r.patientAgeUnit} / {r.patientGender}</div>
                  </td>
                  {selectedDoctorId === 'all' && (
                    <td style={{ padding: '5px 8px', fontSize: '9.5px' }}>{r.refDoctorName}</td>
                  )}
                  <td style={{ padding: '5px 8px' }}>
                    {(r.tests || []).map((t) => t.testName).join(', ')}
                  </td>
                  <td style={{ padding: '5px 8px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 700 }}>
                    {r.totalAmount}
                  </td>
                  <td style={{ padding: '5px 8px', textAlign: 'right', fontFamily: 'monospace', color: '#059669' }}>
                    {r.paidAmount}
                  </td>
                  <td style={{ padding: '5px 8px', textAlign: 'right', fontFamily: 'monospace', color: r.dueAmount > 0 ? '#b91c1c' : '#64748b', fontWeight: r.dueAmount > 0 ? 700 : 400 }}>
                    {r.dueAmount}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ backgroundColor: '#f1f5f9', borderTop: '2px solid #004D40', fontWeight: 800, fontSize: '10.5px' }}>
                <td colSpan={selectedDoctorId === 'all' ? 6 : 5} style={{ padding: '6px 8px', textAlign: 'right' }}>
                  GRAND TOTALS:
                </td>
                <td style={{ padding: '6px 8px', textAlign: 'right', fontFamily: 'monospace', color: '#004D40' }}>
                  {settings.currencySymbol}{summaryStats.totalBilling.toLocaleString()}
                </td>
                <td style={{ padding: '6px 8px', textAlign: 'right', fontFamily: 'monospace', color: '#059669' }}>
                  {settings.currencySymbol}{summaryStats.totalPaid.toLocaleString()}
                </td>
                <td style={{ padding: '6px 8px', textAlign: 'right', fontFamily: 'monospace', color: '#b91c1c' }}>
                  {settings.currencySymbol}{summaryStats.totalDue.toLocaleString()}
                </td>
              </tr>
            </tfoot>
          </table>

          {/* 6. Signature & Verification Section */}
          <div style={{ marginTop: '30px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', paddingTop: '10px' }}>
            <div style={{ fontSize: '9.5px', color: '#64748b' }}>
              <div>* This is a computer generated Doctor Referral Summary Statement.</div>
              <div>* For any discrepancy, contact laboratory administration helpline.</div>
            </div>

            <div style={{ textAlign: 'center', width: '200px' }}>
              <div style={{ borderBottom: '1px solid #000000', marginBottom: '4px', height: '36px' }}></div>
              <div style={{ fontSize: '11px', fontWeight: 800 }}>Authorized Signatory</div>
              <div style={{ fontSize: '9.5px', color: '#475569' }}>{settings.labName}</div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
