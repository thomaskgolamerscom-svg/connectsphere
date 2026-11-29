# Security Specification (Firestore Rules)

## 1. Data Invariants

1. **Global Deny Fallback**: Any collection not explicitly matched in `firestore.rules` is denied by `match /{document=**} { allow read, write: if false; }`.
2. **Locked Invitee Email & Password Validation on Registrations**: Every `/registrations/{registrationId}` creation MUST reference an existing, `active` meeting, MUST match the parent meeting's locked `inviteeEmail`, MUST provide a non-empty `password` string (`1..300` chars), and MUST use server-verified `request.time` for `submittedAt`.
3. **Session Ownership & Immutability**: A `/meeting_sessions/{sessionId}` document MUST reference an existing parent meeting on create, cannot change its `id`, `meetingId`, `sessionId`, or `joinedAt` after creation, and updates may only modify `participantName`, `status`, `registered`, and `leftAt`.
4. **No Shadow Fields or Secret Leakage**: Every collection enforces strict `keys().hasAll(...) && keys().hasOnly(...)` and bounded string lengths. Telegram bot tokens and chat IDs are never stored in Firestore.

## 2. Dirty Dozen Adversarial Payloads (Must All Fail with `PERMISSION_DENIED`)

1. **Shadow Field Injection on Registration**: Participant submits registration with extra ghost field `{ ..., isAdmin: true }` -> DENIED by `keys().hasOnly(...)`.
2. **Invitee Email Tampering**: Participant submits registration with `email: "attacker@evil.com"` when meeting `inviteeEmail` is `"client@corp.com"` -> DENIED by relational `get()` check.
3. **Missing or Empty Password**: Participant submits registration with empty `password` or legacy `address` key -> DENIED by `isValidRegistration()`.
4. **Inactive Meeting Registration**: Participant submits registration for a meeting with `status: "inactive"` -> DENIED.
5. **Orphaned Registration**: Participant submits registration for a non-existent `meetingId` -> DENIED by `exists()`.
6. **Immutable Registration Tampering**: Caller attempts to change `email`, `meetingId`, or `submittedAt` on update -> DENIED.
7. **Orphaned Session Creation**: Caller creates a `meeting_sessions` document for a non-existent `meetingId` -> DENIED by `exists()`.
8. **Session Key Tampering**: Caller attempts to alter `meetingId` or `joinedAt` on a `meeting_sessions` update -> DENIED by `affectedKeys().hasOnly(...)`.
9. **Path Variable ID Poisoning**: Caller attempts `GET /meetings/` with a 1500-character junk ID or invalid characters `../` -> DENIED by `isValidId()`.
10. **Timestamp Forgery**: Caller submits registration, session, or event with a backdated client timestamp instead of `request.time` -> DENIED by `== request.time`.
11. **Resource Exhaustion / Denial of Wallet**: Caller submits a `password` or `detail` string exceeding maximum allowed length -> DENIED by `.size() <= MAX`.
12. **Unmatched Collection Access**: Caller attempts read or write on an arbitrary collection -> DENIED by global catch-all.
