# Security Specification — Habita Studio Firestore

## 1. Data Invariants
1. **Owner-Scoped Profiles (PII Isolation)**: Every `/users/{userId}` document contains PII (`email`, `phone`) and may only be read by `userId` (`request.auth.uid == userId`) or a verified admin (`isAdmin()`). `list` on `/users` is restricted exclusively to verified admins.
2. **No Self-Assigned Privileges**: Non-admin users creating `/users/{userId}` MUST set `role == 'user'` and `approvalStatus == 'pendente'`. Non-admin updates MUST NOT modify `role`, `approvalStatus`, `uid`, or `createdAt`.
3. **Bootstrapped Admin Verification**: Admin email `grupocassaminha@gmail.com` is trusted ONLY when `request.auth.token.email_verified == true`.
4. **Master Gate on Projects**: Every `/users/{userId}/projects/{projectId}` document requires its parent `/users/{userId}` to exist, requires `ownerId == userId`, and allows access only to `userId` or `isAdmin()`.
5. **Payment & Public Price Separation**: Unauthenticated visitors may read ONLY `/settings/public_plan` (`planPriceKz`). Full bank/Multicaixa/WhatsApp details in `/settings/payment` require `isSignedIn()` for `get`, and `isAdmin()` for writes.
6. **Immutable Ledger & Telemetry**: `/billing_entries` is strictly admin-only. `/app_install_events` allows authenticated verified users to `create` only records where `userId == request.auth.uid` and `createdAt == request.time`; only admins may read, list, or delete events.
7. **Temporal Integrity & Path Hardening**: Every single-document target enforces `isValidId(id)` (`^[a-zA-Z0-9_\\-]+$`, max 128 chars). Every `create` requires `createdAt == request.time` and `updatedAt == request.time`; every `update` requires `updatedAt == request.time` and preserves `createdAt`.

## 2. The "Dirty Dozen" Attack Payloads (Must Return `PERMISSION_DENIED`)
1. **Self-Admin Escalation on Create**: `{ uid: "alice", role: "admin", approvalStatus: "aprovado", ... }` -> Denied.
2. **Self-Approval Update**: Alice updates `/users/alice` with `{ approvalStatus: "aprovado", updatedAt: serverTimestamp() }` -> Denied.
3. **Shadow Ghost Field on Create**: Alice creates `/users/alice` with extra `{ isVerified: true }` -> Denied by `hasOnly(...)`.
4. **Cross-User PII Read**: Bob calls `get(/users/alice)` -> Denied.
5. **Unauthenticated User Scraping**: Guest calls `list(/users)` -> Denied.
6. **Spoofed Unverified Admin Email**: Token `{ email: "grupocassaminha@gmail.com", email_verified: false }` calls `list(/users)` -> Denied.
7. **Project Owner Spoofing**: Alice creates `/users/alice/projects/p1` with `{ ownerId: "bob", ... }` -> Denied.
8. **Orphan Project Write**: Alice creates `/users/alice/projects/p1` before `/users/alice` exists -> Denied by `exists(...)`.
9. **Oversized Poisoned String / ID**: Creating project with 200-char ID or 600KB `payloadJson` -> Denied by `isValidId` and `.size()`.
10. **Client-Forged Timestamp**: Creating project with `createdAt: new Date("2020-01-01")` -> Denied by `== request.time`.
11. **Non-Admin Payment Settings Tamper**: Alice updates `/settings/payment` changing `planPriceKz: 0` -> Denied.
12. **Fake Billing Entry**: Alice creates `/billing_entries/b1` with `{ userId: "alice", amountKz: 3500 }` -> Denied.
