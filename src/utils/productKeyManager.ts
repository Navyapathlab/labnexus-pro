/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const OWNER_CONTACT = {
  name: 'Shilu Singh',
  role: 'Software Owner & Developer',
  phone: '+91 7880748959',
  phoneRaw: '917880748959',
  email: 'shilusingh987@gmail.com',
};

export const TRIAL_REPORT_LIMIT = 5;

/**
 * Calculates the upcoming 31st March (at 23:59:59.999).
 * If today is before or on March 31 of current year, upcoming is March 31 of THIS year.
 * If today is after March 31 (e.g., April - December), upcoming is March 31 of NEXT year.
 */
export function getUpcomingMarch31st(fromDate: Date = new Date()): Date {
  const year = fromDate.getFullYear();
  const month = fromDate.getMonth(); // 0 = Jan, 2 = Mar, 3 = Apr ...
  const day = fromDate.getDate();

  let targetYear = year;
  // If after March 31 (month 2 is March; if month > 2, it is April or later)
  if (month > 2 || (month === 2 && day > 31)) {
    targetYear = year + 1;
  }

  // 31st March 23:59:59
  return new Date(targetYear, 2, 31, 23, 59, 59, 999);
}

/**
 * Generates or retrieves persistent System Installation ID (Hardware / Device ID)
 */
export function getSystemInstallationId(): string {
  const key = 'pathoxpert_system_id_v6';
  try {
    let id = localStorage.getItem(key);
    if (!id) {
      const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
      const time = Date.now().toString(36).substring(3, 7).toUpperCase();
      id = `PX-SYS-${rand}${time}`.slice(0, 15);
      localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return 'PX-SYS-DEFAULT';
  }
}

/**
 * Clean & normalize a key: remove spaces, hyphens, and uppercase.
 */
export function normalizeProductKey(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

/**
 * Format 12-character key into XXXX-XXXX-XXXX
 */
export function formatProductKey(raw: string): string {
  const clean = normalizeProductKey(raw).slice(0, 12);
  const parts = [];
  for (let i = 0; i < clean.length; i += 4) {
    parts.push(clean.slice(i, i + 4));
  }
  return parts.join('-');
}

/**
 * Validate key formatting and local duplicates before server-side verification.
 */
export function validateProductKey(
  rawKey: string,
  usedKeys: string[] = []
): { isValid: boolean; error?: string; cleanKey: string; formattedKey: string } {
  const clean = normalizeProductKey(rawKey);

  if (clean.length !== 12) {
    return {
      isValid: false,
      error: 'Product Key must be exactly 12 characters (e.g. XXXX-XXXX-XXXX).',
      cleanKey: clean,
      formattedKey: formatProductKey(clean),
    };
  }

  // Check if key has already been used on this system or recorded in usedKeys
  const isAlreadyUsed = usedKeys.some((k) => normalizeProductKey(k) === clean);
  if (isAlreadyUsed) {
    return {
      isValid: false,
      error: 'This Product Key has already been used. Each product key is valid for single use only. Please contact the owner for a new key.',
      cleanKey: clean,
      formattedKey: formatProductKey(clean),
    };
  }

  return {
    isValid: true,
    cleanKey: clean,
    formattedKey: formatProductKey(clean),
  };
}
