import { 
  LabTest, 
  Doctor, 
  Patient, 
  PathologyReport, 
  LabSettings, 
  PageSetupConfig, 
  PatientFieldVisibility, 
  ColumnConfig, 
  WatermarkConfig, 
  SignatureConfig, 
  ReportTemplate,
  LabUser 
} from '../types';
import { AZ_TEST_CATALOG } from './azTestCatalog';
import {
  DEFAULT_AUTO_CLOUD_SYNC,
  DEFAULT_CLOUD_SERVER_URL,
} from '../config/runtimeConfig';

export const STANDARD_CLINICAL_TESTS: LabTest[] = AZ_TEST_CATALOG;
export const INITIAL_TESTS: LabTest[] = AZ_TEST_CATALOG;
const _DEPRECATED_TESTS: any = [];
/*
    type: 'PROFILE',
    category: 'Hematology',
    testName: 'Complete Blood Count (CBC)',
    price: 350,
    active: true,
    parameters: [
      { id: 'p-hb', testId: 't-cbc', parameterName: 'Hemoglobin (Hb)', unit: 'g/dL', maleRange: '13.0 - 17.0', femaleRange: '12.0 - 15.0', resultType: 'Number', parameterOrder: 1, active: true },
      { id: 'p-tlc', testId: 't-cbc', parameterName: 'Total Leukocyte Count (TLC)', unit: '/cumm', maleRange: '4000 - 11000', femaleRange: '4000 - 11000', resultType: 'Number', parameterOrder: 2, active: true },
      { id: 'p-rbc', testId: 't-cbc', parameterName: 'Red Blood Cell Count (RBC)', unit: 'mil/cumm', maleRange: '4.5 - 5.5', femaleRange: '3.8 - 4.8', resultType: 'Number', parameterOrder: 3, active: true },
      { id: 'p-plt', testId: 't-cbc', parameterName: 'Platelet Count', unit: 'lakh/cumm', maleRange: '1.5 - 4.5', femaleRange: '1.5 - 4.5', resultType: 'Number', parameterOrder: 4, active: true },
      { id: 'p-pcv', testId: 't-cbc', parameterName: 'Packed Cell Volume (PCV / Hematocrit)', unit: '%', maleRange: '40 - 50', femaleRange: '36 - 46', resultType: 'Number', parameterOrder: 5, active: true },
      { id: 'p-mcv', testId: 't-cbc', parameterName: 'Mean Corpuscular Volume (MCV)', unit: 'fL', maleRange: '80 - 100', femaleRange: '80 - 100', resultType: 'Number', parameterOrder: 6, active: true },
      { id: 'p-mch', testId: 't-cbc', parameterName: 'Mean Corpuscular Hemoglobin (MCH)', unit: 'pg', maleRange: '27 - 32', femaleRange: '27 - 32', resultType: 'Number', parameterOrder: 7, active: true },
      { id: 'p-mchc', testId: 't-cbc', parameterName: 'Mean Corpuscular Hb Conc (MCHC)', unit: 'g/dL', maleRange: '32 - 36', femaleRange: '32 - 36', resultType: 'Number', parameterOrder: 8, active: true },
      { id: 'p-dlc-heading', testId: 't-cbc', parameterName: 'Differential Leukocyte Count (DLC)', unit: '', maleRange: '', femaleRange: '', resultType: 'Heading', parameterOrder: 9, active: true },
      { id: 'p-neut', testId: 't-cbc', parameterName: 'Neutrophils', unit: '%', maleRange: '40 - 75', femaleRange: '40 - 75', resultType: 'Number', parameterOrder: 10, active: true },
      { id: 'p-lymph', testId: 't-cbc', parameterName: 'Lymphocytes', unit: '%', maleRange: '20 - 45', femaleRange: '20 - 45', resultType: 'Number', parameterOrder: 11, active: true },
      { id: 'p-eos', testId: 't-cbc', parameterName: 'Eosinophils', unit: '%', maleRange: '1 - 6', femaleRange: '1 - 6', resultType: 'Number', parameterOrder: 12, active: true },
      { id: 'p-mono', testId: 't-cbc', parameterName: 'Monocytes', unit: '%', maleRange: '2 - 10', femaleRange: '2 - 10', resultType: 'Number', parameterOrder: 13, active: true },
      { id: 'p-baso', testId: 't-cbc', parameterName: 'Basophils', unit: '%', maleRange: '0 - 1', femaleRange: '0 - 1', resultType: 'Number', parameterOrder: 14, active: true },
    ]
  },
  {
    id: 't-kft',
    type: 'PROFILE',
    category: 'Biochemistry',
    testName: 'Kidney Function Test (KFT / RFT)',
    price: 450,
    active: true,
    parameters: [
      { id: 'p-urea', testId: 't-kft', parameterName: 'Blood Urea', unit: 'mg/dL', maleRange: '15 - 45', femaleRange: '15 - 45', resultType: 'Number', parameterOrder: 1, active: true },
      { id: 'p-creat', testId: 't-kft', parameterName: 'Serum Creatinine', unit: 'mg/dL', maleRange: '0.7 - 1.3', femaleRange: '0.6 - 1.1', resultType: 'Number', parameterOrder: 2, active: true },
      { id: 'p-uric', testId: 't-kft', parameterName: 'Serum Uric Acid', unit: 'mg/dL', maleRange: '3.5 - 7.2', femaleRange: '2.6 - 6.0', resultType: 'Number', parameterOrder: 3, active: true },
      { id: 'p-bun', testId: 't-kft', parameterName: 'Blood Urea Nitrogen (BUN)', unit: 'mg/dL', maleRange: '8 - 23', femaleRange: '8 - 23', resultType: 'Number', parameterOrder: 4, active: true },
      { id: 'p-uc-ratio', testId: 't-kft', parameterName: 'Urea / Creatinine Ratio', unit: '', maleRange: '10 - 20', femaleRange: '10 - 20', resultType: 'Number', parameterOrder: 5, active: true },
    ]
  },
  {
    id: 't-lft',
    type: 'PROFILE',
    category: 'Biochemistry',
    testName: 'Liver Function Test (LFT)',
    price: 550,
    active: true,
    parameters: [
      { id: 'p-bil-tot', testId: 't-lft', parameterName: 'Bilirubin Total', unit: 'mg/dL', maleRange: '0.2 - 1.2', femaleRange: '0.2 - 1.2', resultType: 'Number', parameterOrder: 1, active: true },
      { id: 'p-bil-dir', testId: 't-lft', parameterName: 'Bilirubin Direct', unit: 'mg/dL', maleRange: '0.0 - 0.3', femaleRange: '0.0 - 0.3', resultType: 'Number', parameterOrder: 2, active: true },
      { id: 'p-bil-ind', testId: 't-lft', parameterName: 'Bilirubin Indirect', unit: 'mg/dL', maleRange: '0.1 - 0.8', femaleRange: '0.1 - 0.8', resultType: 'Number', parameterOrder: 3, active: true },
      { id: 'p-sgot', testId: 't-lft', parameterName: 'SGOT / AST', unit: 'U/L', maleRange: '10 - 40', femaleRange: '10 - 35', resultType: 'Number', parameterOrder: 4, active: true },
      { id: 'p-sgpt', testId: 't-lft', parameterName: 'SGPT / ALT', unit: 'U/L', maleRange: '10 - 45', femaleRange: '10 - 35', resultType: 'Number', parameterOrder: 5, active: true },
      { id: 'p-alp', testId: 't-lft', parameterName: 'Alkaline Phosphatase (ALP)', unit: 'U/L', maleRange: '30 - 120', femaleRange: '30 - 120', resultType: 'Number', parameterOrder: 6, active: true },
      { id: 'p-prot', testId: 't-lft', parameterName: 'Total Protein', unit: 'g/dL', maleRange: '6.0 - 8.3', femaleRange: '6.0 - 8.3', resultType: 'Number', parameterOrder: 7, active: true },
      { id: 'p-alb', testId: 't-lft', parameterName: 'Serum Albumin', unit: 'g/dL', maleRange: '3.5 - 5.0', femaleRange: '3.5 - 5.0', resultType: 'Number', parameterOrder: 8, active: true },
      { id: 'p-glob', testId: 't-lft', parameterName: 'Serum Globulin', unit: 'g/dL', maleRange: '2.0 - 3.5', femaleRange: '2.0 - 3.5', resultType: 'Number', parameterOrder: 9, active: true },
      { id: 'p-ag', testId: 't-lft', parameterName: 'Albumin / Globulin (A/G) Ratio', unit: '', maleRange: '1.2 - 2.2', femaleRange: '1.2 - 2.2', resultType: 'Number', parameterOrder: 10, active: true },
    ]
  },
  {
    id: 't-lipid',
    type: 'PROFILE',
    category: 'Biochemistry',
    testName: 'Lipid Profile',
    price: 500,
    active: true,
    parameters: [
      { id: 'p-chol', testId: 't-lipid', parameterName: 'Total Cholesterol', unit: 'mg/dL', maleRange: '< 200', femaleRange: '< 200', resultType: 'Number', parameterOrder: 1, active: true },
      { id: 'p-trig', testId: 't-lipid', parameterName: 'Serum Triglycerides', unit: 'mg/dL', maleRange: '< 150', femaleRange: '< 150', resultType: 'Number', parameterOrder: 2, active: true },
      { id: 'p-hdl', testId: 't-lipid', parameterName: 'HDL Cholesterol (Good)', unit: 'mg/dL', maleRange: '> 40', femaleRange: '> 50', resultType: 'Number', parameterOrder: 3, active: true },
      { id: 'p-ldl', testId: 't-lipid', parameterName: 'LDL Cholesterol (Bad)', unit: 'mg/dL', maleRange: '< 100', femaleRange: '< 100', resultType: 'Number', parameterOrder: 4, active: true },
      { id: 'p-vldl', testId: 't-lipid', parameterName: 'VLDL Cholesterol', unit: 'mg/dL', maleRange: '5 - 30', femaleRange: '5 - 30', resultType: 'Number', parameterOrder: 5, active: true },
      { id: 'p-tc-hdl', testId: 't-lipid', parameterName: 'Total Cholesterol / HDL Ratio', unit: '', maleRange: '< 4.5', femaleRange: '< 4.0', resultType: 'Number', parameterOrder: 6, active: true },
      { id: 'p-ldl-hdl', testId: 't-lipid', parameterName: 'LDL / HDL Ratio', unit: '', maleRange: '< 3.0', femaleRange: '< 3.0', resultType: 'Number', parameterOrder: 7, active: true },
    ]
  },
  {
    id: 't-thyroid',
    type: 'PROFILE',
    category: 'Hormones',
    testName: 'Thyroid Profile (T3, T4, TSH)',
    price: 450,
    active: true,
    parameters: [
      { id: 'p-t3', testId: 't-thyroid', parameterName: 'Triiodothyronine (Total T3)', unit: 'ng/dL', maleRange: '80 - 200', femaleRange: '80 - 200', resultType: 'Number', parameterOrder: 1, active: true },
      { id: 'p-t4', testId: 't-thyroid', parameterName: 'Thyroxine (Total T4)', unit: 'μg/dL', maleRange: '5.1 - 14.1', femaleRange: '5.1 - 14.1', resultType: 'Number', parameterOrder: 2, active: true },
      { id: 'p-tsh', testId: 't-thyroid', parameterName: 'Thyroid Stimulating Hormone (TSH)', unit: 'μIU/mL', maleRange: '0.35 - 4.94', femaleRange: '0.35 - 4.94', resultType: 'Number', parameterOrder: 3, active: true },
    ]
  },
  {
    id: 't-sugar-f',
    type: 'TEST',
    category: 'Biochemistry',
    testName: 'Blood Glucose (Fasting)',
    price: 80,
    active: true,
    parameters: [
      { id: 'p-glu-f', testId: 't-sugar-f', parameterName: 'Blood Glucose (Fasting)', unit: 'mg/dL', maleRange: '70 - 99', femaleRange: '70 - 99', resultType: 'Number', parameterOrder: 1, active: true },
    ]
  },
  {
    id: 't-sugar-pp',
    type: 'TEST',
    category: 'Biochemistry',
    testName: 'Blood Glucose (Post Prandial - PP)',
    price: 80,
    active: true,
    parameters: [
      { id: 'p-glu-pp', testId: 't-sugar-pp', parameterName: 'Blood Glucose (PP)', unit: 'mg/dL', maleRange: '70 - 140', femaleRange: '70 - 140', resultType: 'Number', parameterOrder: 1, active: true },
    ]
  },
  {
    id: 't-hba1c',
    type: 'TEST',
    category: 'Biochemistry',
    testName: 'HbA1c (Glycated Hemoglobin)',
    price: 450,
    active: true,
    parameters: [
      { id: 'p-hba1c', testId: 't-hba1c', parameterName: 'HbA1c (Glycated Hb)', unit: '%', maleRange: '4.0 - 5.6', femaleRange: '4.0 - 5.6', resultType: 'Number', parameterOrder: 1, active: true },
    ]
  },
  {
    id: 't-bgroup',
    type: 'TEST',
    category: 'Hematology',
    testName: 'Blood Group & Rh Factor',
    price: 100,
    active: true,
    parameters: [
      { 
        id: 'p-bg', 
        testId: 't-bgroup', 
        parameterName: 'ABO & Rh Blood Group', 
        unit: '', 
        maleRange: 'A+ / B+ / O+ / AB+', 
        femaleRange: 'A+ / B+ / O+ / AB+', 
        resultType: 'Dropdown', 
        resultOptions: ['A Positive (A+)', 'A Negative (A-)', 'B Positive (B+)', 'B Negative (B-)', 'O Positive (O+)', 'O Negative (O-)', 'AB Positive (AB+)', 'AB Negative (AB-)'],
        parameterOrder: 1, 
        active: true 
      }
    ]
  },
  {
    id: 't-widal',
    type: 'TEST',
    category: 'Serology',
    testName: 'Widal Test (Typhoid Slide)',
    price: 200,
    active: true,
    parameters: [
      { id: 'p-w-to', testId: 't-widal', parameterName: 'S. Typhi "O" Titre', unit: 'Titre', maleRange: '< 1:80', femaleRange: '< 1:80', resultType: 'Dropdown', resultOptions: ['Negative (< 1:80)', 'Positive 1:80', 'Positive 1:160', 'Positive 1:320'], parameterOrder: 1, active: true },
      { id: 'p-w-th', testId: 't-widal', parameterName: 'S. Typhi "H" Titre', unit: 'Titre', maleRange: '< 1:80', femaleRange: '< 1:80', resultType: 'Dropdown', resultOptions: ['Negative (< 1:80)', 'Positive 1:80', 'Positive 1:160', 'Positive 1:320'], parameterOrder: 2, active: true },
    ]
  },
  {
    id: 't-dengue',
    type: 'TEST',
    category: 'Serology',
    testName: 'Dengue NS1 Antigen Rapid',
    price: 600,
    active: true,
    parameters: [
      { id: 'p-dns1', testId: 't-dengue', parameterName: 'Dengue NS1 Antigen', unit: '', maleRange: 'Negative', femaleRange: 'Negative', resultType: 'Positive/Negative', resultOptions: ['Negative', 'Positive'], parameterOrder: 1, active: true },
    ]
  },
  {
    id: 't-urine',
    type: 'PROFILE',
    category: 'Clinical Pathology',
    testName: 'Urine Routine & Microscopic',
    price: 150,
    active: true,
    parameters: [
      { id: 'p-u-color', testId: 't-urine', parameterName: 'Color', unit: '', maleRange: 'Pale Yellow', femaleRange: 'Pale Yellow', resultType: 'Text', parameterOrder: 1, active: true },
      { id: 'p-u-trans', testId: 't-urine', parameterName: 'Appearance / Transparency', unit: '', maleRange: 'Clear', femaleRange: 'Clear', resultType: 'Text', parameterOrder: 2, active: true },
      { id: 'p-u-ph', testId: 't-urine', parameterName: 'pH Reaction', unit: '', maleRange: '5.0 - 8.0', femaleRange: '5.0 - 8.0', resultType: 'Number', parameterOrder: 3, active: true },
      { id: 'p-u-spgr', testId: 't-urine', parameterName: 'Specific Gravity', unit: '', maleRange: '1.010 - 1.025', femaleRange: '1.010 - 1.025', resultType: 'Number', parameterOrder: 4, active: true },
      { id: 'p-u-alb', testId: 't-urine', parameterName: 'Protein (Albumin)', unit: '', maleRange: 'Nil', femaleRange: 'Nil', resultType: 'Dropdown', resultOptions: ['Nil', 'Trace', '1+ (30 mg/dL)', '2+ (100 mg/dL)', '3+ (300 mg/dL)'], parameterOrder: 5, active: true },
      { id: 'p-u-sug', testId: 't-urine', parameterName: 'Glucose (Sugar)', unit: '', maleRange: 'Nil', femaleRange: 'Nil', resultType: 'Dropdown', resultOptions: ['Nil', 'Trace', '1+ (0.5%)', '2+ (1.0%)', '3+ (2.0%)'], parameterOrder: 6, active: true },
      { id: 'p-u-pus', testId: 't-urine', parameterName: 'Pus Cells', unit: '/hpf', maleRange: '1 - 4', femaleRange: '1 - 4', resultType: 'Number', parameterOrder: 7, active: true },
      { id: 'p-u-rbc', testId: 't-urine', parameterName: 'Red Blood Cells (RBC)', unit: '/hpf', maleRange: '0 - 2', femaleRange: '0 - 2', resultType: 'Number', parameterOrder: 8, active: true },
    ]
  }
];
*/

