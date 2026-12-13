import React, { useState, useEffect } from 'react';
import { useLab } from '../../context/LabContext';
import { 
  Users, 
  FileClock, 
  CheckCircle2, 
  IndianRupee, 
  UserPlus, 
  Stethoscope, 
  CreditCard,
  Printer, 
  Eye, 
  Edit3,
  Search,
  ArrowRight,
  TrendingUp,
  AlertCircle,
  FileDown,
  Sunrise,
  Sun,
  Sunset,
  Moon
} from 'lucide-react';
import { PathologyReport } from '../../types';

export const DashboardView: React.FC = () => {
  const { 
    patients, 
    doctors,
    reports, 
    settings, 
    currentUser,
    userRole,
    t, 
    setActiveTab, 
    setIsPatientRegOpen,
    setActiveReportForPreview,
    setActiveReportForEditing,
    canCreateReport,
    setIsActivationModalOpen
  } = useLab();

  const [searchQuery, setSearchQuery] = useState('');

  // Dynamic time-based greeting state (Indian Local Time - IST)
  const [currentDateTime, setCurrentDateTime] = useState<Date>(() => new Date());

  useEffect(() => {
    setCurrentDateTime(new Date());

    // Update greeting and time every 15 seconds without page reload
    const timer = setInterval(() => {
      setCurrentDateTime(new Date());
    }, 15000);

    // Refresh greeting when dashboard becomes active or window regains focus
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setCurrentDateTime(new Date());
      }
    };
    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleVisibilityChange);

    return () => {
      clearInterval(timer);
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleVisibilityChange);
    };
  }, []);

  // 1. Greeting Time Logic (Indian Local Time – IST)
  // - 05:00 AM – 11:59 AM: Good Morning
  // - 12:00 PM – 03:59 PM: Good Afternoon
  // - 04:00 PM – 07:59 PM: Good Evening
  // - 08:00 PM – 04:59 AM: Good Night
  const getGreetingData = (date: Date) => {
    const hours = date.getHours();
    if (hours >= 5 && hours < 12) {
      return {
        greeting: 'Good Morning',
        icon: Sunrise,
        iconColor: 'text-amber-300',
        badgeBg: 'bg-amber-400/20 border-amber-300/30 text-amber-200'
      };
    } else if (hours >= 12 && hours < 16) {
      return {
        greeting: 'Good Afternoon',
        icon: Sun,
        iconColor: 'text-amber-200',
        badgeBg: 'bg-yellow-400/20 border-yellow-300/30 text-yellow-200'
      };
    } else if (hours >= 16 && hours < 20) {
      return {
        greeting: 'Good Evening',
        icon: Sunset,
        iconColor: 'text-orange-300',
        badgeBg: 'bg-orange-400/20 border-orange-300/30 text-orange-200'
      };
    } else {
      return {
        greeting: 'Good Night',
        icon: Moon,
        iconColor: 'text-indigo-200',
        badgeBg: 'bg-indigo-400/20 border-indigo-300/30 text-indigo-200'
      };
    }
  };

  const greetingInfo = getGreetingData(currentDateTime);
  const GreetingIcon = greetingInfo.icon;
  const loggedInUserName = currentUser?.name?.trim() || userRole || 'Doctor';
  const liveTimeFormatted = currentDateTime.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
