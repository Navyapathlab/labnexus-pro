# LabNexus Pro — Email Account Based Cloud Data Storage & Multi-Device Sync Plan

## 1. Read-Only Architecture Audit

> **Audit Status:** Strictly read-only. Zero source files, database records (`server-data/db.json`), or Firestore security rules (`firestore.rules`) were modified during this audit.

### 1.1 Current Data Storage Locations
1. **Primary Server Authority (`server-data/db.json` via `server.ts`):**
   - `db.users`: Registered user records (`id`, `accountId`, `email`, `emailVerified`, `firebaseUid`, `role`, `labName`, `mobile`, `address`, `profileCompleted`).
   - `db.userLabData[userId]`: Per-account workspace bucket (`userId`, `accountId`, `version`, `patients`, `doctors`, `tests`, `reports`, `settings`, `collectionCentres`, `language`, `tombstones`, `reportBillingAmendments`, `financialSessions`, `financialSessionArchives`, `updatedAt`).
   - `db.userLicenses[userId]`: Per-user product-key activation state (`isActivated`, `productKey`, `activatedAt`, `expiresAt`, `usedKeys`).
   - `server-data/canonical-pdfs/<tenantId>/<reportNo>.pdf`: Tenant-scoped canonical PDFs.
   - **Baseline Integrity Verified:**
     - `server-data/db.json` SHA-256: `b70e5b92d0958d6e46e8d5dce5421db3ad85d64344438db593623f5515ecc105` (1 user: `usr-admin-master`; 3 buckets: `default`, `admin`, `usr-admin-master`).
     - `firestore.rules` SHA-256: `f4aac93d2ef4c07f20e564a19dfe7133e4dca690e718fb4615aa662aee73f923`.
2. **Browser Client Storage (`src/utils/storageManager.ts` & `src/utils/sessionManager.ts`):**
   - Strictly Express-user-scoped `localStorage` keys (`pathoxpert_v7_u_<encodedUserId>_<domain>`) across all 13 storage domains (`patients`, `doctors`, `tests`, `reports`, `settings`, `collection_centres`, `license`, `used_keys`, `role`, `lang`, `users`, `user_data`, `profile_completed`).
   - `IndexedDB (PathoXpertDB)`:
     - `pathoxpert_letterhead_asset_u_<encodedUserId>` for high-resolution letterhead images offloaded via `__INDEXED_DB__`.
     - `pathoxpert_sync_payload_<encodedUserId>_<taskKey>` for AES-256-GCM encrypted offline queue tasks (`src/utils/cloudSyncQueue.ts`).
3. **Secondary Firestore Mirror (`labnexus-pro-3d74f` via `src/firebase/FirebaseContext.tsx` & `src/components/common/FirebaseCloudBridge.tsx`):**
   - `/users/{uid}` and subcollections (`patients`, `doctors`, `tests`, `reports`, `sessions`, `sessionArchives`, `settings/workspace`, `brandingChunks`) in the active Firebase project `labnexus-pro-3d74f` (default Firestore database).

### 1.2 Current Synchronization & Authentication Flow
- **Authentication:** Users register/sign in with Email OTP (`/api/auth/email/send-otp`, `/api/auth/verify-otp`, `/api/auth/user/register`). The Express server verifies the OTP, creates a session token hash in `db.userSessions`, and returns `{ user, token, labData }`.
- **Session Validation & Initial Load:** On startup or page reload, `LabContext.tsx` calls `/api/auth/session` and `/api/lab/data` using the bearer session token, hydrating the returned `labData` bucket into React state and user-scoped `localStorage`.
- **Cloud Save & Offline Queue:** Local changes trigger debounced `saveToCloud()` calls (`POST /api/lab/save` with `baseVersion` optimistic concurrency). When offline, mutations are encrypted with the user-bound AES-256-GCM key and stored in IndexedDB (`pathoxpert_cloud_sync_queue_v2_<userId>`), replaying automatically on reconnect.

### 1.3 Identified Gaps & Unsafe Synchronization Behaviors
1. **Gap 1 — Missing Automatic Multi-Device Background Polling (Device A ↔ Device B):**
   - `LabContext.tsx` currently fetches `/api/lab/data` only once at login/startup (or immediately after offline queue replay). If Device A and Device B are both logged into the same email account online, edits saved on Device A are not automatically pulled by Device B unless Device B manually reloads.
2. **Gap 2 — Incomplete 13-Category Sync Coverage (`license`, `usedKeys`, `userRole`, `users`, and IndexedDB letterhead persistence on Device B):**
   - `db.userLicenses[userId]` is not embedded in the `LabBucket` returned by `/api/auth/verify-otp`, `/api/auth/session`, `/api/lab/data`, or updated via `/api/lab/save`. Furthermore, `/api/auth/license-status` falls back to global `db.license` (`const lic = scopedLic || db.license`), and `hydrateUserLabData()` reads license/role/operators only from Device B's local storage.
   - When Device B receives a full data-URL `settings.letterheadUrl` from `/api/lab/data`, `hydrateUserLabData()` sets it in React state, and `storageManager.ts` replaces it with `__INDEXED_DB__` in `localStorage` without persisting the data URL into Device B's IndexedDB (`setUserLetterheadAsset(loggedUser.id, cleanLh)`). A subsequent reload on Device B can then fail to resolve `__INDEXED_DB__`.