export const INITIAL_DOCTORS: Doctor[] = [];

export const DEFAULT_PAGE_SETUP: PageSetupConfig = {
  paperSize: 'A4',
  orientation: 'Portrait',
  marginTop: 30,
  marginBottom: 30,
  marginLeft: 10,
  marginRight: 10,
  borderType: 'HeaderFooter',
  borderThickness: 1,
  borderStyle: 'Solid',
  headerHeight: 32,
  footerHeight: 20,
  showHeader: false,
  showFooter: true,
  headerBottomLine: false,
  headerBottomThickness: 1,
  showPageNumber: true,
  pageNumberFormat: 'Page 1 of 2',
  pageNumberPosition: 'FooterRight',
  autoPageBreak: true,
  fontFamily: 'times',
  fontSizeScale: 'standard',
  rowSpacing: 'compact',
  headerFontSize: 22,
  patientInfoFontSize: 11,
  tableHeaderFontSize: 11,
  tableBodyFontSize: 11,
  resultFontSize: 12,
  footerFontSize: 10,
  previewColorMode: 'non-colour',
  hideFlagTitle: true,
  showResultArrow: true,
  showSignatures: false,
  showTableRowLines: false,
  patientBoxHeight: 30,
  patientBoxWidth: 100,
  showQrCode: true,
  qrCodeSizeMm: 20,
  headerToInfoGap: 12,
  infoToTestGap: 14,
  testSectionGap: 16,
  testHeadingBg: false,
  testHeadingUppercase: true,
  testHeadingBold: true,
};

