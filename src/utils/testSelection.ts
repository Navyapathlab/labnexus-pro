import type { LabTest } from '../types/index.ts';

const getSearchText = (value: unknown): string => (typeof value === 'string' ? value : '');

export function filterAndSortTestSelectionCatalog(
  tests: LabTest[],
  searchQuery: string,
  selectedCategory: string
): LabTest[] {
  const query = searchQuery.toLowerCase().trim();

  return tests
    .filter((test) => {
      const testName = getSearchText(test.testName);
      const category = getSearchText(test.category);
      const matchesCategory = selectedCategory === 'All' || category === selectedCategory;
      if (!query) return matchesCategory;

      const matchesName = testName.toLowerCase().includes(query);
      const matchesCategoryName = category.toLowerCase().includes(query);
      const matchesParam = (Array.isArray(test.parameters) ? test.parameters : []).some((parameter) =>
        getSearchText(parameter?.parameterName).toLowerCase().includes(query)
      );

      return matchesCategory && (matchesName || matchesCategoryName || matchesParam);
    })
    .sort((a, b) => {
      const aName = getSearchText(a.testName);
      const bName = getSearchText(b.testName);

      if (query) {
        const aStarts = aName.toLowerCase().startsWith(query);
        const bStarts = bName.toLowerCase().startsWith(query);
        if (aStarts && !bStarts) return -1;
        if (!aStarts && bStarts) return 1;
      }
      return aName.localeCompare(bName);
    });
}

export function getPopularUnselectedTests(tests: LabTest[]): LabTest[] {
  return tests.filter((test) => {
    const name = getSearchText(test.testName).toLowerCase();
    return (
      name.includes('cbc') ||
      name.includes('complete blood count') ||
      name.includes('lipid') ||
      name.includes('liver') ||
      name.includes('lft') ||
      name.includes('kidney') ||
      name.includes('kft') ||
      name.includes('glucose') ||
      name.includes('sugar') ||
      name.includes('thyroid') ||
      name.includes('tsh') ||
      name.includes('urine') ||
      name.includes('hba1c')
    );
  }).slice(0, 6);
}

export function addTestToSelection(selectedTestIds: string[], testId: string): string[] {
  return selectedTestIds.includes(testId) ? selectedTestIds : [...selectedTestIds, testId];
}
