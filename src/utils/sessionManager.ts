/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LabFinancialSession, Patient, PathologyReport } from '../types';

const SESSIONS_STORAGE_KEY_PREFIX = 'pathoxpert_financial_sessions_';
const SESSION_DATA_PREFIX = 'pathoxpert_session_data_';

/**
 * Computes Indian Financial Year (1 April - 31 March) for any given date.
 */
export function getFinancialYearInfo(date: Date = new Date()): {
  financialYear: string; // e.g. '2026-2027'
  startDateIso: string;
  endDateIso: string;
  sessionId: string;
  sessionName: string;
} {
  const currentYear = date.getFullYear();
  const currentMonth = date.getMonth(); // 0-indexed: Jan=0, Feb=1, Mar=2, Apr=3...

  let startYear: number;
  let endYear: number;

  if (currentMonth >= 3) {
    // April to December -> currentYear to currentYear + 1
    startYear = currentYear;
    endYear = currentYear + 1;
  } else {
    // January to March -> currentYear - 1 to currentYear
    startYear = currentYear - 1;
    endYear = currentYear;
  }

  const financialYear = `${startYear}-${endYear}`;
  const startDate = new Date(startYear, 3, 1, 0, 0, 0, 0); // 1 April 00:00:00
  const endDate = new Date(endYear, 2, 31, 23, 59, 59, 999); // 31 March 23:59:59.999
  const sessionId = `session_${startYear}_${endYear}`;
  const sessionName = `Session ${financialYear} (1 Apr ${startYear} - 31 Mar ${endYear})`;

  return {
    financialYear,
    startDateIso: startDate.toISOString(),
    endDateIso: endDate.toISOString(),
    sessionId,
    sessionName,
  };
}

/**
 * Computes which financial year a specific date ISO belongs to.
 */
export function getFinancialYearForDate(isoDateString?: string): string {
  if (!isoDateString) return getFinancialYearInfo().financialYear;
  try {
    const d = new Date(isoDateString);
    if (isNaN(d.getTime())) return getFinancialYearInfo().financialYear;
    return getFinancialYearInfo(d).financialYear;
  } catch {
    return getFinancialYearInfo().financialYear;
  }
}

/**
 * Calculates total revenue from patients/reports for billing summary.
 */
export function calculateSessionRevenue(patients: Patient[] = [], reports: PathologyReport[] = []): number {
  let total = 0;
  // Sum from reports first
  reports.forEach((r) => {
    if (r.active !== false) {
      total += Number(r.paidAmount || r.totalAmount || 0);
    }
  });
  return total;
}

/**
 * Resolves a collision-free localStorage scope key for financial sessions.
 * Always prefers authenticated user.id so email-only accounts NEVER collide on 'default'.
 */
export function resolveUserSessionScopeKey(
  user?: { id?: string | null; mobile?: string | null } | null
): string {
  const uid = String(user?.id || '').trim();
  if (uid) {
    return uid.replace(/[^a-zA-Z0-9_-]/g, '_');
  }
  const rawMobile = String(user?.mobile || '').trim();
  if (rawMobile && !/[a-zA-Z@]/.test(rawMobile)) {
    const digits = rawMobile.replace(/\D/g, '');
    if (digits.length >= 6) return digits;
  }
  return 'anon_unscoped';
}

/**
 * Clears active financial session localStorage keys on logout to prevent shared-workstation bleed.
 */
export function clearUserSessionStorage(scopeKey?: string): void {
  const trimmedScopeKey = typeof scopeKey === 'string' ? scopeKey.trim() : '';
  if (typeof localStorage === 'undefined' || !trimmedScopeKey) return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (
        k === `${SESSIONS_STORAGE_KEY_PREFIX}${trimmedScopeKey}` ||
        k.startsWith(`${SESSION_DATA_PREFIX}${trimmedScopeKey}_`)
      ) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => {
      try {
        localStorage.removeItem(k);
      } catch {}
    });
  } catch {}
}

/**
 * Retrieves all registered financial sessions from storage for a user.
 * New accounts start cleanly with ONLY the current active empty FY session (zero fabricated historical data).
 */