3. **Gap 3 — Verified Email Identity Binding & Bucket Resolution Isolation:**
   - `resolveUserBucket(db, user)` and `/api/lab/save` stamp `userId` and `accountId`, but do not stamp the authenticated user's verified `email` identity (`email: normalizeEmail(user.email)`) on the cloud bucket and owned records.
   - `resolveUserBucket()` still checks legacy fallback keys (`cleanMobile`, `username`) for non-master users; new email-authenticated accounts must resolve strictly by canonical `user.id` and `user.accountId` (while preserving `usr-admin-master` and its existing buckets untouched).
4. **Gap 4 — Cloud Restore Gate Before Upload (`hasRestoredCloudWorkspaceRef`):**
   - In `LabContext.tsx`, if the initial `/api/lab/data` request fails transiently on a new device, `isInitialLoadRef.current` still flips to `false` in `finally`, which could allow `saveToCloud()` before initial cloud data restoration completes.
   - Also, when `initialUserId` is `null` before login, React state initializes with demo seed data (`INITIAL_PATIENTS`, `INITIAL_DOCTORS`, `INITIAL_REPORTS`). We must ensure unauthenticated/pre-hydration state never leaks demo seed records into an authenticated user's workspace or initial upload.
5. **Gap 5 — Silent Background Sync UI & Auto-Merge (User Preferences Confirmed):**
   - **UI Indicators:** Online sync banners/badges (`Header.tsx` `"Cloud Storage Active"` / `"Saving to Cloud..."` pill, `FirebaseCloudBridge.tsx` top recovery prompt and notice banners, `App.tsx` conflict banner, and `DesktopStatusBar.tsx` online sync text) must be hidden during normal online operation, showing **only a compact offline indicator when disconnected** (`!isOnline` or `cloudSyncStatus === 'offline'`).
   - **Conflict Resolution:** Concurrent multi-device edits (`409 VERSION_CONFLICT` or background poll delta) must **always auto-merge deterministically and silently in the background** using latest record timestamps (`updatedAt`) and tombstones, without showing confirmation popups or manual conflict banners.

---

## 2. Phased Implementation Plan

### Phase 1: Mandatory Pre-Change Backup & Integrity Verification
- Create a verified backup copy of `server-data/db.json` before any code modification.
- Record pre-change SHA-256 checksums for `server-data/db.json` and `firestore.rules`, along with exact user/bucket/record counts (verifying `usr-admin-master` preservation).
- Keep `firestore.rules` and active Firebase project configuration (`labnexus-pro-3d74f`) 100% untouched.

### Phase 2: Backend Account-Based Cloud Bucket & Identity Enforcement (`server.ts`)
- **Complete 13-Category `LabBucket` Schema:**
  - Extend `LabBucket` in `server.ts` to include and persist all 13 account-owned categories:
    1. `patients` (patients & patient history)
    2. `doctors`
    3. `tests` (tests & test parameters)
    4. `reports` (reports & report results)
    5. `reportBillingAmendments` (billing, payments & due amounts)
    6. `financialSessions` & `financialSessionArchives` (financial sessions & archives)
    7. `collectionCentres`
    8. `settings` (lab profile, branding, report templates, nested signatures, logos, and full `letterheadUrl`)
    9. `userRole` & `operators` (`users` list for the lab workstation)
    10. `license` & `usedKeys` (synchronized with `db.userLicenses[userId]`, isolated per account without global fallback leakage for standard users, while preserving `usr-admin-master` lifetime license)
    11. `language`
    12. `tombstones`
    13. Identity metadata: `userId`, `accountId`, `email` (verified normalized email from `req.auth.user`).
- **Strict Session Authority & Ownership Stamping:**
  - In `resolveUserBucket(db, user)` and `POST /api/lab/save`:
    - Always derive `ownerId = req.auth.user.id`, `accountId = req.auth.user.accountId`, and `email = normalizeEmail(req.auth.user.email)` from the authenticated session (`req.auth`), ignoring any mismatched browser-supplied `userId`.
    - Restrict legacy bucket candidate fallback (`default` / `admin`) strictly to `usr-admin-master` so every other user maps exclusively to `db.userLabData[user.id]`.
    - Stamp `{ userId: ownerId, accountId, email }` on the bucket and stamp `{ userId: ownerId, accountId }` on all owned entity records (`patients`, `doctors`, `tests`, `reports`, `collectionCentres`, `financialSessions`).
- **Empty New-Account Guarantee & Overwrite Guard:**
  - Ensure newly registered users via `/api/auth/verify-otp` and `/api/auth/user/register` start with a clean, empty bucket (`patients: []`, `doctors: []`, `reports: []`, `financialSessions: []`, `financialSessionArchives: {}`, `tombstones: {}`, and account-scoped settings/license).
  - Preserve `shouldBlockEmptyOverwrite()` in `POST /api/lab/save` so an unhydrated or empty device can never wipe non-empty cloud data.

