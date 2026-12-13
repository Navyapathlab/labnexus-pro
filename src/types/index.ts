export type Gender = 'Male' | 'Female' | 'Other';

export type AgeUnit = 'Years' | 'Months' | 'Days';

export type PatientTitle = 'Mr.' | 'Mrs.' | 'Miss' | 'Master' | 'Baby' | 'Smt.' | 'Shri' | 'Baby of';

export type PatientType = 'General' | 'Corporate' | 'Insurance' | 'Camp' | 'Other';

export type ResultType = 'Number' | 'Text' | 'Dropdown' | 'Positive/Negative' | 'Heading';

export type CalculationType = 'NONE' | 'BALANCE' | 'FORMULA' | 'RATIO';

export type TestItemType = 'TEST' | 'PROFILE';

export type ReportStatus = 'Draft' | 'Pending' | 'Completed' | 'Printed' | 'Verified';

export type UserRole = 'Administrator' | 'Technician' | 'Receptionist' | 'Doctor/Reviewer';

export type PaymentMode = 'Cash' | 'UPI' | 'Card' | 'Other';

export type PaperSize = 'A4' | 'A5' | 'Letter' | 'Legal' | 'Custom';

export type PageOrientation = 'Portrait' | 'Landscape';

export type PageBorderType = 'None' | 'Full' | 'HeaderFooter' | 'Custom';

export type BorderStyle = 'Solid' | 'Dashed' | 'Dotted';

export type HighLowStyle = 'ArrowWithText' | 'TextOnly' | 'ArrowOnly' | 'Asterisk';

export type PageNumberFormat = 'Page 1' | 'Page 1 of 2' | '1 / 2';

export type PageNumberPosition = 'HeaderLeft' | 'HeaderCenter' | 'HeaderRight' | 'FooterLeft' | 'FooterCenter' | 'FooterRight' | 'None';

export type WatermarkType = 'Logo' | 'Text' | 'None';

export type LogoPosition = 'Left' | 'Center' | 'Right';

export interface Doctor {
  id: string;
  userId?: string;
  name: string;
  qualification: string;
  specialization: string;
  mobile: string;
  address?: string;
  regNo?: string;
  centre: string;
  active: boolean;
}

export interface Patient {
  id: string;
  userId?: string;
  regNo: string;
  title: PatientTitle;
  name: string;
  age: number;
  ageUnit: AgeUnit;
  gender: Gender;
  mobile: string;
  email?: string;
  address?: string;
  patientType: PatientType;
  refDoctorId: string;
  refDoctorName: string;
  centre: string;
  registrationDate?: string;
  createdAt: string;
  active: boolean;
  sessionId?: string;
  financialYear?: string;
}

export interface TestParameter {
  id: string;
  testId: string;
  parameterName: string;
  unit: string;
  maleRange: string;
  femaleRange: string;
  resultType: ResultType;
  resultOptions?: string[];
  parameterOrder: number;
  active: boolean;
  parameterType?: 'FILLABLE' | 'AUTO_CALCULATED' | 'HEADING';
  calculationType?: CalculationType;
  calculationFormula?: string;
  calculationTarget?: string;
  calculationSources?: string[];
  validationRule?: string;
  allowManualOverride?: boolean;
}

export interface LabTest {
  id: string;
  userId?: string;
  type: TestItemType;
  category: string;
  subCategory?: string;
  testName: string;
  price: number;
  parameters: TestParameter[];
  active: boolean;
  comments?: string;
}

export interface ReportParameterResult {
  paramId: string;
  paramName: string;
  unit: string;
  result: string;
  maleRange: string;
  femaleRange: string;
  referenceRange: string;
  resultType: ResultType;
  resultOptions?: string[];
  status: 'Normal' | 'High' | 'Low' | 'Abnormal' | 'Neutral';
  flag?: string;
  notes?: string;
  parameterType?: 'FILLABLE' | 'AUTO_CALCULATED' | 'HEADING';
  calculationFormula?: string;
  calculationMode?: 'AUTO' | 'MANUAL';
  calculationType?: CalculationType;
  isCalculated?: boolean;
  isOverridden?: boolean;
}

export interface ReportTestGroup {
  testId: string;
  testName: string;
  category: string;
  type: TestItemType;
  price: number;
  parameters: ReportParameterResult[];
  comments?: string;
  showComments?: boolean;
}