export function getSavedSessions(
  scopeKey: string = 'anon_unscoped',
  legacyMobileFallback?: string
): LabFinancialSession[] {
  const storageKey = `${SESSIONS_STORAGE_KEY_PREFIX}${scopeKey}`;
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const parsed: LabFinancialSession[] = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
    // One-time non-destructive read fallback from legacy numeric mobile key if migrating to userId scope
    const cleanLegacy =
      legacyMobileFallback && !/[a-zA-Z@]/.test(legacyMobileFallback)
        ? legacyMobileFallback.replace(/\D/g, '')
        : '';
    if (cleanLegacy && cleanLegacy !== scopeKey) {
      const legacyRaw = localStorage.getItem(`${SESSIONS_STORAGE_KEY_PREFIX}${cleanLegacy}`);
      if (legacyRaw) {
        const parsedLegacy: LabFinancialSession[] = JSON.parse(legacyRaw);
        if (Array.isArray(parsedLegacy) && parsedLegacy.length > 0) {
          localStorage.setItem(storageKey, JSON.stringify(parsedLegacy));
          return parsedLegacy;
        }
      }
    }
  } catch (err) {
    console.warn('[SESSION] Failed to parse saved sessions:', err);
  }

  // Initialize cleanly with ONLY the current working Financial Year session (genuinely empty for new users)
  const currentFy = getFinancialYearInfo(new Date());
  const initialSessions: LabFinancialSession[] = [
    {
      id: currentFy.sessionId,
      name: currentFy.sessionName,
      financialYear: currentFy.financialYear,
      startDate: currentFy.startDateIso,
      endDate: currentFy.endDateIso,
      status: 'active',
      isCurrent: true,
      patientCount: 0,
      reportCount: 0,
      totalRevenue: 0,
      createdAt: currentFy.startDateIso,
      notes: 'Current Live Working Session (Data entry active)',
    },
  ];

  try {
    localStorage.setItem(storageKey, JSON.stringify(initialSessions));
  } catch {}

  return initialSessions;
}

/**
 * Persists the sessions list to local storage.
 */
export function saveSessions(sessions: LabFinancialSession[], scopeKey: string = 'anon_unscoped'): void {
  const storageKey = `${SESSIONS_STORAGE_KEY_PREFIX}${scopeKey}`;
  try {
    localStorage.setItem(storageKey, JSON.stringify(sessions));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('pathoxpert_sessions_updated'));
    }
  } catch (err) {
    console.error('[SESSION] Failed to save sessions list:', err);
  }
}

/**
 * Loads patient and report records archived for a specific session.
 */
export function getSessionData(
  sessionId: string,
  cleanMobile: string = 'default'
): { patients: Patient[]; reports: PathologyReport[] } {
  const dataKey = `${SESSION_DATA_PREFIX}${cleanMobile}_${sessionId}`;
  try {
    const raw = localStorage.getItem(dataKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        patients: Array.isArray(parsed.patients) ? parsed.patients : [],
        reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      };
    }
  } catch (err) {
    console.warn(`[SESSION] Failed to read session data for ${sessionId}:`, err);
  }
  return { patients: [], reports: [] };
}

/**
 * Saves patient and report records into a specific session's archive.
 */
export function saveSessionData(
  sessionId: string,
  patients: Patient[],
  reports: PathologyReport[],
  cleanMobile: string = 'default'
): void {
  const dataKey = `${SESSION_DATA_PREFIX}${cleanMobile}_${sessionId}`;
  try {
    localStorage.setItem(
      dataKey,
      JSON.stringify({
        sessionId,
        updatedAt: new Date().toISOString(),
        patients,
        reports,
      })
    );
  } catch (err) {
    console.error(`[SESSION] Failed to save session data for ${sessionId}:`, err);
  }
}

/**
 * Automatically checks if 31st March has elapsed and rolls over to 1st April new session.
 * Guarantees:
 * 1. Previous session is auto-saved and archived with all its patient data.
 * 2. On 1 April, a new session is created with a clean new patient data file.
 * 3. Doctors, tests, and lab settings remain completely untouched.
 */
