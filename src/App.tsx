/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { LabProvider, useLab } from './context/LabContext';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { BottomNav } from './components/layout/BottomNav';
import { DesktopStatusBar } from './components/layout/DesktopStatusBar';
import { DashboardView } from './components/dashboard/DashboardView';
import { PatientListView } from './components/patient/PatientListView';
import { ReportsManagementView } from './components/reports/ReportsManagementView';
import { DoctorManagementView } from './components/doctors/DoctorManagementView';
import { TestManagementView } from './components/tests/TestManagementView';
import { BillingView } from './components/billing/BillingView';
import { CsvImportView } from './components/tests/CsvImportView';
import { LoginView } from './components/auth/LoginView';
import { ResultEntryView } from './components/result-entry/ResultEntryView';
import { PatientRegistrationModal } from './components/patient/PatientRegistrationModal';
import { TestSelectionModal } from './components/test-selection/TestSelectionModal';
import { SettingsWorkspace } from './components/settings/SettingsWorkspace';
import { ReportPreviewModal } from './components/report/ReportPreviewModal';
import { PatientHistoryModal } from './components/patient/PatientHistoryModal';
import { DoctorPatientReportModal } from './components/doctors/DoctorPatientReportModal';
import { PatientReportDownloadView } from './components/report/PatientReportDownloadView';
import { UserProfileModal } from './components/auth/UserProfileModal';
import { AccountSessionsView } from './components/account/AccountSessionsView';
import { PathologyReport } from './types';
import { Loader2, AlertCircle } from 'lucide-react';
import { ProductKeyActivationModal } from './components/license/ProductKeyActivationModal';
import { ExitConfirmationModal } from './components/common/ExitConfirmationModal';
import { SuperAdminWorkspace } from './components/superadmin/SuperAdminWorkspace';
import { FirebaseErrorBoundary } from './components/common/FirebaseErrorBoundary';
import { FirebaseProvider } from './firebase/FirebaseContext';
import { FirebaseCloudBridge } from './components/common/FirebaseCloudBridge';
import { getUserScopedStorageItem } from './utils/storageManager';

