import React, { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Activity,
  FileText,
  IndianRupee,
  UserCog,
  ClipboardList,
  Settings,
  LogOut,
  ShieldCheck,
  Menu,
  X,
} from 'lucide-react';
import { useLab } from '../../context/LabContext';
import { SuperAdminDashboardView, UserDetailInitialTab } from './SuperAdminDashboardView';
import { SuperAdminUsersView } from './SuperAdminUsersView';
import { SuperAdminUserDetailsView } from './SuperAdminUserDetailsView';
import {
  SuperAdminAccountManagementView,
  SuperAdminAuditLogsView,
  SuperAdminBillingView,
  SuperAdminPatientsView,
  SuperAdminReportsView,
  SuperAdminSettingsView,
} from './SuperAdminOverviews';

type SuperAdminSection =
  | 'dashboard'
  | 'users'
  | 'patients'
  | 'reports'
  | 'billing'
  | 'accounts'
  | 'audit-logs'
  | 'settings';

export const SuperAdminWorkspace: React.FC = () => {
  const { superAdmin, logout } = useLab();
  const [activeSection, setActiveSection] = useState<SuperAdminSection>('dashboard');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [userDetailTab, setUserDetailTab] = useState<UserDetailInitialTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: {
    id: SuperAdminSection | 'logout';
    label: string;
    icon: React.FC<any>;
  }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'users', label: 'User Management', icon: Users },
    { id: 'patients', label: 'Patient Overview', icon: Activity },
    { id: 'reports', label: 'Reports Overview', icon: FileText },
    { id: 'billing', label: 'Billing Overview', icon: IndianRupee },
    { id: 'accounts', label: 'Account Management', icon: UserCog },
    { id: 'audit-logs', label: 'Audit Logs', icon: ClipboardList },
    { id: 'settings', label: 'Admin Settings', icon: Settings },
    { id: 'logout', label: 'Logout', icon: LogOut },
  ];

  const handleNavClick = (id: SuperAdminSection | 'logout') => {
    setMobileMenuOpen(false);
    if (id === 'logout') {
      logout();
      return;
    }
    setSelectedUserId(null);
    setActiveSection(id);
  };

  const handleOpenUserDetails = (userId: string, initialTab: UserDetailInitialTab = 'overview') => {
    setSelectedUserId(userId);
    setUserDetailTab(initialTab);
  };

  const renderSectionContent = () => {
    if (selectedUserId) {
      return (
        <SuperAdminUserDetailsView
          userId={selectedUserId}
          initialTab={userDetailTab}
          onBack={() => setSelectedUserId(null)}
        />
      );
    }

    switch (activeSection) {
      case 'dashboard':
        return (
          <SuperAdminDashboardView
            onOpenUserDetails={handleOpenUserDetails}
            onNavigateSection={(sec) => setActiveSection(sec as SuperAdminSection)}
          />
        );
      case 'users':
        return <SuperAdminUsersView onOpenUserDetails={handleOpenUserDetails} />;
      case 'patients':
        return <SuperAdminPatientsView onOpenUserDetails={handleOpenUserDetails} />;
      case 'reports':
        return <SuperAdminReportsView onOpenUserDetails={handleOpenUserDetails} />;
      case 'billing':
        return <SuperAdminBillingView onOpenUserDetails={handleOpenUserDetails} />;
      case 'accounts':
        return <SuperAdminAccountManagementView onOpenUserDetails={handleOpenUserDetails} />;
      case 'audit-logs':
        return <SuperAdminAuditLogsView />;
      case 'settings':
        return <SuperAdminSettingsView />;
      default:
        return (
          <SuperAdminDashboardView
            onOpenUserDetails={handleOpenUserDetails}
            onNavigateSection={(sec) => setActiveSection(sec as SuperAdminSection)}
          />
        );
    }
  };

  return (
    <div className="h-screen h-[100dvh] bg-slate-50 flex flex-col font-sans text-slate-800 antialiased overflow-hidden">
      {/* Top Bar */}
      <header className="shrink-0 h-14 bg-white border-b border-slate-200 text-slate-900 px-4 flex items-center justify-between shadow-xs z-30">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            title="Toggle Sidebar"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
              <img
                src="/app-icon.jpg"
                alt="LabNexus Pro"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm tracking-tight text-slate-900">LabNexus Pro</span>
                <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold uppercase tracking-wider">
                  Owner / Super Admin
                </span>
              </div>
              <span className="text-[10px] text-slate-500 hidden sm:block">
                Multi-Laboratory Governance & User Data Control
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <div className="text-right">
              <div className="text-xs font-bold leading-tight text-slate-900">{superAdmin?.name || 'Owner'}</div>
              <div className="text-[10px] text-slate-500 leading-tight">{superAdmin?.email}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 flex overflow-hidden min-h-0 relative">
        {/* Mobile Overlay */}
        {mobileMenuOpen && (
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          />
        )}

        {/* Sidebar (9 Required Sections) */}
        <aside
          className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
        >
          <nav className="p-3 space-y-1 overflow-y-auto flex-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isLogout = item.id === 'logout';
              const isActive =
                !isLogout &&
                !selectedUserId &&
                activeSection === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isLogout
                      ? 'text-rose-700 hover:bg-rose-50 mt-2 border-t border-slate-100 pt-3 rounded-t-none'
                      : isActive
                      ? 'bg-[#00695C] text-white shadow-sm'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-3 border-t border-slate-200 bg-slate-50 text-[10px] text-slate-500">
            <div className="font-bold text-slate-700">Role-Isolated Console</div>
            <div>Super Admin session active</div>
          </div>
        </aside>

        {/* Workspace Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 min-w-0">
          <div className="max-w-[1440px] mx-auto">{renderSectionContent()}</div>
        </main>
      </div>
    </div>
  );
};
