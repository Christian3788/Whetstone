import type { Timestamp } from 'firebase/firestore';

export type SparringMode = 'devils_advocate' | 'steelman' | 'accountability';

export type ClaimKind = 'commitment' | 'value' | 'excuse' | 'assumption' | 'decision';
export type ClaimStatus = 'active' | 'kept' | 'broken' | 'revised';

export type ContradictionSeverity = 'minor' | 'notable' | 'blatant';
export type ContradictionStatus = 'unresolved' | 'owned' | 'disputed';

export type PatternCategory =
  | 'avoidance'
  | 'rationalization'
  | 'people_pleasing'
  | 'perfectionism'
  | 'shifting_goalposts'
  | 'blind_spot';

export type PatternStatus = 'active' | 'acknowledged' | 'resolved';

export type WorkspaceView = 'sparring' | 'contradictions' | 'patterns' | 'record';

export interface ExposedAssumption {
  assumption: string;
  counterpoint: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  defaultMode: SparringMode;
  sampleLoaded: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SparringSession {
  id: string;
  ownerId: string;
  title: string;
  mode: SparringMode;
  topic: string;
  lastMessagePreview: string;
  messageCount: number;
  sessionDateLabel: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SparringMessage {
  id: string;
  ownerId: string;
  sessionId: string;
  role: 'user' | 'advocate';
  content: string;
  mode: SparringMode;
  assumptions: ExposedAssumption[];
  contradictionRefId: string;
  contradictionSummary: string;
  recordedClaimId: string;
  recordedClaimText: string;
  createdAt?: Timestamp;
}

export interface MemoryClaim {
  id: string;
  ownerId: string;
  statement: string;
  kind: ClaimKind;
  topic: string;
  status: ClaimStatus;
  sourceSessionId: string;
  recordedDate: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ContradictionRecord {
  id: string;
  ownerId: string;
  pastClaimId: string;
  pastQuote: string;
  pastDate: string;
  newQuote: string;
  newDate: string;
  verdict: string;
  severity: ContradictionSeverity;
  status: ContradictionStatus;
  userResponse: string;
  sessionId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RecurringPattern {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  category: PatternCategory;
  occurrences: number;
  evidenceQuotes: string[];
  firstSeenDate: string;
  lastSeenDate: string;
  status: PatternStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SparringApiResponse {
  reply: string;
  sessionTitle: string;
  topic: string;
  assumptions: ExposedAssumption[];
  contradiction: {
    detected: boolean;
    pastClaimId: string;
    pastQuote: string;
    pastDate: string;
    newQuote: string;
    verdict: string;
    severity: ContradictionSeverity;
  };
  extractedClaim: {
    shouldRecord: boolean;
    statement: string;
    kind: ClaimKind;
    topic: string;
  };
  patternSignal: {
    detected: boolean;
    existingPatternId: string;
    title: string;
    description: string;
    category: PatternCategory;
    evidenceQuote: string;
  };
}

export interface PatternAuditResponse {
  headlineVerdict: string;
  hardTruth: string;
  unexaminedQuestion: string;
  suggestedPatterns: Array<{
    existingPatternId: string;
    title: string;
    description: string;
    category: PatternCategory;
    evidenceQuotes: string[];
  }>;
}

export const MODE_META: Record<
  SparringMode,
  { label: string; shortLabel: string; description: string }
> = {
  devils_advocate: {
    label: "Devil's Advocate",
    shortLabel: "Devil's Advocate",
    description: 'Argues the strongest case against your framing and tests your weak premises.',
  },
  steelman: {
    label: 'Stress-Test',
    shortLabel: 'Stress-Test',
    description: 'Surfaces hidden assumptions, blind spots, and second-order consequences.',
  },
  accountability: {
    label: 'Receipts & Truth',
    shortLabel: 'Receipts',
    description: 'Cross-examines what you say today against your past promises and patterns.',
  },
};

export const CLAIM_KIND_LABELS: Record<ClaimKind, string> = {
  commitment: 'Commitment',
  value: 'Stated Value',
  excuse: 'Excuse',
  assumption: 'Assumption',
  decision: 'Decision',
};

export const PATTERN_CATEGORY_LABELS: Record<PatternCategory, string> = {
  avoidance: 'Avoidance',
  rationalization: 'Rationalization',
  people_pleasing: 'People-Pleasing',
  perfectionism: 'Perfectionism',
  shifting_goalposts: 'Shifting Goalposts',
  blind_spot: 'Blind Spot',
};
