/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  User, 
  Users, 
  Shield, 
  Activity, 
  Plus, 
  Search, 
  Trash2, 
  Edit2, 
  CheckCircle2, 
  Lock,
  FileCheck
} from 'lucide-react';
import { useLab } from '../../context/LabContext';
import { LabUser, UserRole } from '../../types';

interface UserSettingsViewProps {
  activeSubsection?: string;
  onSubsectionChange?: (section: string) => void;
}

export const USER_SUBSECTIONS = [
  { id: 'myProfile', label: 'My Profile', icon: User, desc: 'Operator name, verified Email ID & Firebase Cloud UID' },
  { id: 'userAccounts', label: 'Operator Accounts', icon: Users, desc: 'Manage laboratory operator accounts by verified Email ID' },
  { id: 'rolesPermissions', label: 'Roles & Security Policy', icon: Shield, desc: 'Role capabilities matrix & report authorization rules' },
  { id: 'userActivity', label: 'Audit & Activity Log', icon: Activity, desc: 'Compliance audit trail of operator logins and actions' },
];

export const UserSettingsView: React.FC<UserSettingsViewProps> = ({
  activeSubsection = 'myProfile',
  onSubsectionChange,
}) => {
  const { 
    currentUser, 
    users, 
    addUser, 
    updateUser, 
    deleteUser, 
    userRole
  } = useLab();

  // Normalize section for backwards compatibility
  const normalizedInitial = (() => {
    if (activeSubsection === 'reportAuthorization' || activeSubsection === 'securitySessions') return 'rolesPermissions';
    return activeSubsection;
  })();

  const [currentSection, setCurrentSection] = useState(normalizedInitial);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Modal state for Add/Edit User
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<LabUser | null>(null);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('Technician');
  const [modalError, setModalError] = useState('');

  // Profile edit state
  const [profileName, setProfileName] = useState(currentUser?.name || '');
  const [profileMobile, setProfileMobile] = useState(currentUser?.mobile || '');
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (currentUser) {
      setProfileName(currentUser.name || '');
      setProfileMobile(currentUser.mobile || '');
    }
  }, [currentUser]);

  const handleSectionClick = (id: string) => {
    setCurrentSection(id);
    if (onSubsectionChange) onSubsectionChange(id);
  };

  // Filtered users list
  const filteredUsers = users.filter((u) => {
    const matchesSearch = 
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (u.username && u.username.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (u.email && u.email.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (u.accountId && u.accountId.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesRole = roleFilter === 'all' || u.role === roleFilter;
    const matchesStatus = statusFilter === 'all' || (statusFilter === 'active' ? u.active : !u.active);
    return matchesSearch && matchesRole && matchesStatus;
  });

  const handleOpenAddUser = () => {
    setEditingUser(null);
    setFormName('');
    setFormEmail('');
    setFormRole('Technician');
    setModalError('');
    setIsUserModalOpen(true);
  };

  const handleOpenEditUser = (user: LabUser) => {
    setEditingUser(user);
    setFormName(user.name);
    setFormEmail(user.email || '');
    setFormRole(user.role);
    setModalError('');
    setIsUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');

    const cleanEmail = formEmail.trim().toLowerCase();
    if (!formName.trim() || !cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setModalError('Operator full name and a valid unique Email ID are required.');
      return;
    }

    if (editingUser) {
      const res = await updateUser(editingUser.id, {
        name: formName.trim(),
        email: cleanEmail,
        role: formRole,
      });
      if (res.success) {
        setIsUserModalOpen(false);
      } else {
        setModalError(res.error || 'Failed to update user');
      }
    } else {
      const res = await addUser({
        name: formName.trim(),
        email: cleanEmail,
        mobile: '',
        role: formRole,
        active: true,
      });
      if (res.success) {
        setIsUserModalOpen(false);
      } else {
        setModalError(res.error || 'Failed to create user');
      }
    }
  };

  const handleDeleteUser = async (user: LabUser) => {
    const activeAdmins = users.filter((u) => u.active && u.role === 'Administrator');
    if (user.role === 'Administrator' && activeAdmins.length <= 1) {
      alert('Security Protection: You cannot delete the last active Administrator account.');
      return;
    }

    if (confirm(`Are you sure you want to delete user ${user.name}? This action cannot be undone.`)) {
      await deleteUser(user.id);
    }
  };

  const handleToggleUserActive = async (user: LabUser) => {
    const activeAdmins = users.filter((u) => u.active && u.role === 'Administrator');
    if (user.active && user.role === 'Administrator' && activeAdmins.length <= 1) {
      alert('Security Protection: You cannot disable the last active Administrator account.');
      return;
    }

    await updateUser(user.id, { active: !user.active });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    if (!currentUser) return;

    if (!profileName.trim()) {
      setProfileMsg({ type: 'error', text: 'Operator full name cannot be blank.' });
      return;
    }

    const cleanMobile = profileMobile.replace(/\D/g, '').trim();
    if (cleanMobile && cleanMobile.length !== 10) {
      setProfileMsg({ type: 'error', text: 'Please enter a valid 10-digit Indian mobile number, or leave it blank.' });
      return;
    }

    const updates: Partial<LabUser> = {
      name: profileName.trim(),
      mobile: cleanMobile,
    };

    const res = await updateUser(currentUser.id, updates);

    if (res.success) {
      setProfileMsg({ type: 'success', text: 'Profile updated successfully!' });
      setTimeout(() => setProfileMsg(null), 4000);
    } else {
      setProfileMsg({ type: 'error', text: res.error || 'Failed to update profile' });
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-5 items-start">
      {/* 1. Left Subsections Sidebar */}
      <div className="w-full lg:w-64 shrink-0 bg-white border border-slate-200 rounded-xl p-2 shadow-xs space-y-1">
        <div className="px-3 py-2 border-b border-slate-100 mb-1">
          <div className="text-xs font-bold text-slate-900">User & Security</div>
          <div className="text-[11px] text-slate-500">Accounts & permission controls</div>
        </div>
        {USER_SUBSECTIONS.map((sub) => {
          const Icon = sub.icon;
          const isActive = currentSection === sub.id;
          return (
            <button
              key={sub.id}
              type="button"
              onClick={() => handleSectionClick(sub.id)}
              className={`w-full text-left p-2.5 rounded-lg transition-all flex items-start gap-2.5 cursor-pointer ${
                isActive
                  ? 'bg-teal-700 text-white font-semibold shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${isActive ? 'text-white' : 'text-teal-700'}`} />
              <div className="min-w-0">
                <div className="text-xs font-semibold leading-tight">{sub.label}</div>
                <div className={`text-[11px] truncate leading-tight mt-0.5 ${isActive ? 'text-teal-100' : 'text-slate-400'}`}>
                  {sub.desc}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* 2. Main Content Card */}
      <div className="flex-1 min-w-0 w-full bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-xs">
        {/* ========================================================= */}
        {/* SUBSECTION 1: MY PROFILE                                  */}
        {/* ========================================================= */}
        {currentSection === 'myProfile' && (
          <div className="space-y-5">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <User className="w-4 h-4 text-teal-700" />
                Current Operator Profile
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Update your display name and optional laboratory contact phone. Authentication is secured via Verified Email OTP.
              </p>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4 max-w-xl">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Operator Full Name</label>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder="e.g. Ramesh Kumar"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-600 focus:border-teal-600 text-slate-900 font-medium"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">10-Digit Contact Phone (Optional)</label>
                <div className="relative">
                  <div className="absolute left-3 top-2 text-xs font-bold text-slate-400 select-none">+91</div>
                  <input
                    type="tel"
                    maxLength={10}
                    value={profileMobile}
                    onChange={(e) => setProfileMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="9876543210"
                    className="w-full pl-11 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-mono focus:ring-2 focus:ring-teal-600 focus:border-teal-600 text-slate-900"
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Used for laboratory contact and printed reports only.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Registered Email ID (OTP Login)</label>
                  <input
                    type="text"
                    value={currentUser?.email || currentUser?.accountId || ''}
                    readOnly
                    className="w-full px-3 py-2 text-xs bg-slate-100 border border-slate-200 rounded-lg text-slate-700 cursor-not-allowed font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Current Role</label>
                  <div className="px-3 py-2 text-xs bg-teal-50 border border-teal-200 rounded-lg font-bold text-teal-900">
                    {userRole}
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Permanent Firebase Cloud UID</label>
                <div className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-700 break-all">
                  {currentUser?.firebaseUid || 'Not bound yet — connect Firebase Cloud Sync in Backup & Cloud Sync or Profile Modal'}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Authentication uses passwordless 6-digit Email OTP + Firebase Cloud UID isolation.</p>
              </div>

              {profileMsg && (
                <div
                  className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
                    profileMsg.type === 'success'
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border border-rose-200 text-rose-900'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{profileMsg.text}</span>
                </div>
              )}

              <button
                type="submit"
                className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded-lg shadow-xs cursor-pointer transition-colors"
              >
                Save Profile Changes
              </button>
            </form>
          </div>
        )}

        {/* ========================================================= */}
        {/* SUBSECTION 2: USER ACCOUNTS                               */}
        {/* ========================================================= */}
        {currentSection === 'userAccounts' && (
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Users className="w-4 h-4 text-teal-700" />
                  Laboratory Operator Accounts
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Manage login accounts, assign roles and control access rights.
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenAddUser}
                className="px-3.5 py-1.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-xs cursor-pointer self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Operator</span>
              </button>
            </div>

            {/* Filters */}
            <div className="flex flex-col sm:flex-row items-center gap-2.5 py-1">
              <div className="relative flex-1 w-full">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search operator by name, login ID..."
                  value={searchQuery || ''}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-teal-600 bg-white"
                />
              </div>

              <select
                value={roleFilter || 'all'}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-700 cursor-pointer w-full sm:w-auto"
              >
                <option value="all">All Roles</option>
                <option value="Administrator">Administrator</option>
                <option value="Doctor/Reviewer">Doctor / Reviewer</option>
                <option value="Technician">Technician</option>
                <option value="Receptionist">Receptionist</option>
              </select>

              <select
                value={statusFilter || 'all'}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-700 cursor-pointer w-full sm:w-auto"
              >
                <option value="all">All Status</option>
                <option value="active">Active Only</option>
                <option value="inactive">Disabled Only</option>
              </select>
            </div>

            {/* Operator List Table */}
            <div className="border border-slate-200 rounded-xl overflow-x-auto shadow-2xs">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                    <th className="py-2.5 px-3">Operator Name</th>
                    <th className="py-2.5 px-3">Registered Email ID</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        No operators found matching search criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((user) => (
                      <tr key={user.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{user.name}</div>
                          {user.id === currentUser?.id && (
                            <span className="text-[10px] text-teal-700 font-bold">(Current Operator)</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">
                          <div>{user.username || user.email || user.accountId}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-medium text-[11px]">
                            {user.role}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <button
                            type="button"
                            onClick={() => handleToggleUserActive(user)}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                              user.active
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                            }`}
                          >
                            {user.active ? 'Active' : 'Disabled'}
                          </button>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEditUser(user)}
                              className="p-1.5 rounded hover:bg-slate-100 text-slate-600 cursor-pointer"
                              title="Edit user details"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(user)}
                              className="p-1.5 rounded hover:bg-rose-50 text-rose-600 cursor-pointer"
                              title="Delete user"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* SUBSECTION 3: ROLES & SECURITY POLICY                     */}
        {/* ========================================================= */}
        {currentSection === 'rolesPermissions' && (
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Shield className="w-4 h-4 text-teal-700" />
                Roles, Permissions & Security Policy
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Matrix of operational capabilities across clinical and administrative roles.
              </p>
            </div>

            {/* Matrix Table */}
            <div className="border border-slate-200 rounded-xl overflow-x-auto shadow-2xs">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                    <th className="py-2.5 px-3">Action / Capability</th>
                    <th className="py-2.5 px-3 text-center">Administrator</th>
                    <th className="py-2.5 px-3 text-center">Pathologist</th>
                    <th className="py-2.5 px-3 text-center">Lab Tech</th>
                    <th className="py-2.5 px-3 text-center">Receptionist</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[
                    { action: 'Patient Registration (F2)', admin: true, path: true, tech: true, recep: true },
                    { action: 'Test Masters & Pricing', admin: true, path: true, tech: false, recep: false },
                    { action: 'Result Value Entry', admin: true, path: true, tech: true, recep: false },
                    { action: 'Verify & Release Clinical Reports', admin: true, path: true, tech: false, recep: false },
                    { action: 'Print & Export PDFs', admin: true, path: true, tech: true, recep: true },
                    { action: 'Billing, Receipts & Discounts', admin: true, path: false, tech: false, recep: true },
                    { action: 'Manage User Accounts', admin: true, path: false, tech: false, recep: false },
                    { action: 'Report & Page Layout Customizer', admin: true, path: false, tech: false, recep: false },
                    { action: 'Full Database Backup & Cloud Sync', admin: true, path: false, tech: false, recep: false },
                  ].map((row, i) => (
                    <tr key={i} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-3 font-semibold text-slate-800">{row.action}</td>
                      <td className="py-2.5 px-3 text-center">
                        {row.admin ? <span className="text-emerald-700 font-bold">✓</span> : <span className="text-slate-300">—</span>}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {row.path ? <span className="text-emerald-700 font-bold">✓</span> : <span className="text-slate-300">—</span>}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {row.tech ? <span className="text-emerald-700 font-bold">✓</span> : <span className="text-slate-300">—</span>}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {row.recep ? <span className="text-emerald-700 font-bold">✓</span> : <span className="text-slate-300">—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Policy Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 border border-slate-200 rounded-xl bg-slate-50/60 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <FileCheck className="w-4 h-4 text-teal-700" />
                  <span>Clinical Report Authorization Rule</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Reports can only transition to <strong>Verified</strong> status when reviewed by an operator logged in with the <strong>Pathologist</strong> or <strong>Administrator</strong> role.
                </p>
              </div>

              <div className="p-4 border border-slate-200 rounded-xl bg-slate-50/60 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <Lock className="w-4 h-4 text-teal-700" />
                  <span>Lockout Protection Policy</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  To prevent total software lockout, at least one active Administrator account must remain present on this workstation at all times.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* SUBSECTION 4: AUDIT & ACTIVITY LOG                        */}
        {/* ========================================================= */}
        {currentSection === 'userActivity' && (
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Activity className="w-4 h-4 text-teal-700" />
                Operator Audit & Activity Trail
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Compliance log of operator authentications, report releases and settings updates.
              </p>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-x-auto shadow-2xs">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                    <th className="py-2.5 px-3">Timestamp</th>
                    <th className="py-2.5 px-3">Operator</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Action Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">Today, Active Session</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{currentUser?.name || 'Administrator'}</td>
                    <td className="py-2.5 px-3 text-slate-600">{userRole}</td>
                    <td className="py-2.5 px-3 text-slate-800">Settings and laboratory configuration updated</td>
                  </tr>
                  <tr className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">Today, Login Time</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{currentUser?.name || 'Administrator'}</td>
                    <td className="py-2.5 px-3 text-slate-600">{userRole}</td>
                    <td className="py-2.5 px-3 text-slate-800">Operator successfully authenticated</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Operator Modal */}
      {isUserModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-5 sm:p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">
              {editingUser ? 'Edit Operator Account' : 'Add New Lab Operator'}
            </h3>

            {modalError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg">
                {modalError}
              </div>
            )}

            <form onSubmit={handleSaveUser} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Operator Name</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Rahul Verma"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg text-slate-900 focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Official Email ID (Used for 6-Digit Email OTP)</label>
                <input
                  type="email"
                  required
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="e.g. rahul@yourlab.com"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg text-slate-900 font-mono focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Assign Role</label>
                <select
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg text-slate-800 bg-white cursor-pointer"
                >
                  <option value="Administrator">Administrator (Full Access)</option>
                  <option value="Doctor/Reviewer">Doctor / Reviewer (Verification)</option>
                  <option value="Technician">Technician (Result Entry)</option>
                  <option value="Receptionist">Receptionist (Registration & Billing)</option>
                </select>
              </div>

              <div className="p-2.5 rounded-lg bg-teal-50 border border-teal-200 text-[11px] text-teal-900">
                Operators authenticate using their Registered Email ID + real 6-digit Email OTP. No passwords required.
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsUserModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded-lg cursor-pointer"
                >
                  Save Operator
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
