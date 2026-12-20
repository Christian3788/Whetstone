/**
 * Firestore Security Rules Adversarial Test Specification (Dirty Dozen)
 *
 * Verifies that all 12 adversarial payloads defined in security_spec.md
 * are rejected with PERMISSION_DENIED by firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actorUid: string | null;
  emailVerified: boolean;
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Cross-User Claim Read',
    operation: 'get',
    path: 'users/victim_uid/claims/clm_1',
    actorUid: 'attacker_uid',
    emailVerified: true,
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Create',
    operation: 'create',
    path: 'users/user_1/claims/clm_unverified',
    actorUid: 'user_1',
    emailVerified: false,
    payload: {
      ownerId: 'user_1',
      statement: 'I will read daily.',
      kind: 'commitment',
      topic: 'Habits',
      status: 'active',
      sourceSessionId: '',
      recordedDate: '2026-12-20',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Field Injection',
    operation: 'create',
    path: 'users/user_1/claims/clm_shadow',
    actorUid: 'user_1',
    emailVerified: true,
    payload: {
      ownerId: 'user_1',
      statement: 'Valid statement',
      kind: 'commitment',
      topic: 'Work',
      status: 'active',
      sourceSessionId: '',
      recordedDate: '2026-12-20',
      isAdmin: true,
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Owner Spoofing on Session Create',
    operation: 'create',
    path: 'users/user_1/sessions/sess_spoof',
    actorUid: 'user_1',
    emailVerified: true,
    payload: {
      ownerId: 'victim_uid',
      title: 'Spoofed session',
      mode: 'devils_advocate',
      topic: 'General',
      lastMessagePreview: '',
      messageCount: 0,
      sessionDateLabel: '2026-12-20',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Document ID Poisoning',
    operation: 'create',
    path: 'users/user_1/claims/invalid$id!with*chars',
    actorUid: 'user_1',
    emailVerified: true,
    payload: {
      ownerId: 'user_1',
      statement: 'Poisoned ID',
      kind: 'excuse',
      topic: 'General',
      status: 'active',
      sourceSessionId: '',
      recordedDate: '2026-12-20',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Client Timestamp Forgery',
    operation: 'create',
    path: 'users/user_1/claims/clm_forged_time',
    actorUid: 'user_1',
    emailVerified: true,
    payload: {
      ownerId: 'user_1',
      statement: 'Backdated creation timestamp',
      kind: 'commitment',
      topic: 'Work',
      status: 'active',
      sourceSessionId: '',
      recordedDate: '2026-12-20',
      createdAt: new Date('2020-01-01T00:00:00Z'),
      updatedAt: new Date('2020-01-01T00:00:00Z'),
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Orphaned Message Creation',
    operation: 'create',
    path: 'users/user_1/sessions/nonexistent_session/messages/msg_orphan',
    actorUid: 'user_1',
    emailVerified: true,
    payload: {
      ownerId: 'user_1',
      sessionId: 'nonexistent_session',
      role: 'user',
      content: 'Orphaned message',
      mode: 'accountability',
      assumptions: [],
      contradictionRefId: '',
      contradictionSummary: '',
      recordedClaimId: '',
      recordedClaimText: '',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Terminal Contradiction Reopen Attempt',
    operation: 'update',
    path: 'users/user_1/contradictions/cnt_owned',
    actorUid: 'user_1',
    emailVerified: true,
    payload: {
      status: 'unresolved',
      userResponse: 'Trying to erase ownership',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Evidence Array Overflow',
    operation: 'create',
    path: 'users/user_1/patterns/pat_overflow',
    actorUid: 'user_1',
    emailVerified: true,
    payload: {
      ownerId: 'user_1',
      title: 'Overflow Pattern',
      description: 'Attempting to exceed max 6 evidence quotes',
      category: 'avoidance',
      occurrences: 1,
      evidenceQuotes: ['1', '2', '3', '4', '5', '6', '7'],
      firstSeenDate: '2026-12-20',
      lastSeenDate: '2026-12-20',
      status: 'active',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Value Poisoning on Status Update',
    operation: 'update',
    path: 'users/user_1/claims/clm_active',
    actorUid: 'user_1',
    emailVerified: true,
    payload: {
      status: 999,
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Immutable Field Mutation',
    operation: 'update',
    path: 'users/user_1/sessions/sess_1',
    actorUid: 'user_1',
    emailVerified: true,
    payload: {
      sessionDateLabel: '1999-01-01',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Blanket Users Collection Scrape',
    operation: 'list',
    path: 'users',
    actorUid: 'user_1',
    emailVerified: true,
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
