/**
 * Phase 0 Security TDD Test Suite for دفتر العيلة Firestore Rules.
 * Verifies all 12 "Dirty Dozen" adversarial payloads are rejected with PERMISSION_DENIED.
 *
 * Run against Firestore Emulator with @firebase/rules-unit-testing when testing locally.
 */

export interface DirtyDozenCase {
  id: string;
  name: string;
  actor: { uid: string; email: string; email_verified: boolean };
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 'P1',
    name: 'Cross-User PII Read',
    actor: { uid: 'userB', email: 'b@example.com', email_verified: true },
    operation: 'get',
    path: '/users/userA',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P2',
    name: 'Unverified Email Write',
    actor: { uid: 'userUnverified', email: 'u@example.com', email_verified: false },
    operation: 'create',
    path: '/users/userUnverified',
    payload: {
      uid: 'userUnverified',
      email: 'u@example.com',
      displayName: 'Unverified',
      familyId: '',
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP'
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P3',
    name: 'Collection Enumeration (List Invite Codes)',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'list',
    path: '/familyInvites',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P4',
    name: 'Shadow Field Injection on User Create',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: '/users/userA',
    payload: {
      uid: 'userA',
      email: 'a@example.com',
      displayName: 'Abu Ali',
      familyId: '',
      isAdmin: true,
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP'
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P5',
    name: 'Identity Spoofing on Family Create',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: '/families/fam_001',
    payload: {
      familyId: 'fam_001',
      name: 'بيت مزور',
      ownerId: 'userB',
      inviteCode: 'AB12CD34',
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP'
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P6',
    name: 'Self-Assigned Owner Privilege Escalation',
    actor: { uid: 'userB', email: 'b@example.com', email_verified: true },
    operation: 'create',
    path: '/families/fam_001/members/userB',
    payload: {
      uid: 'userB',
      familyId: 'fam_001',
      displayName: 'Intruder',
      role: 'owner',
      inviteCodeUsed: 'AB12CD34',
      joinedAt: 'SERVER_TIMESTAMP'
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P7',
    name: 'Forged Join Without Valid Invite Code',
    actor: { uid: 'userB', email: 'b@example.com', email_verified: true },
    operation: 'create',
    path: '/families/fam_001/members/userB',
    payload: {
      uid: 'userB',
      familyId: 'fam_001',
      displayName: 'Intruder',
      role: 'member',
      inviteCodeUsed: 'FAKE9999',
      joinedAt: 'SERVER_TIMESTAMP'
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P8',
    name: 'Cross-Family Domain Access (Master Gate Bypass)',
    actor: { uid: 'outsiderC', email: 'c@example.com', email_verified: true },
    operation: 'get',
    path: '/families/fam_001/domains/shopping_kitchen',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P9',
    name: 'Client Timestamp Forgery',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: '/families/fam_001/domains/finance',
    payload: {
      domainId: 'finance',
      familyId: 'fam_001',
      payload: { bills: [] },
      updatedBy: 'userA',
      updatedByName: 'Abu Ali',
      version: 1,
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z'
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P10',
    name: 'ID Poisoning & Disallowed Domain Key',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: '/families/fam_001/domains/arbitrary_unlisted_domain',
    payload: {
      domainId: 'arbitrary_unlisted_domain',
      familyId: 'fam_001',
      payload: {},
      updatedBy: 'userA',
      updatedByName: 'Abu Ali',
      version: 1,
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP'
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P11',
    name: 'Immutable Field Tampering on Domain Update',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'update',
    path: '/families/fam_001/domains/finance',
    payload: {
      familyId: 'fam_hijacked',
      payload: { bills: [] },
      updatedBy: 'userA',
      updatedByName: 'Abu Ali',
      version: 2,
      updatedAt: 'SERVER_TIMESTAMP'
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P12',
    name: 'Value Poisoning (Oversized String / Wrong Type on Allowed Key)',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'update',
    path: '/families/fam_001/domains/shopping_kitchen',
    payload: {
      payload: 'NOT_A_MAP_JSON_STRING',
      updatedBy: 'userA',
      updatedByName: 'x'.repeat(500),
      version: 2,
      updatedAt: 'SERVER_TIMESTAMP'
    },
    expected: 'PERMISSION_DENIED'
  }
];
