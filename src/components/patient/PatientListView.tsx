/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useLab } from '../../context/LabContext';
import { 
  Users, 
  Search, 
  UserPlus, 
  Clock, 
  Trash2, 
  Edit3, 
  Eye,
  Phone,
  AlertCircle,
  AlertTriangle,
  X,
  FlaskConical
} from 'lucide-react';
import { Patient } from '../../types';

export const PatientListView: React.FC = () => {
  const { 
    patients, 
    reports,
    setIsPatientRegOpen, 
    setSelectedPatientForTest, 
    setIsTestSelectionOpen,
    setActivePatientForHistory,
    setActiveReportForPreview,
    setActiveReportForEditing,
    setActiveTab,
    deletePatient,
    canCreateReport,
    setIsActivationModalOpen,
    t 
  } = useLab();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGender, setSelectedGender] = useState<string>('All');
  
  // State for Confirmation Message Box Modal
  const [patientToDelete, setPatientToDelete] = useState<Patient | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const activePatients = patients.filter((p) => p.active);

  const filteredPatients = activePatients.filter((p) => {
    const matchesGender = selectedGender === 'All' || p.gender === selectedGender;
    const q = searchQuery.toLowerCase().trim();
    if (!q) return matchesGender;

    const matchesName = p.name.toLowerCase().includes(q);
    const matchesReg = p.regNo.toLowerCase().includes(q);
    const matchesMobile = (p.mobile || '').includes(q);
    const matchesDoc = (p.refDoctorName || '').toLowerCase().includes(q);

    return matchesGender && (matchesName || matchesReg || matchesMobile || matchesDoc);
  });

  // Action: Click on edit go to result entry form
  const handleEditPatient = (patient: Patient) => {
    const patientReport = reports.find(
      (r) => r.active && (r.patientId === patient.id || r.patientRegNo === patient.regNo)
    );

    if (patientReport) {
      setActiveReportForEditing(patientReport);
      setActiveTab('result-entry');
    } else {
      if (!canCreateReport) {
        setIsActivationModalOpen(true);
        return;
      }
      // If no report has been created yet, open test selection so they pick tests and go to result entry
      setSelectedPatientForTest(patient);
      setIsTestSelectionOpen(true);
    }
  };

  // Action: Click on view open preview report form
  const handleViewReport = (patient: Patient) => {
    const patientReport = reports.find(
      (r) => r.active && (r.patientId === patient.id || r.patientRegNo === patient.regNo)
    );

    if (patientReport) {
      setActiveReportForPreview(patientReport);
    } else {
      if (!canCreateReport) {
        setIsActivationModalOpen(true);
        return;
      }
      setNoticeMessage(`No report generated yet for ${patient.title} ${patient.name}. Opening test selection...`);
      setTimeout(() => setNoticeMessage(null), 3500);
      setSelectedPatientForTest(patient);
      setIsTestSelectionOpen(true);
    }
  };

  // Action: Click on delete opens confirmation message box modal
  const handleConfirmDelete = (patient: Patient) => {
    setPatientToDelete(patient);
  };

  const executeDeletePatient = () => {
    if (patientToDelete) {
      deletePatient(patientToDelete.id);
      setNoticeMessage(`Patient "${patientToDelete.title} ${patientToDelete.name}" (${patientToDelete.regNo}) and all associated reports permanently deleted from everywhere.`);
      setTimeout(() => setNoticeMessage(null), 3500);
      setPatientToDelete(null);
    }
  };

  return (
    <div className="space-y-4 pb-20 md:pb-8">
      {/* Top Header & Search */}
      <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-teal-700" />
            <span>{t('patients')} Directory</span>
            <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600">
              {filteredPatients.length} records
            </span>
          </h2>
          <p className="text-xs text-slate-500">
            Registered patients, sample histories, and quick test booking
          </p>
        </div>

        <button
          onClick={() => setIsPatientRegOpen(true)}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-[#00695C] hover:bg-[#004D40] text-white rounded-lg text-xs font-semibold shadow-xs transition-all active:scale-95 shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          <span>{t('newPatient')}</span>
        </button>
      </div>

      {/* Notice Banner */}
      {noticeMessage && (
        <div className="bg-amber-50 border border-amber-300 text-amber-900 px-4 py-2 rounded-xl text-xs flex items-center justify-between shadow-2xs animate-in fade-in duration-100">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{noticeMessage}</span>
          </div>
          <button
            onClick={() => setNoticeMessage(null)}
            className="text-amber-700 hover:text-amber-950 font-bold px-1"
          >
            ✕
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by name, mobile, registration number, or doctor..."
            value={searchQuery || ''}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
          />
        </div>

        <div className="flex items-center gap-1.5 shrink-0 w-full sm:w-auto">
          {['All', 'Male', 'Female'].map((gender) => (
            <button
              key={gender}
              onClick={() => setSelectedGender(gender)}
              className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                selectedGender === gender
                  ? 'bg-teal-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {gender}
            </button>
          ))}
        </div>
      </div>

      {/* Patients Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          {filteredPatients.length === 0 ? (
            <div className="text-center py-12 px-4 text-slate-500 text-xs">
              <AlertCircle className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p>No patient records found matching your search.</p>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold">
                  <th className="py-2.5 px-3">Reg No / Date</th>
                  <th className="py-2.5 px-3">Patient Name</th>
                  <th className="py-2.5 px-3">Age / Gender</th>
                  <th className="py-2.5 px-3">Contact</th>
                  <th className="py-2.5 px-3">Ref. Doctor</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPatients.map((patient) => {
                  const patientReport = reports.find(
                    (r) => r.active && (r.patientId === patient.id || r.patientRegNo === patient.regNo)
                  );

                  return (
                    <tr key={patient.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900">{patient.regNo}</div>
                        <div className="text-[10px] text-slate-400">
                          {(patient.registrationDate ? new Date(`${patient.registrationDate}T00:00:00`) : new Date(patient.createdAt)).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </div>
                      </td>

                      <td className="py-2.5 px-3">
                        <div className="font-bold uppercase tracking-wide text-slate-900">
                          {patient.title ? `${patient.title} ` : ''}{patient.name}
                        </div>
                        <div className="text-[10px] text-slate-500">{patient.patientType}</div>
                      </td>

                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="font-medium text-slate-800">
                          {patient.age} {patient.ageUnit}
                        </span>
                        <span className="text-slate-400 mx-1">·</span>
                        <span className="text-slate-600">{patient.gender}</span>
                      </td>

                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {patient.mobile ? (
                          <div className="font-mono text-slate-800 flex items-center gap-1">
                            <Phone className="w-3 h-3 text-slate-400" />
                            <span>{patient.mobile}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>

                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                        <div>{patient.refDoctorName}</div>
                        <div className="text-[10px] text-slate-400">{patient.centre}</div>
                      </td>

                      {/* Actions: EDIT (Icon), VIEW REPORT (Eye button), DELETE (Icon) */}
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          
                          {/* RESELECT / ADD TESTS ICON -> Open Test Selection Modal for this patient */}
                          <button
                            onClick={() => {
                              setSelectedPatientForTest(patient);
                              setIsTestSelectionOpen(true);
                            }}
                            className="p-1.5 rounded-lg hover:bg-teal-50 text-teal-700 hover:text-teal-900 transition-colors"
                            title="Reselect Tests (Add or Delete Tests for this Patient)"
                          >
                            <FlaskConical className="w-4 h-4" />
                          </button>

                          {/* EDIT ICON -> Go to Result Entry Form */}
                          <button
                            onClick={() => handleEditPatient(patient)}
                            className="p-1.5 rounded-lg hover:bg-amber-50 text-amber-700 hover:text-amber-800 transition-colors"
                            title={patientReport ? "Edit Results (Result Entry Form)" : "Select Tests & Enter Results"}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          {/* VIEW REPORT -> Eye Button -> Open Preview Report Form */}
                          <button
                            onClick={() => handleViewReport(patient)}
                            className="p-1.5 rounded-lg hover:bg-teal-50 text-teal-700 hover:text-teal-900 transition-colors"
                            title="View Preview Report Form"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* Patient History */}
                          <button
                            onClick={() => setActivePatientForHistory(patient)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-700 transition-colors"
                            title="Patient History"
                          >
                            <Clock className="w-4 h-4" />
                          </button>

                          {/* DELETE ICON -> Opens Confirmation Box */}
                          <button
                            onClick={() => handleConfirmDelete(patient)}
                            className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 hover:text-rose-800 transition-colors"
                            title="Delete Patient Record"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Delete Confirmation Message Box Modal */}
      {patientToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-2xs animate-in fade-in duration-100">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-slate-200 p-5 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-bold text-slate-900">
                  Permanently Delete Patient Record
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Are you sure you want to permanently delete patient{' '}
                  <strong className="text-slate-900 font-semibold">
                    {patientToDelete.title} {patientToDelete.name}
                  </strong>{' '}
                  (Reg No: <span className="font-mono font-bold text-slate-900">{patientToDelete.regNo}</span>)?
                </p>
                <div className="mt-2 text-[11px] text-rose-700 bg-rose-50 p-2.5 rounded-lg border border-rose-200">
                  ⚠️ This will permanently erase this patient from everywhere — including all associated diagnostic reports, billings, and history across the entire application and database. This action cannot be undone.
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPatientToDelete(null)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeDeletePatient}
                className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-xs active:scale-95"
              >
                Yes, Permanently Delete Everywhere
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
