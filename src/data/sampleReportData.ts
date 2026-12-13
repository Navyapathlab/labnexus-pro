/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PathologyReport } from '../types';

export const SAMPLE_VERIFIED_REPORT: PathologyReport = {
  id: 'rep-sample-demo',
  reportNo: 'DEMO-001',
  patientId: 'pat-demo-1',
  patientTitle: 'Mr.',
  patientName: 'DEMO PATIENT',
  patientAge: 32,
  patientAgeUnit: 'Years',
  patientGender: 'Male',
  patientMobile: '+91 98000 00000',
  patientRegNo: 'DEMO-001',
  billNo: 'INV-DEMO-001',
  sampleDate: '15-10-2026, 09:30 AM',
  reportDate: '15-10-2026, 11:45 AM',
  refDoctorId: 'doc-1',
  refDoctorName: 'Dr. Amit Kumar (MD Medicine)',
  centre: 'Main Diagnostic Complex',
  status: 'Verified',
  technicianName: 'Lab Technologist',
  pathologistName: 'Dr. Pathologist',
  totalAmount: 350,
  discount: 0,
  paidAmount: 350,
  dueAmount: 0,
  paymentMode: 'UPI',
  active: true,
  clinicalNotes: 'Kindly correlate clinically with patient history. Repeat test advised in case of unexpected discrepancy.',
  tests: [
    {
      testId: 't-cbc-sample',
      type: 'PROFILE',
      category: 'Haematology',
      testName: 'Complete Blood Count (CBC)',
      price: 350,
      parameters: [
        { paramId: 'p-hb', paramName: 'Hemoglobin (Hb)', result: '14.20', unit: 'g/dL', maleRange: '13.00 - 17.00', femaleRange: '12.00 - 15.00', referenceRange: '13.00 - 17.00', resultType: 'Number', status: 'Normal' },
        { paramId: 'p-tlc', paramName: 'Total Leukocyte Count (TLC)', result: '7200', unit: '/cumm', maleRange: '4000 - 11000', femaleRange: '4000 - 11000', referenceRange: '4000 - 11000', resultType: 'Number', status: 'Normal' },
        { paramId: 'p-rbc', paramName: 'Red Blood Cell Count (RBC)', result: '4.85', unit: 'mil/cumm', maleRange: '4.50 - 5.50', femaleRange: '3.80 - 4.80', referenceRange: '4.50 - 5.50', resultType: 'Number', status: 'Normal' },
        { paramId: 'p-plt', paramName: 'Platelet Count', result: '1.25', unit: 'lakh/cumm', maleRange: '1.50 - 4.50', femaleRange: '1.50 - 4.50', referenceRange: '1.50 - 4.50', resultType: 'Number', status: 'Low' },
        { paramId: 'p-pcv', paramName: 'Packed Cell Volume (PCV)', result: '42.50', unit: '%', maleRange: '40.00 - 50.00', femaleRange: '36.00 - 46.00', referenceRange: '40.00 - 50.00', resultType: 'Number', status: 'Normal' },
        { paramId: 'p-mcv', paramName: 'Mean Corpuscular Volume (MCV)', result: '87.60', unit: 'fL', maleRange: '80.00 - 100.00', femaleRange: '80.00 - 100.00', referenceRange: '80.00 - 100.00', resultType: 'Number', status: 'Normal' },
        { paramId: 'p-mch', paramName: 'Mean Corpuscular Hemoglobin (MCH)', result: '29.30', unit: 'pg', maleRange: '27.00 - 32.00', femaleRange: '27.00 - 32.00', referenceRange: '27.00 - 32.00', resultType: 'Number', status: 'Normal' },
        { paramId: 'p-mchc', paramName: 'Mean Corpuscular Hb Conc (MCHC)', result: '33.40', unit: 'g/dL', maleRange: '32.00 - 36.00', femaleRange: '32.00 - 36.00', referenceRange: '32.00 - 36.00', resultType: 'Number', status: 'Normal' },
        { paramId: 'p-dlc-heading', paramName: 'Differential Leukocyte Count (DLC)', result: '', unit: '', maleRange: '', femaleRange: '', referenceRange: '', resultType: 'Heading', status: 'Normal' },
        { paramId: 'p-neut', paramName: 'Neutrophils', result: '64.00', unit: '%', maleRange: '40.00 - 75.00', femaleRange: '40.00 - 75.00', referenceRange: '40.00 - 75.00', resultType: 'Number', status: 'Normal' },
        { paramId: 'p-lymph', paramName: 'Lymphocytes', result: '28.00', unit: '%', maleRange: '20.00 - 45.00', femaleRange: '20.00 - 45.00', referenceRange: '20.00 - 45.00', resultType: 'Number', status: 'Normal' },
        { paramId: 'p-eos', paramName: 'Eosinophils', result: '04.00', unit: '%', maleRange: '01.00 - 06.00', femaleRange: '01.00 - 06.00', referenceRange: '01.00 - 06.00', resultType: 'Number', status: 'Normal' },
        { paramId: 'p-mono', paramName: 'Monocytes', result: '03.00', unit: '%', maleRange: '02.00 - 10.00', femaleRange: '02.00 - 10.00', referenceRange: '02.00 - 10.00', resultType: 'Number', status: 'Normal' },
        { paramId: 'p-baso', paramName: 'Basophils', result: '01.00', unit: '%', maleRange: '00.00 - 01.00', femaleRange: '00.00 - 01.00', referenceRange: '00.00 - 01.00', resultType: 'Number', status: 'Normal' },
      ],
      comments: 'Platelet count is moderately low. Suggested peripheral smear examination for confirmation.',
      showComments: true,
    }
  ],
  createdAt: '2026-09-13T09:30:00Z',
  updatedAt: '2026-09-13T11:45:00Z',
};

