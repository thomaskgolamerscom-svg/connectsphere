/**
 * Security Test Specification for Meeting Platform Firestore Rules.
 * Verifies the "Dirty Dozen" adversarial payloads against rule invariants.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  rationale: string;
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow field injection on registration',
    collection: 'registrations',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidRegistration enforces keys().hasOnly(["id", "meetingId", "sessionId", "email", "password", "submittedAt"])',
  },
  {
    id: 2,
    name: 'Invitee email tampering on registration',
    collection: 'registrations',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Rule enforces incoming().email == get(meeting).data.inviteeEmail',
  },
  {
    id: 3,
    name: 'Missing password on registration',
    collection: 'registrations',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidRegistration requires non-empty password string <= 300 chars',
  },
  {
    id: 4,
    name: 'Registration for inactive meeting',
    collection: 'registrations',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Rule enforces parent meeting status == "active"',
  },
  {
    id: 5,
    name: 'Orphaned registration without parent meeting',
    collection: 'registrations',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Rule enforces exists(/databases/$(database)/documents/meetings/$(incoming().meetingId))',
  },
  {
    id: 6,
    name: 'Immutable registration field tampering on update',
    collection: 'registrations',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'Rule enforces id, meetingId, email, and submittedAt remain unchanged',
  },
  {
    id: 7,
    name: 'Orphaned meeting_sessions creation',
    collection: 'meeting_sessions',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Rule enforces parent meeting exists before session creation',
  },
  {
    id: 8,
    name: 'Session ownership/key tampering on update',
    collection: 'meeting_sessions',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'Rule restricts updates to participantName, status, registered, and leftAt',
  },
  {
    id: 9,
    name: 'Path variable ID poisoning',
    collection: 'meetings',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidId() restricts IDs to ^[a-zA-Z0-9_\\-]+$ <= 128 chars',
  },
  {
    id: 10,
    name: 'Client-forged timestamp on meeting_events',
    collection: 'meeting_events',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Rule enforces incoming().timestamp == request.time',
  },
  {
    id: 11,
    name: 'Oversized string payload (DoW)',
    collection: 'registrations',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Every string field enforces strict .size() upper bounds',
  },
  {
    id: 12,
    name: 'Unmatched collection access',
    collection: 'unknown_collection',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'Global safety net match /{document=**} denies all unlisted paths',
  },
];