export function checkAutoSessionRollover(
  existingSessions: LabFinancialSession[],
  currentLivePatients: Patient[],
  currentLiveReports: PathologyReport[],
  cleanMobile: string = 'default'
): {
  didRollover: boolean;
  updatedSessions: LabFinancialSession[];
  newCurrentSession: LabFinancialSession;
  archivedSessionId?: string;
} {
  const currentFyInfo = getFinancialYearInfo(new Date());
  
  // Find currently active session
  const activeSession = existingSessions.find((s) => s.isCurrent && s.status === 'active');

  // If active session matches current calendar FY, no rollover needed
  if (activeSession && activeSession.id === currentFyInfo.sessionId) {
    // Update live counts on current session
    const rev = calculateSessionRevenue(currentLivePatients, currentLiveReports);
    const updated = existingSessions.map((s) =>
      s.id === activeSession.id
        ? {
            ...s,
            patientCount: currentLivePatients.length,
            reportCount: currentLiveReports.length,
            totalRevenue: rev,
          }
        : s
    );
    saveSessions(updated, cleanMobile);
    // Also update current session's live data
    saveSessionData(activeSession.id, currentLivePatients, currentLiveReports, cleanMobile);
    return {
      didRollover: false,
      updatedSessions: updated,
      newCurrentSession: {
        ...activeSession,
        patientCount: currentLivePatients.length,
        reportCount: currentLiveReports.length,
        totalRevenue: rev,
      },
    };
  }

  // A rollover is required! The active session is from an older FY.
  console.log(`[SESSION] 31st March Auto-Save & 1st April Rollover Triggered! Old: ${activeSession?.id}, New: ${currentFyInfo.sessionId}`);

  // 1. Archive previous session with all existing patient records
  const oldSessionId = activeSession?.id || `session_archived_${Date.now()}`;
  saveSessionData(oldSessionId, currentLivePatients, currentLiveReports, cleanMobile);

  const updatedSessions = existingSessions.map((s) => {
    if (s.id === oldSessionId || s.isCurrent) {
      return {
        ...s,
        status: 'archived' as const,
        isCurrent: false,
        archivedAt: new Date().toISOString(),
        patientCount: currentLivePatients.length,
        reportCount: currentLiveReports.length,
        totalRevenue: calculateSessionRevenue(currentLivePatients, currentLiveReports),
        notes: 'Auto-Saved on 31st March / Financial Year End',
      };
    }
    return s;
  });

  // 2. Create the brand new session for 1st April
  const newSession: LabFinancialSession = {
    id: currentFyInfo.sessionId,
    name: currentFyInfo.sessionName,
    financialYear: currentFyInfo.financialYear,
    startDate: currentFyInfo.startDateIso,
    endDate: currentFyInfo.endDateIso,
    status: 'active',
    isCurrent: true,
    patientCount: 0,
    reportCount: 0,
    totalRevenue: 0,
    createdAt: new Date().toISOString(),
    notes: 'New Financial Year Session started on 1st April',
  };

  const finalSessions = [newSession, ...updatedSessions.filter((s) => s.id !== newSession.id)];
  saveSessions(finalSessions, cleanMobile);
  saveSessionData(newSession.id, [], [], cleanMobile);

  return {
    didRollover: true,
    updatedSessions: finalSessions,
    newCurrentSession: newSession,
    archivedSessionId: oldSessionId,
  };
}

/**
 * Manually force a session rollover (Archive Current & Start New Session).
 */
export function manualArchiveAndStartNewSession(
  sessions: LabFinancialSession[],
  currentPatients: Patient[],
  currentReports: PathologyReport[],
  newSessionLabel: string,
  cleanMobile: string = 'default'
): {
  updatedSessions: LabFinancialSession[];
  newSession: LabFinancialSession;
} {
  const currentActive = sessions.find((s) => s.isCurrent);
  const now = new Date();

  // 1. Save data to active session archive
  if (currentActive) {
    saveSessionData(currentActive.id, currentPatients, currentReports, cleanMobile);
  }

  // 2. Archive active session
  const updated = sessions.map((s) => {
    if (s.isCurrent) {
      return {
        ...s,
        status: 'archived' as const,
        isCurrent: false,
        archivedAt: now.toISOString(),
        patientCount: currentPatients.length,
        reportCount: currentReports.length,
        totalRevenue: calculateSessionRevenue(currentPatients, currentReports),
        notes: 'Archived manually by Lab Administrator',
      };
    }
    return s;
  });

  // 3. Create new session
  const nextYear = now.getFullYear() + 1;
  const newFy = `${now.getFullYear()}-${nextYear}`;
  const newSessionId = `session_${Date.now()}`;
  const newSession: LabFinancialSession = {
    id: newSessionId,
    name: newSessionLabel || `Session ${newFy} (New Rollover)`,
    financialYear: newFy,
    startDate: now.toISOString(),
    endDate: new Date(nextYear, 2, 31, 23, 59, 59).toISOString(),
    status: 'active',
    isCurrent: true,
    patientCount: 0,
    reportCount: 0,
    totalRevenue: 0,
    createdAt: now.toISOString(),
    notes: 'Manually created new working session',
  };

  const finalSessions = [newSession, ...updated];
  saveSessions(finalSessions, cleanMobile);
  saveSessionData(newSession.id, [], [], cleanMobile);

  return {
    updatedSessions: finalSessions,
    newSession,
  };
}

