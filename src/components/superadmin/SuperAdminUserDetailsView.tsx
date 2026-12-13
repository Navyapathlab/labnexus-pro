import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  User,
  Building2,
  Phone,
  MapPin,
  Mail,
  Calendar,
  Clock,
  ShieldCheck,
  Ban,
  CheckCircle2,
  KeyRound,
  Edit3,
  Users,
  FlaskConical,
  FileText,
  IndianRupee,
  Settings,
  Activity,
  Plus,
  Trash2,
  ExternalLink,
  Search,
  RefreshCw,
  X,
  Copy,
  Check,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import {
  AuditLogEntry,
  LabSettings,
  LabTest,
  PathologyReport,
  Patient,
  SuperAdminUserSummary,
} from '../../types';
import { authFetch } from '../../utils/authSession';
import { UserDetailInitialTab } from './SuperAdminDashboardView';

interface SuperAdminUserDetailsViewProps {
  userId: string;
  initialTab?: UserDetailInitialTab;
  onBack: () => void;
}

interface SessionItem {
  id: string;
  principalType: string;
  principalId: string;
  ip?: string;
  userAgent?: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
}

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

const formatCurrency = (val: number) =>
  `₹${Number(val || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

export const SuperAdminUserDetailsView: React.FC<SuperAdminUserDetailsViewProps> = ({
  userId,
  initialTab = 'overview',
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<UserDetailInitialTab>(initialTab);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [user, setUser] = useState<SuperAdminUserSummary | null>(null);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [tests, setTests] = useState<LabTest[]>([]);
  const [reports, setReports] = useState<PathologyReport[]>([]);
  const [labSettings, setLabSettings] = useState<Partial<LabSettings>>({});
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [activityLogs, setActivityLogs] = useState<AuditLogEntry[]>([]);

  const [subSearch, setSubSearch] = useState('');

  // Edit User Modal
  const [showEditUserModal, setShowEditUserModal] = useState(false);
  const [userForm, setUserForm] = useState({ name: '', labName: '', mobile: '', address: '', email: '' });
  const [savingUserForm, setSavingUserForm] = useState(false);

  // Patient Modal (Add/Edit)
  const [patientModal, setPatientModal] = useState<{ open: boolean; editing: Patient | null }>({
    open: false,
    editing: null,
  });
  const [patientForm, setPatientForm] = useState({
    title: 'Mr.',
    name: '',
    age: '30',
    gender: 'Male',
    mobile: '',
    address: '',
  });

  // Test Modal (Add/Edit)
  const [testModal, setTestModal] = useState<{ open: boolean; editing: LabTest | null }>({
    open: false,
    editing: null,
  });
  const [testForm, setTestForm] = useState({
    testName: '',
    category: 'Biochemistry',
    type: 'TEST' as 'TEST' | 'PROFILE',
    price: '300',
    active: true,
  });

  // Report Results / Billing Edit Modal
  const [editingReport, setEditingReport] = useState<PathologyReport | null>(null);
  const [reportDraft, setReportDraft] = useState<PathologyReport | null>(null);
  const [savingReport, setSavingReport] = useState(false);

  // Settings form state
  const [settingsForm, setSettingsForm] = useState({
    labName: '',
    tagline: '',
    address: '',
    phone: '',
    email: '',
    regDetails: '',
    useLetterhead: false,
    showQrCode: true,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  // Legacy Account Safe Email OTP Migration (FIX 7)
  const [associateEmail, setAssociateEmail] = useState('');
  const [associateOtp, setAssociateOtp] = useState('');
  const [associateOtpSent, setAssociateOtpSent] = useState(false);
  const [sendingAssociateOtp, setSendingAssociateOtp] = useState(false);
  const [verifyingAssociateOtp, setVerifyingAssociateOtp] = useState(false);
  const [associateSnapshotId, setAssociateSnapshotId] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, userId]);

  const loadUserDetails = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch(`/api/superadmin/users/${encodeURIComponent(userId)}`);
      const data = await res.json();
      if (res.ok && data.success && data.user) {
        setUser(data.user);
        setPatients(Array.isArray(data.data?.patients) ? data.data.patients : []);
        setTests(Array.isArray(data.data?.tests) ? data.data.tests : []);
        setReports(Array.isArray(data.data?.reports) ? data.data.reports : []);
        const s = data.data?.settings || {};
        setLabSettings(s);
        setSettingsForm({
          labName: s.labName || data.user.labName || '',
          tagline: s.tagline || '',
          address: s.address || data.user.address || '',
          phone: s.phone || data.user.mobile || '',
          email: s.email || data.user.email || '',
          regDetails: s.regDetails || '',
          useLetterhead: Boolean(s.useLetterhead ?? s.pageSetup?.useLetterhead),
          showQrCode: s.pageSetup?.showQrCode !== false,
        });
        setSessions(Array.isArray(data.sessions) ? data.sessions : []);
        setActivityLogs(Array.isArray(data.activityLogs) ? data.activityLogs : []);
      } else {
        setFeedback({ type: 'error', text: data.error || 'Failed to load user details.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Network error loading user account.' });
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadUserDetails();
  }, [loadUserDetails]);

  const handleToggleBlock = async () => {
    if (!user) return;
    const isBlocked = user.status === 'blocked';
    const endpoint = isBlocked
      ? `/api/superadmin/users/${encodeURIComponent(user.id)}/activate`
      : `/api/superadmin/users/${encodeURIComponent(user.id)}/block`;
    try {
      const res = await authFetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: isBlocked ? '{}' : JSON.stringify({ reason: 'Blocked by Super Admin from User Details' }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({ type: 'success', text: data.message || 'Status updated.' });
        loadUserDetails();
      } else {
        setFeedback({ type: 'error', text: data.error || 'Action failed.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Network error.' });
    }
  };

  const handleSaveUserProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingUserForm(true);
    try {
      const res = await authFetch(`/api/superadmin/users/${encodeURIComponent(user.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userForm),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({ type: 'success', text: 'User profile updated.' });
        setShowEditUserModal(false);
        loadUserDetails();
      } else {
        setFeedback({ type: 'error', text: data.error || 'Failed to update profile.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Network error.' });
    } finally {
      setSavingUserForm(false);
    }
  };

  // Scoped Patient CRUD
  const openAddPatient = () => {
    setPatientForm({ title: 'Mr.', name: '', age: '30', gender: 'Male', mobile: '', address: '' });
    setPatientModal({ open: true, editing: null });
  };

  const openEditPatient = (p: Patient) => {
    setPatientForm({
      title: p.title || 'Mr.',
      name: p.name || '',
      age: String(p.age ?? 30),
      gender: p.gender || 'Male',
      mobile: p.mobile || '',
      address: p.address || '',
    });
    setPatientModal({ open: true, editing: p });
  };

  const handleSavePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const isEdit = Boolean(patientModal.editing);
    const url = isEdit
      ? `/api/superadmin/users/${encodeURIComponent(user.id)}/patients/${encodeURIComponent(
          patientModal.editing!.id
        )}`
      : `/api/superadmin/users/${encodeURIComponent(user.id)}/patients`;
    try {
      const res = await authFetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...patientForm,
          age: Number(patientForm.age || 30),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({ type: 'success', text: isEdit ? 'Patient updated.' : 'Patient added.' });
        setPatientModal({ open: false, editing: null });
        loadUserDetails();
      } else {
        setFeedback({ type: 'error', text: data.error || 'Could not save patient.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Network error.' });
    }
  };

  const handleDeletePatient = async (p: Patient) => {
    if (!user) return;
    try {
      const res = await authFetch(
        `/api/superadmin/users/${encodeURIComponent(user.id)}/patients/${encodeURIComponent(p.id)}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({ type: 'success', text: `Deleted patient ${p.name}.` });
        loadUserDetails();
      } else {
        setFeedback({ type: 'error', text: data.error || 'Delete failed.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Network error.' });
    }
  };

  // Scoped Test CRUD
  const openAddTest = () => {
    setTestForm({ testName: '', category: 'Biochemistry', type: 'TEST', price: '300', active: true });
    setTestModal({ open: true, editing: null });
  };

  const openEditTest = (t: LabTest) => {
    setTestForm({
      testName: t.testName || '',
      category: t.category || 'Biochemistry',
      type: t.type === 'PROFILE' ? 'PROFILE' : 'TEST',
      price: String(t.price ?? 0),
      active: t.active !== false,
    });
    setTestModal({ open: true, editing: t });
  };

  const handleSaveTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const isEdit = Boolean(testModal.editing);
    const url = isEdit
      ? `/api/superadmin/users/${encodeURIComponent(user.id)}/tests/${encodeURIComponent(
          testModal.editing!.id
        )}`
      : `/api/superadmin/users/${encodeURIComponent(user.id)}/tests`;
    try {
      const res = await authFetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...testForm,
          price: Number(testForm.price || 0),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({ type: 'success', text: isEdit ? 'Test updated.' : 'Test added.' });
        setTestModal({ open: false, editing: null });
        loadUserDetails();
      } else {
        setFeedback({ type: 'error', text: data.error || 'Could not save test.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Network error.' });
    }
  };

  const handleDeleteTest = async (t: LabTest) => {
    if (!user) return;
    try {
      const res = await authFetch(
        `/api/superadmin/users/${encodeURIComponent(user.id)}/tests/${encodeURIComponent(t.id)}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({ type: 'success', text: `Deleted test ${t.testName}.` });
        loadUserDetails();
      } else {
        setFeedback({ type: 'error', text: data.error || 'Delete failed.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Network error.' });
    }
  };

  // Scoped Report & Billing Save/Delete
  const openEditReport = (r: PathologyReport) => {
    setEditingReport(r);
    setReportDraft(JSON.parse(JSON.stringify(r)));
  };

  const handleSaveReportChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !editingReport || !reportDraft) return;
    setSavingReport(true);
    const total = Number(reportDraft.totalAmount || 0);
    const disc = Number(reportDraft.discount || 0);
    const paid = Number(reportDraft.paidAmount || 0);
    const due = Math.max(0, total - disc - paid);

    try {
      const res = await authFetch(
        `/api/superadmin/users/${encodeURIComponent(user.id)}/reports/${encodeURIComponent(
          editingReport.id
        )}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...reportDraft,
            dueAmount: due,
          }),
        }
      );
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({ type: 'success', text: `Updated report ${editingReport.reportNo}.` });
        setEditingReport(null);
        setReportDraft(null);
        loadUserDetails();
      } else {
        setFeedback({ type: 'error', text: data.error || 'Failed to update report.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Network error.' });
    } finally {
      setSavingReport(false);
    }
  };

  const handleDeleteReport = async (r: PathologyReport) => {
    if (!user) return;
    try {
      const res = await authFetch(
        `/api/superadmin/users/${encodeURIComponent(user.id)}/reports/${encodeURIComponent(r.id)}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({ type: 'success', text: `Deleted report ${r.reportNo}.` });
        loadUserDetails();
      } else {
        setFeedback({ type: 'error', text: data.error || 'Delete failed.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Network error.' });
    }
  };

  // Scoped Lab Settings Save
  const handleSaveLabSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingSettings(true);
    try {
      const nextPayload = {
        ...labSettings,
        labName: settingsForm.labName,
        tagline: settingsForm.tagline,
        address: settingsForm.address,
        phone: settingsForm.phone,
        email: settingsForm.email,
        regDetails: settingsForm.regDetails,
        useLetterhead: settingsForm.useLetterhead,
        pageSetup: {
          ...(labSettings.pageSetup || {}),
          useLetterhead: settingsForm.useLetterhead,
          showQrCode: settingsForm.showQrCode,
        },
      };
      const res = await authFetch(
        `/api/superadmin/users/${encodeURIComponent(user.id)}/settings`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextPayload),
        }
      );
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({ type: 'success', text: 'Laboratory settings saved for this user.' });
        loadUserDetails();
      } else {
        setFeedback({ type: 'error', text: data.error || 'Could not update lab settings.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Network error.' });
    } finally {
      setSavingSettings(false);
    }
  };

  // FIX 7: Safe Legacy Account Email Migration via Real 6-Digit Email OTP
  const handleSendAssociateEmailOtp = async () => {
    if (!user) return;
    const normalized = associateEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      setFeedback({ type: 'error', text: 'Please enter a valid email address to verify.' });
      return;
    }
    setSendingAssociateOtp(true);
    setFeedback(null);
    try {
      const res = await authFetch('/api/auth/email/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normalized,
          purpose: 'verify-email',
          targetUserId: user.id,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setAssociateOtpSent(true);
        setFeedback({
          type: 'success',
          text: data.message || `6-digit verification OTP sent to ${normalized}.`,
        });
      } else {
        setFeedback({ type: 'error', text: data.error || 'Could not send verification OTP.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Network error while sending OTP.' });
    } finally {
      setSendingAssociateOtp(false);
    }
  };

  const handleConfirmAssociateEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const normalized = associateEmail.trim().toLowerCase();
    const cleanedOtp = associateOtp.replace(/\D/g, '').slice(0, 6);
    if (cleanedOtp.length !== 6) {
      setFeedback({ type: 'error', text: 'Please enter the exact 6-digit OTP received by email.' });
      return;
    }
    setVerifyingAssociateOtp(true);
    setFeedback(null);
    try {
      const res = await authFetch(
        `/api/superadmin/users/${encodeURIComponent(user.id)}/associate-email`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: normalized, otp: cleanedOtp }),
        }
      );
      const data = await res.json();
      if (res.ok && data.success) {
        setAssociateSnapshotId(data.rollbackSnapshotId || null);
        setAssociateOtp('');
        setAssociateOtpSent(false);
        setFeedback({
          type: 'success',
          text:
            data.message ||
            `Verified email ${normalized} associated safely. Pre-migration backup created.`,
        });
        await loadUserDetails();
      } else {
        setFeedback({ type: 'error', text: data.error || 'Email verification failed.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Network error while verifying email.' });
    } finally {
      setVerifyingAssociateOtp(false);
    }
  };

  if (loading && !user) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="w-7 h-7 animate-spin text-[#00695C]" />
        <p className="text-xs font-semibold">Loading isolated laboratory account...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-3">
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
        <p className="text-sm font-bold text-slate-800">User Account Not Found</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-lg bg-[#00695C] text-white text-xs font-bold cursor-pointer"
        >
          Return to User Management
        </button>
      </div>
    );
  }

  const activePatients = patients.filter((p) => p && p.active !== false);
  const activeReports = reports.filter((r) => r && r.active !== false);
  const activeTests = tests;

  const q = subSearch.trim().toLowerCase();
  const filteredPatients = q
    ? activePatients.filter((p) =>
        [p.name, p.regNo, p.mobile, p.address].filter(Boolean).join(' ').toLowerCase().includes(q)
      )
    : activePatients;
  const filteredTests = q
    ? activeTests.filter((t) =>
        [t.testName, t.category, t.type].filter(Boolean).join(' ').toLowerCase().includes(q)
      )
    : activeTests;
  const filteredReports = q
    ? activeReports.filter((r) =>
        [r.reportNo, r.patientName, r.patientRegNo, r.billNo, r.status]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q)
      )
    : activeReports;

  const tabs: { id: UserDetailInitialTab; label: string; icon: React.FC<any> }[] = [
    { id: 'overview', label: 'Account Overview', icon: User },
    { id: 'patients', label: `Patient Records (${activePatients.length})`, icon: Users },
    { id: 'tests', label: `Tests & Profiles (${activeTests.length})`, icon: FlaskConical },
    { id: 'reports', label: `Reports & Results (${activeReports.length})`, icon: FileText },
    { id: 'billing', label: `Billing Records (${activeReports.length})`, icon: IndianRupee },
    { id: 'settings', label: 'Lab Settings', icon: Settings },
    { id: 'activity', label: 'Sessions & Activity', icon: Activity },
  ];

  return (
    <div className="space-y-4">
      {/* Top Breadcrumb & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-extrabold text-slate-900">{user.name}</h2>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  user.status === 'blocked'
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {user.status === 'blocked' ? 'Blocked' : 'Active'}
              </span>
            </div>
            <p className="text-xs text-slate-500 font-mono">
              User ID: {user.id} • Account ID: {user.accountId || '—'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadUserDetails}
            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setUserForm({
                name: user.name || '',
                labName: user.labName || '',
                mobile: user.mobile || '',
                address: user.address || '',
                email: user.email || '',
              });
              setShowEditUserModal(true);
            }}
            className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Edit Info</span>
          </button>
          <button
            type="button"
            onClick={handleToggleBlock}
            className={`px-3 py-1.5 rounded-lg text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
              user.status === 'blocked'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-rose-600 hover:bg-rose-700'
            }`}
          >
            {user.status === 'blocked' ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Activate Account</span>
              </>
            ) : (
              <>
                <Ban className="w-3.5 h-3.5" />
                <span>Block Account</span>
              </>
            )}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* User Statistics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Total Patients</span>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
            {user.patientCount}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Total Reports</span>
          <div className="text-2xl font-extrabold text-[#00695C] tabular-nums mt-0.5">
            {user.reportCount}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Total Tests & Profiles</span>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
            {user.testCount}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Billing Records</span>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
            {user.billingCount}{' '}
            <span className="text-xs font-bold text-emerald-700">
              ({formatCurrency(user.totalPaid)} paid)
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 p-1.5 flex flex-wrap gap-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setSubSearch('');
              }}
              className={`px-3 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#00695C] text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ACCOUNT OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
              User Information
            </h3>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-[11px] text-slate-400 font-semibold flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> User ID
                </dt>
                <dd className="font-mono font-bold text-slate-900 mt-0.5">{user.id}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-400 font-semibold">Account ID</dt>
                <dd className="font-mono font-bold text-[#00695C] mt-0.5">{user.accountId || '—'}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-400 font-semibold flex items-center gap-1">
                  <User className="w-3 h-3" /> Owner Name
                </dt>
                <dd className="font-bold text-slate-900 mt-0.5">{user.name}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-400 font-semibold flex items-center gap-1">
                  <Building2 className="w-3 h-3" /> Lab Name
                </dt>
                <dd className="font-bold text-slate-900 mt-0.5">{user.labName || '—'}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-400 font-semibold flex items-center gap-1">
                  <Phone className="w-3 h-3" /> Mobile Number
                </dt>
                <dd className="font-mono font-bold text-slate-900 mt-0.5">{user.mobile || '—'}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-400 font-semibold flex items-center gap-1">
                  <Mail className="w-3 h-3" /> Email / Verification
                </dt>
                <dd className="font-semibold text-slate-800 mt-0.5 flex flex-wrap items-center gap-1.5">
                  <span>{user.email || (user.username ? `@${user.username}` : 'Not linked')}</span>
                  {user.email && user.emailVerified ? (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                      Verified
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                      Migration Needed
                    </span>
                  )}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[11px] text-slate-400 font-semibold flex items-center gap-1">
                  <KeyRound className="w-3 h-3" /> Permanent Firebase Cloud UID
                </dt>
                <dd className="font-mono text-[11px] text-slate-700 mt-0.5 break-all">
                  {user.firebaseUid ? (
                    <span>
                      {user.firebaseUid}{' '}
                      <span className="ml-1 px-1.5 py-0.5 rounded bg-teal-50 border border-teal-200 text-[#004D40] text-[10px] font-sans font-bold">
                        Immutable Binding
                      </span>
                    </span>
                  ) : (
                    <span className="text-slate-400 font-sans">
                      Not yet bound (binds permanently on user&apos;s first verified Firebase sign-in)
                    </span>
                  )}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[11px] text-slate-400 font-semibold flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> Address
                </dt>
                <dd className="font-semibold text-slate-800 mt-0.5">{user.address || '—'}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-400 font-semibold flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> Registration Date
                </dt>
                <dd className="font-semibold text-slate-800 mt-0.5">
                  {formatDateTime(user.registrationDate || user.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-400 font-semibold flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Last Login
                </dt>
                <dd className="font-semibold text-slate-800 mt-0.5">
                  {formatDateTime(user.lastLogin)} ({user.loginCount || 0} logins)
                </dd>
              </div>
            </dl>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
              Financial & Isolation Summary
            </h3>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Total Billed</span>
                <div className="text-base font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {formatCurrency(user.totalBilled)}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                <span className="text-[10px] font-bold text-emerald-700 uppercase">Collected</span>
                <div className="text-base font-extrabold text-emerald-800 tabular-nums mt-0.5">
                  {formatCurrency(user.totalPaid)}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                <span className="text-[10px] font-bold text-amber-700 uppercase">Due</span>
                <div className="text-base font-extrabold text-amber-800 tabular-nums mt-0.5">
                  {formatCurrency(user.totalDue)}
                </div>
              </div>
            </div>
            <div className="p-3 rounded-lg bg-teal-50/70 border border-teal-200 text-xs text-teal-900 leading-relaxed">
              <strong>Strict Account Isolation Active:</strong> All modifications made inside this workspace
              are scoped exclusively to <span className="font-mono font-bold">{user.id}</span> and will
              never modify any other laboratory&apos;s data.
            </div>
          </div>

          {/* FIX 7: Legacy Account Safe Email OTP Migration Card */}
          {(!user.email || !user.emailVerified) && (
            <div className="lg:col-span-2 bg-amber-50/70 rounded-xl border border-amber-200 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-amber-950 flex items-center gap-1.5">
                    <Mail className="w-4 h-4 text-amber-700" />
                    <span>Legacy Account Email Migration (Email OTP)</span>
                  </h3>
                  <p className="text-xs text-amber-900 mt-0.5 leading-relaxed">
                    This legacy account (<span className="font-mono font-bold">{user.id}</span> •{' '}
                    <span className="font-semibold">{user.role}</span>) does not yet have a verified email
                    address for Email OTP login. Associate a verified email below to enable Email OTP login
                    and cloud sync while preserving all existing permissions, patients, reports, and billing
                    records. An automatic pre-migration backup snapshot is created before saving.
                  </p>
                </div>
              </div>

              <form onSubmit={handleConfirmAssociateEmail} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                <div className="md:col-span-5">
                  <label className="block text-[11px] font-bold text-amber-950 uppercase mb-1">
                    Verified Email Address
                  </label>
                  <input
                    type="email"
                    value={associateEmail}
                    onChange={(e) => setAssociateEmail(e.target.value)}
                    placeholder="admin@yourlab.com"
                    className="w-full px-3 py-2 rounded-lg bg-white border border-amber-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#00695C]"
                    required
                  />
                </div>
                <div className="md:col-span-3">
                  <button
                    type="button"
                    onClick={handleSendAssociateEmailOtp}
                    disabled={sendingAssociateOtp || !associateEmail.trim()}
                    className="w-full px-3 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {sendingAssociateOtp ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Sending OTP...</span>
                      </>
                    ) : (
                      <>
                        <Mail className="w-3.5 h-3.5" />
                        <span>{associateOtpSent ? 'Resend 6-Digit OTP' : 'Send 6-Digit OTP'}</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-amber-950 uppercase mb-1">
                    6-Digit OTP
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={associateOtp}
                    onChange={(e) => setAssociateOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full px-3 py-2 rounded-lg bg-white border border-amber-300 text-xs font-mono tracking-widest text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#00695C]"
                    disabled={!associateOtpSent}
                  />
                </div>
                <div className="md:col-span-2">
                  <button
                    type="submit"
                    disabled={verifyingAssociateOtp || !associateOtpSent || associateOtp.length !== 6}
                    className="w-full px-3 py-2 rounded-lg bg-[#00695C] hover:bg-[#004D40] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {verifyingAssociateOtp ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Verifying...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Verify &amp; Link</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}

          {associateSnapshotId && (
            <div className="lg:col-span-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
              <strong>Pre-Migration Rollback Backup Verified:</strong> Snapshot{' '}
              <span className="font-mono font-bold">{associateSnapshotId}</span> was saved automatically
              prior to associating the verified email.
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PATIENT RECORDS */}
      {activeTab === 'patients' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={subSearch}
                onChange={(e) => setSubSearch(e.target.value)}
                placeholder="Filter this user's patients by name, reg no, or mobile..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00695C]"
              />
            </div>
            <button
              type="button"
              onClick={openAddPatient}
              className="px-3 py-1.5 rounded-lg bg-[#00695C] hover:bg-[#004D40] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Patient</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                  <th className="py-2.5 px-3">Reg No</th>
                  <th className="py-2.5 px-3">Patient Name</th>
                  <th className="py-2.5 px-3">Age / Gender</th>
                  <th className="py-2.5 px-3">Mobile</th>
                  <th className="py-2.5 px-3">Registered On</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPatients.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No patient records found for this user.
                    </td>
                  </tr>
                ) : (
                  filteredPatients.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono font-bold text-[#00695C]">{p.regNo}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">
                        {p.title} {p.name}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {p.age} {p.ageUnit || 'Years'} / {p.gender}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">{p.mobile || '—'}</td>
                      <td className="py-2.5 px-3 text-slate-500">{p.registrationDate || formatDateTime(p.createdAt)}</td>
                      <td className="py-2.5 px-3 text-right space-x-1">
                        <button
                          type="button"
                          onClick={() => openEditPatient(p)}
                          className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-[11px] cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePatient(p)}
                          className="px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-[11px] cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: TEST INVENTORY & PROFILES */}
      {activeTab === 'tests' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={subSearch}
                onChange={(e) => setSubSearch(e.target.value)}
                placeholder="Filter this user's test inventory & profiles..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00695C]"
              />
            </div>
            <button
              type="button"
              onClick={openAddTest}
              className="px-3 py-1.5 rounded-lg bg-[#00695C] hover:bg-[#004D40] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Test / Profile</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                  <th className="py-2.5 px-3">Test / Profile Name</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3 text-right">Price</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTests.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No custom test records stored on server yet for this user.
                    </td>
                  </tr>
                ) : (
                  filteredTests.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-bold text-slate-900">{t.testName}</td>
                      <td className="py-2.5 px-3 text-slate-700">{t.category}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-[10px]">
                          {t.type}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold tabular-nums text-slate-900">
                        {formatCurrency(t.price)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            t.active !== false
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {t.active !== false ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right space-x-1">
                        <button
                          type="button"
                          onClick={() => openEditTest(t)}
                          className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-[11px] cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTest(t)}
                          className="px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-[11px] cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: REPORTS & RESULTS */}
      {activeTab === 'reports' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-3 border-b border-slate-200">
            <div className="relative max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={subSearch}
                onChange={(e) => setSubSearch(e.target.value)}
                placeholder="Search reports by Report No, Patient Name, or Status..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00695C]"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                  <th className="py-2.5 px-3">Report No</th>
                  <th className="py-2.5 px-3">Patient</th>
                  <th className="py-2.5 px-3">Tests</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Report Date</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredReports.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No report records found for this user.
                    </td>
                  </tr>
                ) : (
                  filteredReports.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono font-bold text-[#00695C]">{r.reportNo}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">
                          {r.patientTitle} {r.patientName}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">{r.patientRegNo}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {(r.tests || []).map((t) => t.testName).join(', ') || '—'}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-full bg-teal-50 text-[#004D40] border border-teal-200 text-[10px] font-bold">
                          {r.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{r.reportDate}</td>
                      <td className="py-2.5 px-3 text-right space-x-1 whitespace-nowrap">
                        <a
                          href={`/?report=${encodeURIComponent(r.reportNo)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-1 rounded bg-teal-50 hover:bg-teal-100 text-[#004D40] font-semibold text-[11px] inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>PDF</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => openEditReport(r)}
                          className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-[11px] cursor-pointer"
                        >
                          Edit Results
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteReport(r)}
                          className="px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-[11px] cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3 inline" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: BILLING RECORDS */}
      {activeTab === 'billing' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={subSearch}
                onChange={(e) => setSubSearch(e.target.value)}
                placeholder="Search billing by Bill No, Report No, or Patient..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00695C]"
              />
            </div>
            <div className="flex items-center gap-3 text-xs font-bold">
              <span className="text-slate-700">Billed: {formatCurrency(user.totalBilled)}</span>
              <span className="text-emerald-700">Paid: {formatCurrency(user.totalPaid)}</span>
              <span className="text-amber-700">Due: {formatCurrency(user.totalDue)}</span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                  <th className="py-2.5 px-3">Bill No</th>
                  <th className="py-2.5 px-3">Report No</th>
                  <th className="py-2.5 px-3">Patient</th>
                  <th className="py-2.5 px-3 text-right">Total / Discount</th>
                  <th className="py-2.5 px-3 text-right">Paid</th>
                  <th className="py-2.5 px-3 text-right">Due</th>
                  <th className="py-2.5 px-3">Mode</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredReports.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      No billing records found for this user.
                    </td>
                  </tr>
                ) : (
                  filteredReports.map((r) => {
                    const net = Math.max(0, Number(r.totalAmount || 0) - Number(r.discount || 0));
                    const paid = Number(r.paidAmount || 0);
                    const due =
                      r.dueAmount !== undefined ? Number(r.dueAmount) : Math.max(0, net - paid);
                    return (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{r.billNo}</td>
                        <td className="py-2.5 px-3 font-mono text-[#00695C]">{r.reportNo}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">{r.patientName}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums">
                          {formatCurrency(r.totalAmount)}
                          {r.discount > 0 && (
                            <span className="text-[10px] text-slate-400 block">
                              - {formatCurrency(r.discount)} disc
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-bold text-emerald-700">
                          {formatCurrency(paid)}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-bold text-amber-700">
                          {formatCurrency(due)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{r.paymentMode || 'Cash'}</td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => openEditReport(r)}
                            className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-[11px] cursor-pointer"
                          >
                            Update Billing
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: LAB SETTINGS */}
      {activeTab === 'settings' && (
        <form
          onSubmit={handleSaveLabSettings}
          className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 max-w-3xl"
        >
          <div className="border-b border-slate-100 pb-2">
            <h3 className="text-sm font-bold text-slate-900">Laboratory Settings ({user.accountId})</h3>
            <p className="text-[11px] text-slate-500">
              Updates apply strictly to this user&apos;s laboratory workspace and report headers
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Laboratory Name</label>
              <input
                type="text"
                value={settingsForm.labName}
                onChange={(e) => setSettingsForm((s) => ({ ...s, labName: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00695C]"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Tagline</label>
              <input
                type="text"
                value={settingsForm.tagline}
                onChange={(e) => setSettingsForm((s) => ({ ...s, tagline: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00695C]"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Contact Phone</label>
              <input
                type="text"
                value={settingsForm.phone}
                onChange={(e) => setSettingsForm((s) => ({ ...s, phone: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#00695C]"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Lab Email</label>
              <input
                type="email"
                value={settingsForm.email}
                onChange={(e) => setSettingsForm((s) => ({ ...s, email: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00695C]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Address</label>
              <input
                type="text"
                value={settingsForm.address}
                onChange={(e) => setSettingsForm((s) => ({ ...s, address: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00695C]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Registration / Accreditation Details</label>
              <input
                type="text"
                value={settingsForm.regDetails}
                onChange={(e) => setSettingsForm((s) => ({ ...s, regDetails: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00695C]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-1 text-xs">
            <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={settingsForm.useLetterhead}
                onChange={(e) => setSettingsForm((s) => ({ ...s, useLetterhead: e.target.checked }))}
                className="w-4 h-4 rounded text-[#00695C]"
              />
              <span>Use Uploaded Letterhead on Reports</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={settingsForm.showQrCode}
                onChange={(e) => setSettingsForm((s) => ({ ...s, showQrCode: e.target.checked }))}
                className="w-4 h-4 rounded text-[#00695C]"
              />
              <span>Enable QR Direct PDF Download on Reports</span>
            </label>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={savingSettings}
              className="px-4 py-2 rounded-lg bg-[#00695C] hover:bg-[#004D40] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {savingSettings ? 'Saving Settings...' : 'Save User Lab Settings'}
            </button>
          </div>
        </form>
      )}

      {/* TAB 7: SESSIONS & ACTIVITY */}
      {activeTab === 'activity' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">Active Login Sessions ({sessions.length})</h3>
            </div>
            <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto text-xs">
              {sessions.length === 0 ? (
                <div className="p-6 text-center text-slate-400">No active sessions for this user.</div>
              ) : (
                sessions.map((s) => (
                  <div key={s.id} className="p-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-slate-800">{s.ip || 'Local'}</span>
                      <span className="text-[10px] text-slate-500">Last seen: {formatDateTime(s.lastSeenAt)}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">{s.userAgent || 'Browser / Desktop Client'}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">Account Audit History ({activityLogs.length})</h3>
            </div>
            <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto text-xs">
              {activityLogs.length === 0 ? (
                <div className="p-6 text-center text-slate-400">No recorded events for this account yet.</div>
              ) : (
                activityLogs.map((log) => (
                  <div key={log.id} className="p-3">
                    <div className="flex items-center justify-between">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[10px] font-bold">
                        {log.action}
                      </span>
                      <span className="text-[10px] text-slate-400">{formatDateTime(log.timestamp)}</span>
                    </div>
                    <p className="text-slate-700 mt-1">{log.details}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Edit User Profile */}
      {showEditUserModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <h3 className="text-sm font-bold text-slate-900">Edit User Information</h3>
              <button
                type="button"
                onClick={() => setShowEditUserModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveUserProfile} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Owner Name</label>
                <input
                  type="text"
                  value={userForm.name}
                  onChange={(e) => setUserForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Lab Name</label>
                <input
                  type="text"
                  value={userForm.labName}
                  onChange={(e) => setUserForm((f) => ({ ...f, labName: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mobile</label>
                  <input
                    type="tel"
                    maxLength={10}
                    value={userForm.mobile}
                    onChange={(e) =>
                      setUserForm((f) => ({ ...f, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={userForm.email}
                    onChange={(e) => setUserForm((f) => ({ ...f, email: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Address</label>
                <input
                  type="text"
                  value={userForm.address}
                  onChange={(e) => setUserForm((f) => ({ ...f, address: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditUserModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingUserForm}
                  className="px-4 py-2 rounded-lg bg-[#00695C] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingUserForm ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Add/Edit Patient */}
      {patientModal.open && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <h3 className="text-sm font-bold text-slate-900">
                {patientModal.editing ? 'Edit Patient Record' : 'Add Patient Inside User Account'}
              </h3>
              <button
                type="button"
                onClick={() => setPatientModal({ open: false, editing: null })}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSavePatient} className="space-y-3 text-xs">
              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Title</label>
                  <select
                    value={patientForm.title}
                    onChange={(e) => setPatientForm((f) => ({ ...f, title: e.target.value }))}
                    className="w-full px-2 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {['Mr.', 'Mrs.', 'Miss', 'Master', 'Baby', 'Smt.', 'Shri'].map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-3">
                  <label className="block font-bold text-slate-700 mb-1">Patient Name</label>
                  <input
                    type="text"
                    value={patientForm.name}
                    onChange={(e) => setPatientForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Age</label>
                  <input
                    type="number"
                    min={0}
                    value={patientForm.age}
                    onChange={(e) => setPatientForm((f) => ({ ...f, age: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Gender</label>
                  <select
                    value={patientForm.gender}
                    onChange={(e) => setPatientForm((f) => ({ ...f, gender: e.target.value }))}
                    className="w-full px-2 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mobile</label>
                  <input
                    type="tel"
                    maxLength={10}
                    value={patientForm.mobile}
                    onChange={(e) =>
                      setPatientForm((f) => ({ ...f, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Address</label>
                <input
                  type="text"
                  value={patientForm.address}
                  onChange={(e) => setPatientForm((f) => ({ ...f, address: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPatientModal({ open: false, editing: null })}
                  className="px-4 py-2 rounded-lg border border-slate-300 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#00695C] text-white font-bold cursor-pointer"
                >
                  Save Patient
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Add/Edit Test */}
      {testModal.open && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <h3 className="text-sm font-bold text-slate-900">
                {testModal.editing ? 'Edit Test / Profile' : 'Add Test to User Inventory'}
              </h3>
              <button
                type="button"
                onClick={() => setTestModal({ open: false, editing: null })}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveTest} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Test / Profile Name</label>
                <input
                  type="text"
                  value={testForm.testName}
                  onChange={(e) => setTestForm((f) => ({ ...f, testName: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  required
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category</label>
                  <input
                    type="text"
                    value={testForm.category}
                    onChange={(e) => setTestForm((f) => ({ ...f, category: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Type</label>
                  <select
                    value={testForm.type}
                    onChange={(e) =>
                      setTestForm((f) => ({
                        ...f,
                        type: e.target.value === 'PROFILE' ? 'PROFILE' : 'TEST',
                      }))
                    }
                    className="w-full px-2 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="TEST">TEST</option>
                    <option value="PROFILE">PROFILE</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Price (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={testForm.price}
                    onChange={(e) => setTestForm((f) => ({ ...f, price: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={testForm.active}
                  onChange={(e) => setTestForm((f) => ({ ...f, active: e.target.checked }))}
                  className="w-4 h-4 rounded text-[#00695C]"
                />
                <span>Active in Test Catalog</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTestModal({ open: false, editing: null })}
                  className="px-4 py-2 rounded-lg border border-slate-300 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#00695C] text-white font-bold cursor-pointer"
                >
                  Save Test
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Edit Report Results & Billing */}
      {editingReport && reportDraft && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Manage Report & Billing — {editingReport.reportNo}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Patient: {editingReport.patientTitle} {editingReport.patientName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingReport(null);
                  setReportDraft(null);
                }}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveReportChanges} className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={reportDraft.status}
                    onChange={(e) =>
                      setReportDraft((d) => (d ? { ...d, status: e.target.value as any } : d))
                    }
                    className="w-full px-2 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {['Draft', 'Pending', 'Completed', 'Printed', 'Verified'].map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Discount (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={reportDraft.discount}
                    onChange={(e) =>
                      setReportDraft((d) => (d ? { ...d, discount: Number(e.target.value || 0) } : d))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Paid (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={reportDraft.paidAmount}
                    onChange={(e) =>
                      setReportDraft((d) =>
                        d ? { ...d, paidAmount: Number(e.target.value || 0) } : d
                      )
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Payment Mode</label>
                  <select
                    value={reportDraft.paymentMode}
                    onChange={(e) =>
                      setReportDraft((d) => (d ? { ...d, paymentMode: e.target.value as any } : d))
                    }
                    className="w-full px-2 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {['Cash', 'UPI', 'Card', 'Other'].map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {(reportDraft.tests || []).map((tg, tIdx) => (
                <div key={`${tg.testId}-${tIdx}`} className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 font-bold text-slate-800">
                    {tg.testName}
                  </div>
                  <div className="divide-y divide-slate-100">
                    {(tg.parameters || []).map((p, pIdx) =>
                      p.resultType === 'Heading' ? null : (
                        <div key={`${p.paramId}-${pIdx}`} className="p-2.5 grid grid-cols-12 items-center gap-2">
                          <div className="col-span-5 font-semibold text-slate-800">{p.paramName}</div>
                          <div className="col-span-4">
                            <input
                              type="text"
                              value={p.result ?? ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setReportDraft((prev) => {
                                  if (!prev) return prev;
                                  const nextTests = prev.tests.map((gt, gi) =>
                                    gi !== tIdx
                                      ? gt
                                      : {
                                          ...gt,
                                          parameters: gt.parameters.map((gp, pi) =>
                                            pi !== pIdx ? gp : { ...gp, result: val }
                                          ),
                                        }
                                  );
                                  return { ...prev, tests: nextTests };
                                });
                              }}
                              className="w-full px-2.5 py-1 border border-slate-300 rounded font-mono font-bold"
                            />
                          </div>
                          <div className="col-span-3 text-[11px] text-slate-500">
                            {p.unit || ''} ({p.referenceRange || '—'})
                          </div>
                        </div>
                      )
                    )}
                  </div>
                </div>
              ))}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingReport(null);
                    setReportDraft(null);
                  }}
                  className="px-4 py-2 rounded-lg border border-slate-300 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingReport}
                  className="px-4 py-2 rounded-lg bg-[#00695C] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingReport ? 'Saving...' : 'Save Report Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
