import React, { useState } from 'react';
import { useLab } from '../../context/LabContext';
import { 
  Stethoscope, 
  Search, 
  Plus, 
  Trash2, 
  Edit2, 
  Phone, 
  Building, 
  Award,
  X,
  UserCheck,
  Users
} from 'lucide-react';
import { Doctor } from '../../types';

export const DoctorManagementView: React.FC = () => {
  const { 
    doctors, 
    addDoctor, 
    updateDoctor, 
    deleteDoctor, 
    collectionCentres,
    addCollectionCentre,
    deleteCollectionCentre,
    t,
    setIsDoctorPatientModalOpen,
    setSelectedDoctorIdForPatientList
  } = useLab();

  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
  const [isCentreModalOpen, setIsCentreModalOpen] = useState(false);
  const [newCentreInput, setNewCentreInput] = useState('');

  // Form State
  const [name, setName] = useState('');
  const [qualification, setQualification] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [mobile, setMobile] = useState('');
  const [regNo, setRegNo] = useState('');
  const [centre, setCentre] = useState('');

  const activeDoctors = doctors.filter((d) => d.active);

  const filteredDoctors = activeDoctors.filter((doc) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      doc.name.toLowerCase().includes(q) ||
      doc.specialization.toLowerCase().includes(q) ||
      doc.centre.toLowerCase().includes(q) ||
      (doc.mobile || '').includes(q)
    );
  });

  const handleOpenAdd = () => {
    setEditingDoctor(null);
    setName('');
    setQualification('MBBS, MD');
    setSpecialization('Physician');
    setMobile('');
    setRegNo('');
    setCentre('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (doc: Doctor) => {
    setEditingDoctor(doc);
    setName(doc.name);
    setQualification(doc.qualification);
    setSpecialization(doc.specialization);
    setMobile(doc.mobile);
    setRegNo(doc.regNo || '');
    setCentre(doc.centre);
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    if (editingDoctor) {
      updateDoctor(editingDoctor.id, {
        name: name.trim(),
        qualification: qualification.trim(),
        specialization: specialization.trim(),
        mobile: mobile.trim(),
        regNo: regNo.trim(),
        centre: centre.trim() || 'General Clinic',
      });
    } else {
      addDoctor({
        name: name.trim(),
        qualification: qualification.trim(),
        specialization: specialization.trim(),
        mobile: mobile.trim(),
        regNo: regNo.trim(),
        centre: centre.trim() || 'General Clinic',
      });
    }

    setIsModalOpen(false);
  };

  const handleDelete = (id: string, docName: string) => {
    if (window.confirm(`Delete referring doctor: ${docName}?`)) {
      deleteDoctor(id);
    }
  };

  return (
    <div className="space-y-4 pb-20 md:pb-8">
      {/* Header */}
      <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Stethoscope className="w-5 h-5 text-teal-700" />
            <span>Referring Doctors & Clinics</span>
            <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600">
              {filteredDoctors.length} doctors
            </span>
          </h2>
          <p className="text-xs text-slate-500">
            Manage referring consultants, clinical centers, and commission links
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setIsCentreModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-all active:scale-95 shrink-0"
            title="Add or delete collection centres for patient registration"
          >
            <Building className="w-4 h-4 text-amber-200" />
            <span>Collection Centres ({collectionCentres.length})</span>
          </button>

          <button
            onClick={() => {
              setSelectedDoctorIdForPatientList('all');
              setIsDoctorPatientModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#004D40] hover:bg-[#00382e] text-white rounded-lg text-xs font-bold shadow-xs transition-all active:scale-95 shrink-0 border border-teal-600/50"
            title="Doctor Wise Patient List & Statement"
          >
            <Users className="w-4 h-4 text-teal-300" />
            <span>Doctor's Patient</span>
          </button>

          <button
            onClick={handleOpenAdd}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#00695C] hover:bg-[#004D40] text-white rounded-lg text-xs font-semibold shadow-xs transition-all active:scale-95 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Referring Doctor</span>
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search doctor by name, specialization, clinic or mobile..."
            value={searchQuery || ''}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
          />
        </div>
      </div>

      {/* Grid of Doctor Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filteredDoctors.map((doc) => (
          <div
            key={doc.id}
            className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-bold text-sm text-slate-900 truncate">
                    {doc.name}
                  </h3>
                  <div className="text-[11px] font-semibold text-teal-800 mt-0.5">
                    {doc.qualification}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => handleOpenEdit(doc)}
                    className="p-1 rounded hover:bg-slate-100 text-slate-600 transition-colors"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  {doc.id !== 'doc-self' && (
                    <button
                      onClick={() => handleDelete(doc.id, doc.name)}
                      className="p-1 rounded hover:bg-rose-50 text-rose-600 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-3 space-y-1.5 text-xs text-slate-600 border-t border-slate-100 pt-2.5">
                <div className="flex items-center gap-2">
                  <Award className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{doc.specialization}</span>
                </div>

                <div className="flex items-center gap-2">
                  <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{doc.centre}</span>
                </div>

                {doc.mobile && (
                  <div className="flex items-center gap-2 font-mono">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{doc.mobile}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedDoctorIdForPatientList(doc.id);
                  setIsDoctorPatientModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-teal-800 hover:text-teal-950 bg-teal-50 hover:bg-teal-100 border border-teal-200/80 px-2.5 py-1 rounded-lg transition-colors active:scale-95"
                title={`View patients referred by ${doc.name}`}
              >
                <Users className="w-3.5 h-3.5 text-teal-700" />
                <span>Doctor's Patient</span>
              </button>

              {doc.regNo && (
                <div className="text-[10px] text-slate-400 font-mono truncate text-right">
                  <span>Reg: </span>
                  <span className="font-semibold text-slate-600">{doc.regNo}</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Doctor Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="bg-[#004D40] text-white px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Stethoscope className="w-5 h-5 text-teal-300" />
                <h3 className="text-sm font-bold">
                  {editingDoctor ? 'Edit Doctor Details' : 'Add Referring Doctor'}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-teal-200 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Doctor Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. Rajesh Sharma"
                  value={name || ''}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Qualification
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. MBBS, MD, MS"
                    value={qualification || ''}
                    onChange={(e) => setQualification(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Specialization
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Physician / Surgeon"
                    value={specialization || ''}
                    onChange={(e) => setSpecialization(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    placeholder="10-digit number"
                    value={mobile || ''}
                    onChange={(e) => setMobile(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-mono focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Council Reg No
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. MCI-55210"
                    value={regNo || ''}
                    onChange={(e) => setRegNo(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-mono focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1 flex items-center justify-between">
                  <span>Hospital / Clinic / Collection Centre</span>
                  <button
                    type="button"
                    onClick={() => setIsCentreModalOpen(true)}
                    className="text-[10px] text-teal-700 hover:underline font-semibold"
                  >
                    + Manage Centres
                  </button>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    list="doctor-collection-centres-list"
                    placeholder="Select or enter collection centre / hospital"
                    value={centre || ''}
                    onChange={(e) => setCentre(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                  />
                  <datalist id="doctor-collection-centres-list">
                    {collectionCentres.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#00695C] hover:bg-[#004D40] text-white rounded-lg font-semibold shadow-2xs"
                >
                  Save Doctor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Collection Centres Management Modal */}
      {isCentreModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="bg-[#004D40] text-white px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building className="w-5 h-5 text-teal-300" />
                <div>
                  <h3 className="text-sm font-bold">Manage Collection Centres</h3>
                  <p className="text-[10px] text-teal-100">
                    Add or remove centres used in Patient Registration & Reports
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsCentreModalOpen(false)}
                className="p-1 rounded-lg text-teal-200 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {/* Add New Centre Input */}
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <label className="block text-slate-700 font-semibold mb-1">
                  Add New Collection Centre
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. City Hospital OPD Desk"
                    value={newCentreInput}
                    onChange={(e) => setNewCentreInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (newCentreInput.trim()) {
                          addCollectionCentre(newCentreInput.trim());
                          setNewCentreInput('');
                        }
                      }
                    }}
                    className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newCentreInput.trim()) {
                        addCollectionCentre(newCentreInput.trim());
                        setNewCentreInput('');
                      }
                    }}
                    className="px-3.5 py-2 bg-[#00695C] hover:bg-[#004D40] text-white rounded-lg font-semibold shrink-0 flex items-center gap-1 shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>
                <p className="text-[10px] text-slate-500 mt-1">
                  This will instantly appear in the Patient Registration dropdown.
                </p>
              </div>

              {/* List of Existing Centres */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-slate-800">
                    Registered Centres ({collectionCentres.length})
                  </span>
                  <span className="text-[10px] text-slate-500">Live in Dropdown</span>
                </div>

                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                  {collectionCentres.map((centreName, idx) => (
                    <div
                      key={centreName}
                      className="flex items-center justify-between p-2.5 bg-white border border-slate-200 rounded-lg hover:border-slate-300 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-5 h-5 rounded-full bg-teal-50 text-teal-700 font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <span className="font-semibold text-slate-800 truncate text-xs">
                          {centreName}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (collectionCentres.length <= 1) {
                            alert('At least one collection centre must remain.');
                            return;
                          }
                          if (window.confirm(`Delete "${centreName}" from collection centres?`)) {
                            deleteCollectionCentre(centreName);
                          }
                        }}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
                        title="Delete collection centre"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsCentreModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg font-semibold text-xs"
                >
                  Close & Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