export const DEFAULT_PATIENT_FIELDS: PatientFieldVisibility = {
  regNo: true,
  name: true,
  age: true,
  gender: true,
  mobile: true,
  address: false,
  doctor: true,
  centre: true,
  sampleDate: true,
  collectionTime: true,
  reportDate: true,
  reportTime: true,
  patientId: false,
  barcode: true,
};

export const DEFAULT_COLUMNS: ColumnConfig = {
  parameter: { show: true, width: 38, align: 'left' },
  result: { show: true, width: 22, align: 'left' },
  unit: { show: true, width: 14, align: 'left' },
  referenceRange: { show: true, width: 26, align: 'left' },
  flag: { show: false, width: 0, align: 'center' },
};

export const DEFAULT_WATERMARK: WatermarkConfig = {
  enabled: false,
  type: 'Text',
  text: 'APEX CLINICAL LAB',
  opacity: 0.08,
  rotation: -30,
};

export const DEFAULT_SIGNATURES: SignatureConfig[] = [];

export const INITIAL_TEMPLATES: ReportTemplate[] = [
  {
    id: 'tmpl-default',
    name: 'Default Clinical A4 Template',
    isDefault: true,
    type: 'General',
    description: 'Standard A4 portrait layout with clinical lab header, double-column patient table, and dual signatures.',
    pageSetup: { ...DEFAULT_PAGE_SETUP },
    patientFields: { ...DEFAULT_PATIENT_FIELDS },
    columns: { ...DEFAULT_COLUMNS },
    watermark: { ...DEFAULT_WATERMARK },
  },
  {
    id: 'tmpl-letterhead',
    name: 'Pre-Printed Letterhead Stationary',
    isDefault: false,
    type: 'Custom',
    description: 'Suppresses header and footer graphics so the report can be printed onto physical pre-printed lab letterhead.',
    pageSetup: {
      ...DEFAULT_PAGE_SETUP,
      showHeader: false,
      headerHeight: 45, // extra margin for letterhead top logo
      borderType: 'None',
    },
    patientFields: { ...DEFAULT_PATIENT_FIELDS },
    columns: { ...DEFAULT_COLUMNS },
    watermark: { ...DEFAULT_WATERMARK, enabled: false },
  },
  {
    id: 'tmpl-compact',
    name: 'Compact High-Density Camp Layout',
    isDefault: false,
    type: 'General',
    description: 'Tight row spacing and compact typography designed to fit maximum test profiles on a single sheet.',
    pageSetup: {
      ...DEFAULT_PAGE_SETUP,
      marginTop: 10,
      marginBottom: 10,
      marginLeft: 10,
      marginRight: 10,
      fontSizeScale: 'compact',
      rowSpacing: 'compact',
      headerToInfoGap: 8,
      infoToTestGap: 8,
      testSectionGap: 10,
    },
    patientFields: { ...DEFAULT_PATIENT_FIELDS, address: false, collectionTime: false, reportTime: false },
    columns: { ...DEFAULT_COLUMNS },
    watermark: { ...DEFAULT_WATERMARK },
  }
];

