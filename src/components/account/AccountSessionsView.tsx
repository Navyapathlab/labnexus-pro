/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useLab } from '../../context/LabContext';
import { LabFinancialSession, Patient, PathologyReport } from '../../types';
import { 
  FolderArchive, 
  Calendar, 
  Users, 
  FileText, 
  IndianRupee, 
  ExternalLink, 
  Trash2, 
  Download, 
  FileSpreadsheet, 
  FileCode, 
  PlusCircle, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  Eye, 
  RotateCcw, 
  X, 
  Search, 
  ArrowRight,
  ShieldCheck,
  Building2,
  Phone,
  Sparkles
} from 'lucide-react';
import { getSessionData } from '../../utils/sessionManager';

export const AccountSessionsView: React.FC = () => {
  const { 
    sessions, 
    currentSessionId, 
    viewingSessionId, 
    switchActiveViewingSession, 
    deleteSession, 
    exportSession, 
    archiveAndCreateNewSession,
    currentUser,
    settings,
    patients: livePatients,
    reports: liveReports,
    setActiveTab
  } = useLab();

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState('');
  
  // Inspection / Preview Modal State
  const [inspectSession, setInspectSession] = useState<LabFinancialSession | null>(null);
  const [inspectPatients, setInspectPatients] = useState<Patient[]>([]);
  const [inspectReports, setInspectReports] = useState<PathologyReport[]>([]);
  const [inspectSearch, setInspectSearch] = useState('');

  // Delete Confirmation Modal State
  const [sessionToDelete, setSessionToDelete] = useState<LabFinancialSession | null>(null);

  // New Session Modal State
  const [isNewSessionModalOpen, setIsNewSessionModalOpen] = useState(false);
  const [newSessionName, setNewSessionName] = useState('');

  // Notification Banner
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

  const cleanMobile = currentUser?.mobile?.replace(/\D/g, '') || 'default';

  // Handle Open Session
  const handleOpenSession = (session: LabFinancialSession) => {
    if (session.id === currentSessionId && !viewingSessionId) {
      // It's the current live session, load live data
      setInspectSession(session);
      setInspectPatients(livePatients);
      setInspectReports(liveReports);
    } else {
      // Load from session storage
      const data = getSessionData(session.id, cleanMobile);
      setInspectSession(session);
      setInspectPatients(data.patients);
      setInspectReports(data.reports);
    }
  };

  // Switch workspace into viewing that session
  const handleSwitchWorkspaceToSession = (session: LabFinancialSession) => {
    switchActiveViewingSession(session.id);
    setInspectSession(null);
    setBannerNotice(`Workspace switched to Session ${session.financialYear}! Patient & report screens now show this session.`);
    setTimeout(() => setBannerNotice(null), 4000);
  };

  // Handle Delete Session
  const handleConfirmDelete = () => {
    if (!sessionToDelete) return;
    deleteSession(sessionToDelete.id);
    setSessionToDelete(null);
    if (inspectSession?.id === sessionToDelete.id) {
      setInspectSession(null);
    }
    setBannerNotice(`Session ${sessionToDelete.name} has been permanently deleted.`);
    setTimeout(() => setBannerNotice(null), 3000);
  };

  // Handle Manual Archive & Create
  const handleCreateNewSessionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    archiveAndCreateNewSession(newSessionName);
    setIsNewSessionModalOpen(false);
    setNewSessionName('');
    setBannerNotice('Previous session auto-saved & archived! Brand new session created starting fresh patient entries.');
    setTimeout(() => setBannerNotice(null), 4000);
  };

  // Filtered Sessions List
  const filteredSessions = sessions.filter((s) => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.financialYear.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Header Card */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-700 flex items-center justify-center">
              <FolderArchive className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                Account & Financial Year Sessions
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 border border-teal-200">
                  Session Wise Records
                </span>
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Every year on 31st March, session auto-saves and archives. On 1st April, a new session starts with a clean patient list. Doctors, tests, and lab settings stay shared.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsNewSessionModalOpen(true)}
            className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Archive & Start New Session</span>
          </button>
        </div>
      </div>

      {/* Banner Notice (if any) */}
      {bannerNotice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-800 flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{bannerNotice}</span>
          </div>
          <button onClick={() => setBannerNotice(null)} className="text-emerald-700 hover:text-emerald-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Viewing Historical Session Alert Banner (if user has switched session in workspace) */}
      {viewingSessionId && (
        <div className="p-4 bg-amber-50 border-2 border-amber-300 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-200 text-amber-900 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 block">
                Historical Session Workspace Active
              </span>
              <p className="text-xs font-bold text-slate-900">
                You are currently viewing data from an Archived Session ({viewingSessionId}).
              </p>
              <p className="text-[11px] text-slate-600">
                Patients, reports, and billing screens are currently displaying historical data from this session.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              switchActiveViewingSession(null);
              setBannerNotice('Returned to Current Active Session!');
              setTimeout(() => setBannerNotice(null), 3000);
            }}
            className="px-4 py-2 bg-slate-900 hover:bg-black text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shrink-0 cursor-pointer shadow-sm"
          >
            <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
            <span>Return to Current Active Session</span>
          </button>
        </div>
      )}

      {/* Auto-Save & 31st March Policy Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="p-4 bg-linear-to-br from-emerald-50 to-teal-50 border border-emerald-200/80 rounded-2xl space-y-1.5">
          <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>31st March Auto-Save</span>
          </div>
          <p className="text-xs font-semibold text-slate-900">
            Automatic Financial Year Archiving
          </p>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            Every year on 31st March (Financial Year Close), all registered patients and reports are permanently saved into that session's archive.
          </p>
        </div>

        <div className="p-4 bg-linear-to-br from-sky-50 to-indigo-50 border border-sky-200/80 rounded-2xl space-y-1.5">
          <div className="flex items-center gap-2 text-sky-800 text-xs font-bold">
            <Sparkles className="w-4 h-4 text-sky-600" />
            <span>1st April New Session</span>
          </div>
          <p className="text-xs font-semibold text-slate-900">
            Fresh Patient Data File
          </p>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            On 1st April, a new session is created automatically. New patient entries begin with a clean sheet, keeping each year's data organized.
          </p>
        </div>

        <div className="p-4 bg-linear-to-br from-purple-50 to-pink-50 border border-purple-200/80 rounded-2xl space-y-1.5">
          <div className="flex items-center gap-2 text-purple-800 text-xs font-bold">
            <Building2 className="w-4 h-4 text-purple-600" />
            <span>Only Patient Data Isolated</span>
          </div>
          <p className="text-xs font-semibold text-slate-900">
            Doctor & Tests Master Shared
          </p>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            Only patient records are session-wise. All doctors, test catalog, pricing, letterhead settings, and user logins remain 100% shared across sessions.
          </p>
        </div>
      </div>

      {/* Sessions Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search sessions (e.g. 2026-2027)..."
            value={searchTerm || ''}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span>Total Sessions: <strong>{sessions.length}</strong></span>
          <span>•</span>
          <span>Active: <strong className="text-emerald-700">{sessions.filter(s => s.status === 'active').length}</strong></span>
          <span>•</span>
          <span>Archived: <strong className="text-slate-700">{sessions.filter(s => s.status === 'archived').length}</strong></span>
        </div>
      </div>

      {/* Session Wise List Preview (Table / Cards) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <span>Session Wise List Preview</span>
            <span className="text-[11px] font-normal text-slate-500">(Open, Delete, Export)</span>
          </h2>
        </div>

        {filteredSessions.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center text-slate-500 space-y-2">
            <FolderArchive className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">No financial sessions found</p>
            <p className="text-xs text-slate-500">Click "+ Archive & Start New Session" to create a new session.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5">
            {filteredSessions.map((session) => {
              const isCurrent = session.id === currentSessionId;
              const isViewing = session.id === viewingSessionId;

              // Display patient and report counts
              const patCount = isCurrent ? livePatients.length : session.patientCount;
              const repCount = isCurrent ? liveReports.length : session.reportCount;
              const revenue = isCurrent 
                ? liveReports.reduce((acc, r) => acc + (r.paidAmount || r.totalAmount || 0), 0)
                : session.totalRevenue;

              return (
                <div
                  key={session.id}
                  className={`bg-white rounded-2xl border transition-all shadow-xs p-4 sm:p-5 ${
                    isCurrent 
                      ? 'border-teal-500/60 ring-2 ring-teal-500/10' 
                      : isViewing 
                      ? 'border-amber-400 ring-2 ring-amber-400/20' 
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    {/* Left Info */}
                    <div className="flex items-start gap-3.5">
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                        isCurrent 
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' 
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}>
                        <Calendar className="w-6 h-6" />
                      </div>

                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm sm:text-base font-bold text-slate-900">
                            {session.name}
                          </h3>

                          {isCurrent && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1 shadow-2xs">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              Current Active Session (1 Apr - 31 Mar)
                            </span>
                          )}

                          {!isCurrent && session.status === 'archived' && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                              Archived (31st March Auto-Saved)
                            </span>
                          )}

                          {isViewing && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                              Viewing in Workspace
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                          <span>
                            Period: <strong className="text-slate-700">{new Date(session.startDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} to {new Date(session.endDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</strong>
                          </span>
                          <span>•</span>
                          <span>Financial Year: <strong className="text-teal-800">{session.financialYear}</strong></span>
                          {session.archivedAt && (
                            <>
                              <span>•</span>
                              <span>Archived on: <strong>{new Date(session.archivedAt).toLocaleDateString('en-IN')}</strong></span>
                            </>
                          )}
                        </div>

                        {session.notes && (
                          <p className="text-[11px] text-slate-500 italic mt-0.5">
                            "{session.notes}"
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Middle: Metrics Pills */}
                    <div className="grid grid-cols-3 gap-2 sm:gap-3 py-2 lg:py-0 border-y lg:border-y-0 border-slate-100 text-center shrink-0">
                      <div className="p-2 sm:px-3 bg-slate-50 rounded-xl border border-slate-100 min-w-[80px]">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block flex items-center justify-center gap-1">
                          <Users className="w-3 h-3 text-teal-600" /> Patients
                        </span>
                        <span className="text-sm sm:text-base font-bold font-mono text-slate-900 mt-0.5 block">
                          {patCount}
                        </span>
                      </div>

                      <div className="p-2 sm:px-3 bg-slate-50 rounded-xl border border-slate-100 min-w-[80px]">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block flex items-center justify-center gap-1">
                          <FileText className="w-3 h-3 text-indigo-600" /> Reports
                        </span>
                        <span className="text-sm sm:text-base font-bold font-mono text-slate-900 mt-0.5 block">
                          {repCount}
                        </span>
                      </div>

                      <div className="p-2 sm:px-3 bg-slate-50 rounded-xl border border-slate-100 min-w-[90px]">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block flex items-center justify-center gap-1">
                          <IndianRupee className="w-3 h-3 text-emerald-600" /> Revenue
                        </span>
                        <span className="text-xs sm:text-sm font-bold font-mono text-emerald-700 mt-0.5 block">
                          ₹{revenue.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>

                    {/* Right: Actions (Open, Delete, Export) */}
                    <div className="flex flex-wrap items-center gap-2 self-end lg:self-auto shrink-0">
                      {/* Action 1: OPEN (Inspect Records & Preview) */}
                      <button
                        type="button"
                        onClick={() => handleOpenSession(session)}
                        className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                        title="Open session patient records list"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Open</span>
                      </button>

                      {/* Action 2: EXPORT (CSV / JSON) */}
                      <div className="relative inline-flex rounded-xl shadow-2xs">
                        <button
                          type="button"
                          onClick={() => exportSession(session.id, 'csv')}
                          className="px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-l-xl text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                          title="Export patient records as Excel CSV spreadsheet"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                          <span>CSV</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => exportSession(session.id, 'json')}
                          className="px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border-y border-r border-slate-300 rounded-r-xl text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                          title="Export full session database as JSON"
                        >
                          <FileCode className="w-3.5 h-3.5 text-sky-600" />
                          <span>JSON</span>
                        </button>
                      </div>

                      {/* Action 3: DELETE (Only allowed on archived sessions or non-current) */}
                      {!isCurrent ? (
                        <button
                          type="button"
                          onClick={() => setSessionToDelete(session)}
                          className="p-2 text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-xl transition-colors cursor-pointer"
                          title="Delete archived session"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : (
                        <span className="p-2 text-slate-300 cursor-not-allowed" title="Active current session cannot be deleted">
                          <Trash2 className="w-4 h-4" />
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: OPEN SESSION PREVIEW (INSPECT PATIENTS & REPORTS OF SESSION)     */}
      {/* ========================================================================= */}
      {inspectSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            {/* Header */}
            <div className="p-5 bg-gradient-to-r from-teal-800 to-emerald-850 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
                  <FolderArchive className="w-5 h-5 text-emerald-300" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold">{inspectSession.name}</h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/20 text-white">
                      FY {inspectSession.financialYear}
                    </span>
                  </div>
                  <p className="text-xs text-teal-100">
                    Session Records: {inspectPatients.length} Patients registered • Total Revenue: ₹{inspectReports.reduce((acc, r) => acc + (r.paidAmount || r.totalAmount || 0), 0).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportSession(inspectSession.id, 'csv')}
                  className="px-3 py-1.5 bg-white/15 hover:bg-white/25 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectSession(null)}
                  className="p-1.5 hover:bg-white/15 rounded-lg text-white/80 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Quick Actions Bar */}
            <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search patients in this session..."
                  value={inspectSearch || ''}
                  onChange={(e) => setInspectSearch(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                {inspectSession.id !== currentSessionId && (
                  <button
                    type="button"
                    onClick={() => handleSwitchWorkspaceToSession(inspectSession)}
                    className="px-3.5 py-1.5 bg-slate-900 hover:bg-black text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-teal-400" />
                    <span>Switch Workspace to This Session</span>
                  </button>
                )}
              </div>
            </div>

            {/* Patients Table */}
            <div className="flex-1 overflow-y-auto p-4 min-h-[300px]">
              {inspectPatients.length === 0 ? (
                <div className="text-center py-16 text-slate-400 space-y-2">
                  <Users className="w-10 h-10 mx-auto text-slate-300" />
                  <p className="text-xs font-semibold text-slate-600">No patient records registered in this session yet.</p>
                  <p className="text-[11px] text-slate-400">Patients registered during {inspectSession.financialYear} will appear here.</p>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                      <tr>
                        <th className="py-2.5 px-3">Reg No</th>
                        <th className="py-2.5 px-3">Patient Name</th>
                        <th className="py-2.5 px-3">Age / Gender</th>
                        <th className="py-2.5 px-3">Mobile</th>
                        <th className="py-2.5 px-3">Ref Doctor</th>
                        <th className="py-2.5 px-3">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {inspectPatients
                        .filter((p) => 
                          p.name.toLowerCase().includes(inspectSearch.toLowerCase()) ||
                          p.regNo.toLowerCase().includes(inspectSearch.toLowerCase()) ||
                          p.mobile.includes(inspectSearch)
                        )
                        .map((p) => (
                          <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-2.5 px-3 font-mono font-bold text-teal-800">{p.regNo}</td>
                            <td className="py-2.5 px-3 font-semibold text-slate-900">{p.title} {p.name}</td>
                            <td className="py-2.5 px-3">{p.age} {p.ageUnit} / {p.gender}</td>
                            <td className="py-2.5 px-3 font-mono text-slate-600">{p.mobile}</td>
                            <td className="py-2.5 px-3 text-slate-600">{p.refDoctorName || 'Self'}</td>
                            <td className="py-2.5 px-3 text-slate-500 font-mono text-[11px]">
                              {new Date(p.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-3 bg-slate-50 border-t border-slate-200 text-right shrink-0">
              <button
                type="button"
                onClick={() => setInspectSession(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: DELETE CONFIRMATION                                              */}
      {/* ========================================================================= */}
      {sessionToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl border border-rose-200 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-slate-900">
                Delete Session Archive?
              </h3>
              <p className="text-xs text-slate-500">
                Are you sure you want to delete <strong>{sessionToDelete.name}</strong> ({sessionToDelete.financialYear})?
              </p>
              <p className="text-[11px] text-rose-600 font-medium mt-2 bg-rose-50 p-2.5 rounded-lg border border-rose-200">
                Warning: All patient records and reports archived within this session will be permanently erased.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setSessionToDelete(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Yes, Delete Session</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: MANUAL ARCHIVE & START NEW SESSION                               */}
      {/* ========================================================================= */}
      {isNewSessionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl border border-teal-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <FolderArchive className="w-5 h-5 text-teal-700" />
                <h3 className="text-base font-bold text-slate-900">
                  Archive Current & Start New Session
                </h3>
              </div>
              <button onClick={() => setIsNewSessionModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateNewSessionSubmit} className="space-y-4">
              <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl text-xs text-teal-900 space-y-1">
                <p className="font-bold">What happens during session rollover?</p>
                <ul className="list-disc list-inside text-[11px] text-teal-800 space-y-0.5">
                  <li>Current session's patients ({livePatients.length}) and reports ({liveReports.length}) will be auto-saved and archived.</li>
                  <li>A brand new session will be created with clean patient lists ready for new entries.</li>
                  <li>All doctors, tests, and settings remain untouched.</li>
                </ul>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  New Session Name / Label (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Session 2027-2028 (1 Apr 2027 - 31 Mar 2028)"
                  value={newSessionName || ''}
                  onChange={(e) => setNewSessionName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewSessionModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Archive & Start New Session</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
