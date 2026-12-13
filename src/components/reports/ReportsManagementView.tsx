import React, { useState } from 'react';
import { useLab } from '../../context/LabContext';
import { 
  FileText, 
  Search, 
  Filter, 
  Eye, 
  Edit3, 
  Printer, 
  CheckCircle2, 
  FileClock, 
  Trash2, 
  Calendar, 
  MessageSquare,
  AlertCircle,
  Plus,
  FileDown,
  Loader2
} from 'lucide-react';
import { PathologyReport, ReportStatus } from '../../types';
import { downloadReportAsPdf } from '../../utils/pdfGenerator';

export const ReportsManagementView: React.FC = () => {
  const { 
    reports, 
    patients,
    settings, 
    setActiveReportForPreview, 
    setActiveReportForEditing, 
    saveReport,
    deleteReport,
    setIsPatientRegOpen,
    setActiveTab,
    license,
    canCreateReport,
    setIsActivationModalOpen,
    t 
  } = useLab();

  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<'All' | 'Today' | 'Yesterday' | 'This Week' | 'This Month'>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [downloadingReportId, setDownloadingReportId] = useState<string | null>(null);

  const handleDirectServerPdfDownload = async (report: PathologyReport) => {
    try {
      setDownloadingReportId(report.id);
      const cleanName = (report.patientName || 'Patient').replace(/[^a-zA-Z0-9]/g, '_');
      const filename = `${cleanName}_Report_${report.reportNo || report.id.slice(-6)}.pdf`;
      await downloadReportAsPdf(report, settings, filename);
    } catch (err) {
      console.error('Failed to download PDF:', err);
      setActiveReportForPreview(report);
    } finally {
      setDownloadingReportId(null);
    }
  };

  const activePatientIds = new Set(patients.filter((p) => p.active).map((p) => p.id));
  const activePatientRegNos = new Set(patients.filter((p) => p.active).map((p) => p.regNo.toLowerCase().trim()));
  const activePatientNames = new Set(patients.filter((p) => p.active).map((p) => p.name.toLowerCase().trim()));

  const activeReports = reports.filter((r) => {
    if (!r.active) return false;
    return (
      activePatientIds.has(r.patientId) ||
      (r.patientRegNo && activePatientRegNos.has(r.patientRegNo.toLowerCase().trim())) ||
      (r.patientName && activePatientNames.has(r.patientName.toLowerCase().trim()))
    );
  });

  // Date filtering logic
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().slice(0, 10);

  const filteredReports = activeReports.filter((rep) => {
    // Status filter
    if (statusFilter !== 'All' && rep.status !== statusFilter) return false;

    // Date filter
    const repDate = rep.createdAt ? rep.createdAt.slice(0, 10) : '';
    if (dateFilter === 'Today' && repDate !== todayStr) return false;
    if (dateFilter === 'Yesterday' && repDate !== yesterdayStr) return false;
    if (dateFilter === 'This Week') {
      const repTime = new Date(rep.createdAt).getTime();
      const oneWeekAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;
      if (repTime < oneWeekAgo) return false;
    }
    if (dateFilter === 'This Month') {
      const repMonth = rep.createdAt ? rep.createdAt.slice(0, 7) : '';
      const curMonth = todayStr.slice(0, 7);
      if (repMonth !== curMonth) return false;
    }

    // Search query
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;

    return (
      rep.patientName.toLowerCase().includes(q) ||
      rep.patientRegNo.toLowerCase().includes(q) ||
      rep.reportNo.toLowerCase().includes(q) ||
      rep.refDoctorName.toLowerCase().includes(q) ||
      (rep.patientMobile || '').includes(q) ||
      rep.tests.some((t) => t.testName.toLowerCase().includes(q))
    );
  });

  const handleVerify = (rep: PathologyReport) => {
    const updated: PathologyReport = {
      ...rep,
      status: 'Verified',
      verifiedBy: settings.pathologistName,
      verifiedAt: new Date().toISOString(),
    };
    saveReport(updated);
  };

  const handleDelete = (id: string, repNo: string) => {
    if (window.confirm(`Are you sure you want to delete report ${repNo}?`)) {
      deleteReport(id);
    }
  };

  const getStatusBadge = (status: ReportStatus) => {
    switch (status) {
      case 'Completed':
        return <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">Completed</span>;
      case 'Verified':
        return <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-teal-50 text-teal-800 border border-teal-300">Verified</span>;
      case 'Printed':
        return <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">Printed</span>;
      case 'Pending':
        return <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">Pending</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">Draft</span>;
    }
  };

  return (
    <div className="space-y-4 pb-20 md:pb-8">
      {/* Top Header */}
      <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-teal-700" />
            <span>Pathology Reports Management</span>
            <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600">
              {filteredReports.length} reports
            </span>
          </h2>
          <p className="text-xs text-slate-500">
            Search, filter, preview, edit, and print verified patient lab reports
          </p>
        </div>

        <button
          onClick={() => {
            if (!canCreateReport) {
              setIsActivationModalOpen(true);
            } else {
              setIsPatientRegOpen(true);
            }
          }}
          className={`flex items-center gap-1.5 px-3.5 py-2 text-white rounded-lg text-xs font-semibold shadow-xs transition-all active:scale-95 shrink-0 ${
            !canCreateReport ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#00695C] hover:bg-[#004D40]'
          }`}
        >
          <Plus className="w-4 h-4" />
          <span>{!canCreateReport ? 'Activate to Create Report' : 'New Patient & Report'}</span>
        </button>
      </div>

      {/* Trial Over Warning Banner */}
      {!canCreateReport && (
        <div className="p-4 bg-linear-to-r from-rose-50 via-amber-50 to-white border-2 border-rose-300 rounded-xl shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3 text-xs animate-in fade-in duration-200">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-rose-100 border border-rose-300 flex items-center justify-center shrink-0 text-rose-700">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-rose-900 text-sm">Trial Limit Reached (5/5 Reports Created)</div>
              <p className="text-slate-600 text-xs">
                Further report creation is blocked until activated. Please enter your 12-digit product key.
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsActivationModalOpen(true)}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg shadow-xs shrink-0 cursor-pointer transition-transform active:scale-95"
          >
            Enter Product Key / Contact Owner
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by patient name, reg number, report number, test, or mobile..."
            value={searchQuery || ''}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 text-xs">
          {/* Date range filters */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {(['All', 'Today', 'Yesterday', 'This Week', 'This Month'] as const).map((df) => (
              <button
                key={df}
                onClick={() => setDateFilter(df)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  dateFilter === df
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {df}
              </button>
            ))}
          </div>

          {/* Status filters */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {['All', 'Draft', 'Pending', 'Completed', 'Verified', 'Printed'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  statusFilter === st
                    ? 'bg-[#004D40] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Reports Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          {filteredReports.length === 0 ? (
            <div className="text-center py-12 px-4 text-slate-500 text-xs">
              <AlertCircle className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p>No pathology reports found matching your criteria.</p>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold">
                  <th className="py-2.5 px-3">Report / Reg No</th>
                  <th className="py-2.5 px-3">Patient</th>
                  <th className="py-2.5 px-3">Investigation(s)</th>
                  <th className="py-2.5 px-3">Ref. Doctor</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredReports.map((report) => (
                  <tr key={report.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-mono font-bold text-slate-900">{report.reportNo}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{report.patientRegNo}</div>
                      <div className="text-[10px] text-slate-400">{report.sampleDate.split(',')[0]}</div>
                    </td>

                    <td className="py-2.5 px-3">
                      <div className="font-bold uppercase tracking-wide text-slate-900">
                        {report.patientTitle ? `${report.patientTitle} ` : ''}{report.patientName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {report.patientAge} {report.patientAgeUnit} · {report.patientGender}
                      </div>
                      {report.patientMobile && (
                        <div className="text-[10px] font-mono text-slate-400">
                          {report.patientMobile}
                        </div>
                      )}
                    </td>

                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-800 max-w-[220px] truncate">
                        {report.tests.map((t) => t.testName).join(', ')}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {report.tests.reduce((acc, t) => acc + t.parameters.length, 0)} parameters
                      </div>
                    </td>

                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                      <div>{report.refDoctorName}</div>
                      <div className="text-[10px] text-slate-400">{report.centre}</div>
                    </td>

                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {getStatusBadge(report.status)}
                    </td>

                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-mono font-semibold text-slate-900">
                        {settings.currencySymbol}{report.totalAmount}
                      </div>
                      <div className={`text-[10px] ${report.dueAmount > 0 ? 'text-rose-600 font-semibold' : 'text-emerald-700'}`}>
                        {report.dueAmount > 0 ? `Due: ${settings.currencySymbol}${report.dueAmount}` : 'Paid'}
                      </div>
                    </td>

                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setActiveReportForPreview(report)}
                          title="Preview & Print A4 Report"
                          className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#00695C] hover:bg-[#004D40] text-white font-semibold transition-colors shadow-2xs"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>

                        <button
                          onClick={() => handleDirectServerPdfDownload(report)}
                          disabled={downloadingReportId === report.id}
                          title="Download Server Vector PDF"
                          className="p-1.5 rounded hover:bg-teal-50 text-teal-800 transition-colors disabled:opacity-50"
                        >
                          {downloadingReportId === report.id ? (
                            <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
                          ) : (
                            <FileDown className="w-4 h-4" />
                          )}
                        </button>

                        <button
                          onClick={() => {
                            setActiveReportForEditing(report);
                            setActiveTab('result-entry');
                          }}
                          title="Edit Results"
                          className="p-1.5 rounded hover:bg-slate-100 text-slate-600 transition-colors"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>

                        {report.status !== 'Verified' && (
                          <button
                            onClick={() => handleVerify(report)}
                            title="Verify Report"
                            className="p-1.5 rounded hover:bg-teal-50 text-teal-700 transition-colors"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        )}

                        <button
                          onClick={() => handleDelete(report.id, report.reportNo)}
                          title="Delete report"
                          className="p-1.5 rounded hover:bg-rose-50 text-rose-600 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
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