export const DEFAULT_SETTINGS: LabSettings = {
  labName: 'Diagnostic & Clinical Pathology Laboratory',
  tagline: 'Quality Diagnostic & Pathology Testing Services',
  address: '',
  phone: '',
  email: '',
  website: '',
  regDetails: '',
  nablText: '',
  headerAlignment: 'left',
  showHeaderLogo: false,
  logoPosition: 'Left',
  logoWidth: 48,
  logoHeight: 48,
  technicianName: '',
  technicianTitle: 'Lab Technologist',
  pathologistName: '',
  pathologistTitle: 'Consultant Pathologist',
  doctorName: '',
  doctorTitle: 'Medical Consultant',
  signatures: DEFAULT_SIGNATURES,
  showReferenceRange: true,
  genderWiseRange: true,
  showUnit: true,
  showHighLowArrow: true,
  showAbnormalBold: true,
  showAbnormalFlag: true,
  highLowStyle: 'ArrowOnly',
  abnormalUnderline: false,
  previewColorMode: 'non-colour',
  hideFlagTitle: true,
  showResultArrow: true,
  pageSetup: DEFAULT_PAGE_SETUP,
  patientFields: DEFAULT_PATIENT_FIELDS,
  columns: DEFAULT_COLUMNS,
  watermark: DEFAULT_WATERMARK,
  templates: INITIAL_TEMPLATES,
  activeTemplateId: 'tmpl-default',
  regPrefix: 'PX-',
  reportPrefix: 'REP-',
  billPrefix: 'INV-',
  currencySymbol: '₹',
  footerNote: 'Kindly correlate clinically with patient history. Repeat test advised in case of unexpected discrepancy.',
  footerDisclaimer: 'This is a computer-generated laboratory report authenticated by registered pathologists.',
  theme: 'emerald-teal',
  cloudServerUrl: DEFAULT_CLOUD_SERVER_URL,
  autoCloudSync: DEFAULT_AUTO_CLOUD_SYNC,
};

export const INITIAL_PATIENTS: Patient[] = [];

export const INITIAL_REPORTS: PathologyReport[] = [];

// No hardcoded client-side default credentials; authenticated users load strictly from backend session.
export const INITIAL_USERS: LabUser[] = [];


