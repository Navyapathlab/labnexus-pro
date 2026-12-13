/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Per-record conflict detection, version comparison, and safe multi-device merging.
 * Ensures stale devices NEVER silently overwrite newer Firestore records, while
 * strictly preserving terminal 'Verified' reports and 'CLOSED' financial sessions.
 */

import {
  applyBillingAmendmentToReport,
  mergeVerifiedReportPair,
  ReportBillingAmendment,
} from '../utils/syncMerger';

export type SyncCollectionName =
  | 'patients'
  | 'doctors'
  | 'tests'
  | 'reports'
  | 'sessions'
  | 'sessionArchives'
  | 'settings';

export interface CloudRecordConflict {
  conflictKey: string;
  collection: SyncCollectionName;
  recordId: string;
  recordLabel: string;
  reason: string;
  localUpdatedAt: string;
  cloudUpdatedAt: string;
  localVersion: number;
  cloudVersion: number;
  localRecord: any;
  cloudRecord: any;
}

export interface SyncBaselineEntry {
  updatedAtMs: number;
  version: number;
  fingerprint: string;
}

export type SyncBaselineMap = Record<string, SyncBaselineEntry>;

const BASELINE_STORAGE_PREFIX = 'labnexus_firestore_baseline_v1_';

export function parseTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof (val as any)?.toMillis === 'function') {
    try {
      return Number((val as any).toMillis()) || 0;
    } catch {
      return 0;
    }
  }
  if (typeof (val as any)?.toDate === 'function') {
    try {
      return (val as any).toDate().getTime() || 0;
    } catch {
      return 0;
    }
  }
  const parsed = Date.parse(String(val));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function extractLocalUpdatedAtMs(record: any): number {
  if (!record || typeof record !== 'object') return 0;
  return (
    parseTimestampMs(record.clientUpdatedAt) ||
    parseTimestampMs(record.updatedAt) ||
    parseTimestampMs(record.createdAt) ||
    0
  );
}

export function extractVersionNumber(record: any): number {
  const n = Number(record?.version);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
}

/**
 * Produces a deterministic structural fingerprint ignoring volatile sync metadata fields.
 */
export function computeRecordFingerprint(record: any): string {
  if (!record || typeof record !== 'object') return String(record ?? '');
  const ignored = new Set(['updatedAt', 'createdAt', 'clientUpdatedAt', 'version', 'uid']);
  const normalize = (val: any): any => {
    if (Array.isArray(val)) return val.map(normalize);
    if (val && typeof val === 'object') {
      if (typeof val.toDate === 'function') return val.toDate().toISOString();
      const out: Record<string, any> = {};
      for (const k of Object.keys(val).sort()) {
        if (!ignored.has(k) && val[k] !== undefined) {
          out[k] = normalize(val[k]);
        }
      }
      return out;
    }
    return val;
  };
  return JSON.stringify(normalize(record));
}

