import { useCallback, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  BookOpen,
  FileWarning,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Repeat2,
  X,
} from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  addMessage,
  createClaim,
  createContradiction,
  createSession,
  deleteClaim,
  deleteContradiction,
  deletePattern,
  deleteSession,
  ensureUserProfile,
  formatIsoDateOffset,
  listClaims,
  listContradictions,
  listMessages,
  listPatterns,
  listSessions,
  loadTwoWeekSampleCase,
  resolveContradiction,
  updateClaimStatus,
  updateDefaultMode,
  updatePatternStatus,
  updateSessionMeta,
  upsertPattern,
} from './lib/firestoreStore';
import { LandingView } from './components/LandingView';
import { SparringView } from './components/SparringView';
import { ContradictionsView } from './components/ContradictionsView';
import { PatternsView } from './components/PatternsView';
import { RecordView } from './components/RecordView';
import type {
  ClaimKind,
  ClaimStatus,
  ContradictionRecord,
  ContradictionStatus,
  MemoryClaim,
  PatternAuditResponse,
  PatternStatus,
  RecurringPattern,
  SparringApiResponse,
  SparringMessage,
  SparringMode,
  SparringSession,
  UserProfile,
  WorkspaceView,
} from './types';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeView, setActiveView] = useState<WorkspaceView>('sparring');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [sessions, setSessions] = useState<SparringSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SparringMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);

  const [claims, setClaims] = useState<MemoryClaim[]>([]);
  const [contradictions, setContradictions] = useState<ContradictionRecord[]>([]);
  const [patterns, setPatterns] = useState<RecurringPattern[]>([]);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);

  const [mode, setMode] = useState<SparringMode>('accountability');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [draftPrompt, setDraftPrompt] = useState('');

  const [loadingSample, setLoadingSample] = useState(false);
  const [auditing, setAuditing] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [auditResult, setAuditResult] = useState<PatternAuditResponse | null>(null);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const hydrateWorkspace = useCallback(async (uid: string, displayName: string) => {
    setWorkspaceLoading(true);
    try {
      const userProfile = await ensureUserProfile(uid, displayName);
      setProfile(userProfile);
      setMode(userProfile.defaultMode || 'accountability');

      const [loadedSessions, loadedClaims, loadedContradictions, loadedPatterns] =
        await Promise.all([
          listSessions(uid),
          listClaims(uid),
          listContradictions(uid),
          listPatterns(uid),
        ]);

      setSessions(loadedSessions);
      setClaims(loadedClaims);
      setContradictions(loadedContradictions);
      setPatterns(loadedPatterns);

      if (loadedSessions.length > 0) {
        setActiveSessionId((prev) =>
          prev && loadedSessions.some((s) => s.id === prev) ? prev : loadedSessions[0].id
        );
      } else {
        setActiveSessionId(null);
        setMessages([]);
      }
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !user) {
      setProfile(null);
      setSessions([]);
      setMessages([]);
      setClaims([]);
      setContradictions([]);
      setPatterns([]);
      return;
    }
    void hydrateWorkspace(user.uid, user.displayName || 'Member');
  }, [authReady, user, hydrateWorkspace]);

  // Load messages when activeSessionId changes
  useEffect(() => {
    if (!authReady || !user || !activeSessionId) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    setMessagesLoading(true);
    listMessages(user.uid, activeSessionId)
      .then((loaded) => {
        if (!cancelled) setMessages(loaded);
      })
      .finally(() => {
        if (!cancelled) setMessagesLoading(false);
      });

    const currentSess = sessions.find((s) => s.id === activeSessionId);
    if (currentSess) {
      setMode(currentSess.mode);
    }
    return () => {
      cancelled = true;
    };
  }, [authReady, user, activeSessionId]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleModeChange = async (nextMode: SparringMode) => {
    setMode(nextMode);
    if (!user) return;
    await updateDefaultMode(user.uid, nextMode);
    if (activeSessionId) {
      await updateSessionMeta(user.uid, activeSessionId, { mode: nextMode });
      setSessions((prev) =>
        prev.map((s) => (s.id === activeSessionId ? { ...s, mode: nextMode } : s))
      );
    }
  };

  const handleStartNewSession = () => {
    setActiveSessionId(null);
    setMessages([]);
    setSendError(null);
    setActiveView('sparring');
    setMobileMenuOpen(false);
  };

  const handleSelectSession = (sessionId: string) => {
    setActiveSessionId(sessionId);
    setSendError(null);
    setActiveView('sparring');
    setMobileMenuOpen(false);
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (!user) return;
    await deleteSession(user.uid, sessionId);
    const remaining = sessions.filter((s) => s.id !== sessionId);
    setSessions(remaining);
    if (activeSessionId === sessionId) {
      setActiveSessionId(remaining.length > 0 ? remaining[0].id : null);
      if (remaining.length === 0) setMessages([]);
    }
  };

  const handleLoadSampleCase = async () => {
    if (!user || loadingSample) return;
    setLoadingSample(true);
    try {
      await loadTwoWeekSampleCase(user.uid);
      await hydrateWorkspace(user.uid, user.displayName || 'Member');
    } finally {
      setLoadingSample(false);
    }
  };

  const handleSendMessage = async (content: string) => {
    if (!user || sending) return;
    setSending(true);
    setSendError(null);

    try {
      let currentSessionId = activeSessionId;
      let isNewSession = false;

      if (!currentSessionId) {
        const created = await createSession(user.uid, {
          title: content.slice(0, 64),
          mode,
          topic: 'General',
          lastMessagePreview: content.slice(0, 200),
        });
        currentSessionId = created.id;
        isNewSession = true;
        setSessions((prev) => [created, ...prev]);
        setActiveSessionId(created.id);
      }

      const userMsg = await addMessage(user.uid, currentSessionId, {
        role: 'user',
        content,
        mode,
      });

      const nextMessages = [...messages, userMsg];
      setMessages(nextMessages);

      const todayDate = formatIsoDateOffset(0);
      const response = await fetch('/api/sparring/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: content,
          mode,
          todayDate,
          history: nextMessages.slice(-12).map((m) => ({
            role: m.role,
            content: m.content,
          })),
          memoryClaims: claims.slice(0, 30).map((c) => ({
            id: c.id,
            statement: c.statement,
            kind: c.kind,
            topic: c.topic,
            status: c.status,
            recordedDate: c.recordedDate,
          })),
          patterns: patterns.slice(0, 15).map((p) => ({
            id: p.id,
            title: p.title,
            description: p.description,
            category: p.category,
            occurrences: p.occurrences,
            lastSeenDate: p.lastSeenDate,
          })),
          contradictions: contradictions.slice(0, 10).map((c) => ({
            id: c.id,
            pastQuote: c.pastQuote,
            pastDate: c.pastDate,
            newQuote: c.newQuote,
            status: c.status,
          })),
        }),
      });

      const payload = (await response.json()) as SparringApiResponse & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to generate a response.');
      }

      // Persist extracted memory claim if flagged
      let recordedClaimId = '';
      let recordedClaimText = '';
      if (payload.extractedClaim?.shouldRecord && payload.extractedClaim.statement?.trim()) {
        const newClaim = await createClaim(user.uid, {
          statement: payload.extractedClaim.statement,
          kind: payload.extractedClaim.kind,
          topic: payload.extractedClaim.topic || payload.topic || 'General',
          sourceSessionId: currentSessionId,
          recordedDate: todayDate,
        });
        recordedClaimId = newClaim.id;
        recordedClaimText = newClaim.statement;
        setClaims((prev) => [newClaim, ...prev]);
      }

      // Persist contradiction if detected
      let contradictionRefId = '';
      let contradictionSummary = '';
      if (
        payload.contradiction?.detected &&
        payload.contradiction.pastQuote?.trim() &&
        payload.contradiction.verdict?.trim()
      ) {
        const newContradiction = await createContradiction(user.uid, {
          pastClaimId: payload.contradiction.pastClaimId,
          pastQuote: payload.contradiction.pastQuote,
          pastDate: payload.contradiction.pastDate || formatIsoDateOffset(-7),
          newQuote: payload.contradiction.newQuote || content.slice(0, 380),
          newDate: todayDate,
          verdict: payload.contradiction.verdict,
          severity: payload.contradiction.severity || 'notable',
          sessionId: currentSessionId,
        });
        contradictionRefId = newContradiction.id;
        contradictionSummary = newContradiction.verdict;
        setContradictions((prev) => [newContradiction, ...prev]);
      }

      // Persist or reinforce pattern signal if detected
      if (payload.patternSignal?.detected && payload.patternSignal.title?.trim()) {
        const matchedExisting = patterns.find(
          (p) =>
            p.id === payload.patternSignal.existingPatternId ||
            p.title.toLowerCase() === payload.patternSignal.title.trim().toLowerCase()
        );
        const savedPattern = await upsertPattern(user.uid, {
          existingPattern: matchedExisting,
          title: payload.patternSignal.title,
          description: payload.patternSignal.description,
          category: payload.patternSignal.category || 'rationalization',
          evidenceQuote: payload.patternSignal.evidenceQuote || content.slice(0, 300),
          seenDate: todayDate,
        });
        setPatterns((prev) => {
          const without = prev.filter((p) => p.id !== savedPattern.id);
          return [savedPattern, ...without].sort((a, b) => b.occurrences - a.occurrences);
        });
      }

      // Persist Whetstone reply message
      const advocateMsg = await addMessage(user.uid, currentSessionId, {
        role: 'advocate',
        content: payload.reply,
        mode,
        assumptions: payload.assumptions ?? [],
        contradictionRefId,
        contradictionSummary,
        recordedClaimId,
        recordedClaimText,
      });

      const finalMessages = [...nextMessages, advocateMsg];
      setMessages(finalMessages);

      // Update session title & preview
      const updatedTitle =
        isNewSession && payload.sessionTitle?.trim()
          ? payload.sessionTitle.trim().slice(0, 140)
          : undefined;

      await updateSessionMeta(user.uid, currentSessionId, {
        title: updatedTitle,
        topic: payload.topic || undefined,
        lastMessagePreview: payload.reply.slice(0, 200),
        messageCount: finalMessages.length,
      });

      setSessions((prev) =>
        prev.map((s) =>
          s.id === currentSessionId
            ? {
                ...s,
                title: updatedTitle ?? s.title,
                topic: payload.topic || s.topic,
                lastMessagePreview: payload.reply.slice(0, 200),
                messageCount: finalMessages.length,
              }
            : s
        )
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to complete cross-examination.';
      setSendError(msg);
    } finally {
      setSending(false);
    }
  };

  const handleRunPatternAudit = async () => {
    if (!user || auditing || claims.length < 2) return;
    setAuditing(true);
    setAuditError(null);
    try {
      const todayDate = formatIsoDateOffset(0);
      const response = await fetch('/api/patterns/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          todayDate,
          claims: claims.slice(0, 40).map((c) => ({
            id: c.id,
            statement: c.statement,
            kind: c.kind,
            topic: c.topic,
            status: c.status,
            recordedDate: c.recordedDate,
          })),
          contradictions: contradictions.slice(0, 15).map((c) => ({
            id: c.id,
            pastQuote: c.pastQuote,
            pastDate: c.pastDate,
            newQuote: c.newQuote,
            status: c.status,
          })),
          patterns: patterns.slice(0, 15).map((p) => ({
            id: p.id,
            title: p.title,
            description: p.description,
            category: p.category,
            occurrences: p.occurrences,
            lastSeenDate: p.lastSeenDate,
          })),
        }),
      });

      const data = (await response.json()) as PatternAuditResponse & { error?: string };
      if (!response.ok) {
        throw new Error(data.error || 'Pattern audit failed.');
      }

      setAuditResult(data);

      // Persist up to 3 newly discovered or reinforced patterns
      if (Array.isArray(data.suggestedPatterns)) {
        let updatedPatterns = [...patterns];
        for (const sp of data.suggestedPatterns.slice(0, 3)) {
          if (!sp.title?.trim()) continue;
          const existing = updatedPatterns.find(
            (p) =>
              p.id === sp.existingPatternId ||
              p.title.toLowerCase() === sp.title.trim().toLowerCase()
          );
          const saved = await upsertPattern(user.uid, {
            existingPattern: existing,
            title: sp.title,
            description: sp.description,
            category: sp.category || 'blind_spot',
            evidenceQuote: sp.evidenceQuotes?.[0] || sp.description,
            seenDate: todayDate,
          });
          updatedPatterns = [
            saved,
            ...updatedPatterns.filter((p) => p.id !== saved.id),
          ].sort((a, b) => b.occurrences - a.occurrences);
        }
        setPatterns(updatedPatterns);
      }
    } catch (err: unknown) {
      setAuditError(err instanceof Error ? err.message : 'Pattern audit failed.');
    } finally {
      setAuditing(false);
    }
  };

  const handleResolveContradiction = async (
    id: string,
    status: ContradictionStatus,
    userResponse: string
  ) => {
    if (!user) return;
    await resolveContradiction(user.uid, id, status, userResponse);
    setContradictions((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status, userResponse } : c))
    );
  };

  const handleDeleteContradiction = async (id: string) => {
    if (!user) return;
    await deleteContradiction(user.uid, id);
    setContradictions((prev) => prev.filter((c) => c.id !== id));
  };

  const handleUpdatePatternStatus = async (id: string, status: PatternStatus) => {
    if (!user) return;
    await updatePatternStatus(user.uid, id, status);
    setPatterns((prev) => prev.map((p) => (p.id === id ? { ...p, status } : p)));
  };

  const handleDeletePattern = async (id: string) => {
    if (!user) return;
    await deletePattern(user.uid, id);
    setPatterns((prev) => prev.filter((p) => p.id !== id));
  };

  const handleAddManualClaim = async (params: {
    statement: string;
    kind: ClaimKind;
    topic: string;
  }) => {
    if (!user) return;
    const saved = await createClaim(user.uid, params);
    setClaims((prev) => [saved, ...prev]);
  };

  const handleUpdateClaimStatus = async (id: string, status: ClaimStatus) => {
    if (!user) return;
    await updateClaimStatus(user.uid, id, status);
    setClaims((prev) => prev.map((c) => (c.id === id ? { ...c, status } : c)));
  };

  const handleDeleteClaim = async (id: string) => {
    if (!user) return;
    await deleteClaim(user.uid, id);
    setClaims((prev) => prev.filter((c) => c.id !== id));
  };

  const launchSparWithPrompt = (promptText: string) => {
    setActiveSessionId(null);
    setMessages([]);
    setDraftPrompt(promptText);
    setActiveView('sparring');
    setMobileMenuOpen(false);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center">
        <p className="font-editorial text-lg text-[#5B6270]">Loading Whetstone...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <LandingView onSignIn={handleSignIn} signingIn={signingIn} authError={authError} />
    );
  }

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;
  const unresolvedCount = contradictions.filter((c) => c.status === 'unresolved').length;

  const breadcrumbLabel =
    activeView === 'sparring'
      ? activeSession
        ? `Sparring / ${activeSession.title}`
        : 'Sparring / New Session'
      : activeView === 'contradictions'
        ? 'Receipts / Contradictions'
        : activeView === 'patterns'
          ? 'Patterns / Longitudinal Audit'
          : 'The Record / Claims & Commitments';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#F1F3F6] border-r border-[#E2E5EB] w-[264px]">
      <div className="h-14 px-5 flex items-center justify-between border-b border-[#E2E5EB] shrink-0">
        <button
          type="button"
          onClick={() => {
            setActiveView('sparring');
            setMobileMenuOpen(false);
          }}
          className="font-editorial text-lg font-semibold tracking-tight text-[#111318] cursor-pointer"
        >
          Whetstone
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 text-[#5B6270] hover:text-[#111318] cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Workspace Navigation */}
      <nav className="p-3 space-y-1 shrink-0" aria-label="Workspace sections">
        <button
          type="button"
          onClick={() => {
            setActiveView('sparring');
            setMobileMenuOpen(false);
          }}
          className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-md transition-colors cursor-pointer ${
            activeView === 'sparring'
              ? 'bg-white text-[#111318] font-medium border border-[#E2E5EB]'
              : 'text-[#4A5160] hover:text-[#111318] hover:bg-white/60'
          }`}
        >
          <span className="inline-flex items-center gap-2.5">
            <MessageSquare className="w-4 h-4" />
            <span>Sparring</span>
          </span>
          <span className="font-mono text-xs text-[#6B7280] tabular-nums">{sessions.length}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveView('contradictions');
            setMobileMenuOpen(false);
          }}
          className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-md transition-colors cursor-pointer ${
            activeView === 'contradictions'
              ? 'bg-white text-[#111318] font-medium border border-[#E2E5EB]'
              : 'text-[#4A5160] hover:text-[#111318] hover:bg-white/60'
          }`}
        >
          <span className="inline-flex items-center gap-2.5">
            <FileWarning className="w-4 h-4" />
            <span>Receipts</span>
          </span>
          <span
            className={`font-mono text-xs tabular-nums ${
              unresolvedCount > 0 ? 'text-[#C81E3A] font-medium' : 'text-[#6B7280]'
            }`}
          >
            {contradictions.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveView('patterns');
            setMobileMenuOpen(false);
          }}
          className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-md transition-colors cursor-pointer ${
            activeView === 'patterns'
              ? 'bg-white text-[#111318] font-medium border border-[#E2E5EB]'
              : 'text-[#4A5160] hover:text-[#111318] hover:bg-white/60'
          }`}
        >
          <span className="inline-flex items-center gap-2.5">
            <Repeat2 className="w-4 h-4" />
            <span>Patterns</span>
          </span>
          <span className="font-mono text-xs text-[#6B7280] tabular-nums">{patterns.length}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveView('record');
            setMobileMenuOpen(false);
          }}
          className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-md transition-colors cursor-pointer ${
            activeView === 'record'
              ? 'bg-white text-[#111318] font-medium border border-[#E2E5EB]'
              : 'text-[#4A5160] hover:text-[#111318] hover:bg-white/60'
          }`}
        >
          <span className="inline-flex items-center gap-2.5">
            <BookOpen className="w-4 h-4" />
            <span>The Record</span>
          </span>
          <span className="font-mono text-xs text-[#6B7280] tabular-nums">{claims.length}</span>
        </button>
      </nav>

      {/* Recent Sparring Sessions */}
      <div className="px-3 pt-3 pb-2 border-t border-[#E2E5EB] flex items-center justify-between shrink-0">
        <span className="px-2 text-xs font-medium text-[#5B6270]">Recent Sessions</span>
        <button
          type="button"
          onClick={handleStartNewSession}
          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#111318] hover:text-[#C81E3A] transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-1">
        {workspaceLoading ? (
          <div className="px-2 py-3 text-xs text-[#6B7280]">Loading archive...</div>
        ) : sessions.length === 0 ? (
          <p className="px-2 py-3 text-xs text-[#6B7280] leading-relaxed">
            No sessions yet. Start a cross-examination to build your record.
          </p>
        ) : (
          sessions.map((sess) => {
            const isSelected = activeView === 'sparring' && activeSessionId === sess.id;
            return (
              <button
                key={sess.id}
                type="button"
                onClick={() => handleSelectSession(sess.id)}
                className={`w-full text-left px-3 py-2.5 rounded-md transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-white border border-[#E2E5EB] text-[#111318]'
                    : 'text-[#4A5160] hover:bg-white/60 hover:text-[#111318]'
                }`}
              >
                <p className="text-xs font-medium truncate">{sess.title}</p>
                <p className="text-[11px] font-mono text-[#6B7280] tabular-nums mt-0.5 truncate">
                  {sess.sessionDateLabel} · {sess.topic}
                </p>
              </button>
            );
          })
        )}
      </div>

      {/* Account Footer */}
      <div className="p-3 border-t border-[#E2E5EB] bg-[#ECEFF4] flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#111318] truncate">
            {user.displayName || profile?.displayName || 'Member'}
          </p>
          <p className="text-[11px] text-[#6B7280] truncate">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          title="Sign out"
          className="p-2 text-[#5B6270] hover:text-[#111318] rounded-md hover:bg-white/70 transition-colors shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="h-screen w-full overflow-hidden bg-[#F6F7F9] text-[#111318] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0 h-full">{sidebarContent}</aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="relative z-10 h-full">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Close sidebar overlay"
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-black/35 cursor-pointer"
          />
        </div>
      )}

      {/* Main Viewport */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Clean Contextual Top Bar */}
        <header className="h-14 px-6 border-b border-[#E2E5EB] bg-white flex items-center justify-between gap-6 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 -ml-1.5 text-[#5B6270] hover:text-[#111318] cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm font-medium text-[#111318] truncate">{breadcrumbLabel}</p>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleStartNewSession}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#111318] text-white rounded-md hover:bg-[#252A34] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Session</span>
            </button>
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 min-h-0 overflow-hidden">
          {activeView === 'sparring' && (
            <SparringView
              session={activeSession}
              messages={messages}
              messagesLoading={messagesLoading}
              mode={mode}
              onModeChange={(m) => void handleModeChange(m)}
              onSendMessage={handleSendMessage}
              sending={sending}
              sendError={sendError}
              draftPrompt={draftPrompt}
              onClearDraftPrompt={() => setDraftPrompt('')}
              claims={claims}
              canLoadSample={Boolean(profile && !profile.sampleLoaded && claims.length === 0)}
              loadingSample={loadingSample}
              onLoadSampleCase={handleLoadSampleCase}
              onJumpToContradictions={() => setActiveView('contradictions')}
              onDeleteSession={handleDeleteSession}
            />
          )}

          {activeView === 'contradictions' && (
            <ContradictionsView
              contradictions={contradictions}
              onResolve={handleResolveContradiction}
              onDelete={handleDeleteContradiction}
              onSparOnContradiction={(rec) =>
                launchSparWithPrompt(
                  `Hold me accountable on this contradiction from my record. Earlier (${rec.pastDate}) I said: "${rec.pastQuote}". Later (${rec.newDate}) I said: "${rec.newQuote}". Push back on any excuse I might make.`
                )
              }
            />
          )}

          {activeView === 'patterns' && (
            <PatternsView
              patterns={patterns}
              claimsCount={claims.length}
              auditing={auditing}
              auditError={auditError}
              auditResult={auditResult}
              onRunAudit={handleRunPatternAudit}
              onUpdateStatus={handleUpdatePatternStatus}
              onDelete={handleDeletePattern}
              onSparOnPrompt={launchSparWithPrompt}
            />
          )}

          {activeView === 'record' && (
            <RecordView
              claims={claims}
              onAddClaim={handleAddManualClaim}
              onUpdateStatus={handleUpdateClaimStatus}
              onDelete={handleDeleteClaim}
              onChallengeClaim={(claim) =>
                launchSparWithPrompt(
                  `Play devil's advocate against this statement on my record from ${claim.recordedDate}: "${claim.statement}"`
                )
              }
            />
          )}
        </main>
      </div>
    </div>
  );
}
