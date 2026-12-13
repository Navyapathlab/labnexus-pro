import React, { useCallback, useEffect, useState } from 'react';
import {
  Search,
  RefreshCw,
  Eye,
  Edit3,
  FolderOpen,
  Users,
  FileText,
  IndianRupee,
  Ban,
  CheckCircle2,
  KeyRound,
  X,
  Copy,
  Check,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { SuperAdminUserSummary } from '../../types';
import { authFetch } from '../../utils/authSession';
import { UserDetailInitialTab } from './SuperAdminDashboardView';

interface SuperAdminUsersViewProps {
  onOpenUserDetails: (userId: string, initialTab?: UserDetailInitialTab) => void;
}

const formatDate = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const SuperAdminUsersView: React.FC<SuperAdminUsersViewProps> = ({
  onOpenUserDetails,
}) => {
  const [users, setUsers] = useState<SuperAdminUserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'blocked'>('all');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Edit User Modal
  const [editingUser, setEditingUser] = useState<SuperAdminUserSummary | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    labName: '',
    mobile: '',
    address: '',
    email: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Block Account Modal
  const [blockingUser, setBlockingUser] = useState<SuperAdminUserSummary | null>(null);
  const [blockReason, setBlockReason] = useState('');
  const [savingBlock, setSavingBlock] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      const res = await authFetch(`/api/superadmin/users?${qs.toString()}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setUsers(Array.isArray(data.users) ? data.users : []);
      } else {
        setFeedback({ type: 'error', text: data.error || 'Failed to load users.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Network error loading users.' });
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadUsers();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadUsers]);

  const openEditModal = (user: SuperAdminUserSummary) => {
    setEditingUser(user);
    setEditForm({
      name: user.name || '',
      labName: user.labName || '',
      mobile: user.mobile || '',
      address: user.address || '',
      email: user.email || '',
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSavingEdit(true);
    try {
      const res = await authFetch(`/api/superadmin/users/${encodeURIComponent(editingUser.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({ type: 'success', text: `Updated profile for ${editForm.name}.` });
        setEditingUser(null);
        loadUsers();
      } else {
        setFeedback({ type: 'error', text: data.error || 'Failed to update user.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Update failed.' });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockingUser) return;
    setSavingBlock(true);
    try {
      const res = await authFetch(
        `/api/superadmin/users/${encodeURIComponent(blockingUser.id)}/block`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason: blockReason.trim() || 'Suspended by Super Admin' }),
        }
      );
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({ type: 'success', text: data.message || 'Account blocked.' });
        setBlockingUser(null);
        setBlockReason('');
        loadUsers();
      } else {
        setFeedback({ type: 'error', text: data.error || 'Could not block account.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Network error.' });
    } finally {
      setSavingBlock(false);
    }
  };

  const handleActivateUser = async (user: SuperAdminUserSummary) => {
    try {
      const res = await authFetch(
        `/api/superadmin/users/${encodeURIComponent(user.id)}/activate`,
        { method: 'POST' }
      );
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({ type: 'success', text: data.message || `${user.name} activated.` });
        loadUsers();
      } else {
        setFeedback({ type: 'error', text: data.error || 'Failed to activate account.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Network error.' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">User Management</h2>
          <p className="text-xs text-slate-500">
            Search, inspect, edit, block/activate, and manage isolated Email-OTP laboratory accounts
          </p>
        </div>
        <button
          type="button"
          onClick={loadUsers}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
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
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Status Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by User ID, Account ID, Owner Name, Lab Name, or Mobile Number..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00695C]"
          />
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200">
          {(['all', 'active', 'blocked'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-md text-xs font-bold capitalize transition-colors cursor-pointer ${
                statusFilter === status
                  ? 'bg-[#00695C] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                <th className="py-3 px-3">User ID</th>
                <th className="py-3 px-3">Owner Name</th>
                <th className="py-3 px-3">Lab Name</th>
                <th className="py-3 px-3">Mobile Number</th>
                <th className="py-3 px-3">Registration Date</th>
                <th className="py-3 px-3">Account Status</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#00695C]" />
                    Loading registered users...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No matching laboratory accounts found.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/90 transition-colors">
                    <td className="py-3 px-3 align-top">
                      <button
                        type="button"
                        onClick={() => onOpenUserDetails(u.id, 'overview')}
                        className="font-mono font-bold text-[#00695C] hover:text-[#004D40] hover:underline text-left cursor-pointer"
                      >
                        <div>{u.accountId || u.id}</div>
                        <div className="text-[10px] text-slate-400 font-normal">{u.id}</div>
                      </button>
                    </td>
                    <td className="py-3 px-3 align-top">
                      <div className="font-bold text-slate-900">{u.name}</div>
                      <div className="text-[10px] text-slate-500">
                        {u.username ? `@${u.username}` : u.email || u.role}
                      </div>
                    </td>
                    <td className="py-3 px-3 align-top">
                      <div className="font-semibold text-slate-800">{u.labName || 'Clinical Lab'}</div>
                      <div className="text-[10px] text-slate-400">
                        {u.patientCount} Patients • {u.reportCount} Reports
                      </div>
                    </td>
                    <td className="py-3 px-3 align-top font-mono font-semibold text-slate-800">
                      {u.mobile || '—'}
                    </td>
                    <td className="py-3 px-3 align-top text-slate-600 tabular-nums">
                      {formatDate(u.registrationDate || u.createdAt)}
                    </td>
                    <td className="py-3 px-3 align-top">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          u.status === 'blocked'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {u.status === 'blocked' ? 'Blocked' : 'Active'}
                      </span>
                      {u.status === 'blocked' && u.blockedReason && (
                        <div className="text-[10px] text-rose-600 mt-0.5 max-w-[140px] truncate" title={u.blockedReason}>
                          {u.blockedReason}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 align-top">
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenUserDetails(u.id, 'overview')}
                          className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          title="View Details"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Details</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenUserDetails(u.id, 'overview')}
                          className="px-2 py-1 rounded bg-[#00695C] hover:bg-[#004D40] text-white font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          title="Open User Account"
                        >
                          <FolderOpen className="w-3 h-3" />
                          <span>Open Account</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenUserDetails(u.id, 'patients')}
                          className="px-2 py-1 rounded bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          title="View Patient Data"
                        >
                          <Users className="w-3 h-3" />
                          <span>Patients</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenUserDetails(u.id, 'reports')}
                          className="px-2 py-1 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          title="View Reports"
                        >
                          <FileText className="w-3 h-3" />
                          <span>Reports</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenUserDetails(u.id, 'billing')}
                          className="px-2 py-1 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          title="View Billing"
                        >
                          <IndianRupee className="w-3 h-3" />
                          <span>Billing</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(u)}
                          className="px-2 py-1 rounded bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          title="Edit User"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        {u.status === 'blocked' ? (
                          <button
                            type="button"
                            onClick={() => handleActivateUser(u)}
                            className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            title="Activate Account"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Activate</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setBlockingUser(u);
                              setBlockReason('');
                            }}
                            className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            title="Block Account"
                          >
                            <Ban className="w-3 h-3" />
                            <span>Block</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Edit User Information</h3>
                <p className="text-[11px] text-slate-500 font-mono">
                  {editingUser.accountId || editingUser.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Owner Name</label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00695C]"
                  required
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Laboratory Name</label>
                <input
                  type="text"
                  value={editForm.labName}
                  onChange={(e) => setEditForm((f) => ({ ...f, labName: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00695C]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    maxLength={10}
                    value={editForm.mobile}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#00695C]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00695C]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Address</label>
                <input
                  type="text"
                  value={editForm.address}
                  onChange={(e) => setEditForm((f) => ({ ...f, address: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00695C]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-lg bg-[#00695C] hover:bg-[#004D40] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Block User Modal */}
      {blockingUser && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <h3 className="text-sm font-bold text-rose-800">Block User Account</h3>
              <button
                type="button"
                onClick={() => setBlockingUser(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmBlock} className="space-y-3 text-xs">
              <p className="text-slate-700 leading-relaxed">
                Blocking <strong>{blockingUser.name}</strong> ({blockingUser.labName}) will immediately
                revoke active sessions and prevent login. <strong>All existing patients, reports, and billing records remain preserved.</strong>
              </p>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Reason for Blocking</label>
                <input
                  type="text"
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  placeholder="e.g., Subscription pending or temporary hold"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBlockingUser(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingBlock}
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingBlock ? 'Blocking...' : 'Confirm Block Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
