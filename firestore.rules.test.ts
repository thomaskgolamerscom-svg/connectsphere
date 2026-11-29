/**
 * Phase 0 Security Test Specification for ConnectSphere Firestore Rules.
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
    name: 'Unauthenticated admin creation',
    collection: 'administrators',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isAdmin() requires verified auth token',
  },
  {
    id: 2,
    name: 'Non-admin self-promotion',
    collection: 'administrators',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Caller must already pass isAdmin()',
  },
  {
    id: 3,
    name: 'Unverified email spoofing',
    collection: 'meetings',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isVerifiedEmail() enforces request.auth.token.email_verified == true',
  },
  {
    id: 4,
    name: 'Unauthorized meeting list scraping',
    collection: 'meetings',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    rationale: 'allow list requires isAdmin()',
  },
  {
    id: 5,
    name: 'Unauthorized registration PII read',
    collection: 'registrations',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'allow get, list require isAdmin()',
  },
  {
    id: 6,
    name: 'Shadow field injection on registration',
    collection: 'registrations',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidRegistration enforces keys().hasOnly(...)',
  },
  {
    id: 7,
    name: 'Invitee email tampering',
    collection: 'registrations',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Rule enforces incoming().email == get(meeting).data.inviteeEmail',
  },
  {
    id: 8,
    name: 'Registration without explicit consent',
    collection: 'registrations',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidRegistration enforces consentAccepted == true',
  },
  {
    id: 9,
    name: 'Registration for inactive meeting',
    collection: 'registrations',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Rule enforces parent meeting status == "active"',
  },
  {
    id: 10,
    name: 'Path variable ID poisoning',
    collection: 'meetings',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidId() restricts IDs to ^[a-zA-Z0-9_\\-]+$ <= 128 chars',
  },
  {
    id: 11,
    name: 'Client-forged timestamp',
    collection: 'meeting_events',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Rule enforces incoming().timestamp == request.time',
  },
  {
    id: 12,
    name: 'Oversized string payload (DoW)',
    collection: 'registrations',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Every string field enforces strict .size() upper bounds',
  },
];
