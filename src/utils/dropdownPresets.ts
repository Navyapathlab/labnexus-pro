/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface DropdownPreset {
  label: string;
  category: string;
  options: string[];
}

export const CLINICAL_DROPDOWN_PRESETS: DropdownPreset[] = [
  {
    label: 'Normal / Abnormal',
    category: 'General',
    options: ['Normal', 'Abnormal'],
  },
  {
    label: 'Negative / Positive',
    category: 'General',
    options: ['Negative', 'Positive', 'Weakly Positive'],
  },
  {
    label: 'Reactive / Non-Reactive',
    category: 'Serology',
    options: ['Non-Reactive', 'Reactive', 'Equivocal'],
  },
  {
    label: 'Nil / Trace / 1+ to 4+',
    category: 'Graded',
    options: ['Nil', 'Trace', '1+ (+)', '2+ (++)', '3+ (+++)', '4+ (++++)'],
  },
  {
    label: 'Absent / Present',
    category: 'Microscopy',
    options: ['Absent', 'Present', 'Occasional', 'Few', 'Moderate', 'Plenty'],
  },
  {
    label: 'Urine Clarity',
    category: 'Urine',
    options: ['Clear', 'Slightly Hazy', 'Hazy', 'Turbid'],
  },
  {
    label: 'Urine Color',
    category: 'Urine',
    options: ['Pale Yellow', 'Light Yellow', 'Yellow', 'Dark Yellow', 'Amber', 'Reddish', 'Smoky'],
  },
  {
    label: 'Stool Consistency',
    category: 'Stool',
    options: ['Formed', 'Semi-formed', 'Soft', 'Loose', 'Watery', 'Mucous'],
  },
  {
    label: 'Blood Group (ABO)',
    category: 'Hematology',
    options: ['A Positive', 'A Negative', 'B Positive', 'B Negative', 'O Positive', 'O Negative', 'AB Positive', 'AB Negative'],
  },
  {
    label: 'Rh Factor',
    category: 'Hematology',
    options: ['Positive (+ve)', 'Negative (-ve)'],
  },
];

/**
 * Normalizes an array of options (trims, removes empty and duplicates)
 */
export function cleanDropdownOptions(options: (string | undefined | null)[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of options) {
    if (!raw) continue;
    const trimmed = raw.trim();
    if (trimmed && !seen.has(trimmed.toLowerCase())) {
      seen.add(trimmed.toLowerCase());
      result.push(trimmed);
    }
  }
  return result;
}
