import React from 'react';
import { useLab } from '../../context/LabContext';
import { 
  X, 
  Clock, 
  Calendar, 
  FileText, 
  Eye, 
  PlusCircle, 
  IndianRupee,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { Patient, PathologyReport } from '../../types';

export const PatientHistoryModal: React.FC = () => {
  const { 
    activePatientForHistory, 
    setActivePatientForHistory, 
    reports, 
    setActiveReportForPreview, 
    setSelectedPatientForTest,
    setIsTestSelectionOpen,
    settings,
    t 
  } = useLab();

  if (!activePatientForHistory) return null;

  const patient = activePatientForHistory;
  const patientReports = reports.filter(
    (r) => r.active && r.patientId === patient.id
  ).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const totalSpent = patientReports.reduce((sum, r) => sum + (r.paidAmount || 0), 0);

  const handleCreateNewTest = () => {
    setActivePatientForHistory(null);
    setSelectedPatientForTest(patient);
    setIsTestSelectionOpen(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-[#004D40] text-white px-5 py-3.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-teal-500/20 border border-teal-400/30">
              <Clock className="w-5 h-5 text-teal-300" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Patient Clinical History</h3>
              <p className="text-[11px] text-teal-200">
                {patient.title} {patient.name} · {patient.regNo}
              </p>
            </div>
          </div>
          <button
            onClick={() => setActivePatientForHistory(null)}
            className="p-1.5 rounded-lg text-teal-200 hover:text-white hover:bg-teal-700/60 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Patient Summary Header */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs shrink-0">
          <div>
            <span className="text-[10px] text-slate-400 block uppercase">Age / Gender</span>
            <span className="font-semibold text-slate-900">{patient.age} {patient.ageUnit} · {patient.gender}</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 block uppercase">Phone</span>
            <span className="font-mono text-slate-800">{patient.mobile || 'N/A'}</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 block uppercase">Total Visits</span>
            <span className="font-bold text-slate-900">{patientReports.length}</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 block uppercase">Total Billed</span>
            <span className="font-mono font-bold text-teal-800">{settings.currencySymbol}{totalSpent}</span>
          </div>
        </div>

        {/* History List */}
        <div className="flex-1 p-4 overflow-y-auto space-y-3">
          <div className="flex items-center justify-between pb-1">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Investigation Timeline
            </h4>
            <button
              onClick={handleCreateNewTest}
              className="flex items-center gap-1.5 px-3 py-1 bg-[#00695C] hover:bg-[#004D40] text-white rounded-lg text-xs font-semibold shadow-2xs transition-all active:scale-95"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Book New Test</span>
            </button>
          </div>

          {patientReports.length === 0 ? (
            <div className="text-center py-10 text-slate-400 text-xs">
              <AlertCircle className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              <p>No previous reports recorded for this patient.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {patientReports.map((rep) => (
                <div
                  key={rep.id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-colors flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-slate-900">{rep.reportNo}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono">
                        {rep.sampleDate.split(',')[0]}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 font-semibold">
                        {rep.status}
                      </span>
                    </div>

                    <div className="font-medium text-slate-800 mt-1">
                      {rep.tests.map((t) => t.testName).join(', ')}
                    </div>

                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Ref: {rep.refDoctorName} · Paid: <span className="font-mono font-semibold text-slate-700">{settings.currencySymbol}{rep.paidAmount}</span>
                      {rep.dueAmount > 0 && <span className="text-rose-600 ml-1">(Due: {settings.currencySymbol}{rep.dueAmount})</span>}
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        setActivePatientForHistory(null);
                        setActiveReportForPreview(rep);
                      }}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold border border-teal-200 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
          <button
            onClick={() => setActivePatientForHistory(null)}
            className="px-4 py-1.5 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100 text-xs font-semibold"
          >
            {t('close')}
          </button>
        </div>
      </div>
    </div>
  );
};
