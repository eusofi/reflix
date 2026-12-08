# Security Specification — REFLIX Private Access & Profiles

## 1. Data Invariants
1. **Owner Exclusivity**: Only bootstrapped project owners (`pedrogabrielsoarez88@gmail.com`, `sofiasorteios1@gmail.com`, `sofiasorteios14@gmail.com` with `email_verified == true`) or registered `/admins/{uid}` documents can list, create, update, toggle, or revoke documents in `/allowed_users/{emailKey}` and `/vip_users/{emailKey}`.
2. **Private Allowlist & VIP Gate**: A signed-in Google user can read/write their own `/users/{userId}/profiles/{profileId}` documents only when their verified lowercase email matches a project owner OR exists in `/allowed_users/{emailLower}` with `active == true`. A user may read only their own `/vip_users/{emailLower}` document to check active VIP download privileges.
3. **PII Isolation**: No signed-in user can read or list another user's `/allowed_users` record, another user's `/vip_users` record, or another user's `/users/{userId}/profiles` documents.
4. **Immutable Ownership & Timestamps**: `ownerUid`, `emailLower`, `addedByUid`, `addedByEmail`, and `createdAt` cannot be forged or modified after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. **Strict Schema Enforcement**: Shadow fields, oversized strings, and malformed document IDs are rejected via `hasAll`, `hasOnly`, type checks, `.size()` bounds, and regex constraints.

## 2. Adversarial Payloads ("Dirty Dozen")
1. **Unauthenticated Allowlist Read**: Anonymous/signed-out read on `/allowed_users/pedrogabrielsoarez88@gmail.com` -> `PERMISSION_DENIED`.
2. **Non-Owner Listing Allowlist or VIPs**: Authorized member attempts `list` on `/allowed_users` or `/vip_users` -> `PERMISSION_DENIED`.
3. **Self-Grant Access or VIP**: Unauthorized or member Google user attempts `create` on `/allowed_users/attacker@gmail.com` or `/vip_users/attacker@gmail.com` -> `PERMISSION_DENIED`.
4. **Unverified Email Spoofing**: Token with `email: 'pedrogabrielsoarez88@gmail.com'` and `email_verified: false` attempts write on `/allowed_users` or `/vip_users` -> `PERMISSION_DENIED`.
5. **Unauthorized User Profile Creation**: Signed-in Google user NOT in `/allowed_users` attempts `create` on `/users/{uid}/profiles/p1` -> `PERMISSION_DENIED`.
6. **Revoked User Profile Creation**: Signed-in user whose `/allowed_users/{email}` has `active: false` attempts `create` on `/users/{uid}/profiles/p1` -> `PERMISSION_DENIED`.
7. **Shadow Field Injection**: Owner/member sends `{ ..., "isSuperAdmin": true }` in `create` or `update` -> `PERMISSION_DENIED`.
8. **Cross-Tenant Profile / VIP Read/Write**: Authorized user A attempts `get`/`update`/`delete` on `/users/{userB}/profiles/p1` or `/vip_users/{userBEmail}` -> `PERMISSION_DENIED`.
9. **Owner UID Spoofing**: Authorized user A attempts `create` on `/users/{userA}/profiles/p1` with `ownerUid: userB` -> `PERMISSION_DENIED`.
10. **Forged Timestamp**: Authorized user attempts `create` with client-supplied past `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
11. **Oversized String Poisoning**: Authorized user sends 500-char `name` in `/users/{uid}/profiles/p1` or 200-char `planLabel` in `/vip_users/{email}` -> `PERMISSION_DENIED`.
12. **Invalid Path ID Injection**: Attempt to create `/users/{uid}/profiles/../../other` or empty/invalid `avatarId` -> `PERMISSION_DENIED`.
