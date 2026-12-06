# Security Specification — دفتر العيلة (Family Notebook Cloud Sync)

## 1. Data Invariants

1. **Global Default Deny**: Any path not explicitly matched is denied for both read and write.
2. **PII Isolation**: User email addresses exist ONLY inside `/users/{userId}` and are readable/writable strictly by `request.auth.uid == userId`. No `list` access is allowed on any collection.
3. **Verified Identity Mandate**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
4. **Master Gate Membership**: Every document under `/families/{familyId}/domains/{domainId}` requires the parent `/families/{familyId}` document to exist AND requires active membership in `/families/{familyId}/members/{request.auth.uid}`. Removing a member document revokes all access synchronously.
5. **Invite-Proof Joining & Role Integrity**:
   - A user creating a family can only set `ownerId == request.auth.uid` and `role == 'owner'`.
   - A user joining an existing family can ONLY assign themselves `role == 'member'` and MUST provide an `inviteCodeUsed` matching an existing `/familyInvites/{inviteCode}` document whose `familyId` matches `{familyId}`.
   - Users can never escalate their own role from `'member'` to `'owner'`.
6. **Immutable Anchors & Server Timestamps**: `ownerId`, `familyId`, `domainId`, `uid`, and `createdAt` are strictly immutable after creation. All `createdAt`, `updatedAt`, and `joinedAt` timestamps must strictly equal `request.time`.
7. **Volumetric & Key Hardening**: All document IDs are validated with `isValidId()` (alphanumeric/dash/underscore, max 128 chars). Every string enforces explicit `.size()` bounds. Strict `keys().hasAll(...)` / `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)` prevent shadow fields.

---

## 2. The "Dirty Dozen" Attack Payloads

1. **P1 — Cross-User PII Read**: Authenticated user B attempts `get` on `/users/{userA}` to steal User A's email. -> **MUST DENY**.
2. **P2 — Unverified Email Spoof Write**: Authenticated user with `email_verified: false` attempts to create `/users/{uid}` or `/families/{familyId}`. -> **MUST DENY**.
3. **P3 — Collection Enumeration (Blanket List)**: Authenticated user attempts `list` on `/users`, `/families`, `/familyInvites`, `/families/{fid}/members`, or `/families/{fid}/domains`. -> **MUST DENY**.
4. **P4 — Shadow Field Injection**: Authenticated owner attempts to create `/users/{uid}` with an extra ghost field `{ isAdmin: true }`. -> **MUST DENY**.
5. **P5 — Identity Spoofing on Family Create**: User A attempts to create `/families/fam_1` with `ownerId: "userB"`. -> **MUST DENY**.
6. **P6 — Self-Assigned Owner Privilege Escalation**: User B joins User A's family with a valid invite code but tries to write `role: "owner"` in `/families/{fid}/members/{userB}`. -> **MUST DENY**.
7. **P7 — Forged Join Without Valid Invite Code**: User B tries to add themselves to `/families/{fid}/members/{userB}` with `inviteCodeUsed: "FAKE9999"` that does not match `/familyInvites/FAKE9999`. -> **MUST DENY**.
8. **P8 — Cross-Family Domain Read/Write (Bypassing Master Gate)**: User C (not in `/families/{fid}/members`) attempts `get` or `create`/`update` on `/families/{fid}/domains/shopping_kitchen`. -> **MUST DENY**.
9. **P9 — Client Timestamp Forgery**: Valid family member attempts to create or update `/families/{fid}/domains/finance` with a backdated timestamp instead of `request.time`. -> **MUST DENY**.
10. **P10 — Resource / ID Poisoning**: Authenticated user attempts to create a document with a 200-char junk ID or invalid characters (`../evil`) or an unknown `domainId: "evil_domain"`. -> **MUST DENY**.
11. **P11 — Immutable Field Tampering on Update**: Valid family member attempts to update `/families/{fid}/domains/finance` while mutating `createdAt` or `familyId`, or non-owner attempts to mutate `ownerId` on `/families/{fid}`. -> **MUST DENY**.
12. **P12 — Value Poisoning on Allowed Update Key**: Valid family member attempts to update `/families/{fid}/domains/shopping_kitchen` with `updatedByName` set to a 500-char string or `payload` set to a raw string instead of a map. -> **MUST DENY**.