const MainContent: React.FC = () => {
  const { 
    activeTab, 
    setActiveTab, 
    principalType,
    superAdmin,
    currentUser, 
    isLoginModalOpen, 
    setIsLoginModalOpen,
    isPatientRegOpen,
    setIsPatientRegOpen,
    isDoctorPatientModalOpen,
    setIsDoctorPatientModalOpen,
    selectedDoctorIdForPatientList,
    reports,
    settings,
    sessions,
    viewingSessionId,
    switchActiveViewingSession,
    isActivationModalOpen,
    setIsActivationModalOpen,
    isExitModalOpen,
    setIsExitModalOpen,
    confirmExitApp,
    setIsProfileModalOpen
  } = useLab();

  // First-time user profile onboarding: open profile after login to fill and save for future
  React.useEffect(() => {
    if (!currentUser || principalType !== 'user') return;

    // Check if profile is already completed permanently for this authenticated Express user
    const isCompleted = 
      currentUser.profileCompleted === true ||
      getUserScopedStorageItem('profile_completed', currentUser.id) === 'true';

    if (!isCompleted) {
      const timer = setTimeout(() => {
        setIsProfileModalOpen(true);
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [currentUser?.id, currentUser?.profileCompleted, principalType, setIsProfileModalOpen]);

  // Desktop Global Workstation Keyboard Shortcuts
  React.useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // F2: New Patient Registration
      if (e.key === 'F2') {
        e.preventDefault();
        setIsPatientRegOpen(true);
      }
      // F3: Switch to Reports Workstation
      else if (e.key === 'F3') {
        e.preventDefault();
        setActiveTab('reports');
      }
      // Ctrl+K: Global quick navigation / search
      else if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setActiveTab('reports');
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [setIsPatientRegOpen, setActiveTab]);

  // Check if visitor opened a direct report link with a report parameter
  const [viewReportNo, setViewReportNo] = React.useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('report') || params.get('viewReport');
    }
    return null;
  });
  const [viewReportTenantId] = React.useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('u') || params.get('accountId');
    }
    return null;
  });

  const [remoteReport, setRemoteReport] = React.useState<{ report: PathologyReport; settings?: any } | null>(null);
  const [isFetchingRemote, setIsFetchingRemote] = React.useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return Boolean(params.get('report') || params.get('viewReport'));
    }
    return false;
  });
  const [fetchError, setFetchError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!viewReportNo) {
      setIsFetchingRemote(false);
      return;
    }

    const existing = reports.find(
      (r) =>
        (r.reportNo === viewReportNo || r.patientRegNo === viewReportNo) &&
        (!viewReportTenantId || r.userId === viewReportTenantId)
    );
    if (existing) {
      setIsFetchingRemote(false);
      return;
    }

    setIsFetchingRemote(true);
    const tenantQuery = viewReportTenantId ? `?u=${encodeURIComponent(viewReportTenantId)}` : '';
    fetch(`/api/reports/public/${encodeURIComponent(viewReportNo)}${tenantQuery}`)
      .then((res) => {
        if (!res.ok) throw new Error('Report not found');
        return res.json();
      })
      .then((data) => {
        if (data && data.success && data.report) {
          setRemoteReport({ report: data.report, settings: data.settings });
        } else {
          setFetchError(`Report ${viewReportNo} was not found on the server.`);
        }
      })
      .catch((err) => {
        console.error('Failed to fetch remote report:', err);
        setFetchError(`Report ${viewReportNo} could not be retrieved from the network.`);
      })
      .finally(() => {
        setIsFetchingRemote(false);
      });
  }, [viewReportNo, viewReportTenantId, reports, settings]);

  // If visitor opened a direct report link to view and download their official report
  if (viewReportNo) {
    const targetReport = reports.find(
      (r) =>
        (r.reportNo === viewReportNo || r.patientRegNo === viewReportNo) &&
        (!viewReportTenantId || r.userId === viewReportTenantId)
    ) || remoteReport?.report;

    if (targetReport) {
      const mergedSettings = remoteReport?.settings 
        ? { ...settings, ...remoteReport.settings } 
        : settings;

      return (
        <PatientReportDownloadView 
          report={targetReport} 
          settings={mergedSettings} 
          autoDownload={true}
          onBackToApp={() => {
            window.history.pushState({}, '', window.location.pathname);
            setViewReportNo(null);
          }}
        />
      );
    }

    if (isFetchingRemote) {
      return (
        <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-4 font-sans">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-8 max-w-md w-full text-center">
            <div className="w-16 h-16 bg-teal-50 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-teal-200">
              <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 mb-1">Authenticating Pathology Report</h2>
            <p className="text-xs text-slate-500 mb-3 font-mono font-bold text-teal-700">{viewReportNo}</p>
            <p className="text-xs text-slate-400">Verifying report records... Your report PDF will download directly.</p>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-4 font-sans">
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-8 max-w-md w-full text-center">
          <div className="w-16 h-16 bg-amber-50 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-amber-200">
            <AlertCircle className="w-8 h-8 text-amber-600" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 mb-1">Report Not Found</h2>
          <p className="text-xs text-slate-500 mb-3 font-mono font-bold text-slate-700">{viewReportNo}</p>
          <p className="text-xs text-slate-600 mb-6">
            {fetchError || 'We could not locate this pathology report. Please check the report number or contact the laboratory.'}
          </p>
          <button
            onClick={() => {
              window.history.pushState({}, '', window.location.pathname);
              setViewReportNo(null);
            }}
            className="w-full py-2.5 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs"
          >
            Go to Laboratory Portal
          </button>
        </div>
      </div>
    );
  }

  // Route authenticated Owner / Super Admin to the isolated Super Admin Dashboard
  if (principalType === 'super_admin' && superAdmin) {
    return (
      <>
        <SuperAdminWorkspace />
        <ExitConfirmationModal
          isOpen={isExitModalOpen}
          onClose={() => setIsExitModalOpen(false)}
          onConfirmExit={confirmExitApp}
        />
      </>
    );
  }

  // If user is not authenticated/logged in, show the Two-Way Login Screen
  if (!currentUser) {
    return <LoginView />;
  }

  const renderActiveScreen = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardView />;
      case 'patients':
        return <PatientListView />;
      case 'reports':
        return <ReportsManagementView />;
      case 'doctors':
        return <DoctorManagementView />;
      case 'tests':
        return <TestManagementView />;
      case 'csv-import':
        return <CsvImportView onComplete={() => setActiveTab('tests')} />;
      case 'billing':
        return <BillingView />;
      case 'account':
        return <AccountSessionsView />;
      case 'result-entry':
        return <ResultEntryView />;
      case 'settings':
        return <SettingsWorkspace initialCategory="report" />;
      case 'report-settings':
      case 'page-setup':
        return <SettingsWorkspace initialCategory="report" />;
      case 'app-settings':
        return <SettingsWorkspace initialCategory="app" />;
      case 'user-settings':
        return <SettingsWorkspace initialCategory="user" />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="h-screen h-[100dvh] max-h-screen max-h-[100dvh] bg-slate-50 flex flex-col font-sans text-slate-800 antialiased overflow-hidden print:bg-white print:h-auto print:max-h-none print:min-h-0 print:overflow-visible print:block">
      {/* Top Application Bar (Fixed/Stationary, Hidden in Print) */}
      <div className="shrink-0 w-full z-30 print:hidden">
        <Header />
      </div>

      {/* Automatic Firebase Auth UID Linking & Firestore Cross-Device Recovery Bridge */}
      <FirebaseCloudBridge />

      {/* Historical Session Archive Banner (Shows only when browsing an archived session) */}
      {viewingSessionId && (
        <div className="bg-amber-400 text-slate-950 px-4 py-2 flex flex-wrap items-center justify-between text-xs font-medium shrink-0 z-20 shadow-xs border-b border-amber-500 print:hidden">
          <div className="flex items-center gap-2">
            <span className="font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-900 text-amber-100 text-[10px]">
              Archive Preview Mode
            </span>
            <span>
              You are currently viewing historical records for <strong>{sessions.find(s => s.id === viewingSessionId)?.name || 'Archived Financial Session'}</strong>.
            </span>
          </div>
          <button
            type="button"
            onClick={() => switchActiveViewingSession(null)}
            className="px-3 py-1 bg-slate-900 hover:bg-black text-white font-bold rounded-lg text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs mt-1 sm:mt-0"
          >
            <span>Exit Archive & Return to Current Session</span>
            <span>→</span>
          </button>
        </div>
      )}

      {/* Main Content Area with Desktop Sidebar & Responsive Body (Hidden in Print when modal or receipt is active) */}
      <div className="flex-1 flex overflow-hidden min-h-0 w-full max-w-[1920px] mx-auto print:hidden">
        <Sidebar />

        <main className="flex-1 h-full min-h-0 overflow-y-auto p-3 sm:p-5 md:p-6 lg:p-7 pb-20 md:pb-6 print:hidden">
          {renderActiveScreen()}
        </main>
      </div>

      {/* Desktop Station Status Bar (Hidden in Print and Mobile) */}
      <DesktopStatusBar />

      {/* Mobile Bottom Navigation (Hidden on Desktop & in Print) */}
      <div className="shrink-0 print:hidden md:hidden">
        <BottomNav />
      </div>

      {/* Global Interactive Modals */}
      <div className="print:hidden">
        <PatientRegistrationModal />
        <TestSelectionModal />
        <PatientHistoryModal />
      </div>

      {/* Report Preview Modal (Printable) */}
      <ReportPreviewModal />

      {/* Doctor Wise Patient List & Statement Modal */}
      <DoctorPatientReportModal 
        isOpen={isDoctorPatientModalOpen}
        onClose={() => setIsDoctorPatientModalOpen(false)}
        initialDoctorId={selectedDoctorIdForPatientList}
      />

      {/* User Profile & Credentials Modal */}
      <UserProfileModal />

      {/* Modal for Switching User while logged in */}
      {isLoginModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 print:hidden">
          <LoginView isModal onClose={() => setIsLoginModalOpen(false)} />
        </div>
      )}

      {/* 12-Digit Product License Activation Modal */}
      <ProductKeyActivationModal 
        isOpen={isActivationModalOpen}
        onClose={() => setIsActivationModalOpen(false)}
      />

      {/* Exit Confirmation Modal */}
      <ExitConfirmationModal 
        isOpen={isExitModalOpen}
        onClose={() => setIsExitModalOpen(false)}
        onConfirmExit={confirmExitApp}
      />
    </div>
  );
};

export default function App() {
  return (
    <FirebaseErrorBoundary>
      <FirebaseProvider>
        <LabProvider>
          <MainContent />
        </LabProvider>
      </FirebaseProvider>
    </FirebaseErrorBoundary>
  );
}