export function loadSyncBaseline(uid: string): SyncBaselineMap {
  if (typeof localStorage === 'undefined' || !uid) return {};
  try {
    const raw = localStorage.getItem(`${BASELINE_STORAGE_PREFIX}${uid}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveSyncBaseline(uid: string, map: SyncBaselineMap): void {
  if (typeof localStorage === 'undefined' || !uid) return;
  try {
    localStorage.setItem(`${BASELINE_STORAGE_PREFIX}${uid}`, JSON.stringify(map));
  } catch {
    // non-fatal if storage quota tight
  }
}

export function clearSyncBaseline(uid?: string | null): void {
  const ownerId = typeof uid === 'string' ? uid.trim() : '';
  if (
    !ownerId ||
    ownerId === 'undefined' ||
    ownerId === 'null' ||
    ownerId === 'guest_local' ||
    ownerId === 'anon_unscoped' ||
    typeof localStorage === 'undefined'
  ) return;
  try {
    localStorage.removeItem(`${BASELINE_STORAGE_PREFIX}${ownerId}`);
  } catch {}
}

export interface WriteDecision {
  action: 'create' | 'update' | 'skip_unchanged' | 'skip_terminal' | 'conflict';
  nextVersion: number;
  conflict?: CloudRecordConflict;
}

/**
 * Evaluates whether a local record can safely be written to Firestore without overwriting
 * newer cloud changes from another device.
 */
export function evaluateRecordWriteSafety(params: {
  collection: SyncCollectionName;
  recordId: string;
  recordLabel: string;
  localRecord: any;
  cloudRecord: any | null;
  baseline?: SyncBaselineEntry;
  forceOverwrite?: boolean;
}): WriteDecision {
  const { collection, recordId, recordLabel, localRecord, cloudRecord, baseline, forceOverwrite } = params;

  if (!cloudRecord) {
    return {
      action: 'create',
      nextVersion: Math.max(1, extractVersionNumber(localRecord)),
    };
  }

  // Terminal state locks (never overwritten even by force)
  if (collection === 'reports' && cloudRecord.status === 'Verified') {
    return { action: 'skip_terminal', nextVersion: extractVersionNumber(cloudRecord) };
  }
  if (collection === 'sessions' && String(cloudRecord.status || '').toUpperCase() === 'CLOSED') {
    return { action: 'skip_terminal', nextVersion: extractVersionNumber(cloudRecord) };
  }

  const cloudVersion = extractVersionNumber(cloudRecord);
  const localVersion = extractVersionNumber(localRecord);
  const cloudUpdatedMs = parseTimestampMs(cloudRecord.updatedAt) || parseTimestampMs(cloudRecord.clientUpdatedAt);
  const localUpdatedMs = extractLocalUpdatedAtMs(localRecord);

  const localFp = computeRecordFingerprint(localRecord);
  const cloudFp = computeRecordFingerprint(cloudRecord);

  if (localFp === cloudFp) {
    return { action: 'skip_unchanged', nextVersion: cloudVersion };
  }

  if (forceOverwrite) {
    return {
      action: 'update',
      nextVersion: Math.max(cloudVersion, localVersion) + 1,
    };
  }

  const baselineVersion = baseline?.version || 0;
  const baselineUpdatedMs = baseline?.updatedAtMs || 0;

  // Detect if another device modified the cloud document after this device's last known baseline
  const cloudAdvancedSinceBaseline =
    (baselineVersion > 0 && cloudVersion > baselineVersion) ||
    (baselineUpdatedMs > 0 && cloudUpdatedMs > baselineUpdatedMs + 1500);

  // Detect if this device has never synced this doc before and cloud has a newer version/timestamp
  const cloudNewerWithoutBaseline =
    !baseline &&
    (cloudVersion > localVersion || (cloudUpdatedMs > 0 && localUpdatedMs > 0 && cloudUpdatedMs > localUpdatedMs + 1500));

  if (cloudAdvancedSinceBaseline || cloudNewerWithoutBaseline) {
    return {
      action: 'conflict',
      nextVersion: cloudVersion,
      conflict: {
        conflictKey: `${collection}:${recordId}`,
        collection,
        recordId,
        recordLabel,
        reason: cloudAdvancedSinceBaseline
          ? `Modified on another device (Cloud v${cloudVersion} vs your baseline v${baselineVersion || localVersion}).`
          : `Newer cloud record detected (Cloud v${cloudVersion} vs local v${localVersion}).`,
        localUpdatedAt: localUpdatedMs ? new Date(localUpdatedMs).toISOString() : 'Unknown',
        cloudUpdatedAt: cloudUpdatedMs ? new Date(cloudUpdatedMs).toISOString() : 'Unknown',
        localVersion,
        cloudVersion,
        localRecord,
        cloudRecord,
      },
    };
  }

  return {
    action: 'update',
    nextVersion: Math.max(cloudVersion, localVersion) + 1,
  };
}

/**
 * Merges cloud and local record arrays by ID using version, timestamp, tombstone,
 * and Verified billing settlement precedence so offline creations are preserved,
 * deleted items never resurrect, and post-verification payment settlements stay in sync.
 */
export function mergeCollectionByVersionAndTimestamp<T extends { id: string }>(params: {
  collection: SyncCollectionName;
  localRecords: T[];
  cloudRecords: T[];
  baseline: SyncBaselineMap;
  labelOf: (item: T) => string;
  tombstones?: Record<string, string>;
  billingAmendments?: Record<string, ReportBillingAmendment>;
}): { merged: T[]; conflicts: CloudRecordConflict[] } {
  const {
    collection,
    localRecords,
    cloudRecords,
    baseline,
    labelOf,
    tombstones = {},
    billingAmendments,
  } = params;
  const byId = new Map<string, T>();
  const conflicts: CloudRecordConflict[] = [];

  for (const c of cloudRecords) {
    if (!c?.id) continue;
    const tombMs = parseTimestampMs(tombstones[c.id]);
    const cMs = parseTimestampMs((c as any).updatedAt) || parseTimestampMs((c as any).clientUpdatedAt);
    if (tombMs > 0 && tombMs >= cMs) {
      continue;
    }
    byId.set(
      c.id,
      collection === 'reports' ? (applyBillingAmendmentToReport(c as any, billingAmendments) as T) : c
    );
  }

  for (const l of localRecords) {
    if (!l?.id) continue;
    const tombMs = parseTimestampMs(tombstones[l.id]);
    const lMs = extractLocalUpdatedAtMs(l);
    if (tombMs > 0 && tombMs >= lMs) {
      byId.delete(l.id);
      continue;
    }

    const c = byId.get(l.id);
    if (!c) {
      // Created locally (e.g., offline on this device) — preserve it!
      byId.set(
        l.id,
        collection === 'reports' ? (applyBillingAmendmentToReport(l as any, billingAmendments) as T) : l
      );
      continue;
    }

    // Terminal lock preserves Verified clinical fields while merging newer post-verification billing settlements
    if (collection === 'reports' && ((c as any).status === 'Verified' || (l as any).status === 'Verified')) {
      const canonical = (c as any).status === 'Verified' ? c : l;
      const other = (c as any).status === 'Verified' ? l : c;
      byId.set(l.id, mergeVerifiedReportPair(canonical, other, billingAmendments) as T);
      continue;
    }
    if (collection === 'sessions' && String((c as any).status || '').toUpperCase() === 'CLOSED') {
      byId.set(l.id, c);
      continue;
    }

    const lFp = computeRecordFingerprint(l);
    const cFp = computeRecordFingerprint(c);
    if (lFp === cFp) {
      byId.set(l.id, c);
      continue;
    }

    const baseKey = `${collection}:${l.id}`;
    const baseEntry = baseline[baseKey];
    const cVer = extractVersionNumber(c);
    const lVer = extractVersionNumber(l);
    const cMs = parseTimestampMs((c as any).updatedAt) || parseTimestampMs((c as any).clientUpdatedAt);

    const localChangedSinceBase = !baseEntry || lFp !== baseEntry.fingerprint;
    const cloudChangedSinceBase =
      !baseEntry ||
      cVer > baseEntry.version ||
      (cMs > 0 && baseEntry.updatedAtMs > 0 && cMs > baseEntry.updatedAtMs + 1500);

    if (localChangedSinceBase && cloudChangedSinceBase && baseEntry) {
      // True concurrent edit on two devices — keep cloud safely in merged view and surface conflict
      byId.set(l.id, c);
      conflicts.push({
        conflictKey: baseKey,
        collection,
        recordId: l.id,
        recordLabel: labelOf(c) || labelOf(l) || l.id,
        reason: `Edited on two devices concurrently (Cloud v${cVer}, Local v${lVer}).`,
        localUpdatedAt: lMs ? new Date(lMs).toISOString() : 'Unknown',
        cloudUpdatedAt: cMs ? new Date(cMs).toISOString() : 'Unknown',
        localVersion: lVer,
        cloudVersion: cVer,
        localRecord: l,
        cloudRecord: c,
      });
    } else if (cVer > lVer || (cMs > lMs + 1500)) {
      byId.set(l.id, c);
    } else if (lVer > cVer || (lMs > cMs + 1500)) {
      byId.set(l.id, l);
    } else {
      // Tie-breaker: favor authoritative cloud record
      byId.set(l.id, c);
    }
  }

  return { merged: Array.from(byId.values()), conflicts };
}