const getSafeDateKey = (value: unknown): string => {
  try {
    let date: Date;

    if (value instanceof Date) {
      date = value;
    } else if (typeof value === 'string' || typeof value === 'number') {
      date = new Date(
        typeof value === 'number' && value < 1000000000000
          ? value * 1000
          : value
      );
    } else if (
      value &&
      typeof value === 'object' &&
      'toDate' in value &&
      typeof value.toDate === 'function'
    ) {
      date = (value as { toDate: () => Date }).toDate();
    } else {
      return '';
    }

    return Number.isNaN(date.getTime())
      ? ''
      : date.toISOString().slice(0, 10);
  } catch {
    return '';
  }
};

  // Calculate today's stats
  const todayStr = new Date().toISOString().slice(0, 10);
  
  const todaysPatients = patients.filter(
    (p) => p.active && ((p.registrationDate && p.registrationDate === todayStr) || getSafeDateKey(p.createdAt) === todayStr)
  ).length;

  // Filter active valid reports: report must be active AND its patient must still exist in patients!
  const activePatientIds = new Set(patients.filter((p) => p.active).map((p) => p.id));
  const activePatientRegNos = new Set(patients.filter((p) => p.active).map((p) => p.regNo.toLowerCase().trim()));
  const activePatientNames = new Set(patients.filter((p) => p.active).map((p) => p.name.toLowerCase().trim()));

  const activeReports = reports.filter((r) => {
    if (!r.active) return false;
    // Patient must be an active, existing patient! If patient was deleted, report is excluded!
    const hasValidPatient =
      activePatientIds.has(r.patientId) ||
      (r.patientRegNo && activePatientRegNos.has(r.patientRegNo.toLowerCase().trim())) ||
      (r.patientName && activePatientNames.has(r.patientName.toLowerCase().trim()));
    return hasValidPatient;
  });

  const pendingReports = activeReports.filter(
    (r) => r.status === 'Pending' || r.status === 'Draft'
  ).length;

  const todaysReports = activeReports.filter(
    (r) => getSafeDateKey(r.createdAt) === todayStr
  ).length;

  const todaysCollection = activeReports
    .filter((r) => getSafeDateKey(r.createdAt) === todayStr)
    .reduce((sum, r) => sum + (r.paidAmount || 0), 0);

  // Filter recent reports
  const filteredReports = activeReports.filter((r) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      r.patientName.toLowerCase().includes(q) ||
      r.patientRegNo.toLowerCase().includes(q) ||
      r.reportNo.toLowerCase().includes(q) ||
      r.refDoctorName.toLowerCase().includes(q) ||
      r.tests.some((t) => t.testName.toLowerCase().includes(q))
    );
  }).slice(0, 15);

  const getStatusBadge = (status: PathologyReport['status']) => {
    switch (status) {
      case 'Completed':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            {status}
          </span>
        );
      case 'Verified':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-teal-50 text-teal-800 border border-teal-300">
            <CheckCircle2 className="w-3 h-3 text-teal-600" />
            {status}
          </span>
        );
      case 'Printed':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
            <Printer className="w-3 h-3 text-blue-600" />
            {status}
          </span>
        );
      case 'Pending':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
            <FileClock className="w-3 h-3 text-amber-600" />
            {status}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 pb-20 md:pb-8">
      {/* Welcome / Clinic Banner with Light Clinical Animated Background */}
      <div className="relative overflow-hidden animate-workstation-bg text-slate-900 rounded-xl p-4 sm:p-5 shadow-xs border border-teal-200/80">
        {/* Live Animated Background Layer */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
          {/* Animated Ambient Soft Orbs */}
          <div className="absolute -top-12 -left-12 w-48 h-48 rounded-full bg-emerald-200/40 blur-2xl animate-workstation-float-1" />
          <div className="absolute top-1/2 -right-10 -translate-y-1/2 w-64 h-64 rounded-full bg-teal-200/40 blur-3xl animate-workstation-float-2" />
          <div className="absolute -bottom-16 left-1/3 w-56 h-56 rounded-full bg-cyan-200/35 blur-2xl animate-workstation-float-3" />

          {/* Subtle Medical Grid Matrix */}
          <div 
            className="absolute inset-0 opacity-[0.06]" 
            style={{ 
              backgroundImage: 'radial-gradient(circle at 1px 1px, #0f766e 1px, transparent 0)', 
              backgroundSize: '24px 24px' 
            }} 
          />

          {/* Animated Medical ECG / Pulse Wave Line */}
          <svg
            className="absolute bottom-0 left-0 right-0 w-full h-16 opacity-35"
            viewBox="0 0 1000 80"
            fill="none"
            preserveAspectRatio="none"
          >
            <path
              d="M0 45 L200 45 L215 20 L230 65 L245 10 L260 55 L275 40 L290 45 L500 45 L515 20 L530 65 L545 10 L560 55 L575 40 L590 45 L800 45 L815 20 L830 65 L845 10 L860 55 L875 40 L890 45 L1000 45"
              stroke="url(#ecgGradient)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-ecg-trace"
            />
            <path
              d="M0 45 L200 45 L215 20 L230 65 L245 10 L260 55 L275 40 L290 45 L500 45 L515 20 L530 65 L545 10 L560 55 L575 40 L590 45 L800 45 L815 20 L830 65 L845 10 L860 55 L875 40 L890 45 L1000 45"
              stroke="rgba(13, 148, 136, 0.14)"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <defs>
              <linearGradient id="ecgGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#0d9488" stopOpacity="0.2" />
                <stop offset="40%" stopColor="#059669" stopOpacity="0.85" />
                <stop offset="50%" stopColor="#0f766e" stopOpacity="1" />
                <stop offset="60%" stopColor="#14b8a6" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#0d9488" stopOpacity="0.2" />
              </linearGradient>
            </defs>
          </svg>

          {/* Floating Micro Particle Cells */}
          <div className="absolute top-3 left-[18%] w-1.5 h-1.5 rounded-full bg-teal-500/40 animate-ping" style={{ animationDuration: '3s' }} />
          <div className="absolute top-6 right-[25%] w-2 h-2 rounded-full bg-emerald-500/35 animate-pulse" style={{ animationDuration: '2.5s' }} />
          <div className="absolute bottom-4 right-[12%] w-1.5 h-1.5 rounded-full bg-cyan-500/35 animate-ping" style={{ animationDuration: '4s' }} />
        </div>

        {/* Foreground Content */}
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs uppercase tracking-wider text-teal-800 font-semibold flex items-center gap-1.5">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600"></span>
                </span>
                Pathology Workstation
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-mono border border-emerald-200 flex items-center gap-1 font-bold">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                LIVE
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-white/90 border border-slate-200 text-slate-700 font-mono font-semibold">
                {currentDateTime.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold mt-1.5 text-slate-900 tracking-tight">
              {settings.labName}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 max-w-xl truncate">
              {settings.tagline}
            </p>
          </div>

          {/* Automatic Time-Based Greeting – LabNexus Pro (Right Side of Panel) */}
          <div className="flex items-center gap-3 bg-white/90 hover:bg-white backdrop-blur-md px-4 py-3 rounded-xl border border-teal-200/80 shadow-xs shrink-0 self-start sm:self-auto transition-all">
            <div className={`p-2.5 rounded-xl border ${greetingInfo.badgeBg} flex items-center justify-center shrink-0`}>
              <GreetingIcon className={`w-5 h-5 ${greetingInfo.iconColor}`} />
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <span className="font-mono font-semibold text-slate-800">{liveTimeFormatted}</span>
                <span className="text-slate-300">•</span>
                <span className="text-[10px] uppercase font-mono tracking-wider px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200">
                  IST
                </span>
              </div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight whitespace-nowrap mt-0.5">
                {greetingInfo.greeting}, <span className="text-teal-700">{loggedInUserName}</span>
              </h3>
            </div>
          </div>
        </div>
      </div>

      {/* Main 4 Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Today's Patients */}
        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">{t('todaysPatients')}</p>
            <p className="text-2xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
              {todaysPatients}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">Total: {patients.filter(p => p.active).length}</p>
          </div>
          <div className="w-11 h-11 rounded-lg bg-teal-50 border border-teal-100 flex items-center justify-center text-teal-700">
            <Users className="w-5 h-5" />
          </div>
        </div>

        {/* Pending Reports */}
        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">{t('pendingReports')}</p>
            <p className="text-2xl font-bold text-amber-600 mt-1 font-mono tabular-nums">
              {pendingReports}
            </p>
            <p className="text-[11px] text-amber-700/80 mt-0.5">Awaiting result / print</p>
          </div>
          <div className="w-11 h-11 rounded-lg bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
            <FileClock className="w-5 h-5" />
          </div>
        </div>

        {/* Today's Reports */}
        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">{t('todaysReports')}</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1 font-mono tabular-nums">
              {todaysReports}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">Total: {activeReports.length}</p>
          </div>
          <div className="w-11 h-11 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* Today's Collection */}
        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">{t('todaysCollection')}</p>
            <p className="text-2xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
              {settings.currencySymbol}{todaysCollection.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-emerald-600 flex items-center gap-0.5 mt-0.5 font-medium">
              <TrendingUp className="w-3 h-3" />
              <span>Cash & Digital</span>
            </p>
          </div>
          <div className="w-11 h-11 rounded-lg bg-teal-50 border border-teal-100 flex items-center justify-center text-teal-700">
            <IndianRupee className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Quick Actions Grid - Approx 100px height */}
      <div className="bg-white rounded-xl px-4 py-2.5 border border-slate-200 shadow-xs h-auto min-h-[96px] sm:h-[100px] flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            {t('quickActions')}
          </h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            onClick={() => setIsPatientRegOpen(true)}
            className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-teal-200 bg-teal-50/50 hover:bg-teal-50 hover:border-teal-300 transition-all text-teal-900 group h-[52px]"
          >
            <div className="w-8 h-8 rounded-md bg-teal-100 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-teal-700">
              <UserPlus className="w-4 h-4" />
            </div>
            <div className="text-left min-w-0">
              <span className="block text-xs font-semibold truncate leading-tight">{t('newPatient')}</span>
              <span className="block text-[10px] text-slate-500 truncate leading-tight">Register & Bill</span>
            </div>
          </button>

          <button
            onClick={() => setActiveTab('reports')}
            className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50/60 hover:bg-white hover:border-slate-300 transition-all text-slate-700 group h-[52px]"
          >
            <div className="w-8 h-8 rounded-md bg-slate-100 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-slate-600">
              <FileClock className="w-4 h-4" />
            </div>
            <div className="text-left min-w-0">
              <span className="block text-xs font-semibold truncate leading-tight">{t('reports')}</span>
              <span className="block text-[10px] text-slate-400 truncate leading-tight">Print / Share</span>
            </div>
          </button>

          <button
            onClick={() => setActiveTab('doctors')}
            className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50/60 hover:bg-white hover:border-slate-300 transition-all text-slate-700 group h-[52px]"
          >
            <div className="w-8 h-8 rounded-md bg-slate-100 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-slate-600">
              <Stethoscope className="w-4 h-4" />
            </div>
            <div className="text-left min-w-0">
              <span className="block text-xs font-semibold truncate leading-tight">{t('doctors')}</span>
              <span className="block text-[10px] text-slate-400 truncate leading-tight">Referrer list</span>
            </div>
          </button>

          <button
            onClick={() => setActiveTab('billing')}
            className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50/60 hover:bg-white hover:border-slate-300 transition-all text-slate-700 group h-[52px]"
          >
            <div className="w-8 h-8 rounded-md bg-slate-100 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-slate-600">
              <CreditCard className="w-4 h-4" />
            </div>
            <div className="text-left min-w-0">
              <span className="block text-xs font-semibold truncate leading-tight">{t('billing')}</span>
              <span className="block text-[10px] text-slate-400 truncate leading-tight">Daily ledger</span>
            </div>
          </button>
        </div>
      </div>

      {/* Recent Reports Section - Increased height */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden min-h-[480px] sm:min-h-[520px] flex flex-col">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {t('recentReports')}
            </h3>
            <p className="text-xs text-slate-500">
              Click any report to preview, enter results, or print A4 report
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={t('search')}
                value={searchQuery || ''}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </div>
            <button
              onClick={() => setActiveTab('reports')}
              className="flex items-center gap-1 text-xs text-[#00695C] hover:text-[#004D40] font-semibold whitespace-nowrap pl-1"
            >
              <span>{t('viewAllReports')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Table of Reports */}
        <div className="overflow-x-auto flex-1">
          {filteredReports.length === 0 ? (
            <div className="text-center py-20 px-4 text-slate-500 flex flex-col items-center justify-center h-full">
              <AlertCircle className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-medium">{t('noDataFound')}</p>
              <button
                onClick={() => {
                  if (!canCreateReport) {
                    setIsActivationModalOpen(true);
                  } else {
                    setIsPatientRegOpen(true);
                  }
                }}
                className="mt-3 px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shadow-xs"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Create First Report</span>
              </button>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold sticky top-0">
                  <th className="py-3 px-4">Reg No / Date</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Tests</th>
                  <th className="py-3 px-4">Ref. Doctor</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredReports.map((report) => (
                  <tr key={report.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono font-medium text-slate-900">{report.patientRegNo}</div>
                      <div className="text-[11px] text-slate-400">{report.sampleDate.split(',')[0]}</div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">
                        {report.patientTitle} {report.patientName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {report.patientAge} {report.patientAgeUnit} · {report.patientGender}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="text-slate-800 font-medium max-w-[200px] truncate">
                        {report.tests.map((t) => t.testName).join(', ')}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {report.tests.reduce((acc, t) => acc + t.parameters.length, 0)} parameters
                      </div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap text-slate-600">
                      <div>{report.refDoctorName}</div>
                      <div className="text-[10px] text-slate-400">{report.centre}</div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      {getStatusBadge(report.status)}
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setActiveReportForPreview(report)}
                          title="Preview & Print Report"
                          className="p-1.5 rounded-md hover:bg-teal-50 text-teal-700 transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setActiveReportForEditing(report);
                            setActiveTab('result-entry');
                          }}
                          title="Edit Results (Result Entry Form)"
                          className="p-1.5 rounded-md hover:bg-amber-50 text-amber-700 transition-colors"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
