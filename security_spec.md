# Security Specification — 分別ダンク DX (Firestore)

## 1. Data Invariants
- `/reports/{reportId}` stores anonymous or signed-in player reports with NO PII (no email, phone, or address).
- Every `create` on `/reports/{reportId}` MUST:
  - Have a valid document ID matching `^[a-zA-Z0-9_\-]+$` (length <= 128).
  - Contain exactly the required schema keys (`kind`, `itemName`, `message`, `env`, `status`, `createdAt`, `reporterUid`).
  - Set `status` to `'open'` and `createdAt` to `request.time`.
  - Set `reporterUid` to `''` for guests, or strictly `request.auth.uid` for signed-in users.
- Reading (`get`, `list`) `/reports` is strictly restricted to verified admins (`isAdmin()`) or the authenticated submitter querying their own `reporterUid`.
- Updating `/reports/{reportId}` is strictly restricted to verified admins (`isAdmin()`) transitioning `status` from `'open'` to `'resolved'` only; once `'resolved'`, the document is terminal and locked from further updates.
- Deleting `/reports/{reportId}` is strictly restricted to verified admins (`isAdmin()`).
- `/admins/{adminId}` is completely locked (`allow read, write: if false;`) from all client SDK calls.
- All other paths default-deny via `match /{document=**} { allow read, write: if false; }`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Create**: `{ ...validReport, isAdmin: true }` -> DENIED (`hasOnly` check).
2. **Pre-Resolved Status on Create**: `{ ...validReport, status: "resolved" }` -> DENIED (`status == 'open'`).
3. **Spoofed Past Timestamp on Create**: `{ ...validReport, createdAt: "2020-01-01T00:00:00Z" }` -> DENIED (`createdAt == request.time`).
4. **Spoofed Reporter UID on Create (Guest)**: `{ ...validReport, reporterUid: "victim-uid" }` -> DENIED (`reporterUid == ''` when unauthenticated).
5. **Spoofed Reporter UID on Create (Signed-In Other User)**: `{ ...validReport, reporterUid: "other-uid" }` -> DENIED (`reporterUid == request.auth.uid`).
6. **Oversized Message (> 600 chars)**: `{ ...validReport, message: "a".repeat(601) }` -> DENIED (`message.size() <= 600`).
7. **Empty/Short Message (< 4 chars)**: `{ ...validReport, message: "abc" }` -> DENIED (`message.size() >= 4`).
8. **Invalid Kind Enum**: `{ ...validReport, kind: "spam" }` -> DENIED (`kind in ['sorting', 'bug', 'idea']`).
9. **ID Poisoning on Create**: document ID `bad/id$with*chars` or >128 chars -> DENIED (`isValidId(reportId)`).
10. **Unverified Admin Email Spoof**: read `/reports` with `email: "ktokmbk@gmail.com"` and `email_verified: false` -> DENIED (`email_verified == true`).
11. **Non-Admin Blanket List / PII Scraping**: `list /reports` without `where('reporterUid', '==', uid)` -> DENIED (`isAdmin() || resource.data.reporterUid == request.auth.uid`).
12. **Terminal State Re-open / Field Tampering on Update**: admin changes `message` or flips `'resolved'` back to `'open'` -> DENIED (`affectedKeys().hasOnly(['status']) && existing().status == 'open' && incoming().status == 'resolved'`).

## 3. Role Mapping
- Master allowlist: `/admins/{adminId}` (console-managed) + bootstrapped verified emails (`ktokmbk@gmail.com`, `18911f@gmail.com`, `17011f@gmail.com`).
- Guests & Players: append-only `create` on `/reports/{reportId}` (with signed-in players also able to read their own submitted reports).
- Admins: full moderation (`get`, `list`, resolve `update`, `delete`) on `/reports/{reportId}` and `delete` moderation on `/scores/{scoreId}`.

## 4. Leaderboard (`/scores/{scoreId}`) Invariants
- No PII stored (display nickname, mode, YYYY-MM-DD dateKey, score, rank, maxCombo, accuracy, catPresetId, ownerUid, server createdAt).
- Scores are strictly immutable (`allow update: if false;`) and bounded (`0 <= score <= 50000`, `0 <= maxCombo <= 200`, `0 <= accuracy <= 100`, `1 <= playerName <= 16` non-whitespace).
- `rank` must match the exact threshold table in `src/game/types.ts -> getRankThresholds(mode)` for the submitted `mode` and `score` (`isValidScoreRank`).
- Zero-score submissions cannot report `maxCombo > 0`.
- Signed-in users must attribute `ownerUid == request.auth.uid` (and `reporterUid == request.auth.uid` on `/reports`); guests must send empty strings (`''`).
- Public `list` rules explicitly validate `resource.data.mode in ['standard', 'hard', 'blitz', 'daily']`.
- Only verified admins can `delete` entries.
