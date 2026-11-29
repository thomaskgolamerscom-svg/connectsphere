# ConnectSphere Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Administrator Isolation**: Only verified administrators (`email_verified == true` and either bootstrapped owner email or an existing `/administrators/{uid}` document) may list meetings, read PII (`registrations`, `meeting_events`, `notification_logs`, `meeting_sessions`), or create/modify/delete meetings and `platform_settings`.
2. **Unpredictable Invitation Access**: Participants without admin credentials may `get` a single `/meetings/{meetingId}` document ONLY when possessing its random `meetingId`, and are strictly denied `list` access across `/meetings`.
3. **Locked Invitee Email & Consent Integrity**: Every `/registrations/{registrationId}` creation MUST reference an existing, `active` meeting, MUST have `consentAccepted == true`, MUST match the parent meeting's locked `inviteeEmail`, and MUST use server-verified `request.time`.
4. **Session Ownership & Immutability**: A `/meeting_sessions/{sessionId}` document cannot change its `meetingId`, `sessionId`, or `joinedAt` after creation, and non-admins may only update `participantName`, `status`, `registered`, and `leftAt`.
5. **No Shadow Fields or Secret Leakage**: Every collection enforces strict `keys().hasAll(...) && keys().hasOnly(...)` and bounded string lengths. Telegram bot tokens and chat IDs are never stored in Firestore.

## 2. Dirty Dozen Adversarial Payloads (Must All Fail with `PERMISSION_DENIED`)

1. **Unauthenticated Admin Write**: `POST /administrators/evil_uid` with `{ uid: "evil_uid", role: "owner" }` by unauthenticated caller -> DENIED.
2. **Self-Promotion / Privilege Escalation**: Signed-in non-admin user attempts `CREATE /administrators/{myUid}` with `role: "owner"` -> DENIED.
3. **Email Spoofing (Unverified Email)**: Caller with `email_verified: false` matching admin email attempts `CREATE /meetings/abc12345` -> DENIED.
4. **Meeting Scraping (List Enumeration)**: Unauthenticated or non-admin user executes `LIST /meetings` -> DENIED.
5. **PII Scraping (Registrations Read)**: Non-admin user executes `GET /registrations/{id}` or `LIST /registrations` -> DENIED.
6. **Shadow Field Injection on Registration**: Participant submits registration with extra ghost field `{ ..., isAdmin: true }` -> DENIED by `keys().hasOnly(...)`.
7. **Invitee Email Tampering**: Participant submits registration with `email: "attacker@evil.com"` when meeting `inviteeEmail` is `"client@corp.com"` -> DENIED by relational `get()` check.
8. **Missing Consent Bypass**: Participant submits registration with `consentAccepted: false` -> DENIED.
9. **Inactive Meeting Registration**: Participant submits registration for a meeting with `status: "inactive"` -> DENIED.
10. **Path Variable ID Poisoning**: Caller attempts `GET /meetings/` with a 1500-character junk ID or special characters `../` -> DENIED by `isValidId()`.
11. **Timestamp Forgery**: Caller submits registration or meeting event with a backdated client timestamp instead of `request.time` -> DENIED by `== request.time`.
12. **Resource Exhaustion / Denial of Wallet**: Caller submits a `fullName` or `detail` string exceeding maximum allowed byte length -> DENIED by `.size() <= MAX`.
