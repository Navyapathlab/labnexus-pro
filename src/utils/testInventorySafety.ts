import type { LabTest, TestParameter } from '../types/index.ts';

export function safeCatalogString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function getSafeTestParameters(test: LabTest): TestParameter[] {
  if (!Array.isArray(test.parameters)) return [];
  return test.parameters.filter(
    (parameter): parameter is TestParameter =>
      parameter !== null && typeof parameter === 'object' && !Array.isArray(parameter)
  );
}

export function getTestInventoryCategories(tests: LabTest[]): string[] {
  return ['All', ...Array.from(new Set(tests.map((test) => safeCatalogString(test?.category))))];
}

export function getTestInventoryLetters(tests: LabTest[]): string[] {
  const letters = new Set<string>();
  tests.forEach((test) => {
    const firstChar = safeCatalogString(test?.testName).trim().charAt(0).toUpperCase();
    if (/[A-Z]/.test(firstChar)) letters.add(firstChar);
  });
  return ['All', ...Array.from(letters).sort()];
}

export function filterAndSortTestInventory(
  tests: LabTest[],
  searchQuery: string,
  selectedCategory: string,
  selectedLetter: string,
  statusFilter: 'All' | 'Active' | 'Inactive'
): LabTest[] {
  const query = safeCatalogString(searchQuery).toLowerCase().trim();

  return tests
    .filter((test) => {
      const testName = safeCatalogString(test?.testName);
      const category = safeCatalogString(test?.category);
      const matchesStatus = statusFilter === 'All'
        ? true
        : statusFilter === 'Active'
          ? test.active !== false
          : test.active === false;
      const matchesCategory = selectedCategory === 'All' || category === selectedCategory;
      const firstChar = testName.trim().charAt(0).toUpperCase();
      const matchesLetter = selectedLetter === 'All' || firstChar === selectedLetter;
      if (!query) return matchesStatus && matchesCategory && matchesLetter;

      const matchesName = testName.toLowerCase().includes(query);
      const matchesCategoryName = category.toLowerCase().includes(query);
      const matchesParameter = getSafeTestParameters(test).some((parameter) =>
        safeCatalogString(parameter.parameterName).toLowerCase().includes(query)
      );

      return matchesStatus && matchesCategory && matchesLetter &&
        (matchesName || matchesCategoryName || matchesParameter);
    })
    .sort((a, b) =>
      safeCatalogString(a?.testName).localeCompare(safeCatalogString(b?.testName))
    );
}
