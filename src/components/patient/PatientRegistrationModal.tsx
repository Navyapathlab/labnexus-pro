import React, { useState, useRef, useEffect } from 'react';
import { useLab } from '../../context/LabContext';
import { 
  X, 
  UserCheck, 
  ArrowRight, 
  Stethoscope, 
  Phone, 
  Mail, 
  MapPin, 
  Building2,
  Calendar,
  Plus
} from 'lucide-react';
import { PatientTitle, Gender, AgeUnit, PatientType, Doctor } from '../../types';
import { APP_THEMES, AppThemeId } from '../../types/theme';

export const PatientRegistrationModal: React.FC = () => {
  const { 
    isPatientRegOpen, 
    setIsPatientRegOpen, 
    doctors, 
    collectionCentres,
    addPatient, 
    setSelectedPatientForTest, 
    setIsTestSelectionOpen, 
    canCreateReport,
    setIsActivationModalOpen,
    t, 
    settings 
  } = useLab();

  const currentThemeId = (settings.theme || 'emerald-teal') as AppThemeId;
  const currentThemeObj = APP_THEMES[currentThemeId] || APP_THEMES['emerald-teal'];

  const modalBodyRef = useRef<HTMLDivElement>(null);

  const [title, setTitle] = useState<PatientTitle>('Mr.');
  const [name, setName] = useState('');
  const [age, setAge] = useState<string>('');
  const [ageUnit, setAgeUnit] = useState<AgeUnit>('Years');
  const [gender, setGender] = useState<Gender>('Male');
  const [registrationDate, setRegistrationDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [patientType, setPatientType] = useState<PatientType>('General');
  const [refDoctorId, setRefDoctorId] = useState<string>(doctors[0]?.id || 'doc-self');
  const [centre, setCentre] = useState<string>(collectionCentres[0] || 'Main Lab Counter');
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  // Ensure age and other fields are completely blank on open - NO auto fill
  // Auto set registrationDate to today's date upon opening, fully editable
  useEffect(() => {
    if (isPatientRegOpen) {
      setTitle('Mr.');
      setName('');
      setAge('');
      setAgeUnit('Years');
      setGender('Male');
      setRegistrationDate(new Date().toISOString().slice(0, 10));
      setMobile('');
      setEmail('');
      setAddress('');
      setPatientType('General');
      setRefDoctorId(doctors[0]?.id || 'doc-self');
      setCentre(collectionCentres[0] || 'Main Lab Counter');
      setErrors({});
    }
  }, [isPatientRegOpen, doctors, collectionCentres]);

  // Enter Key Navigation Handler: advances focus to next input/select field
  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Enter') {
      const target = e.target as HTMLElement;
      if (target.tagName.toLowerCase() === 'textarea') return;

      e.preventDefault();

      if (!modalBodyRef.current) return;
      const focusableSelector = 'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])';
      const focusables = Array.from(modalBodyRef.current.querySelectorAll<HTMLElement>(focusableSelector));

      const currentIndex = focusables.indexOf(target);
      if (currentIndex >= 0 && currentIndex < focusables.length - 1) {
        focusables[currentIndex + 1].focus();
      } else {
        handleSave(true);
      }
    }
  };

  if (!isPatientRegOpen) return null;

  const validate = () => {
    const errs: { [key: string]: string } = {};
    if (!name.trim()) errs.name = 'Patient name is required';
    const ageNum = parseInt(age, 10);
    if (isNaN(ageNum) || ageNum <= 0) errs.age = 'Valid age required';
    if (mobile.trim() && !/^\d{10}$/.test(mobile.trim())) {
      errs.mobile = 'Mobile should be 10 digits';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleTitleChange = (newTitle: PatientTitle) => {
    setTitle(newTitle);
    // Auto sync gender if helpful
    if (newTitle === 'Mr.' || newTitle === 'Shri' || newTitle === 'Master') {
      setGender('Male');
    } else if (newTitle === 'Mrs.' || newTitle === 'Miss' || newTitle === 'Smt.') {
      setGender('Female');
    }
  };

  const handleSave = (proceedToTests: boolean) => {
    if (!validate()) return;

    const selectedDoc = doctors.find((d) => d.id === refDoctorId) || doctors[0];
    const newPt = addPatient({
      title,
      name: name.trim().toUpperCase(),
      age: parseInt(age, 10),
      ageUnit,
      gender,
      registrationDate: registrationDate || new Date().toISOString().slice(0, 10),
      mobile: mobile.trim(),
      email: email.trim(),
      address: address.trim(),
      patientType,
      refDoctorId: selectedDoc ? selectedDoc.id : 'doc-self',
      refDoctorName: selectedDoc ? selectedDoc.name : 'Self / Walk-in Patient',
      centre: centre.trim() || settings.labName,
    });

    setName('');
    setAge('');
    setMobile('');
    setEmail('');
    setAddress('');
    setErrors({});
    setIsPatientRegOpen(false);

    if (proceedToTests) {
      if (!canCreateReport) {
        setIsActivationModalOpen(true);
      } else {
        setSelectedPatientForTest(newPt);
        setIsTestSelectionOpen(true);
      }
    }
  };

  const titles: PatientTitle[] = ['Mr.', 'Mrs.', 'Miss', 'Master', 'Baby', 'Smt.', 'Shri', 'Baby of'];
  const ageUnits: AgeUnit[] = ['Years', 'Months', 'Days'];
  const patientTypes: PatientType[] = ['General', 'Corporate', 'Insurance', 'Camp', 'Other'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-xl shadow-2xl border border-slate-200 overflow-hidden my-auto animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div 
          style={{ backgroundColor: currentThemeObj.primaryDark || currentThemeObj.topbarBg }}
          className="text-white px-5 py-3.5 flex items-center justify-between shadow-xs transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-white/20 border border-white/25">
              <UserCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-sm font-bold">{t('patientRegistration')}</h3>
              <p className="text-[11px] text-white/80">
                New offline patient record & specimen generation
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsPatientRegOpen(false)}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/20 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <div 
          ref={modalBodyRef}
          onKeyDown={handleKeyDown}
          className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs"
        >
          {/* Patient Name with Title */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              {t('fullName')} <span className="text-rose-500">*</span>
            </label>
            <div className="flex gap-2">
              <select
                value={title || 'Mr.'}
                onChange={(e) => handleTitleChange(e.target.value as PatientTitle)}
                className="w-24 px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
              >
                {titles.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <input
                type="text"
                placeholder="e.g. Ramesh Chandra Verma"
                value={name || ''}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors({ ...errors, name: '' });
                }}
                className={`flex-1 px-3 py-2 bg-slate-50 border rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-1 ${
                  errors.name ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-300 focus:ring-teal-600'
                }`}
              />
            </div>
            {errors.name && <p className="text-rose-600 text-[11px] mt-1">{errors.name}</p>}
          </div>

          {/* Age & Gender Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Age & Unit */}
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                {t('age')} <span className="text-rose-500">*</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min="0"
                  max="120"
                  placeholder="Age"
                  value={age || ''}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  data-lpignore="true"
                  name="patient_registration_age_field"
                  onChange={(e) => setAge(e.target.value)}
                  className={`w-24 px-3 py-2 bg-slate-50 border rounded-lg text-slate-900 font-mono text-center focus:bg-white focus:outline-none focus:ring-1 ${
                    errors.age ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-300 focus:ring-teal-600'
                  }`}
                />
                <select
                  value={ageUnit || 'Years'}
                  onChange={(e) => setAgeUnit(e.target.value as AgeUnit)}
                  className="flex-1 px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                >
                  {ageUnits.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Gender */}
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                {t('gender')} <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Male', 'Female', 'Other'] as Gender[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(g)}
                    className={`py-2 px-1 text-center rounded-lg border font-medium transition-all ${
                      gender === g
                        ? 'border-teal-600 bg-teal-50 text-teal-800 font-bold shadow-xs'
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    {g === 'Male' ? t('male') : g === 'Female' ? t('female') : t('other')}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Contact (Mobile & Email) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1 flex items-center gap-1">
                <Phone className="w-3 h-3 text-slate-400" />
                <span>{t('mobile')}</span>
              </label>
              <input
                type="tel"
                maxLength={10}
                placeholder="10-digit number"
                value={mobile || ''}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-mono focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
              {errors.mobile && <p className="text-rose-600 text-[11px] mt-1">{errors.mobile}</p>}
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1 flex items-center gap-1">
                <Mail className="w-3 h-3 text-slate-400" />
                <span>{t('email')}</span>
              </label>
              <input
                type="email"
                placeholder="patient@example.com"
                value={email || ''}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </div>
          </div>

          {/* Referring Doctor & Centre */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1 flex items-center gap-1">
                <Stethoscope className="w-3 h-3 text-teal-600" />
                <span>{t('refDoctor')}</span>
              </label>
              <select
                value={refDoctorId || 'doc-self'}
                onChange={(e) => setRefDoctorId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-medium focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
              >
                {doctors.filter(d => d.active).map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name} ({doc.qualification})
                  </option>
                ))}
                <option value="doc-self">Self / Walk-in Patient</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <Building2 className="w-3 h-3 text-slate-400" />
                  <span>{t('centre')}</span>
                </span>
                <span className="text-[10px] text-teal-700 font-medium">(Doctor Master)</span>
              </label>
              <select
                value={centre || (collectionCentres[0] || 'Main Lab Counter')}
                onChange={(e) => setCentre(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-medium focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
              >
                {collectionCentres.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Registration Date & Patient Type Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-teal-600" />
                  <span>{t('registrationDate') || 'Registration Date'}</span>
                  <span className="text-rose-500">*</span>
                </span>
                <button
                  type="button"
                  onClick={() => setRegistrationDate(new Date().toISOString().slice(0, 10))}
                  className="text-[10px] text-teal-700 hover:text-teal-900 font-medium underline cursor-pointer"
                  title="Reset date to today"
                >
                  Set to Today
                </button>
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={registrationDate}
                  onChange={(e) => setRegistrationDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-medium focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                {t('patientType')}
              </label>
              <select
                value={patientType || 'General'}
                onChange={(e) => setPatientType(e.target.value as PatientType)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
              >
                {patientTypes.map((pt) => (
                  <option key={pt} value={pt}>{pt}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Address */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-slate-400" />
              <span>{t('address')}</span>
            </label>
            <input
              type="text"
              placeholder="Address / Locality / Landmark / City"
              value={address || ''}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="bg-slate-50 px-5 py-3 border-t border-slate-200 flex flex-col-reverse sm:flex-row items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => setIsPatientRegOpen(false)}
            className="w-full sm:w-auto px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100 font-semibold transition-colors text-xs"
          >
            {t('cancel')}
          </button>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => handleSave(false)}
              className="flex-1 sm:flex-none px-3.5 py-2 border border-teal-600 text-teal-800 hover:bg-teal-50 rounded-lg font-semibold transition-colors text-xs"
            >
              {t('savePatientOnly')}
            </button>

            <button
              type="button"
              onClick={() => handleSave(true)}
              className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2 bg-[#00695C] hover:bg-[#004D40] text-white rounded-lg font-semibold shadow-xs transition-all active:scale-95 text-xs"
            >
              <span>{t('saveAndNext')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