export const SAMPLE_MULTI_PAGE_REPORT: PathologyReport = {
  ...SAMPLE_VERIFIED_REPORT,
  id: 'rep-sample-multi',
  reportNo: 'PX-2026-00245',
  patientName: 'Sunita Verma',
  patientTitle: 'Mrs.',
  patientAge: 46,
  patientGender: 'Female',
  patientRegNo: 'PX-2026-00245',
  billNo: 'INV-2026-00245',
  tests: [
    ...SAMPLE_VERIFIED_REPORT.tests,
    {
      testId: 't-lipid-sample',
      type: 'PROFILE',
      category: 'Biochemistry',
      testName: 'Lipid Profile Screen',
      price: 650,
      parameters: [
        { paramId: 'p-chol', paramName: 'Total Cholesterol', result: '242.00', unit: 'mg/dL', maleRange: '< 200.00', femaleRange: '< 200.00', referenceRange: '< 200.00', resultType: 'Number', status: 'High' },
        { paramId: 'p-trig', paramName: 'Triglycerides', result: '195.00', unit: 'mg/dL', maleRange: '< 150.00', femaleRange: '< 150.00', referenceRange: '< 150.00', resultType: 'Number', status: 'High' },
        { paramId: 'p-hdl', paramName: 'HDL Cholesterol', result: '44.00', unit: 'mg/dL', maleRange: '> 40.00', femaleRange: '> 50.00', referenceRange: '> 50.00', resultType: 'Number', status: 'Normal' },
        { paramId: 'p-ldl', paramName: 'LDL Cholesterol', result: '159.00', unit: 'mg/dL', maleRange: '< 100.00', femaleRange: '< 100.00', referenceRange: '< 100.00', resultType: 'Number', status: 'High' },
        { paramId: 'p-vldl', paramName: 'VLDL Cholesterol', result: '39.00', unit: 'mg/dL', maleRange: '< 30.00', femaleRange: '< 30.00', referenceRange: '< 30.00', resultType: 'Number', status: 'High' },
      ],
      comments: 'Hyperlipidemia pattern noted. Advised dietary lifestyle modification and clinical correlation.',
      showComments: true,
    },
    {
      testId: 't-sugar-sample',
      type: 'TEST',
      category: 'Biochemistry',
      testName: 'Fasting Blood Glucose (FBS)',
      price: 100,
      parameters: [
        { paramId: 'p-fbs', paramName: 'Fasting Blood Sugar', result: '118.00', unit: 'mg/dL', maleRange: '70.00 - 100.00', femaleRange: '70.00 - 100.00', referenceRange: '70.00 - 100.00', resultType: 'Number', status: 'High' },
      ],
    }
  ],
};
