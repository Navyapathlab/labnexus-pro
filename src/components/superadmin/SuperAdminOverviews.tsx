import React, { useCallback, useEffect, useState } from 'react';
import {
  Search,
  RefreshCw,
  ExternalLink,
  FolderOpen,
  Ban,
  CheckCircle2,
  KeyRound,
  Download,
  ShieldCheck,
  Lock,
  Loader2,
  X,
  Copy,
  Check,
  AlertCircle,
  Database,
  Upload,
  FlaskConical,
  FileArchive,
} from 'lucide-react';
import { AuditLogEntry, SuperAdminProfile, SuperAdminUserSummary } from '../../types';
import { authFetch } from '../../utils/authSession';
import { useLab } from '../../context/LabContext';
import { UserDetailInitialTab } from './SuperAdminDashboardView';

const formatCurrency = (val: number) =>
  `₹${Number(val || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const formatDateTime = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

// 1. GLOBAL PATIENT OVERVIEW
export const SuperAdminPatientsView: React.FC<{
  onOpenUserDetails: (userId: string, initialTab?: UserDetailInitialTab) => void;
}> = ({ onOpenUserDetails }) => {
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const loadPatients = useCallback(async () => {
    setLoading(true);
    try {
      const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const res = await authFetch(`/api/superadmin/patients${qs}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setPatients(Array.isArray(data.patients) ? data.patients : []);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(loadPatients, 150);
    return () => clearTimeout(t);
  }, [loadPatients]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Patient Overview</h2>
          <p className="text-xs text-slate-500">
            All patients registered across all LabNexus Pro laboratory accounts ({patients.length})
          </p>
        </div>
        <button
          type="button"
          onClick={loadPatients}
          className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-3">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by patient name, Reg No, mobile, lab name, or User ID..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00695C]"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                <th className="py-2.5 px-3">Reg No</th>
                <th className="py-2.5 px-3">Patient Name</th>
                <th className="py-2.5 px-3">Age / Gender</th>
                <th className="py-2.5 px-3">Mobile</th>
                <th className="py-2.5 px-3">Laboratory / Owner</th>
                <th className="py-2.5 px-3 text-right">Account</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && patients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#00695C]" />
                    Loading patient overview...
                  </td>
                </tr>
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No patient records found.
                  </td>
                </tr>
              ) : (
                patients.map((p) => (
                  <tr key={`${p.ownerUserId}-${p.id}`} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono font-bold text-[#00695C]">{p.regNo}</td>
                    <td className="py-2.5 px-3 font-bold text-slate-900">
                      {p.title} {p.name}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">
                      {p.age} {p.ageUnit || 'Yrs'} / {p.gender}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-700">{p.mobile || '—'}</td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-800">{p.labName}</div>
                      <div className="text-[10px] text-slate-500">
                        {p.ownerName} ({p.ownerAccountId || p.ownerUserId})
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenUserDetails(p.ownerUserId, 'patients')}
                        className="px-2.5 py-1 rounded bg-[#00695C] hover:bg-[#004D40] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FolderOpen className="w-3 h-3" />
                        <span>Manage Lab</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// 2. GLOBAL REPORTS OVERVIEW
export const SuperAdminReportsView: React.FC<{
  onOpenUserDetails: (userId: string, initialTab?: UserDetailInitialTab) => void;
}> = ({ onOpenUserDetails }) => {
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      const res = await authFetch(`/api/superadmin/reports?${qs.toString()}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setReports(Array.isArray(data.reports) ? data.reports : []);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const t = setTimeout(loadReports, 150);
    return () => clearTimeout(t);
  }, [loadReports]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Reports Overview</h2>
          <p className="text-xs text-slate-500">
            Pathology reports generated across all registered laboratories ({reports.length})
          </p>
        </div>
        <button
          type="button"
          onClick={loadReports}
          className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Report No, Patient, Bill No, Lab Name..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00695C]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700"
        >
          <option value="all">All Statuses</option>
          <option value="Draft">Draft</option>
          <option value="Pending">Pending</option>
          <option value="Completed">Completed</option>
          <option value="Verified">Verified</option>
          <option value="Printed">Printed</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                <th className="py-2.5 px-3">Report No</th>
                <th className="py-2.5 px-3">Patient</th>
                <th className="py-2.5 px-3">Tests</th>
                <th className="py-2.5 px-3">Lab / Owner</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && reports.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#00695C]" />
                    Loading reports overview...
                  </td>
                </tr>
              ) : reports.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No pathology reports found.
                  </td>
                </tr>
              ) : (
                reports.map((r) => (
                  <tr key={`${r.ownerUserId}-${r.id}`} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono font-bold text-[#00695C]">{r.reportNo}</td>
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-900">
                        {r.patientTitle} {r.patientName}
                      </div>
                      <div className="text-[10px] text-slate-500">{r.reportDate}</div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 max-w-[220px] truncate">
                      {(r.tests || []).map((t: any) => t.testName).join(', ') || '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-800">{r.labName}</div>
                      <div className="text-[10px] text-slate-500">{r.ownerAccountId || r.ownerUserId}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded-full bg-teal-50 text-[#004D40] border border-teal-200 text-[10px] font-bold">
                        {r.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right space-x-1 whitespace-nowrap">
                      <a
                        href={`/?report=${encodeURIComponent(r.reportNo)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-[11px] inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>PDF</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => onOpenUserDetails(r.ownerUserId, 'reports')}
                        className="px-2.5 py-1 rounded bg-[#00695C] hover:bg-[#004D40] text-white text-[11px] font-bold cursor-pointer"
                      >
                        Open Lab
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// 3. GLOBAL BILLING OVERVIEW
export const SuperAdminBillingView: React.FC<{
  onOpenUserDetails: (userId: string, initialTab?: UserDetailInitialTab) => void;
}> = ({ onOpenUserDetails }) => {
  const [records, setRecords] = useState<any[]>([]);
  const [totals, setTotals] = useState({ totalBilled: 0, totalCollected: 0, totalDue: 0, recordCount: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const loadBilling = useCallback(async () => {
    setLoading(true);
    try {
      const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const res = await authFetch(`/api/superadmin/billing${qs}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setRecords(Array.isArray(data.records) ? data.records : []);
        if (data.totals) setTotals(data.totals);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(loadBilling, 150);
    return () => clearTimeout(t);
  }, [loadBilling]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Billing Overview</h2>
          <p className="text-xs text-slate-500">Consolidated billing & payment collection across all labs</p>
        </div>
        <button
          type="button"
          onClick={loadBilling}
          className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Billing Records</span>
          <div className="text-xl font-extrabold text-slate-900 tabular-nums mt-0.5">{totals.recordCount}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Total Billed</span>
          <div className="text-xl font-extrabold text-[#004D40] tabular-nums mt-0.5">
            {formatCurrency(totals.totalBilled)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Total Collected</span>
          <div className="text-xl font-extrabold text-emerald-700 tabular-nums mt-0.5">
            {formatCurrency(totals.totalCollected)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Total Due</span>
          <div className="text-xl font-extrabold text-amber-700 tabular-nums mt-0.5">
            {formatCurrency(totals.totalDue)}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-3">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Bill No, Report No, Patient, or Lab..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00695C]"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                <th className="py-2.5 px-3">Bill No</th>
                <th className="py-2.5 px-3">Patient</th>
                <th className="py-2.5 px-3">Lab / Owner</th>
                <th className="py-2.5 px-3 text-right">Net</th>
                <th className="py-2.5 px-3 text-right">Paid</th>
                <th className="py-2.5 px-3 text-right">Due</th>
                <th className="py-2.5 px-3">Mode</th>
                <th className="py-2.5 px-3 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    No billing records found.
                  </td>
                </tr>
              ) : (
                records.map((rec) => (
                  <tr key={`${rec.ownerUserId}-${rec.id}`} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                      {rec.billNo}
                      <span className="block text-[10px] text-[#00695C] font-normal">{rec.reportNo}</span>
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-900">{rec.patientName}</td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-800">{rec.labName}</div>
                      <div className="text-[10px] text-slate-500">{rec.ownerAccountId}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-semibold">
                      {formatCurrency(rec.netAmount)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold text-emerald-700">
                      {formatCurrency(rec.paidAmount)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold text-amber-700">
                      {formatCurrency(rec.dueAmount)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{rec.paymentMode}</td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenUserDetails(rec.ownerUserId, 'billing')}
                        className="px-2.5 py-1 rounded bg-[#00695C] hover:bg-[#004D40] text-white text-[11px] font-bold cursor-pointer"
                      >
                        Open Lab
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// 4. ACCOUNT MANAGEMENT (Activation / Block / Login History)
export const SuperAdminAccountManagementView: React.FC<{
  onOpenUserDetails: (userId: string, initialTab?: UserDetailInitialTab) => void;
}> = ({ onOpenUserDetails }) => {
  const [users, setUsers] = useState<SuperAdminUserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'blocked'>('all');
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const qs = statusFilter !== 'all' ? `?status=${statusFilter}` : '';
      const res = await authFetch(`/api/superadmin/users${qs}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setUsers(Array.isArray(data.users) ? data.users : []);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const toggleStatus = async (u: SuperAdminUserSummary) => {
    const isBlocked = u.status === 'blocked';
    const endpoint = isBlocked
      ? `/api/superadmin/users/${encodeURIComponent(u.id)}/activate`
      : `/api/superadmin/users/${encodeURIComponent(u.id)}/block`;
    const res = await authFetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: isBlocked ? '{}' : JSON.stringify({ reason: 'Suspended via Account Management' }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setFeedback(data.message || 'Account updated.');
      loadAccounts();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Account Management</h2>
          <p className="text-xs text-slate-500">
            Activate or suspend Email-OTP laboratory accounts (preserving all data) and monitor login telemetry
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200">
            {(['all', 'active', 'blocked'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1 rounded text-xs font-bold capitalize cursor-pointer ${
                  statusFilter === s ? 'bg-[#00695C] text-white' : 'text-slate-600'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={loadAccounts}
            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                <th className="py-2.5 px-3">Account</th>
                <th className="py-2.5 px-3">Mobile</th>
                <th className="py-2.5 px-3">Last Login / IP</th>
                <th className="py-2.5 px-3 text-center">Logins / Sessions</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3">
                    <button
                      type="button"
                      onClick={() => onOpenUserDetails(u.id, 'activity')}
                      className="text-left font-bold text-[#00695C] hover:underline cursor-pointer"
                    >
                      {u.name}
                    </button>
                    <div className="text-[11px] text-slate-500">
                      {u.labName} • <span className="font-mono">{u.accountId || u.id}</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 font-mono font-semibold text-slate-800">{u.mobile || '—'}</td>
                  <td className="py-2.5 px-3 text-slate-600">
                    <div>{formatDateTime(u.lastLogin)}</div>
                    <div className="text-[10px] font-mono text-slate-400">{u.lastLoginIp || '—'}</div>
                  </td>
                  <td className="py-2.5 px-3 text-center tabular-nums font-bold text-slate-800">
                    {u.loginCount || 0} / {u.activeSessionsCount || 0} active
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        u.status === 'blocked'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {u.status === 'blocked' ? 'Blocked' : 'Active'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right space-x-1 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onOpenUserDetails(u.id, 'activity')}
                      className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-[11px] cursor-pointer"
                    >
                      Activity
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleStatus(u)}
                      className={`px-2 py-1 rounded text-white font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                        u.status === 'blocked'
                          ? 'bg-emerald-600 hover:bg-emerald-700'
                          : 'bg-rose-600 hover:bg-rose-700'
                      }`}
                    >
                      {u.status === 'blocked' ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Unblock</span>
                        </>
                      ) : (
                        <>
                          <Ban className="w-3 h-3" />
                          <span>Block</span>
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// 5. AUDIT LOGS
export const SuperAdminAuditLogsView: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const res = await authFetch(`/api/superadmin/audit-logs${qs}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setLogs(Array.isArray(data.logs) ? data.logs : []);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(loadLogs, 150);
    return () => clearTimeout(t);
  }, [loadLogs]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Security & Audit Logs</h2>
          <p className="text-xs text-slate-500">
            Immutable chronological log of Owner, authentication, and data governance events
          </p>
        </div>
        <button
          type="button"
          onClick={loadLogs}
          className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-3">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter logs by action, actor, user ID, IP, or details..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00695C]"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                <th className="py-2.5 px-3">Timestamp</th>
                <th className="py-2.5 px-3">Actor</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Target</th>
                <th className="py-2.5 px-3">Details</th>
                <th className="py-2.5 px-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No audit log entries found.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDateTime(log.timestamp)}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800">
                      {log.actorName}
                      <span className="block text-[10px] text-slate-400 uppercase">{log.actorType}</span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-mono text-[10px] font-bold">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-[#00695C]">
                      {log.targetAccountId || log.targetUserId || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{log.details}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">{log.ip || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// 6. ADMIN SETTINGS (Owner Profile, Password Change & Database Backup)
export const SuperAdminSettingsView: React.FC = () => {
  const { superAdmin, setSuperAdmin } = useLab();

  const [profileForm, setProfileForm] = useState({
    name: superAdmin?.name || 'Website Owner',
    username: superAdmin?.username || 'owner',
    email: superAdmin?.email || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [backupData, setBackupData] = useState<any>(null);
  const [loadingManifest, setLoadingManifest] = useState(false);
  const [creatingSnapshot, setCreatingSnapshot] = useState(false);
  const [stagingReport, setStagingReport] = useState<any>(null);
  const [verifyReport, setVerifyReport] = useState<any>(null);

  const loadBackupManifest = useCallback(async () => {
    setLoadingManifest(true);
    try {
      const res = await authFetch('/api/superadmin/backups/manifest');
      const data = await res.json();
      if (res.ok && data.success) {
        setBackupData(data);
      }
    } catch {
      // ignore initial fetch error
    } finally {
      setLoadingManifest(false);
    }
  }, []);

  useEffect(() => {
    loadBackupManifest();
  }, [loadBackupManifest]);

  useEffect(() => {
    if (superAdmin) {
      setProfileForm({
        name: superAdmin.name || '',
        username: superAdmin.username || '',
        email: superAdmin.email || '',
      });
    }
  }, [superAdmin]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setFeedback(null);
    try {
      const res = await authFetch('/api/superadmin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profileForm),
      });
      const data = await res.json();
      if (res.ok && data.success && data.admin) {
        setSuperAdmin(data.admin as SuperAdminProfile);
        setFeedback({ type: 'success', text: 'Owner profile updated successfully.' });
      } else {
        setFeedback({ type: 'error', text: data.error || 'Could not update profile.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Network error.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const res = await authFetch('/api/database/download');
      if (!res.ok) {
        setFeedback({ type: 'error', text: 'Failed to export database backup.' });
        return;
      }
      const envTag = res.headers.get('X-Backup-Environment') || backupData?.environment?.environmentTag || 'DB';
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `LabNexusPro_${envTag}_DB_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      loadBackupManifest();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Backup export failed.' });
    }
  };

  const handleDownloadFullBundle = async () => {
    try {
      const res = await authFetch('/api/superadmin/backups/download-bundle');
      if (!res.ok) {
        setFeedback({ type: 'error', text: 'Failed to download full DB + PDFs backup bundle.' });
        return;
      }
      const envTag = backupData?.environment?.environmentTag || 'ENV';
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `LabNexusPro_${envTag}_FullBackupBundle_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setFeedback({ type: 'success', text: 'Full Backup Bundle (DB + Canonical PDFs + SHA-256 Manifest) downloaded!' });
      loadBackupManifest();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Full bundle download failed.' });
    }
  };

  const handleCreateDiskSnapshot = async () => {
    setCreatingSnapshot(true);
    setFeedback(null);
    try {
      const res = await authFetch('/api/superadmin/backups/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Owner Manual Verified Snapshot' }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (!data.persistedPermanently || data.ephemeralOnly) {
          setFeedback({
            type: 'error',
            text: `Ephemeral Snapshot Only (${data.snapshotId}, mode=${data.storagePersistenceMode || 'NON_PERSISTENT'}): Persistent cloud storage is NOT configured in Production. Server disk files will be lost on restart/redeploy — click "Download Full Bundle" for permanent backup.`,
          });
        } else {
          setFeedback({
            type: 'success',
            text: `Snapshot ${data.snapshotId} created (SHA-256: ${String(data.manifest?.dbSha256 || '').slice(0, 12)}..., PDFs: ${data.copiedPdfsCount}).`,
          });
        }
        loadBackupManifest();
      } else {
        setFeedback({ type: 'error', text: data.error || 'Snapshot creation failed.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Snapshot error.' });
    } finally {
      setCreatingSnapshot(false);
    }
  };

  const handleVerifyOrStageBackupFile = (mode: 'verify' | 'staging') => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || ''));
        const endpoint = mode === 'verify' ? '/api/superadmin/backups/verify' : '/api/superadmin/staging/test-restore';
        const res = await authFetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bundle: parsed }),
        });
        const data = await res.json();
        if (res.ok && data.success) {
          if (mode === 'verify') {
            setVerifyReport(data.verification);
            setFeedback({
              type: data.verification?.valid ? 'success' : 'error',
              text: data.verification?.valid
                ? `Backup Verified (${data.verification.environmentTag}) — SHA-256 & Counts match.`
                : `Verification mismatch: ${(data.verification?.mismatches || []).join('; ')}`,
            });
          } else {
            setStagingReport(data.report);
            setFeedback({
              type: data.report?.success ? 'success' : 'error',
              text: data.report?.success
                ? `Staging Restore Test Passed (${data.report.stagingId}) — Live DB untouched!`
                : `Staging Test Issues: ${(data.report?.mismatches || []).join('; ')}`,
            });
          }
        } else {
          setFeedback({ type: 'error', text: data.error || 'Operation failed.' });
        }
      } catch (err: any) {
        setFeedback({ type: 'error', text: err?.message || 'Invalid backup JSON file.' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h2 className="text-lg font-extrabold text-slate-900">Admin Settings</h2>
        <p className="text-xs text-slate-500">
          Manage Owner credentials, security preferences, and full platform database backup
        </p>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 text-xs"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <ShieldCheck className="w-4 h-4 text-[#00695C]" />
            <h3 className="text-sm font-bold text-slate-900">Owner Profile</h3>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Owner Name</label>
            <input
              type="text"
              value={profileForm.name}
              onChange={(e) => setProfileForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              required
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Owner Username</label>
            <input
              type="text"
              value={profileForm.username}
              onChange={(e) => setProfileForm((f) => ({ ...f, username: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              required
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Owner Email</label>
            <input
              type="email"
              value={profileForm.email}
              onChange={(e) => setProfileForm((f) => ({ ...f, email: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              required
            />
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="px-4 py-2 rounded-lg bg-[#00695C] hover:bg-[#004D40] text-white font-bold cursor-pointer disabled:opacity-50"
          >
            {savingProfile ? 'Saving...' : 'Save Owner Profile'}
          </button>
        </form>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <Lock className="w-4 h-4 text-[#004D40]" />
            <h3 className="text-sm font-bold text-slate-900">Owner Email OTP Security</h3>
          </div>
          <p className="text-slate-600 leading-relaxed">
            Super Admin authentication is protected exclusively by <strong>Real 6-Digit Email OTP</strong> sent via your configured Gmail SMTP service. Legacy passwords have been permanently removed.
          </p>
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-1">
            <div className="font-bold">Registered Owner Email</div>
            <div className="font-mono text-xs">{profileForm.email || superAdmin?.email || 'Not configured'}</div>
            <div className="text-[11px] text-emerald-800">
              Update your Owner Email on the left card if you ever want future Owner OTP codes delivered to a different mailbox.
            </div>
          </div>
        </div>
      </div>

      {/* Verified Data Protection & Backup Console (Super Admin Only) */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <Database className="w-4 h-4 text-[#00695C]" />
              <h3 className="text-sm font-bold text-slate-900">Data Protection & Verified Backup Console</h3>
              {backupData?.environment && (
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider ${
                    backupData.environment.isLiveProduction
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      : 'bg-amber-100 text-amber-800 border border-amber-300'
                  }`}
                >
                  {backupData.environment.environmentTag}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              SHA-256 verified full database + canonical PDF snapshots, audit logging, and isolated staging restore verification.
            </p>
            {backupData?.environment && (
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                <span
                  className={`px-2 py-0.5 rounded font-bold border ${
                    backupData.environment.isPersistentStorage
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-rose-50 text-rose-800 border-rose-200'
                  }`}
                >
                  Storage: {backupData.environment.isPersistentStorage ? 'Persistent Disk' : `Ephemeral (${backupData.environment.storagePersistenceMode})`}
                </span>
              </div>
            )}
            {backupData?.environment?.warning && (
              <p className="text-[11px] font-semibold text-amber-700 mt-1">
                {backupData.environment.warning}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={loadBackupManifest}
            disabled={loadingManifest}
            className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingManifest ? 'animate-spin' : ''}`} />
            <span>Refresh Manifest</span>
          </button>
        </div>

        {backupData?.environment && !backupData.environment.isPersistentStorage && (
          <div className="bg-rose-50 border border-rose-200 rounded-lg p-3 text-xs text-rose-900 font-semibold">
            Permanent server-side storage is not active in this runtime ({backupData.environment.storagePersistenceMode}). Server disk snapshots are temporary only; use "Download Full Bundle (DB + PDFs + SHA-256)" to save a permanent verified backup locally.
          </div>
        )}

        {backupData?.manifest && (
          <div className="space-y-3 text-xs">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 font-mono text-[11px] break-all">
              <div><span className="font-bold text-slate-700">DB SHA-256:</span> {backupData.manifest.dbSha256}</div>
              <div><span className="font-bold text-slate-700">Bundle SHA-256:</span> {backupData.manifest.bundleSha256}</div>
              <div><span className="font-bold text-slate-700">Snapshots Saved:</span> {backupData.snapshots?.length || 0} backups | {backupData.rollbacks?.length || 0} rollback points</div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {[
                { label: 'Users', val: backupData.manifest.counts?.users ?? 0 },
                { label: 'Patients', val: backupData.manifest.counts?.patients ?? 0 },
                { label: 'Doctors', val: backupData.manifest.counts?.doctors ?? 0 },
                { label: 'Tests', val: backupData.manifest.counts?.tests ?? 0 },
                { label: 'Reports', val: backupData.manifest.counts?.reports ?? 0 },
                { label: 'Billing', val: backupData.manifest.counts?.billingRecords ?? 0 },
                { label: 'Settings', val: backupData.manifest.counts?.settingsCount ?? 0 },
                { label: 'FY Sessions', val: backupData.manifest.counts?.financialSessions ?? 0 },
                { label: 'PDF Files', val: backupData.manifest.counts?.canonicalPdfs ?? 0 },
              ].map((stat) => (
                <div key={stat.label} className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-center">
                  <div className="text-[10px] font-semibold text-slate-500 uppercase">{stat.label}</div>
                  <div className="text-sm font-extrabold text-slate-900">{stat.val}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleCreateDiskSnapshot}
            disabled={creatingSnapshot}
            className="px-3.5 py-2 rounded-lg bg-[#00695C] hover:bg-[#004D40] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{creatingSnapshot ? 'Creating Snapshot...' : 'Create Verified Disk Snapshot'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadFullBundle}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-black text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileArchive className="w-4 h-4" />
            <span>Download Full Bundle (DB + PDFs + SHA-256)</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadBackup}
            className="px-3.5 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download DB JSON Only</span>
          </button>

          <label className="px-3.5 py-2 rounded-lg border border-emerald-600 text-emerald-700 hover:bg-emerald-50 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>Verify Backup Checksum</span>
            <input type="file" accept=".json,application/json" className="hidden" onChange={handleVerifyOrStageBackupFile('verify')} />
          </label>

          <label className="px-3.5 py-2 rounded-lg border border-teal-700 text-teal-800 hover:bg-teal-50 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <FlaskConical className="w-4 h-4" />
            <span>Test Restore in Staging</span>
            <input type="file" accept=".json,application/json" className="hidden" onChange={handleVerifyOrStageBackupFile('staging')} />
          </label>
        </div>

        {verifyReport && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-1">
            <div className="font-bold text-slate-800">
              Verification Result ({verifyReport.environmentTag} — {verifyReport.isProductionBackup ? 'LIVE PRODUCTION BACKUP' : 'NON-PRODUCTION / WORKSPACE'}): {verifyReport.valid ? 'PASSED' : 'FAILED'}
            </div>
            <div className="font-mono text-[11px] text-slate-600">
              Computed SHA-256: {verifyReport.computedDbSha256}
            </div>
            {verifyReport.warnings?.length > 0 && (
              <div className="text-amber-700 font-semibold">{verifyReport.warnings.join(' | ')}</div>
            )}
          </div>
        )}

        {stagingReport && (
          <div className="bg-teal-50 border border-teal-200 rounded-lg p-3 text-xs space-y-1">
            <div className="font-bold text-teal-900">
              Isolated Staging Test ({stagingReport.stagingId}): {stagingReport.success ? 'PASSED' : 'FAILED'}
            </div>
            <div className="text-[11px] text-teal-800">
              Checksum Matched: {String(stagingReport.checksumMatched)} | Counts Matched: {String(stagingReport.countsMatched)} | PDFs Verified: {String(stagingReport.pdfsVerified)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
