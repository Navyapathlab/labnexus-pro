import { LabTest, TestParameter, TestItemType, ResultType } from '../types';

export function exportTestsToCSV(tests: LabTest[]): string {
  const headers = [
    'ID',
    'Type',
    'Category',
    'SubCategory',
    'TestName',
    'ParameterName',
    'Unit',
    'MaleRange',
    'FemaleRange',
    'Price',
    'ParameterOrder',
    'ResultType',
    'ResultOptions',
    'Active'
  ];

  const rows: string[] = [headers.join(',')];

  tests.forEach((test) => {
    test.parameters.forEach((param) => {
      const row = [
        test.id,
        test.type,
        `"${(test.category || '').replace(/"/g, '""')}"`,
        `"${(test.subCategory || '').replace(/"/g, '""')}"`,
        `"${(test.testName || '').replace(/"/g, '""')}"`,
        `"${(param.parameterName || '').replace(/"/g, '""')}"`,
        `"${(param.unit || '').replace(/"/g, '""')}"`,
        `"${(param.maleRange || '').replace(/"/g, '""')}"`,
        `"${(param.femaleRange || '').replace(/"/g, '""')}"`,
        test.price,
        param.parameterOrder,
        param.resultType,
        `"${(param.resultOptions?.join(';') || '').replace(/"/g, '""')}"`,
        test.active ? 'Yes' : 'No'
      ];
      rows.push(row.join(','));
    });
  });

  return rows.join('\n');
}

export function parseCSVToTests(csvContent: string): { tests: LabTest[]; errors: string[] } {
  const lines = csvContent.split(/\r?\n/).filter((line) => line.trim().length > 0);
  const errors: string[] = [];
  if (lines.length < 2) {
    return { tests: [], errors: ['CSV file is empty or does not have data rows.'] };
  }

  const parseCSVLine = (line: string): string[] => {
    const result: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (c === ',' && !inQuotes) {
        result.push(cur.trim());
        cur = '';
      } else {
        cur += c;
      }
    }
    result.push(cur.trim());
    return result;
  };

  // Skip header if first row has "ID" or "Type"
  const startIdx = lines[0].toLowerCase().includes('testname') || lines[0].toLowerCase().includes('id') ? 1 : 0;
  const testMap = new Map<string, LabTest>();

  for (let i = startIdx; i < lines.length; i++) {
    const rawLine = lines[i];
    if (!rawLine.trim()) continue;

    const cols = parseCSVLine(rawLine);
    if (cols.length < 10) {
      errors.push(`Row ${i + 1}: Insufficient columns (found ${cols.length}, expected at least 10)`);
      continue;
    }

    const [
      id,
      typeRaw,
      category,
      subCategory,
      testName,
      paramName,
      unit,
      maleRange,
      femaleRange,
      priceRaw,
      paramOrderRaw,
      resultTypeRaw,
      optionsRaw,
      activeRaw
    ] = cols;

    if (!testName) {
      errors.push(`Row ${i + 1}: TestName is missing`);
      continue;
    }

    const testId = id ? id.trim() : `t-${testName.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
    const type: TestItemType = (typeRaw?.trim().toUpperCase() === 'PROFILE') ? 'PROFILE' : 'TEST';
    const price = parseFloat(priceRaw) || 0;
    const order = parseInt(paramOrderRaw, 10) || 1;
    const isActive = activeRaw ? activeRaw.toLowerCase() !== 'no' : true;

    let resType: ResultType = 'Number';
    const normResType = (resultTypeRaw || '').toLowerCase();
    if (normResType.includes('dropdown')) resType = 'Dropdown';
    else if (normResType.includes('positive') || normResType.includes('neg')) resType = 'Positive/Negative';
    else if (normResType.includes('text')) resType = 'Text';

    const resultOptions = optionsRaw ? optionsRaw.split(';').map((s) => s.trim()).filter(Boolean) : undefined;

    const param: TestParameter = {
      id: `p-${testId}-${order}-${Date.now().toString(36).slice(-4)}`,
      testId,
      parameterName: paramName || testName,
      unit: unit || '',
      maleRange: maleRange || '',
      femaleRange: femaleRange || '',
      resultType: resType,
      resultOptions,
      parameterOrder: order,
      active: true,
    };

    if (!testMap.has(testId)) {
      testMap.set(testId, {
        id: testId,
        type,
        category: category || 'Other',
        subCategory: subCategory || '',
        testName,
        price,
        active: isActive,
        parameters: [param]
      });
    } else {
      const existing = testMap.get(testId)!;
      existing.parameters.push(param);
      // Sort by order
      existing.parameters.sort((a, b) => a.parameterOrder - b.parameterOrder);
    }
  }

  return { tests: Array.from(testMap.values()), errors };
}