export interface PathologyReport {
  id: string;
  userId?: string;
  reportNo: string;
  patientId: string;
  patientRegNo: string;
  patientTitle: PatientTitle;
  patientName: string;
  patientAge: number;
  patientAgeUnit: AgeUnit;
  patientGender: Gender;
  patientMobile: string;
  refDoctorId: string;
  refDoctorName: string;
  centre: string;
  sampleDate: string;
  reportDate: string;
  status: ReportStatus;
  tests: ReportTestGroup[];
  clinicalNotes?: string;
  technicianName: string;
  pathologistName: string;
  verifiedBy?: string;
  verifiedAt?: string;
  // Billing fields
  totalAmount: number;
  discount: number;
  paidAmount: number;
  dueAmount: number;
  paymentMode: PaymentMode;
  billNo: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PatientFieldVisibility {
  regNo: boolean;
  name: boolean;
  age: boolean;
  gender: boolean;
  mobile: boolean;
  address: boolean;
  doctor: boolean;
  centre: boolean;
  sampleDate: boolean;
  collectionTime: boolean;
  reportDate: boolean;
  reportTime: boolean;
  patientId: boolean;
  barcode: boolean;
}

export interface ColumnConfig {
  parameter: { show: boolean; width: number; align: 'left' | 'center' };
  result: { show: boolean; width: number; align: 'left' | 'center' | 'right' };
  unit: { show: boolean; width: number; align: 'left' | 'center' };
  referenceRange: { show: boolean; width: number; align: 'left' | 'center' };
  flag: { show: boolean; width: number; align: 'left' | 'center' | 'right' };
}

export interface SignatureConfig {
  id: string;
  position: 'Left' | 'Center' | 'Right';
  name: string;
  qualification: string;
  designation: string;
  show: boolean;
  signatureStyle: 'Script' | 'Serif' | 'Standard';
}

export interface WatermarkConfig {
  enabled: boolean;
  type: WatermarkType;
  text: string;
  opacity: number; // e.g. 0.08
  rotation: number; // e.g. -35
}

export type ReportFontFamily = 'times' | 'arial' | 'sans' | 'serif' | 'mono' | 'calibri' | 'georgia';
export type ReportColorMode = 'non-colour' | 'colour';

export interface PageSetupConfig {
  paperSize: PaperSize;
  orientation: PageOrientation;
  marginTop: number; // mm
  marginBottom: number; // mm
  marginLeft: number; // mm
  marginRight: number; // mm
  borderType: PageBorderType;
  borderThickness: number; // px
  borderStyle: BorderStyle;
  headerHeight: number; // mm
  footerHeight: number; // mm
  showHeader: boolean;
  showFooter: boolean;
  headerBottomLine: boolean;
  headerBottomThickness: number;
  showPageNumber: boolean;
  pageNumberFormat: PageNumberFormat;
  pageNumberPosition: PageNumberPosition;
  autoPageBreak: boolean;
  fontFamily: ReportFontFamily | string;
  fontSizeScale: 'compact' | 'standard' | 'large';
  rowSpacing: 'compact' | 'comfortable' | 'spacious';
  // Granular Preview Font Settings
  headerFontSize?: number; // e.g. 22
  patientInfoFontSize?: number; // e.g. 11
  tableHeaderFontSize?: number; // e.g. 11
  tableBodyFontSize?: number; // e.g. 11
  resultFontSize?: number; // e.g. 12
  footerFontSize?: number; // e.g. 10
  fontWeight?: 'normal' | 'medium' | 'semibold' | 'bold';
  previewColorMode?: ReportColorMode; // 'non-colour' by default
  hideFlagTitle?: boolean; // remove flag column title
  showResultArrow?: boolean; // show arrow symbol right on result entry
  showSignatures?: boolean; // show or hide doctor signatures at bottom (default false)
  showTableRowLines?: boolean; // show or hide dividing lines between test rows (default false)
  patientBoxHeight?: number; // default 30mm
  patientBoxWidth?: number;  // % (width adjustable, default 100%)
  useLetterhead?: boolean;   // default false
  showQrCode?: boolean;      // enable/disable QR code on report
  qrCodeSizeMm?: number;     // QR code size in mm (default 20)
  headerToInfoGap: number; // mm
  infoToTestGap: number; // mm
  testSectionGap: number; // mm
  testHeadingBg: boolean;
  testHeadingUppercase: boolean;
  testHeadingBold: boolean;
}

export interface ReportTemplate {
  id: string;
  name: string;
  isDefault: boolean;
  type: 'General' | 'TestWise' | 'ProfileWise' | 'Custom';
  description: string;
  pageSetup: PageSetupConfig;
  patientFields: PatientFieldVisibility;
  columns: ColumnConfig;
  watermark: WatermarkConfig;
}

export interface LabSettings {
  labName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  website?: string;
  regDetails: string;
  nablText: string;
  headerAlignment: 'left' | 'center' | 'right';
  showHeaderLogo: boolean;
  logoPosition: LogoPosition;
  logoWidth: number;
  logoHeight: number;
  // Signatures
  signatures: SignatureConfig[];
  // Legacy compatibility fields
  technicianName: string;
  technicianTitle: string;
  pathologistName: string;
  pathologistTitle: string;
  doctorName: string;
  doctorTitle: string;
  // Abnormal / Range Rules
  showReferenceRange: boolean;
  genderWiseRange: boolean;
  showUnit: boolean;
  showHighLowArrow: boolean;
  showAbnormalBold: boolean;
  showAbnormalFlag: boolean;
  highLowStyle: HighLowStyle;
  abnormalUnderline: boolean;
  previewColorMode?: ReportColorMode; // 'non-colour' by default
  hideFlagTitle?: boolean; // remove flag column title
  showResultArrow?: boolean; // show arrow symbol right on result entry
  // Page Setup & Patient Fields & Columns
  pageSetup: PageSetupConfig;
  patientFields: PatientFieldVisibility;
  columns: ColumnConfig;
  watermark: WatermarkConfig;
  // Templates
  templates: ReportTemplate[];
  activeTemplateId: string;
  // Numbering
  regPrefix: string;
  reportPrefix: string;
  billPrefix: string;
  currencySymbol: string;
  footerNote: string;
  footerDisclaimer: string;
  // Theme & Appearance
  theme?: import('./theme').AppThemeId;
  defaultLandingPage?: string;
  useLetterhead?: boolean;
  letterheadUrl?: string;
  // Detailed ERP Report & Page Setup configurations
  detailedReportSettings?: DetailedReportSettings;
  detailedPageSetup?: DetailedPageSetupSettings;
  // Desktop & Hybrid Cloud Sync settings
  cloudServerUrl?: string;
  autoCloudSync?: boolean;
}

export interface ReportHeaderDetailsConfig {
  printLabHeader: boolean; // Master optional toggle: tick to print lab header details, untick if using uploaded letterhead
  showLabName: boolean;
  showTagline?: boolean;
  showAddress: boolean;
  showPhone: boolean;
  showEmail: boolean;
  showWebsite: boolean;
  showRegNumber: boolean;
  showAccreditation: boolean;
  showHeaderLine: boolean;
  headerLineStyle: 'Solid' | 'Double' | 'Dotted' | 'Dashed' | 'Groove' | 'Ridge';
  headerLineThickness: number;
  headerLineColor?: string;
  headerLineGapAbove?: number;
  headerLineGapBelow?: number;
  logoUrl?: string;
  logoPosition: 'Left' | 'Center' | 'Right';
  logoWidth: number;
  logoHeight: number;
  // Letterhead / Letterpad header & footer settings
  useLetterhead?: boolean;
  letterheadUrl?: string;
  letterheadFileName?: string;
  letterheadFileType?: 'image' | 'pdf';
  letterheadHeight?: number; // Height in mm (default 35mm)
  letterheadFooterUrl?: string;
  letterheadFooterHeight?: number; // Height in mm (default 20mm)
  useFooterLetterhead?: boolean;
  letterheadMode?: 'preprinted' | 'digital' | 'none';
  letterheadPosition?: 'full' | 'top';
  letterheadOpacity?: number;
  repeatLetterheadOnContinuation?: boolean;
}

export interface PatientFieldItem {
  id: string;
  label: string;
  show: boolean;
  order: number;
}

export interface TestColumnItem {
  id: string;
  label: string;
  show: boolean;
  width: number;
  align: 'left' | 'center' | 'right';
  order: number;
}

export interface ReferenceRangeSettings {
  showReferenceRange: boolean;
  useGenderSpecificRange: boolean;
  useAgeSpecificRange: boolean;
  showUnit: boolean;
  showMethod: boolean;
  rangeDisplayType: 'Male Range' | 'Female Range' | 'Age-wise Range' | 'Custom Range';
  rangeFontSize: number;
  rangeAlignment: 'left' | 'center' | 'right';
}

export interface AbnormalCriticalSettings {
  highResultFlag: 'Arrow' | 'H' | 'HIGH' | 'No Flag';
  lowResultFlag: 'Arrow' | 'L' | 'LOW' | 'No Flag';
  enableCriticalDetection: boolean;
  criticalDisplay: 'CRITICAL' | 'Warning Symbol' | 'Highlight' | 'Bold';
  highTextColor: string;
  highTextStyle: 'Normal' | 'Italic' | 'Underline';
  highFontWeight: 'Normal' | 'Bold';
  highBgColor: string;
  lowTextColor: string;
  lowTextStyle: 'Normal' | 'Italic' | 'Underline';
  lowFontWeight: 'Normal' | 'Bold';
  lowBgColor: string;
  criticalTextColor: string;
  criticalTextStyle: 'Normal' | 'Italic' | 'Underline';
  criticalFontWeight: 'Normal' | 'Bold';
  criticalBgColor: string;
}

export interface DoctorSignatureItem {
  id: string;
  doctorName: string;
  qualification: string;
  designation: string;
  regNumber: string;
  signatureImage?: string;
  position: 'Left' | 'Center' | 'Right';
  showDoctorName: boolean;
  showQualification: boolean;
  showRegNumber: boolean;
  showSignatureImage: boolean;
}

export interface FooterDisclaimerSettings {
  showFooter: boolean;
  showPageNumber: boolean;
  showPrintDateTime: boolean;
  showComputerGeneratedText: boolean;
  showContactDetails: boolean;
  showDisclaimer: boolean;
  disclaimerText: string;
  pageNumberFormat: 'Page 1' | 'Page 1 of 3' | '1 / 3';
  pageNumberPosition: 'Left' | 'Center' | 'Right';
  useLetterheadFooter?: boolean;
  letterheadFooterUrl?: string;
  letterheadFooterHeight?: number; // mm
  hideFooterOnLetterhead?: boolean;
}

export interface WatermarkSettings {
  enabled: boolean;
  type: 'Text' | 'Logo';
  text: string;
  opacity: number;
  fontSize: number;
  rotation: number;
  position: 'Center' | 'Top' | 'Bottom' | 'Custom';
  color: string;
}

export interface ReportTitleSettings {
  reportTitle: string;
  subtitle: string;
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  alignment: 'Left' | 'Center' | 'Right';
  textColor: string;
}

export interface PageSetupPaperSettings {
  paperSize: 'A4' | 'A5' | 'Letter' | 'Legal' | 'Custom';
  orientation: 'Portrait' | 'Landscape';
  customWidth: number;
  customHeight: number;
  unit: 'mm' | 'in';
}

export interface PageSetupMarginsSettings {
  top: number;
  bottom: number;
  left: number;
  right: number;
  unit: 'mm';
}

export interface PageSetupHeaderFooterSettings {
  headerHeight: number;
  footerHeight: number;
  headerSpacing: number;
  footerSpacing: number;
  repeatHeader: boolean;
  repeatFooter: boolean;
  useLetterhead?: boolean;
  letterheadUrl?: string;
  letterheadFileName?: string;
  letterheadFileType?: 'image' | 'pdf';
  letterheadFooterUrl?: string;
  letterheadFooterHeight?: number;
  useFooterLetterhead?: boolean;
  letterheadMode?: 'preprinted' | 'digital' | 'none';
}

export interface BorderItemConfig {
  style?: 'none' | 'solid' | 'dashed' | 'dotted' | 'double' | 'groove' | 'ridge' | 'frame';
  thickness?: '0.5px' | '1px' | '1.5px' | '2px' | '2.5px' | '3px' | '4px' | '5px';
  color?: string;
  radius?: number; // Border radius in px (0 to 24px)
  shadow?: boolean; // Subtle shadow or accent outline
  bgFill?: string; // Optional background color
  enabled?: boolean; // Toggle line on/off
  gapAbove?: number; // Spacing/margin above line in px (0-30px)
  gapBelow?: number; // Spacing/margin below line in px (0-30px)
}

export interface PageSetupPageBreakSettings {
  autoPageBreak: boolean;
  repeatPatientHeader: boolean;
  repeatTableHeader: boolean;
  keepTestTogether: boolean;
  keepProfileTogether: boolean;
  preventParameterRowSplitting: boolean;
  pageBreakRule: 'New Test' | 'New Profile' | 'New Category';
}

export interface TableHeaderConfig {
  bgColor?: string;
  textColor?: string;
  fontSize?: number;
  fontWeight?: 'normal' | 'medium' | 'semibold' | 'bold';
  textTransform?: 'none' | 'uppercase' | 'capitalize';
  showTopBorder?: boolean;
  topBorderStyle?: 'none' | 'solid' | 'dashed' | 'dotted' | 'double';
  topBorderThickness?: string;
  topBorderColor?: string;
  showBottomBorder?: boolean;
  bottomBorderStyle?: 'none' | 'solid' | 'dashed' | 'dotted' | 'double';
  bottomBorderThickness?: string;
  bottomBorderColor?: string;
  paddingY?: number;
  showColumnLines?: boolean;
  columnLineStyle?: 'none' | 'solid' | 'dashed' | 'dotted';
  columnLineColor?: string;
  labels?: {
    parameter?: string;
    result?: string;
    unit?: string;
    referenceRange?: string;
  };
}

export interface PageSetupTableBorderSettings {
  borderStyle: 'No Border' | 'Full Border' | 'Horizontal' | 'Vertical' | 'Outer Border' | 'Elegant Frame';
  borderThickness: '0.5px' | '1px' | '1.5px' | '2px' | '2.5px' | '3px' | '4px';
  showHeaderBorder: boolean;
  showRowBorder: boolean;
  showCategorySeparator: boolean;
  borderColor: string;
  borderRadius?: number;
  borderShadow?: boolean;
  tableHeaderConfig?: TableHeaderConfig;
  // Specific report borders requested by user:
  fullPage: BorderItemConfig;
  patientBox: BorderItemConfig;
  testCategory: BorderItemConfig;
  parameterWise: BorderItemConfig;
  signatoryBox?: BorderItemConfig;
  tableHeader?: BorderItemConfig;
  sectionDivider?: BorderItemConfig;
  footerDivider?: BorderItemConfig;
  headerDivider?: BorderItemConfig;
  patientDivider?: BorderItemConfig;
  endOfReportLine?: BorderItemConfig;
}

export interface FontItemConfig {
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  color?: string;
  fontWeight?: 'normal' | 'medium' | 'semibold' | 'bold' | 'black';
  textTransform?: 'none' | 'uppercase' | 'capitalize' | 'lowercase';
  bgColor?: string;
  labelColor?: string;
  labelFontWeight?: 'normal' | 'medium' | 'semibold' | 'bold';
}

export interface PageSetupFontsSettings {
  labName: FontItemConfig;
  reportTitle: FontItemConfig;
  patientInfo: FontItemConfig;
  testCategory?: FontItemConfig;
  testHeading?: FontItemConfig;
  testName: FontItemConfig;
  tableHeader?: FontItemConfig;
  parameter: FontItemConfig;
  result: FontItemConfig;
  unit: FontItemConfig;
  referenceRange: FontItemConfig;
  comments?: FontItemConfig;
  footer: FontItemConfig;
}

export interface PageSetupColorsSettings {
  primary: string;
  headerText: string;
  normalResult: string;
  highResult: string;
  lowResult: string;
  criticalResult: string;
  border: string;
  background: string;
}

export interface PageSetupPageNumberSettings {
  enabled: boolean;
  format: 'Page 1' | 'Page 1 of 3' | '1 / 3';
  position: 'Left' | 'Center' | 'Right';
  fontSize: number;
}

export interface PageSetupPrintSettings {
  defaultPrinter: string;
  copies: number;
  collate: boolean;
  printRange: 'All Pages' | 'Current Page' | 'Page Range';
  pageRange: string;
}

export interface PageSetupPdfSettings {
  enablePdfExport: boolean;
  defaultFolder: string;
  filenamePattern: string;
  includePatientId: boolean;
  includePatientName: boolean;
  includeReportDate: boolean;
  includeTestName: boolean;
}

export interface DetailedReportSettings {
  header: ReportHeaderDetailsConfig;
  patientFields: PatientFieldItem[];
  testColumns: TestColumnItem[];
  referenceRange: ReferenceRangeSettings;
  abnormalCritical: AbnormalCriticalSettings;
  signatures: DoctorSignatureItem[];
  footer: FooterDisclaimerSettings;
  watermark: WatermarkSettings;
  reportTitle: ReportTitleSettings;
}

export interface PageSetupPatientBoxSettings {
  heightMm: number;
  widthPercent: number;
  showQrCode?: boolean;
  qrCodeSizeMm?: number;
}

export interface DetailedPageSetupSettings {
  paper: PageSetupPaperSettings;
  margins: PageSetupMarginsSettings;
  headerFooter: PageSetupHeaderFooterSettings;
  patientBox?: PageSetupPatientBoxSettings;
  pageBreak: PageSetupPageBreakSettings;
  tableBorder: PageSetupTableBorderSettings;
  tableHeaderConfig?: TableHeaderConfig;
  fonts: PageSetupFontsSettings;
  colors: PageSetupColorsSettings;
  pageNumber: PageSetupPageNumberSettings;
  print: PageSetupPrintSettings;
  pdf: PageSetupPdfSettings;
}

export interface LabUserConflictVersion {
  source: 'local' | 'server';
  updatedAt: string;
  role: UserRole;
  active: boolean;
  name?: string;
  email?: string;
  mobile?: string;
  permissions?: Partial<UserPermission> | Record<string, boolean> | string[];
}

export interface LabUser {
  id: string;
  accountId?: string;
  name: string;
  username?: string;
  email?: string;
  emailVerified?: boolean;
  emailVerifiedAt?: string;
  firebaseUid?: string;
  mobile: string;
  loginCode?: string;
  hasLoginCode?: boolean;
  productKey?: string;
  labName?: string;
  address?: string;
  role: UserRole;
  password?: string;
  active: boolean;
  status?: 'active' | 'blocked';
  blockedAt?: string;
  blockedReason?: string;
  registrationDate?: string;
  createdAt: string;
  updatedAt?: string;
  clientUpdatedAt?: string;
  roleUpdatedAt?: string;
  permissions?: Partial<UserPermission> | Record<string, boolean> | string[];
  conflictReconciliationNeeded?: boolean;
  conflictingVersions?: LabUserConflictVersion[];
  lastLogin?: string;
  loginCount?: number;
  lastLoginIp?: string;
  profileCompleted?: boolean;
}

export interface UserPermission {
  role: UserRole;
  canAddPatient: boolean;
  canEditPatient: boolean;
  canDeletePatient: boolean;
  canEnterResults: boolean;
  canVerifyReport: boolean;
  canPrintReport: boolean;
  canManageTests: boolean;
  canManageSettings: boolean;
  canManageUsers: boolean;
}

export interface LabFinancialSession {
  id: string; // e.g. 'session_2026_2027'
  name: string; // e.g. 'Session 2026-2027'
  financialYear: string; // e.g. '2026-2027'
  startDate: string; // ISO
  endDate: string; // ISO
  status: 'active' | 'archived';
  isCurrent: boolean;
  patientCount: number;
  reportCount: number;
  totalRevenue: number;
  createdAt: string;
  archivedAt?: string;
  notes?: string;
}

export interface SessionDataArchive {
  sessionId: string;
  financialYear: string;
  patients: Patient[];
  reports: PathologyReport[];
  archivedAt: string;
  totalRevenue: number;
}
export const TYPES_LOADED = true;

export type AuthPrincipalType = 'user' | 'super_admin';

export interface SuperAdminProfile {
  id: string;
  username: string;
  email: string;
  name: string;
  role: 'SUPER_ADMIN';
  createdAt: string;
  updatedAt?: string;
  lastLogin?: string;
  lastLoginIp?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorType: 'super_admin' | 'user' | 'system';
  actorId: string;
  actorName: string;
  action: string;
  targetUserId?: string;
  targetAccountId?: string;
  details: string;
  ip?: string;
}

export interface SuperAdminUserSummary extends LabUser {
  status: 'active' | 'blocked';
  patientCount: number;
  reportCount: number;
  testCount: number;
  billingCount: number;
  totalBilled: number;
  totalPaid: number;
  totalDue: number;
  activeSessionsCount: number;
}

export interface SuperAdminDashboardStats {
  totalUsers: number;
  activeUsers: number;
  blockedUsers: number;
  totalPatients: number;
  totalReports: number;
  totalLabs: number;
  totalBillingRecords: number;
  totalRevenue: number;
  totalCollected: number;
  totalDue: number;
}
