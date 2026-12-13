# LabNexus Pro — Firestore Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **Master Workspace Gate**: No clinical or configuration document (`patients`, `doctors`, `tests`, `reports`, `sessions`, `settings`, `private`) can be created or updated unless the parent `/users/{userId}` workspace document exists (`exists(...)` or `existsAfter(...)` within the same atomic batch).
2. **Ownership & Email Verification**: All standard writes and reads require `request.auth != null && request.auth.token.email_verified == true`. A user may only access `/users/{userId}` where `request.auth.uid == userId` (or an explicitly verified Admin).
3. **Immutable Identity & Temporal Integrity**: `uid` and `createdAt` cannot be modified after creation (`createdAt == request.time` on create; `updatedAt == request.time` on create/update; `createdAt == existing().createdAt` and `uid == existing().uid` on update).
4. **PII Isolation**: Sensitive owner PII (`email`, `phone`, `address`) is split into `/users/{userId}/private/profile` and restricted solely to `isOwner(userId)`.
5. **Terminal State Locking**: Once a `PathologyReportRecord` reaches `status == 'Verified'`, updates by regular users are rejected unless performed by a verified Admin (`isAdmin()`).
6. **Privilege Escalation Prevention**: Client writes to `/admins/{adminId}` are strictly denied (`if false`), and workspace creation forbids self-assigning `role == 'SUPER_ADMIN'`.
7. **Strict Keys & Size Boundaries**: Every `create` enforces `hasAll` + `hasOnly`; every `update` enforces `affectedKeys().hasOnly(...)`; every string/array/ID is size-bounded and regex-checked (`^[a-zA-Z0-9_\-]+$`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Write**: `request.auth == null` creating `/users/u1/patients/p1` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: `request.auth.token.email == 'shilusingh987@gmail.com'` with `email_verified == false` reading `/users/other` -> `PERMISSION_DENIED`.
3. **Identity Spoofing**: User `u1` creating `/users/u1/patients/p1` with `uid: 'u2'` -> `PERMISSION_DENIED`.
4. **Cross-Tenant Read/List**: User `u1` querying `/users/u2/patients` -> `PERMISSION_DENIED`.
5. **Ghost / Shadow Field Injection**: User `u1` adding `isVerified: true` or `adminOverride: true` to `/users/u1/reports/r1` -> `PERMISSION_DENIED`.
6. **Admin Privilege Escalation**: User `u1` creating `/admins/u1` or setting `role: 'SUPER_ADMIN'` in `/users/u1` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: Creating `/users/u1/patients/` with a 300-character or special-char ID (`../../evil`) -> `PERMISSION_DENIED`.
8. **Orphaned Sub-Record**: Creating `/users/u1/patients/p1` when `/users/u1` does not exist (and is not created in same batch) -> `PERMISSION_DENIED`.
9. **Client Timestamp Tampering**: Creating a record with `createdAt: '2020-01-01T00:00:00Z'` instead of `request.time` -> `PERMISSION_DENIED`.
10. **Immutable Field Mutation**: Updating `uid` or `createdAt` on an existing `/users/u1/doctors/d1` -> `PERMISSION_DENIED`.
11. **Terminal Verified Report Tampering**: Non-admin attempting to alter amounts/results on a report with `existing().status == 'Verified'` -> `PERMISSION_DENIED`.
12. **PII Leak / Oversized Payload**: Non-owner reading `/users/u2/private/profile`, or submitting a `4MB` / `>4000` char `comments` string -> `PERMISSION_DENIED`.
