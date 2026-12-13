import { PathologyReport, ReportTestGroup, ReportParameterResult, PageSetupConfig } from '../types';
import { filterFilledReport } from './reportFilter';

export interface PaginatedTestGroup {
  testId: string;
  testName: string;
  category: string;
  type: 'TEST' | 'PROFILE';
  price: number;
  isContinued?: boolean;
  parameters: ReportParameterResult[];
  comments?: string;
  showComments?: boolean;
}

export const resolveTestCategory = (
  testGroup: { testId?: string; testName?: string; category?: string },
  testCatalog?: Array<{ id: string; testName: string; category: string }>
): string => {
  if (testGroup?.category && testGroup.category.trim() && testGroup.category.trim().toLowerCase() !== 'uncategorized') {
    return testGroup.category.trim();
  }
  if (testCatalog && testCatalog.length > 0) {
    const match = testCatalog.find(
      t => t.id === testGroup.testId || 
           t.testName.toLowerCase() === testGroup.testName?.toLowerCase()
    );
    if (match && match.category && match.category.trim()) {
      return match.category.trim();
    }
  }
  const name = (testGroup?.testName || '').toLowerCase();
  if (name.includes('cbc') || name.includes('blood count') || name.includes('hemoglobin') || name.includes('esr') || name.includes('platelet') || name.includes('wbc') || name.includes('smear') || name.includes('leukocyte') || name.includes('dlc') || name.includes('tlc')) {
    return 'Hematology';
  }
  if (name.includes('sugar') || name.includes('glucose') || name.includes('lipid') || name.includes('lft') || name.includes('kft') || name.includes('liver') || name.includes('kidney') || name.includes('urea') || name.includes('creatinine') || name.includes('uric') || name.includes('cholesterol') || name.includes('bilirubin') || name.includes('sgot') || name.includes('sgpt') || name.includes('protein') || name.includes('calcium') || name.includes('electrolyte')) {
    return 'Biochemistry';
  }
  if (name.includes('thyroid') || name.includes('t3') || name.includes('t4') || name.includes('tsh') || name.includes('hormone') || name.includes('vitamin') || name.includes('b12') || name.includes('ferritin') || name.includes('prolactin') || name.includes('psa')) {
    return 'Hormones';
  }
  if (name.includes('widal') || name.includes('hiv') || name.includes('hbsag') || name.includes('hcv') || name.includes('vdrl') || name.includes('dengue') || name.includes('typhi') || name.includes('crp') || name.includes('ra factor') || name.includes('serology') || name.includes('antibody')) {
    return 'Serology';
  }
  if (name.includes('urine') || name.includes('stool') || name.includes('semen') || name.includes('sputum') || name.includes('culture') || name.includes('microscopy')) {
    return 'Clinical Pathology';
  }
  return 'Clinical Pathology';
};

export interface ReportPageData {
  pageNumber: number;
  totalPages: number;
  isFirstPage: boolean;
  isLastPage: boolean;
  testGroups: PaginatedTestGroup[];
  hasFullHeader: boolean;
  hasPatientBox: boolean;
  hasMiniHeader: boolean;
  hasSignatures: boolean;
  hasNotes: boolean;
}

/**
 * Calculates page capacity based on row spacing and font scale
 */
function getCapacityLimits(pageSetup?: PageSetupConfig) {
  const ps = pageSetup || ({} as any);
  // Base parameter row capacities
  let singlePageLimit = 14; // Header + Patient Box + Tests + Signatures
  let page1Limit = 18;      // Header + Patient Box + Tests (no signatures)
  let subsequentLimit = 20; // Mini Header + Tests + Signatures (last page)
  let middlePageLimit = 26; // Mini Header + Tests (no signatures)

  // Adjust for row spacing
  if (ps.rowSpacing === 'compact') {
    singlePageLimit += 3;
    page1Limit += 3;
    subsequentLimit += 3;
    middlePageLimit += 4;
  } else if (ps.rowSpacing === 'spacious') {
    singlePageLimit -= 3;
    page1Limit -= 3;
    subsequentLimit -= 3;
    middlePageLimit -= 4;
  }

  // Adjust for font scale
  if (ps.fontSizeScale === 'compact') {
    singlePageLimit += 2;
    page1Limit += 2;
    subsequentLimit += 2;
    middlePageLimit += 2;
  } else if (ps.fontSizeScale === 'large') {
    singlePageLimit -= 2;
    page1Limit -= 2;
    subsequentLimit -= 2;
    middlePageLimit -= 2;
  }

  // If header is hidden, page 1 can fit more
  if (!ps.showHeader) {
    singlePageLimit += 4;
    page1Limit += 4;
  }

  // When signatures/doctor block at bottom are hidden, we gain 4+ test parameter rows
  if (ps.showSignatures === false) {
    singlePageLimit += 4;
    subsequentLimit += 4;
  }

  return {
    singlePageLimit: Math.max(8, singlePageLimit),
    page1Limit: Math.max(10, page1Limit),
    subsequentLimit: Math.max(10, subsequentLimit),
    middlePageLimit: Math.max(14, middlePageLimit),
  };
}

