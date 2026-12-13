/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Email Account Based Cloud Data Storage & Multi-Device Sync Regression Suite
 * Verifies:
 *  1. Every registered user gets an isolated cloud data space bound to email, userId, and accountId.
 *  2. All 13 data categories (patients, doctors, tests, reports, billing/payments, financial sessions/archives,
 *     collectionCentres, branding/letterhead/signatures/logos, settings/templates, userRole/operators,
 *     license/usedKeys, language, tombstones) sync and restore across Device A & Device B.
 *  3. Empty Device B login never overwrites existing cloud records from Device A.
 *  4. Concurrent edits on Device A and Device B auto-merge deterministically using latest timestamps & tombstones.
 *  5. Strict account isolation between User 1 and User 2, plus preservation of usr-admin-master.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

import { generateSessionToken } from './src/server/authSecurity.ts';
import { OFFICIAL_PRODUCT_KEYS } from './src/data/productKeysList.ts';
import { mergeWorkspaceThreeWay } from './src/utils/syncMerger.ts';

async function runEmailAccountCloudSyncTests() {
  console.log('=== LabNexus Pro — Email Account Based Cloud Data Storage Regression Suite ===');
  process.env.PATHOXPERT_NO_AUTO_START = '1';
  const { startServer } = await import('./server.ts');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'labnexus-email-cloud-sync-'));
  const tokenUser1DevA = generateSessionToken();
  const tokenUser1DevB = generateSessionToken();
  const tokenUser2 = generateSessionToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const initialDb = {
    users: [
      {
        id: 'usr-admin-master',
        accountId: 'PX-2026-ADMIN',
        name: 'Master Admin',
        labName: 'Master Diagnostics',
        email: 'master@labnexus.test',
        emailVerified: true,
        mobile: '9999999999',
        role: 'Administrator',
        active: true,
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'usr-email-account-1',
        accountId: 'PX-2026-E001',
        name: 'Dr. Kavita Sharma',
        labName: 'Sharma Clinical Lab',
        email: 'kavita@sharmalab.test',
        emailVerified: true,
        mobile: '9811112222',
        role: 'Administrator',
        active: true,
        status: 'active',
        createdAt: '2026-04-01T00:00:00.000Z',
      },
      {
        id: 'usr-email-account-2',
        accountId: 'PX-2026-E002',
        name: 'Dr. Arvind Verma',
        labName: 'Verma Diagnostics',
        email: 'arvind@vermalab.test',
        emailVerified: true,
        mobile: '9833334444',
        role: 'Administrator',
        active: true,
        status: 'active',
        createdAt: '2026-04-01T00:00:00.000Z',
      },
    ],
    admin: null,
    userSessions: [
      {
        sessionId: 'sess-u1-dev-a',
        tokenHash: tokenUser1DevA.tokenHash,
        principalType: 'user',
        principalId: 'usr-email-account-1',
        userId: 'usr-email-account-1',
        accountId: 'PX-2026-E001',
        role: 'Administrator',
        createdAt: new Date().toISOString(),
        expiresAt,
        lastSeenAt: new Date().toISOString(),
      },
      {
        sessionId: 'sess-u1-dev-b',
        tokenHash: tokenUser1DevB.tokenHash,
        principalType: 'user',
        principalId: 'usr-email-account-1',
        userId: 'usr-email-account-1',
        accountId: 'PX-2026-E001',
        role: 'Administrator',
        createdAt: new Date().toISOString(),
        expiresAt,
        lastSeenAt: new Date().toISOString(),
      },
      {
        sessionId: 'sess-u2',
        tokenHash: tokenUser2.tokenHash,
        principalType: 'user',
        principalId: 'usr-email-account-2',
        userId: 'usr-email-account-2',
        accountId: 'PX-2026-E002',
        role: 'Administrator',
        createdAt: new Date().toISOString(),
        expiresAt,
        lastSeenAt: new Date().toISOString(),
      },
    ],
    auditLogs: [],
    license: {
      isActivated: true,
      productKey: 'PERMANENT-LIFETIME-ACCESS',
      activatedAt: '2026-01-01T00:00:00.000Z',
      expiresAt: 'Permanent Lifetime Access',
      usedKeys: {},
    },
    userLicenses: {},
    publicReportIndex: {},
    userLabData: {
      'usr-admin-master': {
        userId: 'usr-admin-master',
        accountId: 'PX-2026-ADMIN',
        version: 1,
        patients: [{ id: 'p-master-1', name: 'Master Patient', regNo: 'MST-01' }],
        doctors: [],
        tests: [],
        reports: [],
        settings: { labName: 'Master Diagnostics' },
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    },
  };

  fs.writeFileSync(path.join(tmpDir, 'db.json'), JSON.stringify(initialDb, null, 2), 'utf-8');
  const { server } = await startServer({ port: 0, host: '127.0.0.1', dataDir: tmpDir });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // -------------------------------------------------------------------------
    // TEST 1: Newly registered account starts completely empty with verified email identity
    // -------------------------------------------------------------------------
    const initRes = await fetch(`${baseUrl}/api/lab/data`, {
      headers: { Authorization: `Bearer ${tokenUser1DevA.rawToken}` },
    });
    assert.equal(initRes.status, 200);
    const initJson = await initRes.json();
    assert.equal(initJson.success, true);
    assert.equal(initJson.data.userId, 'usr-email-account-1');
    assert.equal(initJson.data.accountId, 'PX-2026-E001');
    assert.equal(initJson.data.email, 'kavita@sharmalab.test');
    assert.deepEqual(initJson.data.patients, []);
    assert.deepEqual(initJson.data.doctors, []);
    assert.deepEqual(initJson.data.reports, []);
    assert.deepEqual(initJson.data.financialSessions, []);
    assert.deepEqual(initJson.data.financialSessionArchives, {});
    console.log('✓ Test 1 PASSED: New email account starts with an empty workspace bound to userId, accountId, and email');

    // -------------------------------------------------------------------------
    // TEST 2: Device A saves all 13 categories + product key activation -> Device B restores all 13 categories
    // -------------------------------------------------------------------------
    const sampleProductKey = OFFICIAL_PRODUCT_KEYS[0];
    const activateRes = await fetch(`${baseUrl}/api/auth/license-activate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenUser1DevA.rawToken}`,
      },
      body: JSON.stringify({
        productKey: sampleProductKey,
        labName: 'Sharma Clinical Lab',
      }),
    });
    assert.equal(activateRes.status, 200);
    const activateJson = await activateRes.json();
    assert.equal(activateJson.success, true);

    const sampleLetterhead = 'data:image/png;base64,' + 'A'.repeat(240);
    const sampleSignature = 'data:image/png;base64,' + 'S'.repeat(120);
    const sampleLogo = 'data:image/png;base64,' + 'L'.repeat(120);

    const fullWorkspacePayload = {
      userId: 'usr-email-account-1',
      patients: [
        {
          id: 'pat-101',
          regNo: 'REG-2026-101',
          name: 'Ramesh Kumar',
          age: 42,
          gender: 'Male',
          mobile: '9876500101',
          active: true,
          updatedAt: '2026-05-01T10:00:00.000Z',
        },
      ],
      doctors: [
        {
          id: 'doc-101',
          name: 'Dr. S. Kulkarni',
          qualification: 'MD (Pathology)',
          clinic: 'Kulkarni Clinic',
          commissionPercent: 10,
          active: true,
          updatedAt: '2026-05-01T10:00:00.000Z',
        },
      ],
      tests: [
        {
          id: 'tst-101',
          testName: 'Complete Haemogram',
          category: 'Haematology',
          price: 450,
          parameters: [
            { id: 'prm-1', name: 'Haemoglobin', unit: 'g/dL', normalRange: '13.0 - 17.0' },
          ],
          active: true,
          updatedAt: '2026-05-01T10:00:00.000Z',
        },
      ],
      reports: [
        {
          id: 'rep-101',
          reportNo: 'REP-2026-101',
          patientId: 'pat-101',
          patientRegNo: 'REG-2026-101',
          patientName: 'Ramesh Kumar',
          status: 'Verified',
          totalAmount: 450,
          discount: 50,
          netAmount: 400,
          paidAmount: 250,
          dueAmount: 150,
          paymentStatus: 'Partial',
          paymentMode: 'UPI',
          active: true,
          updatedAt: '2026-05-01T10:05:00.000Z',
        },
      ],
      reportBillingAmendments: {
        'rep-101': {
          reportId: 'rep-101',
          reportNo: 'REP-2026-101',
          totalAmount: 450,
          discount: 50,
          netAmount: 400,
          paidAmount: 250,
          dueAmount: 150,
          paymentStatus: 'Partial',
          paymentMode: 'UPI',
          updatedAt: '2026-05-01T10:05:00.000Z',
        },
      },
      financialSessions: [
        {
          id: 'session_2026_2027',
          name: 'FY 2026-2027',
          startDate: '2026-04-01',
          endDate: '2027-03-31',
          status: 'active',
          patientCount: 1,
          reportCount: 1,
          totalRevenue: 400,
        },
      ],
      financialSessionArchives: {
        session_2025_2026: {
          sessionId: 'session_2025_2026',
          updatedAt: '2026-03-31T23:59:00.000Z',
          patients: [{ id: 'pat-arch-1', name: 'Archived Patient 2025', regNo: 'REG-2025-1' }],
          reports: [{ id: 'rep-arch-1', reportNo: 'REP-2025-1', patientId: 'pat-arch-1', netAmount: 500 }],
        },
      },
      collectionCentres: ['Main Lab', 'City Collection Centre', 'Metro Point'],
      language: 'hi',
      userRole: 'Administrator',
      operators: [
        {
          id: 'usr-email-account-1',
          name: 'Dr. Kavita Sharma',
          email: 'kavita@sharmalab.test',
          mobile: '9811112222',
          role: 'Administrator',
          active: true,
        },
        {
          id: 'op-tech-1',
          name: 'Anil Technician',
          email: 'anil@sharmalab.test',
          mobile: '9811113333',
          role: 'Technician',
          active: true,
        },
      ],
      settings: {
        labName: 'Sharma Clinical Lab & Diagnostics',
        tagline: 'NABL Standard Pathology',
        phone: '9811112222',
        email: 'kavita@sharmalab.test',
        address: 'Sector 18, Noida',
        logoUrl: sampleLogo,
        letterheadUrl: sampleLetterhead,
        useLetterhead: true,
        activeTemplateId: 'tmpl-custom-1',
        signatures: [
          {
            id: 'sig-1',
            name: 'Dr. Kavita Sharma',
            qualification: 'MD Pathology',
            designation: 'Chief Pathologist',
            imageUrl: sampleSignature,
          },
        ],
      },
      tombstones: {
        doctors: { 'doc-deleted-99': '2026-05-01T09:00:00.000Z' },
      },
    };

    const saveRes = await fetch(`${baseUrl}/api/lab/save`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenUser1DevA.rawToken}`,
      },
      body: JSON.stringify(fullWorkspacePayload),
    });
    assert.equal(saveRes.status, 200);
    const saveJson = await saveRes.json();
    assert.equal(saveJson.success, true);

    // Device B logs in / polls /api/auth/session and /api/lab/data for the same email account
    const devBSessionRes = await fetch(`${baseUrl}/api/auth/session`, {
      headers: { Authorization: `Bearer ${tokenUser1DevB.rawToken}` },
    });
    assert.equal(devBSessionRes.status, 200);
    const devBSessionJson = await devBSessionRes.json();
    assert.equal(devBSessionJson.success, true);

    const devBDataRes = await fetch(`${baseUrl}/api/lab/data`, {
      headers: { Authorization: `Bearer ${tokenUser1DevB.rawToken}` },
    });
    assert.equal(devBDataRes.status, 200);
    const devBData = (await devBDataRes.json()).data;

    // Verify all 13 categories restored on Device B with ownership metadata
    assert.equal(devBData.userId, 'usr-email-account-1');
    assert.equal(devBData.accountId, 'PX-2026-E001');
    assert.equal(devBData.email, 'kavita@sharmalab.test');
    assert.equal(devBData.patients.length, 1);
    assert.equal(devBData.patients[0].name, 'Ramesh Kumar');
    assert.equal(devBData.patients[0].userId, 'usr-email-account-1');
    assert.equal(devBData.patients[0].accountId, 'PX-2026-E001');
    assert.equal(devBData.patients[0].ownerEmail, 'kavita@sharmalab.test');
    assert.equal(devBData.doctors.length, 1);
    assert.equal(devBData.tests.length, 1);
    assert.equal(devBData.reports.length, 1);
    assert.equal(devBData.reports[0].paidAmount, 250);
    assert.equal(devBData.reports[0].dueAmount, 150);
    assert.equal(devBData.reportBillingAmendments['rep-101'].paidAmount, 250);
    assert.equal(devBData.financialSessions.length, 1);
    assert.equal(devBData.financialSessionArchives.session_2025_2026.patients.length, 1);
    assert.deepEqual(devBData.collectionCentres, ['Main Lab', 'City Collection Centre', 'Metro Point']);
    assert.equal(devBData.language, 'hi');
    assert.equal(devBData.userRole, 'Administrator');
    assert.equal(devBData.operators.length, 2);
    assert.equal(devBData.settings.letterheadUrl, sampleLetterhead);
    assert.equal(devBData.settings.logoUrl, sampleLogo);
    assert.equal(devBData.settings.signatures[0].imageUrl, sampleSignature);
    assert.equal(devBData.license?.isActivated, true);
    assert.equal(devBData.license?.productKey, sampleProductKey);
    assert.equal(devBData.usedKeys?.includes(sampleProductKey), true);
    assert.equal(devBData.tombstones?.doctors?.['doc-deleted-99'], '2026-05-01T09:00:00.000Z');
    console.log('✓ Test 2 PASSED: All 13 categories sync from Device A and automatically restore on Device B');

    // -------------------------------------------------------------------------
    // TEST 3: Empty Device B cannot overwrite existing cloud records on first sync
    // -------------------------------------------------------------------------
    const emptyOverwriteAttempt = await fetch(`${baseUrl}/api/lab/save`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenUser1DevB.rawToken}`,
      },
      body: JSON.stringify({
        userId: 'usr-email-account-1',
        patients: [],
        doctors: [],
        tests: [],
        reports: [],
        settings: {},
        expectedVersion: devBData.version,
      }),
    });
    assert.equal(emptyOverwriteAttempt.status, 409);
    const emptyOverwriteJson = await emptyOverwriteAttempt.json();
    assert.equal(emptyOverwriteJson.emptyOverwriteBlocked, true);
    assert.equal(emptyOverwriteJson.serverData.patients.length, 1);
    console.log('✓ Test 3 PASSED: Empty device payload is blocked from overwriting existing cloud data');

    // -------------------------------------------------------------------------
    // TEST 4: Multi-device concurrent edits on Device A & Device B auto-merge deterministically
    // -------------------------------------------------------------------------
    const baseSnapshot = devBData;

    // Device A adds Patient 2 and updates Report 101 billing (settled full due amount)
    const devAUpdatePayload = {
      ...baseSnapshot,
      patients: [
        ...baseSnapshot.patients,
        {
          id: 'pat-102',
          regNo: 'REG-2026-102',
          name: 'Sunita Devi',
          age: 35,
          gender: 'Female',
          active: true,
          updatedAt: '2026-05-01T11:00:00.000Z',
        },
      ],
      reports: [
        {
          ...baseSnapshot.reports[0],
          paidAmount: 400,
          dueAmount: 0,
          paymentStatus: 'Paid',
          updatedAt: '2026-05-01T11:00:00.000Z',
        },
      ],
      reportBillingAmendments: {
        'rep-101': {
          reportId: 'rep-101',
          reportNo: 'REP-2026-101',
          totalAmount: 450,
          discount: 50,
          netAmount: 400,
          paidAmount: 400,
          dueAmount: 0,
          paymentStatus: 'Paid',
          paymentMode: 'UPI',
          updatedAt: '2026-05-01T11:00:00.000Z',
        },
      },
      expectedVersion: baseSnapshot.version,
    };

    const devASaveRes = await fetch(`${baseUrl}/api/lab/save`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenUser1DevA.rawToken}`,
      },
      body: JSON.stringify(devAUpdatePayload),
    });
    assert.equal(devASaveRes.status, 200);

    // Concurrently, Device B (still at baseSnapshot.version) adds Patient 3
    const devBLocalSnapshot = {
      ...baseSnapshot,
      patients: [
        ...baseSnapshot.patients,
        {
          id: 'pat-103',
          regNo: 'REG-2026-103',
          name: 'Mohan Lal',
          age: 58,
          gender: 'Male',
          active: true,
          updatedAt: '2026-05-01T11:02:00.000Z',
        },
      ],
    };

    const devBConflictRes = await fetch(`${baseUrl}/api/lab/save`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenUser1DevB.rawToken}`,
      },
      body: JSON.stringify({
        ...devBLocalSnapshot,
        expectedVersion: baseSnapshot.version,
      }),
    });
    assert.equal(devBConflictRes.status, 409);
    const conflictData = await devBConflictRes.json();
    assert.equal(conflictData.conflict, true);

    // Device B silently auto-merges using mergeWorkspaceThreeWay and retries save
    const mergedWorkspace = mergeWorkspaceThreeWay(
      baseSnapshot,
      devBLocalSnapshot,
      conflictData.serverData
    );
    const retryMergedRes = await fetch(`${baseUrl}/api/lab/save`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenUser1DevB.rawToken}`,
      },
      body: JSON.stringify({
        ...mergedWorkspace,
        expectedVersion: conflictData.currentVersion,
      }),
    });
    assert.equal(retryMergedRes.status, 200);

    // Device A polls /api/lab/data in the background and receives all 3 patients + settled billing
    const finalPollRes = await fetch(`${baseUrl}/api/lab/data`, {
      headers: { Authorization: `Bearer ${tokenUser1DevA.rawToken}` },
    });
    const finalWorkspace = (await finalPollRes.json()).data;
    assert.equal(finalWorkspace.patients.length, 3);
    assert.equal(finalWorkspace.reports[0].paidAmount, 400);
    assert.equal(finalWorkspace.reports[0].dueAmount, 0);
    console.log('✓ Test 4 PASSED: Concurrent edits on Device A & Device B auto-merge silently with zero data loss');

    // -------------------------------------------------------------------------
    // TEST 5: Strict Account Isolation (User 2 cannot read or overwrite User 1; usr-admin-master preserved)
    // -------------------------------------------------------------------------
    const crossReadRes = await fetch(`${baseUrl}/api/lab/data?userId=usr-email-account-1`, {
      headers: { Authorization: `Bearer ${tokenUser2.rawToken}` },
    });
    assert.equal(crossReadRes.status, 403);

    const crossWriteRes = await fetch(`${baseUrl}/api/lab/save`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenUser2.rawToken}`,
      },
      body: JSON.stringify({
        userId: 'usr-email-account-1',
        patients: [],
      }),
    });
    assert.equal(crossWriteRes.status, 403);

    const user2OwnRes = await fetch(`${baseUrl}/api/lab/data`, {
      headers: { Authorization: `Bearer ${tokenUser2.rawToken}` },
    });
    assert.equal(user2OwnRes.status, 200);
    const user2OwnData = (await user2OwnRes.json()).data;
    assert.equal(user2OwnData.userId, 'usr-email-account-2');
    assert.equal(user2OwnData.email, 'arvind@vermalab.test');
    assert.equal(user2OwnData.patients.length, 0);

    const persistedDb = JSON.parse(fs.readFileSync(path.join(tmpDir, 'db.json'), 'utf-8'));
    assert.equal(persistedDb.userLabData['usr-admin-master'].patients.length, 1);
    assert.equal(persistedDb.userLabData['usr-admin-master'].patients[0].id, 'p-master-1');
    console.log('✓ Test 5 PASSED: Strict account-level isolation enforced and usr-admin-master preserved untouched');

    console.log('=== ALL EMAIL ACCOUNT CLOUD SYNC TESTS PASSED (5/5) ===');
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runEmailAccountCloudSyncTests().catch((err) => {
  console.error('Regression test failed:', err);
  process.exit(1);
});
