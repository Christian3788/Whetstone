# Whetstone Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Strict Single-Owner Isolation**: Every document under `/users/{userId}` and its subcollections (`sessions`, `messages`, `claims`, `contradictions`, `patterns`) belongs exclusively to `userId == request.auth.uid`. No user may read, list, create, update, or delete another user's records.
2. **Master Gate Existence**: No session, claim, contradiction, or pattern may be created unless the parent `/users/{userId}` document exists. No message may be created unless its parent `/users/{userId}/sessions/{sessionId}` exists and is owned by `request.auth.uid`.
3. **Verified Identity**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
4. **No Shadow Fields & Volumetric Caps**: Every create validates exact required and allowed keys (`hasAll` + `hasOnly`), exact types, and `.size()` caps matching `firebase-blueprint.json`. Every array (`assumptions`, `evidenceQuotes`) is strictly bounded in length and type-checked.
5. **Temporal Integrity**: `createdAt` must equal `request.time` on creation and remain immutable on update. `updatedAt` must equal `request.time` on both create and update.
6. **Terminal State Locking**: Once a contradiction is `owned`, a pattern is `resolved`, or a claim is `kept`/`broken`, no further updates are permitted on that document.
7. **Immutable Messages**: Sparring messages cannot be mutated after creation (`allow update: if false`).

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Path | Malicious Payload / Condition | Expected Result |
|---|---------------|-------------|-------------------------------|-----------------|
| 1 | Cross-User Read | `/users/victim/claims/c1` | Authenticated as `attacker`, `get` victim's claim | `PERMISSION_DENIED` |
| 2 | Unverified Email Write | `/users/u1/claims/c1` | `email_verified: false` creating valid claim | `PERMISSION_DENIED` |
| 3 | Shadow Field Injection | `/users/u1/claims/c1` | Valid claim + extra `isAdmin: true` field | `PERMISSION_DENIED` |
| 4 | Owner Spoofing | `/users/u1/sessions/s1` | `ownerId: "victim_uid"` under `/users/u1` | `PERMISSION_DENIED` |
| 5 | ID Poisoning | `/users/u1/claims/bad$id..` | Invalid regex characters / >128 char doc ID | `PERMISSION_DENIED` |
| 6 | Client Timestamp Forgery | `/users/u1/claims/c1` | `createdAt` set to past date instead of `request.time` | `PERMISSION_DENIED` |
| 7 | Orphaned Message Write | `/users/u1/sessions/missing/messages/m1` | Creating message when parent session does not exist | `PERMISSION_DENIED` |
| 8 | Terminal Contradiction Tampering | `/users/u1/contradictions/cnt1` | Updating `status` from `'owned'` back to `'unresolved'` | `PERMISSION_DENIED` |
| 9 | Array Overflow (DoW) | `/users/u1/patterns/p1` | `evidenceQuotes` array with 7 items (limit is 6) | `PERMISSION_DENIED` |
| 10 | Value Poisoning on Update | `/users/u1/claims/c1` | Updating whitelisted `status` field to integer `999` | `PERMISSION_DENIED` |
| 11 | Immutable Field Mutation | `/users/u1/sessions/s1` | Changing `sessionDateLabel` or `createdAt` during update | `PERMISSION_DENIED` |
| 12 | Blanket User Directory Scrape | `/users` | `list` query on `/users` collection | `PERMISSION_DENIED` |