### Phase 3: Client-Side Complete Restoration, Cloud-Restore Gate & Automatic Multi-Device Sync (`src/context/LabContext.tsx`)
- **Cloud-Restore-Before-Upload Gate (`hasRestoredCloudWorkspaceRef`):**
  - Track `restoredUserIdRef.current` in `LabContext.tsx`. Block automatic `saveToCloud()` uploads until initial cloud data restoration (`hydrateUserLabData` from login response or `GET /api/lab/data`) has succeeded for the active `currentUser.id` (unless replaying an already-authenticated encrypted offline queue for that exact `userId`).
  - When no user is logged in (`initialUserId === null`), initialize `patients`, `doctors`, and `reports` to empty arrays `[]` rather than demo seed arrays so demo records never leak into a newly authenticated session.
- **Full 13-Category Hydration & IndexedDB Letterhead Persistence (`hydrateUserLabData`):**
  - In `hydrateUserLabData()`, restore and persist to user-scoped storage:
    - `patients`, `doctors`, `tests`, `reports`, `collectionCentres`, `reportBillingAmendments`, `financialSessions`, `financialSessionArchives`, `tombstones`, `language`.
    - `settings` (including `branding`, `signatures`, `logos`, and immediately writing any full data-URL `letterheadUrl` to `setUserLetterheadAsset(loggedUser.id, cleanLh)` in IndexedDB so Device B retains the letterhead across reloads).
    - `license` and `usedKeys` (hydrating from `serverData.license` / `serverData.usedKeys` when present and writing to user-scoped `localStorage`).
    - `userRole` and `operators` (`users` list).
  - Include `license`, `usedKeys`, `userRole`, and `operators` in the `saveToCloud()` payload so changes on Device A propagate to Device B.
- **Silent Automatic Multi-Device Sync & Deterministic Auto-Merge:**
  - Add background synchronization polling in `LabContext.tsx` (every 8 seconds when online and authenticated, plus immediately on window `focus` and `visibilitychange` to `visible`).
  - When `GET /api/lab/data` returns `serverData.version > cloudVersionRef.current`:
    - If there are local unsaved edits (`hasLocalUnsavedChangesRef.current`), run `mergeWorkspaceThreeWay()` deterministically using latest timestamps (`updatedAt`) and tombstones, apply the merged state, and push the merged delta silently.
    - If there are no local unsaved edits, silently apply the incoming cloud state via `hydrateUserLabData(serverData, currentUser)` and update `cloudVersionRef.current` and `lastSyncedSnapshotRef.current`.
  - On `409 VERSION_CONFLICT` during `saveToCloud()` or offline queue replay:
    - Always auto-merge deterministically (`mergeWorkspaceThreeWay` with latest record timestamps + tombstones) and retry the save silently in the background without setting `syncConflictBanner` or interrupting the user.

### Phase 4: Silent UI & Offline-Only Indicator (`src/components/layout/Header.tsx`, `src/components/layout/DesktopStatusBar.tsx`, `src/components/common/FirebaseCloudBridge.tsx`, `src/App.tsx`)
- **`Header.tsx`:**
  - Hide the online cloud status pill (`"Cloud Storage Active"`, `"Saving to Cloud..."`, `"Local Cache Active"`).
  - Render **only** a compact offline indicator badge (`"Offline"`) when `!isOnline || cloudSyncStatus === 'offline'`.
- **`DesktopStatusBar.tsx`:**
  - Remove the online `"Online (Synced)"` / `"Online · Syncing..."` status indicator when online, showing the compact offline indicator only when `!isOnline || cloudSyncStatus === 'offline'`.
- **`FirebaseCloudBridge.tsx` & `App.tsx`:**
  - Keep `FirebaseCloudBridge` running silently in the background for optional Firestore mirroring when authenticated, and remove the top `"Firebase Cloud Recovery"` prompt banner, `bridgeNotice` toast banner, and `syncConflictBanner` popup.

### Phase 5: Automated Regression Testing & Final Verification
- Add comprehensive automated tests in `emailAccountCloudSync.regression.test.ts` covering:
  1. New user registration starts with an empty account (`0` patients, `0` doctors, `0` reports, `0` fabricated financial archive sessions).
  2. Multi-device login and automatic background sync across all 13 categories (Device A creates/updates patients, doctors, tests, reports, billing/payments, financial sessions/archives, collection centres, branding/signatures/letterhead, user role/operators, and license -> Device B automatically receives all updates in the background).
  3. Empty Device B login never overwrites existing cloud data from Device A.
  4. Concurrent edits on Device A and Device B auto-merge silently using latest timestamps and tombstones without data loss or conflict popups.
  5. Strict account isolation between User 1 (`email1`) and User 2 (`email2`), plus preservation of `usr-admin-master`.
- Run all existing regression suites (`phase1DataSafety.regression.test.ts`, `brandingStorage.regression.test.ts`, `dataSafetyIsolation.regression.test.ts`, `syncMergeAndConflict.regression.test.ts`, `firestore.rules.test.ts`), `tsc --noEmit`, and production Vite build (`npm run build`), then verify `server-data/db.json` and `firestore.rules` integrity.