/**
 * Paginates a pathology report's tests across pages if they exceed 1 page.
 * Returns an array of ReportPageData objects.
 */
export function paginateReportTests(
  report: PathologyReport,
  pageSetup?: PageSetupConfig
): ReportPageData[] {
  const cleanReport = filterFilledReport(report);
  const tests = cleanReport?.tests || [];
  const ps: PageSetupConfig = {
    paperSize: 'A4',
    orientation: 'Portrait',
    marginTop: 30,
    marginBottom: 30,
    marginLeft: 10,
    marginRight: 10,
    borderType: 'None',
    borderThickness: 1,
    borderStyle: 'Solid',
    headerHeight: 35,
    footerHeight: 25,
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
    rowSpacing: 'comfortable',
    headerToInfoGap: 5,
    infoToTestGap: 5,
    testSectionGap: 5,
    testHeadingBg: false,
    testHeadingUppercase: true,
    testHeadingBold: true,
    ...(pageSetup || {}),
  };

  if (tests.length === 0) {
    return [
      {
        pageNumber: 1,
        totalPages: 1,
        isFirstPage: true,
        isLastPage: true,
        testGroups: [],
        hasFullHeader: Boolean(ps.showHeader),
        hasPatientBox: true,
        hasMiniHeader: false,
        hasSignatures: true,
        hasNotes: Boolean(report?.clinicalNotes),
      },
    ];
  }

  // If autoPageBreak is disabled by user, keep all tests in one sheet
  if (ps.autoPageBreak === false) {
    return [
      {
        pageNumber: 1,
        totalPages: 1,
        isFirstPage: true,
        isLastPage: true,
        testGroups: tests.map((t) => ({ ...t })),
        hasFullHeader: Boolean(ps.showHeader),
        hasPatientBox: true,
        hasMiniHeader: false,
        hasSignatures: true,
        hasNotes: Boolean(report?.clinicalNotes),
      },
    ];
  }

  const { singlePageLimit, page1Limit, subsequentLimit, middlePageLimit } = getCapacityLimits(ps);

  // Calculate total units (each group header = 1.5 units, each param = 1 unit, comments = 1.5 units)
  let totalUnits = 0;
  for (const group of tests) {
    const commentUnits = (group.showComments !== false && group.comments?.trim()) ? 1.5 : 0;
    totalUnits += 1.5 + (group.parameters?.length || 0) + commentUnits;
  }

  // Check if everything fits comfortably on a single page
  if (totalUnits <= singlePageLimit) {
    return [
      {
        pageNumber: 1,
        totalPages: 1,
        isFirstPage: true,
        isLastPage: true,
        testGroups: tests.map((t) => ({ ...t })),
        hasFullHeader: Boolean(ps.showHeader),
        hasPatientBox: true,
        hasMiniHeader: false,
        hasSignatures: true,
        hasNotes: Boolean(report.clinicalNotes),
      },
    ];
  }

  // Multi-page breakdown needed
  const pages: {
    testGroups: PaginatedTestGroup[];
    hasFullHeader: boolean;
    hasPatientBox: boolean;
    hasMiniHeader: boolean;
    hasSignatures: boolean;
    hasNotes: boolean;
  }[] = [];

  let currentPageGroups: PaginatedTestGroup[] = [];
  let currentPageUnits = 0;
  let isFirstPage = true;

  // Clone test groups to avoid mutating state
  const remainingGroups = tests.map((g) => ({
    ...g,
    parameters: [...(g.parameters || [])],
  }));

  let groupIndex = 0;

  while (groupIndex < remainingGroups.length) {
    const group = remainingGroups[groupIndex];
    const groupParamCount = group.parameters.length;
    const groupHeaderUnits = 1.5;
    const commentUnits = (group.showComments !== false && group.comments?.trim()) ? 1.5 : 0;
    const totalGroupUnits = groupHeaderUnits + groupParamCount + commentUnits;
    const currentLimit = isFirstPage ? page1Limit : subsequentLimit;

    // Check if the entire test group fits in remaining space on the current page
    if (currentPageUnits + totalGroupUnits <= currentLimit) {
      currentPageGroups.push({
        testId: group.testId,
        testName: group.testName,
        category: group.category,
        type: group.type,
        price: group.price,
        parameters: group.parameters,
        comments: group.comments,
        showComments: group.showComments,
      });
      currentPageUnits += totalGroupUnits;
      groupIndex++;
    } else {
      // The entire test group does not fit in the remaining space of the current page.
      if (currentPageGroups.length > 0) {
        // If current page already contains tests, do NOT split this test!
        // Move the entire test/profile to the next page intact.
        pages.push({
          testGroups: currentPageGroups,
          hasFullHeader: isFirstPage && Boolean(ps.showHeader),
          hasPatientBox: isFirstPage,
          hasMiniHeader: !isFirstPage,
          hasSignatures: false,
          hasNotes: false,
        });

        currentPageGroups = [];
        currentPageUnits = 0;
        isFirstPage = false;
        // Do not increment groupIndex so this test group starts fresh at the top of the next page
        continue;
      } else {
        // The current page is completely empty, but this single test group is larger than the full page capacity
        // (e.g. A huge master comprehensive health checkup profile with 25-30+ parameters).
        // Only in this case do we slice parameters to allow it to span across pages.
        const sliceSize = Math.max(4, Math.floor(currentLimit - groupHeaderUnits));
        const firstSlice = group.parameters.slice(0, sliceSize);
        const secondSlice = group.parameters.slice(sliceSize);

        currentPageGroups.push({
          testId: group.testId,
          testName: group.testName,
          category: group.category,
          type: group.type,
          price: group.price,
          parameters: firstSlice,
          comments: secondSlice.length === 0 ? group.comments : undefined,
          showComments: secondSlice.length === 0 ? group.showComments : false,
        });

        pages.push({
          testGroups: currentPageGroups,
          hasFullHeader: isFirstPage && Boolean(ps.showHeader),
          hasPatientBox: isFirstPage,
          hasMiniHeader: !isFirstPage,
          hasSignatures: false,
          hasNotes: false,
        });

        currentPageGroups = [];
        currentPageUnits = 0;
        isFirstPage = false;

        remainingGroups[groupIndex] = {
          ...group,
          testName: `${group.testName} (Contd.)`,
          parameters: secondSlice,
        };
      }
    }
  }

  // Push final page
  if (currentPageGroups.length > 0) {
    pages.push({
      testGroups: currentPageGroups,
      hasFullHeader: isFirstPage && Boolean(ps.showHeader),
      hasPatientBox: isFirstPage,
      hasMiniHeader: !isFirstPage,
      hasSignatures: false,
      hasNotes: Boolean(report?.clinicalNotes),
    });
  }

  // Ensure last page has notes (signatures removed project-wide)
  if (pages.length > 0) {
    pages[pages.length - 1].hasSignatures = false;
    pages[pages.length - 1].hasNotes = Boolean(report?.clinicalNotes);
  }

  const totalPages = pages.length;

  return pages.map((page, index) => ({
    pageNumber: index + 1,
    totalPages,
    isFirstPage: index === 0,
    isLastPage: index === totalPages - 1,
    testGroups: page.testGroups,
    hasFullHeader: page.hasFullHeader,
    hasPatientBox: page.hasPatientBox,
    hasMiniHeader: page.hasMiniHeader,
    hasSignatures: page.hasSignatures,
    hasNotes: page.hasNotes,
  }));
}
