/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

import { generateSessionToken } from './src/server/authSecurity.ts';

async function runServerPersistenceTests() {
  process.env.PATHOXPERT_NO_AUTO_START = '1';
  const { startServer } = await import('./server.ts');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'labnexus-server-persistence-'));
  const dbFile = path.join(tmpDir, 'db.json');
  const token = generateSessionToken();
  const now = new Date().toISOString();
  const initialDb = {
    users: [{
      id: 'usr-persistence-test',
      accountId: 'PX-PERSIST-TEST',
      name: 'Persistence Test Lab',
      email: 'persistence@example.test',
      emailVerified: true,
      role: 'Administrator',
      active: true,
      status: 'active',
      createdAt: now,
    }],
    admin: null,
    userSessions: [{
      sessionId: 'session-persistence-test',
      tokenHash: token.tokenHash,
      principalType: 'user',
      principalId: 'usr-persistence-test',
      userId: 'usr-persistence-test',
      accountId: 'PX-PERSIST-TEST',
      role: 'Administrator',
      createdAt: now,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      lastSeenAt: now,
    }],
    auditLogs: [],
    license: {
      isActivated: true,
      productKey: 'PERMANENT-LIFETIME-ACCESS',
      activatedAt: now,
      expiresAt: 'Permanent Lifetime Access',
      usedKeys: {},
    },
    userLicenses: {},
    publicReportIndex: {},
    userLabData: {
      'usr-persistence-test': {
        userId: 'usr-persistence-test',
        accountId: 'PX-PERSIST-TEST',
        version: 1,
        patients: [],
        doctors: [],
        tests: [],
        reports: [],
        settings: { labName: 'Persistence Test Lab' },
        updatedAt: now,
      },
    },
  };
  fs.writeFileSync(dbFile, JSON.stringify(initialDb, null, 2), 'utf-8');

  const { server } = await startServer({ port: 0, host: '127.0.0.1', dataDir: tmpDir });
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const originalWriteFileSync = fs.writeFileSync;
  const originalRenameSync = fs.renameSync;

  const save = async (patientId: string, expectedVersion: number) => fetch(`${baseUrl}/api/lab/save`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token.rawToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      expectedVersion,
      patients: [{ id: patientId, name: patientId }],
      doctors: [],
      tests: [],
      reports: [],
      settings: { labName: 'Persistence Test Lab' },
    }),
  });

  const restoreFs = () => {
    fs.writeFileSync = originalWriteFileSync;
    fs.renameSync = originalRenameSync;
  };

  try {
    const normalSave = await save('patient-normal-save', 1);
    assert.equal(normalSave.status, 200, JSON.stringify(await normalSave.clone().json()));
    assert.equal((await normalSave.json()).success, true);
    assert.ok(fs.existsSync(`${dbFile}.bak`), 'successful atomic persistence should retain the database backup');

    fs.renameSync = ((source, destination) => {
      if (String(source).startsWith(`${dbFile}.tmp.`) && String(destination) === dbFile) {
        throw new Error('Synthetic rename failure');
      }
      return originalRenameSync(source, destination);
    }) as typeof fs.renameSync;

    const fallbackSave = await save('patient-fallback-save', 2);
    assert.equal(fallbackSave.status, 200, 'direct-write fallback should still report success when it persists');
    assert.equal((await fallbackSave.json()).success, true);
    const fallbackDb = JSON.parse(fs.readFileSync(dbFile, 'utf-8'));
    assert.equal(fallbackDb.userLabData['usr-persistence-test'].version, 3);
    assert.equal(fallbackDb.userLabData['usr-persistence-test'].patients[0].id, 'patient-fallback-save');

    const persistedBeforeFailure = fs.readFileSync(dbFile, 'utf-8');
    fs.writeFileSync = ((filePath, ...args) => {
      const target = String(filePath);
      if (target === dbFile) throw new Error('Synthetic direct-write failure');
      return originalWriteFileSync(filePath, ...args);
    }) as typeof fs.writeFileSync;

    const failedAfterRename = await save('patient-rename-and-write-failure', 3);
    assert.equal(failedAfterRename.status, 500);
    const failedAfterRenameBody = await failedAfterRename.json();
    assert.equal(failedAfterRenameBody.success, false);
    assert.match(failedAfterRenameBody.error, /persistence failed/i);
    assert.equal(fs.readFileSync(dbFile, 'utf-8'), persistedBeforeFailure);

    restoreFs();
    fs.writeFileSync = ((filePath, ...args) => {
      if (String(filePath).startsWith(`${dbFile}.tmp.`) || String(filePath) === dbFile) {
        throw new Error('Synthetic disk-write failure');
      }
      return originalWriteFileSync(filePath, ...args);
    }) as typeof fs.writeFileSync;

    const failedDuringWrites = await save('patient-write-failure', 4);
    assert.equal(failedDuringWrites.status, 500);
    const failedDuringWritesBody = await failedDuringWrites.json();
    assert.equal(failedDuringWritesBody.success, false);
    assert.match(failedDuringWritesBody.error, /persistence failed/i);
    assert.equal(fs.readFileSync(dbFile, 'utf-8'), persistedBeforeFailure);

    console.log('PASS: server persistence regression (atomic save, rename fallback, and failed persistence responses)');
  } finally {
    restoreFs();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runServerPersistenceTests().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
