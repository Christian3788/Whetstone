import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  ClaimKind,
  ClaimStatus,
  ContradictionRecord,
  ContradictionSeverity,
  ContradictionStatus,
  ExposedAssumption,
  MemoryClaim,
  PatternCategory,
  PatternStatus,
  RecurringPattern,
  SparringMessage,
  SparringMode,
  SparringSession,
  UserProfile,
} from '../types';

const ID_REGEX = /^[a-zA-Z0-9_-]+$/;

function clampStr(value: string | undefined | null, maxLength: number, fallback = ''): string {
  const cleaned = (value ?? fallback).trim();
  return cleaned.length > maxLength ? cleaned.slice(0, maxLength) : cleaned;
}

function sanitizeId(value: string | undefined | null): string {
  if (!value) return '';
  const trimmed = value.trim().slice(0, 128);
  return ID_REGEX.test(trimmed) ? trimmed : '';
}

export function generateDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`;
}

export function formatIsoDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

export async function ensureUserProfile(
  uid: string,
  displayName: string
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const profilePayload = {
      uid: sanitizeId(uid),
      displayName: clampStr(displayName, 120, 'Member'),
      defaultMode: 'accountability' as SparringMode,
      sampleLoaded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profilePayload);
    return {
      uid: profilePayload.uid,
      displayName: profilePayload.displayName,
      defaultMode: profilePayload.defaultMode,
      sampleLoaded: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateDefaultMode(uid: string, defaultMode: SparringMode): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      defaultMode,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function getMillis(ts?: { toMillis?: () => number; seconds?: number }): number {
  if (!ts) return 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  return 0;
}

export async function listSessions(uid: string): Promise<SparringSession[]> {
  const path = `users/${uid}/sessions`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<SparringSession, 'id'>) }))
      .sort((a, b) => getMillis(b.updatedAt) - getMillis(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSession(
  uid: string,
  params: {
    id?: string;
    title: string;
    mode: SparringMode;
    topic: string;
    lastMessagePreview?: string;
    sessionDateLabel?: string;
  }
): Promise<SparringSession> {
  const sessionId = params.id ? sanitizeId(params.id) : generateDocId('sess');
  const path = `users/${uid}/sessions/${sessionId}`;
  const payload = {
    ownerId: uid,
    title: clampStr(params.title, 140, 'Untitled Sparring'),
    mode: params.mode,
    topic: clampStr(params.topic, 80, 'General'),
    lastMessagePreview: clampStr(params.lastMessagePreview ?? '', 220),
    messageCount: 0,
    sessionDateLabel: clampStr(params.sessionDateLabel ?? formatIsoDateOffset(0), 40),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, `users/${uid}/sessions`, sessionId), payload);
    return {
      id: sessionId,
      ownerId: payload.ownerId,
      title: payload.title,
      mode: payload.mode,
      topic: payload.topic,
      lastMessagePreview: payload.lastMessagePreview,
      messageCount: 0,
      sessionDateLabel: payload.sessionDateLabel,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSessionMeta(
  uid: string,
  sessionId: string,
  updates: {
    title?: string;
    mode?: SparringMode;
    topic?: string;
    lastMessagePreview?: string;
    messageCount?: number;
  }
): Promise<void> {
  const path = `users/${uid}/sessions/${sessionId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.title !== undefined) payload.title = clampStr(updates.title, 140, 'Untitled Sparring');
  if (updates.mode !== undefined) payload.mode = updates.mode;
  if (updates.topic !== undefined) payload.topic = clampStr(updates.topic, 80, 'General');
  if (updates.lastMessagePreview !== undefined) {
    payload.lastMessagePreview = clampStr(updates.lastMessagePreview, 220);
  }
  if (updates.messageCount !== undefined) {
    payload.messageCount = Math.max(0, Math.min(500, Math.floor(updates.messageCount)));
  }

  try {
    await updateDoc(doc(db, `users/${uid}/sessions`, sessionId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSession(uid: string, sessionId: string): Promise<void> {
  const messagesPath = `users/${uid}/sessions/${sessionId}/messages`;
  const sessionPath = `users/${uid}/sessions/${sessionId}`;
  try {
    const msgsQuery = query(
      collection(db, messagesPath),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(msgsQuery);
    for (const msgDoc of snap.docs) {
      await deleteDoc(msgDoc.ref);
    }
    await deleteDoc(doc(db, `users/${uid}/sessions`, sessionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, sessionPath);
  }
}

export async function listMessages(uid: string, sessionId: string): Promise<SparringMessage[]> {
  const path = `users/${uid}/sessions/${sessionId}/messages`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<SparringMessage, 'id'>) }))
      .sort((a, b) => getMillis(a.createdAt) - getMillis(b.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addMessage(
  uid: string,
  sessionId: string,
  params: {
    role: 'user' | 'advocate';
    content: string;
    mode: SparringMode;
    assumptions?: ExposedAssumption[];
    contradictionRefId?: string;
    contradictionSummary?: string;
    recordedClaimId?: string;
    recordedClaimText?: string;
  }
): Promise<SparringMessage> {
  const messageId = generateDocId('msg');
  const path = `users/${uid}/sessions/${sessionId}/messages/${messageId}`;

  const boundedAssumptions: ExposedAssumption[] = (params.assumptions ?? [])
    .slice(0, 4)
    .map((a) => ({
      assumption: clampStr(a.assumption, 300),
      counterpoint: clampStr(a.counterpoint, 500),
    }))
    .filter((a) => a.assumption.length > 0 && a.counterpoint.length > 0);

  const payload = {
    ownerId: uid,
    sessionId,
    role: params.role,
    content: clampStr(params.content, 8000, ' '),
    mode: params.mode,
    assumptions: boundedAssumptions,
    contradictionRefId: sanitizeId(params.contradictionRefId),
    contradictionSummary: clampStr(params.contradictionSummary, 600),
    recordedClaimId: sanitizeId(params.recordedClaimId),
    recordedClaimText: clampStr(params.recordedClaimText, 320),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, `users/${uid}/sessions/${sessionId}/messages`, messageId), payload);
    return {
      id: messageId,
      ownerId: payload.ownerId,
      sessionId: payload.sessionId,
      role: payload.role,
      content: payload.content,
      mode: payload.mode,
      assumptions: payload.assumptions,
      contradictionRefId: payload.contradictionRefId,
      contradictionSummary: payload.contradictionSummary,
      recordedClaimId: payload.recordedClaimId,
      recordedClaimText: payload.recordedClaimText,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listClaims(uid: string): Promise<MemoryClaim[]> {
  const path = `users/${uid}/claims`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(80)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<MemoryClaim, 'id'>) }))
      .sort((a, b) => {
        const dateCmp = b.recordedDate.localeCompare(a.recordedDate);
        return dateCmp !== 0 ? dateCmp : getMillis(b.createdAt) - getMillis(a.createdAt);
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createClaim(
  uid: string,
  params: {
    id?: string;
    statement: string;
    kind: ClaimKind;
    topic: string;
    status?: ClaimStatus;
    sourceSessionId?: string;
    recordedDate?: string;
  }
): Promise<MemoryClaim> {
  const claimId = params.id ? sanitizeId(params.id) : generateDocId('clm');
  const path = `users/${uid}/claims/${claimId}`;
  const payload = {
    ownerId: uid,
    statement: clampStr(params.statement, 400, 'Recorded statement'),
    kind: params.kind,
    topic: clampStr(params.topic, 80, 'General'),
    status: params.status ?? ('active' as ClaimStatus),
    sourceSessionId: sanitizeId(params.sourceSessionId),
    recordedDate: clampStr(params.recordedDate ?? formatIsoDateOffset(0), 40),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, `users/${uid}/claims`, claimId), payload);
    return {
      id: claimId,
      ownerId: payload.ownerId,
      statement: payload.statement,
      kind: payload.kind,
      topic: payload.topic,
      status: payload.status,
      sourceSessionId: payload.sourceSessionId,
      recordedDate: payload.recordedDate,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateClaimStatus(
  uid: string,
  claimId: string,
  status: ClaimStatus
): Promise<void> {
  const path = `users/${uid}/claims/${claimId}`;
  try {
    await updateDoc(doc(db, `users/${uid}/claims`, claimId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteClaim(uid: string, claimId: string): Promise<void> {
  const path = `users/${uid}/claims/${claimId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/claims`, claimId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listContradictions(uid: string): Promise<ContradictionRecord[]> {
  const path = `users/${uid}/contradictions`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ContradictionRecord, 'id'>),
      }))
      .sort((a, b) => {
        const dateCmp = b.newDate.localeCompare(a.newDate);
        return dateCmp !== 0 ? dateCmp : getMillis(b.createdAt) - getMillis(a.createdAt);
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createContradiction(
  uid: string,
  params: {
    id?: string;
    pastClaimId?: string;
    pastQuote: string;
    pastDate: string;
    newQuote: string;
    newDate?: string;
    verdict: string;
    severity: ContradictionSeverity;
    sessionId?: string;
  }
): Promise<ContradictionRecord> {
  const contradictionId = params.id ? sanitizeId(params.id) : generateDocId('cnt');
  const path = `users/${uid}/contradictions/${contradictionId}`;
  const payload = {
    ownerId: uid,
    pastClaimId: sanitizeId(params.pastClaimId),
    pastQuote: clampStr(params.pastQuote, 400, 'Prior statement'),
    pastDate: clampStr(params.pastDate, 40, formatIsoDateOffset(-7)),
    newQuote: clampStr(params.newQuote, 400, 'New statement'),
    newDate: clampStr(params.newDate ?? formatIsoDateOffset(0), 40),
    verdict: clampStr(params.verdict, 700, 'Direct tension between past commitment and current framing.'),
    severity: params.severity,
    status: 'unresolved' as ContradictionStatus,
    userResponse: '',
    sessionId: sanitizeId(params.sessionId),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, `users/${uid}/contradictions`, contradictionId), payload);
    return {
      id: contradictionId,
      ownerId: payload.ownerId,
      pastClaimId: payload.pastClaimId,
      pastQuote: payload.pastQuote,
      pastDate: payload.pastDate,
      newQuote: payload.newQuote,
      newDate: payload.newDate,
      verdict: payload.verdict,
      severity: payload.severity,
      status: payload.status,
      userResponse: payload.userResponse,
      sessionId: payload.sessionId,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function resolveContradiction(
  uid: string,
  contradictionId: string,
  status: ContradictionStatus,
  userResponse: string
): Promise<void> {
  const path = `users/${uid}/contradictions/${contradictionId}`;
  try {
    await updateDoc(doc(db, `users/${uid}/contradictions`, contradictionId), {
      status,
      userResponse: clampStr(userResponse, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContradiction(uid: string, contradictionId: string): Promise<void> {
  const path = `users/${uid}/contradictions/${contradictionId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/contradictions`, contradictionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listPatterns(uid: string): Promise<RecurringPattern[]> {
  const path = `users/${uid}/patterns`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<RecurringPattern, 'id'>) }))
      .sort((a, b) => b.occurrences - a.occurrences);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertPattern(
  uid: string,
  params: {
    existingPattern?: RecurringPattern;
    title: string;
    description: string;
    category: PatternCategory;
    evidenceQuote: string;
    seenDate?: string;
  }
): Promise<RecurringPattern> {
  const today = clampStr(params.seenDate ?? formatIsoDateOffset(0), 40);
  const cleanQuote = clampStr(params.evidenceQuote, 350, params.title);

  if (params.existingPattern && params.existingPattern.status !== 'resolved') {
    const existing = params.existingPattern;
    const path = `users/${uid}/patterns/${existing.id}`;
    const mergedQuotes = Array.from(new Set([...existing.evidenceQuotes, cleanQuote])).slice(-6);
    const nextOccurrences = Math.min(999, existing.occurrences + 1);
    try {
      await updateDoc(doc(db, `users/${uid}/patterns`, existing.id), {
        occurrences: nextOccurrences,
        evidenceQuotes: mergedQuotes,
        lastSeenDate: today,
        description: clampStr(params.description || existing.description, 600),
        updatedAt: serverTimestamp(),
      });
      return {
        ...existing,
        occurrences: nextOccurrences,
        evidenceQuotes: mergedQuotes,
        lastSeenDate: today,
        description: clampStr(params.description || existing.description, 600),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  const patternId = generateDocId('pat');
  const path = `users/${uid}/patterns/${patternId}`;
  const payload = {
    ownerId: uid,
    title: clampStr(params.title, 120, 'Recurring Pattern'),
    description: clampStr(params.description, 600, 'Observed across sessions.'),
    category: params.category,
    occurrences: 1,
    evidenceQuotes: [cleanQuote],
    firstSeenDate: today,
    lastSeenDate: today,
    status: 'active' as PatternStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, `users/${uid}/patterns`, patternId), payload);
    return {
      id: patternId,
      ownerId: payload.ownerId,
      title: payload.title,
      description: payload.description,
      category: payload.category,
      occurrences: 1,
      evidenceQuotes: payload.evidenceQuotes,
      firstSeenDate: payload.firstSeenDate,
      lastSeenDate: payload.lastSeenDate,
      status: payload.status,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePatternStatus(
  uid: string,
  patternId: string,
  status: PatternStatus
): Promise<void> {
  const path = `users/${uid}/patterns/${patternId}`;
  try {
    await updateDoc(doc(db, `users/${uid}/patterns`, patternId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePattern(uid: string, patternId: string): Promise<void> {
  const path = `users/${uid}/patterns/${patternId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/patterns`, patternId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Explicit user-triggered sample case (<= 10 documents total, guarded by profile.sampleLoaded).
 * Seeds realistic prior-week statements so a first-time user can immediately test contradiction detection.
 */
export async function loadTwoWeekSampleCase(uid: string): Promise<void> {
  const profileRef = doc(db, 'users', uid);
  const profilePath = `users/${uid}`;
  try {
    const snap = await getDoc(profileRef);
    if (!snap.exists()) return;
    const data = snap.data() as UserProfile;
    if (data.sampleLoaded) return;

    const d11 = formatIsoDateOffset(-11);
    const d8 = formatIsoDateOffset(-8);
    const d5 = formatIsoDateOffset(-5);
    const d2 = formatIsoDateOffset(-2);

    // 1 past session
    const pastSess = await createSession(uid, {
      id: generateDocId('sample_sess'),
      title: 'Protecting Deep Work Mornings',
      mode: 'accountability',
      topic: 'Work Boundaries',
      lastMessagePreview:
        'You promised to decline non-urgent morning meetings for 30 days. Let us see if that survives Monday.',
      sessionDateLabel: d11,
    });

    // 2 messages inside that past session
    await addMessage(uid, pastSess.id, {
      role: 'user',
      mode: 'accountability',
      content:
        'I am completely burnt out from taking on everyone else’s last-minute requests. Starting this week, I am not accepting any morning meetings before 11am and I am protecting two hours a day to finally launch my independent product.',
    });

    await addMessage(uid, pastSess.id, {
      role: 'advocate',
      mode: 'accountability',
      content:
        'Saying you are "burnt out from everyone else’s requests" frames you as a passive victim of your calendar. Nobody held a gun to your head when you clicked Accept.\n\nIf you keep saying yes to avoid five seconds of mild awkwardness, a 11am calendar block will not save you—you will override it yourself the first time a senior stakeholder pings you. What exact sentence will you send the next time someone asks for a 9:30am slot?',
      assumptions: [
        {
          assumption: 'Other people are the primary cause of your fragmented mornings.',
          counterpoint: 'You voluntarily trade deep work for instant approval whenever someone asks urgently.',
        },
      ],
      recordedClaimText: 'No morning meetings before 11am; protect 2 hours daily to ship independent product.',
    });

    await updateSessionMeta(uid, pastSess.id, { messageCount: 2 });

    // 4 dated claims spanning the past 2 weeks
    const claim1 = await createClaim(uid, {
      statement: 'No morning meetings before 11am; protect 2 hours daily to finish and launch my independent product.',
      kind: 'commitment',
      topic: 'Work Boundaries',
      status: 'active',
      sourceSessionId: pastSess.id,
      recordedDate: d11,
    });

    await createClaim(uid, {
      statement: 'I value shipping imperfect work over endless planning and research.',
      kind: 'value',
      topic: 'Shipping',
      status: 'active',
      sourceSessionId: pastSess.id,
      recordedDate: d8,
    });

    await createClaim(uid, {
      statement: 'I only skipped my build block this week because the redesign brief was genuinely urgent and political.',
      kind: 'excuse',
      topic: 'Work Boundaries',
      status: 'active',
      sourceSessionId: pastSess.id,
      recordedDate: d5,
    });

    await createClaim(uid, {
      statement: 'I should hold off launching the beta until I finish rewriting the onboarding copy and analytics stack.',
      kind: 'assumption',
      topic: 'Shipping',
      status: 'active',
      sourceSessionId: pastSess.id,
      recordedDate: d2,
    });

    // 1 contradiction logged from d11 vs d5
    await createContradiction(uid, {
      pastClaimId: claim1.id,
      pastQuote: 'No morning meetings before 11am; protect 2 hours daily to finish and launch my independent product.',
      pastDate: d11,
      newQuote: 'I only skipped my build block this week because the redesign brief was genuinely urgent and political.',
      newDate: d5,
      verdict:
        'Six days after declaring mornings non-negotiable, you handed them back the first time a request felt politically awkward to decline.',
      severity: 'notable',
      sessionId: pastSess.id,
    });

    // 1 recurring pattern
    await upsertPattern(uid, {
      title: 'Urgency Theater as Launch Avoidance',
      description:
        'Whenever your own independent project approaches public launch, you suddenly discover "politically urgent" favors for others or infrastructure rewrites that delay putting work in front of real users.',
      category: 'avoidance',
      evidenceQuote:
        'Holding off the beta until onboarding copy and analytics are rewritten, right after claiming to value shipping imperfect work.',
      seenDate: d2,
    });

    await updateDoc(profileRef, {
      sampleLoaded: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}
