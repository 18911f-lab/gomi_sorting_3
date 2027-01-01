# Security Specification — 分別ダンク DX (Firestore)

## 1. Data Invariants
- Guests (unauthenticated users) can **play the game** and **read** the public `/scores` leaderboard, but **cannot write** to `/scores`, `/reports`, or `/rateLimits`.
- All write operations by regular players require a verified signed-in Google account (`request.auth != null && request.auth.token.email_verified == true`).
- `/reports/{reportId}` stores player reports with NO PII (no email, phone, or address).
  - Every `create` requires `isValidId(reportId)`, exact schema keys, `status == 'open'`, `createdAt == request.time`, `reporterUid == request.auth.uid`, and an atomic update to `/rateLimits/{uid}` setting `lastReportAt == request.time` (>= 30s after previous).
  - `get` / `list` restricted to verified admins (`isAdmin()`) or the owner (`reporterUid == request.auth.uid`).
  - `update` restricted to verified admins transitioning `status` from `'open'` to `'resolved'` only; terminal once `'resolved'`.
  - `delete` restricted to verified admins.
- `/scores/{scoreId}` stores publicly readable immutable leaderboard entries with NO PII.
  - Every `create` requires `isValidId(scoreId)`, exact schema keys, `ownerUid == request.auth.uid`, `createdAt == request.time`, exact rank match (`isValidScoreRank`), combo consistency (`score > 0 => maxCombo >= 1`, `accuracy > 0 => maxCombo >= 1`, `score == 0 => maxCombo == 0`), exact server JST `dateKey` for `daily` mode, and an atomic update to `/rateLimits/{uid}` setting `lastScoreAt == request.time` (>= 20s after previous).
  - `update` is forbidden; `delete` restricted to verified admins.
- `/rateLimits/{userId}` stores only `{ ownerUid, lastScoreAt, lastReportAt }`.
  - `get` only by verified owner (`userId == request.auth.uid`); `list` and `delete` forbidden.
  - `create` requires one timestamp == `request.time` and the other == sentinel `2000-01-01T00:00:00Z`.
  - `update` allows only changing `lastScoreAt` (with >= 20s elapsed) OR `lastReportAt` (with >= 30s elapsed), strictly set to `request.time`.
- `/admins/{adminId}` is completely locked (`allow read, write: if false;`).
- All other paths default-deny.

## 2. Adversarial Payloads
1. **Guest Score/Report Write**: unauthenticated `create` on `/scores` or `/reports` -> DENIED (`isVerifiedUser()`).
2. **Unverified Email Write**: `email_verified: false` -> DENIED (`isVerifiedUser()`).
3. **Bypassed Rate Limit (missing batch write)**: `create /scores/{id}` without updating `/rateLimits/{uid}` -> DENIED (`getAfter().data.lastScoreAt == request.time`).
4. **Rapid Score Spam (< 20s)**: second `create /scores/{id}` within 20s -> DENIED (`request.time >= existing().lastScoreAt + duration.value(20, 's')`).
5. **Rapid Report Spam (< 30s)**: second `create /reports/{id}` within 30s -> DENIED (`request.time >= existing().lastReportAt + duration.value(30, 's')`).
6. **Spoofed Past/Future Daily `dateKey`**: `mode: 'daily', dateKey: '2025-01-01'` -> DENIED (`incoming().dateKey == jstDateKey(request.time)`).
7. **Tampered Score vs Combo**: `score: 5000, maxCombo: 0` or `accuracy: 80, maxCombo: 0` -> DENIED (`isValidScore`).
8. **Shadow Field Injection**: `{ ...validScore, isAdmin: true }` -> DENIED (`hasOnly`).
9. **Spoofed Owner/Reporter UID**: `ownerUid: 'other-uid'` -> DENIED (`== request.auth.uid`).
10. **RateLimit Cross-User Read/Write**: reading/updating `/rateLimits/{otherUid}` -> DENIED.
11. **Admin Email Case / Unverified Spoof**: `email_verified: false` with admin email -> DENIED.
12. **Terminal Report Re-open**: admin flipping `'resolved'` back to `'open'` -> DENIED.