/**
 * Deletes a session and its data archive.
 */
export function deleteSessionArchive(
  sessionId: string,
  sessions: LabFinancialSession[],
  cleanMobile: string = 'default'
): LabFinancialSession[] {
  const dataKey = `${SESSION_DATA_PREFIX}${cleanMobile}_${sessionId}`;
  try {
    localStorage.removeItem(dataKey);
  } catch {}

  const remaining = sessions.filter((s) => s.id !== sessionId);
  saveSessions(remaining, cleanMobile);
  return remaining;
}

/**
 * Exports a session as a downloadable JSON file.
 */
export function exportSessionAsJson(
  session: LabFinancialSession,
  patients: Patient[],
  reports: PathologyReport[],
  labName: string = 'LabNexus Pro Diagnostics'
): void {
  const payload = {
    exportType: 'LabNexus Pro Financial Session Archive',
    labName,
    session,
    exportedAt: new Date().toISOString(),
    summary: {
      totalPatients: patients.length,
      totalReports: reports.length,
      totalRevenue: calculateSessionRevenue(patients, reports),
    },
    patients,
    reports,
  };

  const jsonStr = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${session.financialYear}_Session_${session.id}_Backup.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Exports a session's patient data as a downloadable CSV spreadsheet.
 */
export function exportSessionAsCsv(
  session: LabFinancialSession,
  patients: Patient[],
  reports: PathologyReport[],
  labName: string = 'LabNexus Pro Diagnostics'
): void {
  const headers = [
    'Patient ID',
    'Registration No',
    'Patient Name',
    'Age',
    'Gender',
    'Mobile',
    'Address',
    'Registration Date',
    'Ref Doctor',
    'Tests Conducted',
    'Bill Amount (INR)',
    'Paid Amount (INR)',
    'Payment Status',
  ];

  const reportMap = new Map<string, PathologyReport>();
  reports.forEach((r) => {
    if (r.patientId) reportMap.set(r.patientId, r);
    if (r.patientRegNo) reportMap.set(r.patientRegNo, r);
  });

  const rows = patients.map((p) => {
    const report = reportMap.get(p.id) || reportMap.get(p.regNo);
    const tests = report?.tests?.map((t) => t.testName).join('; ') || 'N/A';
    const totalAmount = report?.totalAmount ?? 0;
    const paidAmount = report?.paidAmount ?? totalAmount;
    const status = report ? (report.dueAmount === 0 ? 'Paid' : report.dueAmount > 0 ? 'Partial' : (totalAmount > 0 ? 'Paid' : 'Unbilled')) : 'Unbilled';

    return [
      `"${p.id}"`,
      `"${p.regNo}"`,
      `"${p.title || ''} ${p.name}"`,
      `"${p.age} ${p.ageUnit || 'Years'}"`,
      `"${p.gender}"`,
      `"${p.mobile}"`,
      `"${(p.address || '').replace(/"/g, '""')}"`,
      `"${new Date(p.createdAt).toLocaleDateString('en-IN')}"`,
      `"${p.refDoctorName || 'Self'}"`,
      `"${tests.replace(/"/g, '""')}"`,
      totalAmount,
      paidAmount,
      `"${status}"`,
    ].join(',');
  });

  const csvContent = [
    `# LabNexus Pro Laboratory - Financial Session Statement`,
    `# Session: ${session.name} (${session.financialYear})`,
    `# Laboratory: ${labName}`,
    `# Export Date: ${new Date().toLocaleString('en-IN')}`,
    `# Total Patients: ${patients.length}`,
    headers.join(','),
    ...rows,
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${session.financialYear}_Session_Patients_Statement.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export interface ServerSessionArchivePayload {
  sessionId: string;
  updatedAt: string;
  patients: Patient[];
  reports: PathologyReport[];
}

/**
 * Collects all saved financial sessions and their archived patient/report buckets
 * for permanent server-side persistence inside db.userLabData[userKey].
 */
export function exportAllSessionArchivesForServer(
  sessions: LabFinancialSession[],
  cleanMobile: string = 'default'
): {
  financialSessions: LabFinancialSession[];
  financialSessionArchives: Record<string, ServerSessionArchivePayload>;
} {
  const saved = sessions && sessions.length > 0 ? sessions : getSavedSessions(cleanMobile);
  const archives: Record<string, ServerSessionArchivePayload> = {};

  for (const s of saved) {
    if (!s?.id) continue;
    const data = getSessionData(s.id, cleanMobile);
    if (data.patients.length > 0 || data.reports.length > 0) {
      archives[s.id] = {
        sessionId: s.id,
        updatedAt: new Date().toISOString(),
        patients: data.patients,
        reports: data.reports,
      };
    }
  }

  return {
    financialSessions: saved,
    financialSessionArchives: archives,
  };
}

/**
 * Hydrates server-stored financial sessions & archives safely into localStorage
 * while honoring deletion tombstones so deleted sessions never resurrect.
 */
export function hydrateSessionArchivesFromServer(
  serverSessions?: LabFinancialSession[],
  serverArchives?: Record<string, ServerSessionArchivePayload>,
  scopeKey: string = 'anon_unscoped',
  deletedSessionIds?: Record<string, string>
): LabFinancialSession[] {
  const deletedMap = deletedSessionIds || {};
  const localSessions = getSavedSessions(scopeKey).filter((s) => s?.id && !deletedMap[s.id]);
  const byId = new Map<string, LabFinancialSession>();
  for (const s of localSessions) {
    if (s?.id) byId.set(s.id, s);
  }
  if (Array.isArray(serverSessions)) {
    for (const s of serverSessions) {
      if (!s?.id || deletedMap[s.id]) continue;
      const existing = byId.get(s.id);
      if (!existing || (s.patientCount || 0) >= (existing.patientCount || 0)) {
        byId.set(s.id, s);
      }
    }
  }

  // Ensure at least the current working session exists
  if (byId.size === 0) {
    const currentFy = getFinancialYearInfo(new Date());
    byId.set(currentFy.sessionId, {
      id: currentFy.sessionId,
      name: currentFy.sessionName,
      financialYear: currentFy.financialYear,
      startDate: currentFy.startDateIso,
      endDate: currentFy.endDateIso,
      status: 'active',
      isCurrent: true,
      patientCount: 0,
      reportCount: 0,
      totalRevenue: 0,
      createdAt: currentFy.startDateIso,
      notes: 'Current Live Working Session (Data entry active)',
    });
  }

  const mergedSessions = Array.from(byId.values());
  saveSessions(mergedSessions, scopeKey);

  // Remove any locally cached archives that are tombstoned
  for (const deletedId of Object.keys(deletedMap)) {
    try {
      localStorage.removeItem(`${SESSION_DATA_PREFIX}${scopeKey}_${deletedId}`);
    } catch {}
  }

  if (serverArchives && typeof serverArchives === 'object') {
    for (const [sessionId, arch] of Object.entries(serverArchives)) {
      if (deletedMap[sessionId]) continue;
      if (!arch || (!Array.isArray(arch.patients) && !Array.isArray(arch.reports))) continue;
      const localData = getSessionData(sessionId, scopeKey);
      const srvPatients = Array.isArray(arch.patients) ? arch.patients : [];
      const srvReports = Array.isArray(arch.reports) ? arch.reports : [];
      if (srvPatients.length >= localData.patients.length || srvReports.length >= localData.reports.length) {
        saveSessionData(sessionId, srvPatients, srvReports, scopeKey);
      }
    }
  }

  return mergedSessions;
}

