import React, { useCallback, useEffect, useState } from 'react';
import {
  Users,
  UserCheck,
  UserX,
  Activity,
  FileText,
  Building2,
  IndianRupee,
  RefreshCw,
  ArrowUpRight,
  Clock,
  ShieldAlert,
  Loader2,
} from 'lucide-react';
import {
  AuditLogEntry,
  SuperAdminDashboardStats,
  SuperAdminUserSummary,
} from '../../types';
import { authFetch } from '../../utils/authSession';

export type UserDetailInitialTab =
  | 'overview'
  | 'patients'
  | 'tests'
  | 'reports'
  | 'billing'
  | 'settings'
  | 'activity';

interface SuperAdminDashboardViewProps {
  onOpenUserDetails: (userId: string, initialTab?: UserDetailInitialTab) => void;
  onNavigateSection: (section: string) => void;
}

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

export const SuperAdminDashboardView: React.FC<SuperAdminDashboardViewProps> = ({
  onOpenUserDetails,
  onNavigateSection,
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<SuperAdminDashboardStats | null>(null);
  const [recentUsers, setRecentUsers] = useState<SuperAdminUserSummary[]>([]);
  const [recentLogs, setRecentAuditLogs] = useState<AuditLogEntry[]>([]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/superadmin/dashboard');
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'Failed to load dashboard statistics.');
      } else {
        setStats(data.stats);
        setRecentUsers(Array.isArray(data.recentUsers) ? data.recentUsers : []);
        setRecentAuditLogs(Array.isArray(data.recentAuditLogs) ? data.recentAuditLogs : []);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to reach Super Admin backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading && !stats) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="w-7 h-7 animate-spin text-[#00695C]" />
        <p className="text-xs font-semibold">Loading platform telemetry...</p>
      </div>
    );
  }

  const statCards = [
    {
      label: 'Total Registered Users',
      value: stats?.totalUsers ?? 0,
      icon: Users,
      accent: 'bg-teal-50 text-[#00695C] border-teal-200',
      onClick: () => onNavigateSection('users'),
    },
    {
      label: 'Active Users',
      value: stats?.activeUsers ?? 0,
      icon: UserCheck,
      accent: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      onClick: () => onNavigateSection('users'),
    },
    {
      label: 'Blocked Users',
      value: stats?.blockedUsers ?? 0,
      icon: UserX,
      accent: 'bg-rose-50 text-rose-700 border-rose-200',
      onClick: () => onNavigateSection('accounts'),
    },
    {
      label: 'Total Patients Across All Users',
      value: stats?.totalPatients ?? 0,
      icon: Activity,
      accent: 'bg-sky-50 text-sky-700 border-sky-200',
      onClick: () => onNavigateSection('patients'),
    },
    {
      label: 'Total Reports',
      value: stats?.totalReports ?? 0,
      icon: FileText,
      accent: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      onClick: () => onNavigateSection('reports'),
    },
    {
      label: 'Total Organizations / Labs',
      value: stats?.totalLabs ?? 0,
      icon: Building2,
      accent: 'bg-amber-50 text-amber-700 border-amber-200',
      onClick: () => onNavigateSection('users'),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Super Admin Overview</h2>
          <p className="text-xs text-slate-500">
            Live multi-lab database metrics across all registered LabNexus Pro accounts
          </p>
        </div>
        <button
          type="button"
          onClick={loadDashboard}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-2xs cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Data</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* 6 Primary Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              className="text-left bg-white rounded-xl border border-slate-200 p-4 hover:border-[#00695C]/50 hover:shadow-sm transition-all flex items-center justify-between gap-3 cursor-pointer"
            >
              <div>
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide block">
                  {card.label}
                </span>
                <span className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1 block">
                  {card.value.toLocaleString('en-IN')}
                </span>
              </div>
              <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${card.accent}`}>
                <Icon className="w-5 h-5" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Billing & Revenue Strip */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div>
          <span className="text-[11px] font-bold text-slate-500 uppercase">Billing Records</span>
          <div className="text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
            {(stats?.totalBillingRecords ?? 0).toLocaleString('en-IN')}
          </div>
        </div>
        <div>
          <span className="text-[11px] font-bold text-slate-500 uppercase">Total Billed</span>
          <div className="text-lg font-extrabold text-[#004D40] tabular-nums mt-0.5 flex items-center gap-1">
            <IndianRupee className="w-4 h-4" />
            <span>{Number(stats?.totalRevenue ?? 0).toLocaleString('en-IN')}</span>
          </div>
        </div>
        <div>
          <span className="text-[11px] font-bold text-slate-500 uppercase">Total Collected</span>
          <div className="text-lg font-extrabold text-emerald-700 tabular-nums mt-0.5">
            {formatCurrency(stats?.totalCollected ?? 0)}
          </div>
        </div>
        <div>
          <span className="text-[11px] font-bold text-slate-500 uppercase">Pending Due</span>
          <div className="text-lg font-extrabold text-amber-700 tabular-nums mt-0.5">
            {formatCurrency(stats?.totalDue ?? 0)}
          </div>
        </div>
      </div>

      {/* Bottom 2-Column Section: Recent Users + Recent Audit Logs */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Recent Registered Labs */}
        <div className="xl:col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Registered Laboratories & Users</h3>
              <p className="text-[11px] text-slate-500">Click any User ID to open full account management</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateSection('users')}
              className="text-xs font-bold text-[#00695C] hover:text-[#004D40] inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Manage All Users</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                  <th className="py-2.5 px-3">User ID</th>
                  <th className="py-2.5 px-3">Owner / Lab</th>
                  <th className="py-2.5 px-3">Mobile</th>
                  <th className="py-2.5 px-3 text-right">Patients / Reports</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      No registered users found yet.
                    </td>
                  </tr>
                ) : (
                  recentUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => onOpenUserDetails(u.id, 'overview')}
                          className="font-mono font-bold text-[#00695C] hover:text-[#004D40] hover:underline text-left cursor-pointer"
                        >
                          <div>{u.accountId || u.id}</div>
                          <div className="text-[10px] text-slate-400 font-normal">{u.id}</div>
                        </button>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{u.name}</div>
                        <div className="text-[11px] text-slate-500">{u.labName || 'Clinical Lab'}</div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">
                        {u.mobile || u.username || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-slate-800">
                        {u.patientCount} / {u.reportCount}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            u.status === 'blocked'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {u.status === 'blocked' ? 'Blocked' : 'Active'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Audit Trail */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-[#00695C]" />
              <h3 className="text-sm font-bold text-slate-900">Recent Audit Activity</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateSection('audit-logs')}
              className="text-xs font-bold text-[#00695C] hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>

          <div className="divide-y divide-slate-100 flex-1 overflow-y-auto max-h-[380px]">
            {recentLogs.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No audit events recorded yet.
              </div>
            ) : (
              recentLogs.map((log) => (
                <div key={log.id} className="p-3 hover:bg-slate-50 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 font-mono text-[10px] font-bold">
                      {log.action}
                    </span>
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDateTime(log.timestamp)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 mt-1 leading-snug">{log.details}</p>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    By: <span className="font-semibold text-slate-600">{log.actorName}</span>
                    {log.ip ? ` • IP ${log.ip}` : ''}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
