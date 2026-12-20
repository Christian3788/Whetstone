import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Send, Trash2 } from 'lucide-react';
import {
  MODE_META,
  type MemoryClaim,
  type SparringMessage,
  type SparringMode,
  type SparringSession,
} from '../types';

interface SparringViewProps {
  session: SparringSession | null;
  messages: SparringMessage[];
  messagesLoading: boolean;
  mode: SparringMode;
  onModeChange: (mode: SparringMode) => void;
  onSendMessage: (content: string) => Promise<void>;
  sending: boolean;
  sendError: string | null;
  draftPrompt: string;
  onClearDraftPrompt: () => void;
  claims: MemoryClaim[];
  canLoadSample: boolean;
  loadingSample: boolean;
  onLoadSampleCase: () => Promise<void>;
  onJumpToContradictions: () => void;
  onDeleteSession?: (sessionId: string) => Promise<void>;
}

const DEFAULT_STARTERS = [
  {
    label: 'Test a boundary excuse',
    text: 'I had to cancel my protected deep work block again this morning because a teammate asked for urgent help on their deck, and I should probably delay my beta launch another two weeks to polish the onboarding first.',
  },
  {
    label: 'Challenge a career deferral',
    text: 'I know I keep saying I want to build something of my own, but staying at my current job for one more safe year is objectively the smartest move until the market settles down.',
  },
  {
    label: 'Expose a relationship assumption',
    text: 'I have not brought up the real issue with my co-founder because I do not want to create unnecessary conflict right before our deadline.',
  },
];

export function SparringView({
  session,
  messages,
  messagesLoading,
  mode,
  onModeChange,
  onSendMessage,
  sending,
  sendError,
  draftPrompt,
  onClearDraftPrompt,
  claims,
  canLoadSample,
  loadingSample,
  onLoadSampleCase,
  onJumpToContradictions,
  onDeleteSession,
}: SparringViewProps) {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (draftPrompt) {
      setInput(draftPrompt);
      onClearDraftPrompt();
      textareaRef.current?.focus();
    }
  }, [draftPrompt, onClearDraftPrompt]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;
    setInput('');
    await onSendMessage(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      void handleSubmit();
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Workspace sub-toolbar: Mode selector & session context */}
      <div className="px-6 py-3.5 border-b border-[#E2E5EB] bg-white flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div
            role="tablist"
            aria-label="Sparring mode"
            className="inline-flex items-center gap-1 p-1 bg-[#F1F3F6] rounded-md"
          >
            {(['accountability', 'devils_advocate', 'steelman'] as SparringMode[]).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => onModeChange(m)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === m
                    ? 'bg-white text-[#111318] shadow-xs'
                    : 'text-[#5B6270] hover:text-[#111318]'
                }`}
              >
                {MODE_META[m].shortLabel}
              </button>
            ))}
          </div>
          <span className="hidden xl:inline text-xs text-[#6B7280] truncate">
            {MODE_META[mode].description}
          </span>
        </div>

        <div className="flex items-center gap-4 text-xs text-[#6B7280] shrink-0">
          <span className="font-mono tabular-nums">
            {claims.length} {claims.length === 1 ? 'record' : 'records'} in memory
          </span>
          {session && onDeleteSession && (
            <button
              type="button"
              onClick={() => void onDeleteSession(session.id)}
              title="Delete this session"
              className="inline-flex items-center gap-1 text-[#6B7280] hover:text-[#C81E3A] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Delete</span>
            </button>
          )}
        </div>
      </div>

      {/* Transcript scroll area */}
      <div className="flex-1 overflow-y-auto px-6 py-8">
        <div className="max-w-3xl mx-auto">
          {messagesLoading ? (
            <div className="space-y-6">
              <div className="h-24 bg-white border border-[#E2E5EB] rounded-lg animate-pulse" />
              <div className="h-44 bg-white border border-[#E2E5EB] rounded-lg animate-pulse" />
            </div>
          ) : messages.length === 0 ? (
            <div className="py-6">
              <p className="font-mono text-xs text-[#5B6270] mb-3">
                {session ? `${session.sessionDateLabel} · New cross-examination` : 'Ready to spar'}
              </p>
              <h2 className="font-editorial text-3xl font-semibold tracking-tight text-[#111318] mb-3">
                Put a belief, decision, or excuse on the table.
              </h2>
              <p className="text-sm text-[#4A5160] leading-relaxed max-w-xl mb-8">
                Whetstone will push back on your premises, cross-check what you say against your
                saved record, and log any new commitments or contradictions automatically.
              </p>

              {canLoadSample && (
                <div className="mb-8 p-5 bg-white border border-[#E2E5EB] rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#111318] mb-1">
                      Want to test cross-week hypocrisy detection right now?
                    </p>
                    <p className="text-xs text-[#5B6270] leading-relaxed">
                      Load a realistic 2-week sample record (past promises, excuses, and a pattern)
                      so Whetstone immediately has receipts to throw back at you.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onLoadSampleCase()}
                    disabled={loadingSample}
                    className="px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-md hover:bg-[#252A34] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {loadingSample ? 'Loading case...' : 'Load 2-Week Sample Case'}
                  </button>
                </div>
              )}

              <div className="border-t border-[#E2E5EB] pt-6">
                <p className="text-xs font-medium text-[#5B6270] mb-4">
                  Or start with a live test prompt
                </p>
                <div className="divide-y divide-[#E2E5EB] border border-[#E2E5EB] rounded-lg bg-white">
                  {DEFAULT_STARTERS.map((starter) => (
                    <button
                      key={starter.label}
                      type="button"
                      onClick={() => {
                        setInput(starter.text);
                        textareaRef.current?.focus();
                      }}
                      className="w-full text-left px-5 py-4 hover:bg-[#F8F9FB] transition-colors flex items-start justify-between gap-4 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#111318] mb-1">{starter.label}</p>
                        <p className="text-sm text-[#4A5160] leading-relaxed">{starter.text}</p>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-[#6B7280] shrink-0 mt-1" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              {messages.map((msg) => {
                if (msg.role === 'user') {
                  return (
                    <article key={msg.id} className="pl-0 sm:pl-12">
                      <div className="bg-[#EEF0F4] border border-[#DFE3EA] rounded-lg px-5 py-4">
                        <div className="flex items-center justify-between gap-3 text-xs text-[#5B6270] mb-2">
                          <span className="font-medium text-[#111318]">You</span>
                          <span>{MODE_META[msg.mode]?.shortLabel || 'Sparring'}</span>
                        </div>
                        <p className="text-[15px] text-[#111318] leading-relaxed whitespace-pre-wrap">
                          {msg.content}
                        </p>
                      </div>
                    </article>
                  );
                }

                return (
                  <article
                    key={msg.id}
                    className="bg-white border border-[#E2E5EB] rounded-lg overflow-hidden"
                  >
                    <div className="px-6 py-5">
                      <div className="flex items-center justify-between gap-3 text-xs text-[#5B6270] mb-3">
                        <span className="font-editorial font-semibold text-sm text-[#111318]">
                          Whetstone
                        </span>
                        <span>{MODE_META[msg.mode]?.label || 'Cross-Examination'}</span>
                      </div>

                      <div className="space-y-3.5 text-[15px] text-[#111318] leading-[1.68]">
                        {msg.content
                          .split(/\n\n+/)
                          .filter((p) => p.trim().length > 0)
                          .map((para, idx) => (
                            <p key={idx} className="whitespace-pre-wrap">
                              {para}
                            </p>
                          ))}
                      </div>
                    </div>

                    {/* Contradiction Alert Section (Hairline separated, never thick left border) */}
                    {msg.contradictionSummary && (
                      <div className="px-6 py-4 border-t border-[#E2E5EB] bg-[#FDF6F7]">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                          <span className="text-xs font-semibold text-[#C81E3A]">
                            Contradiction flagged &amp; filed to Receipts
                          </span>
                          <button
                            type="button"
                            onClick={onJumpToContradictions}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#111318] hover:text-[#C81E3A] transition-colors cursor-pointer"
                          >
                            <span>Inspect Receipt</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-sm text-[#3F2328] leading-relaxed">
                          {msg.contradictionSummary}
                        </p>
                      </div>
                    )}

                    {/* Exposed Assumptions Table */}
                    {msg.assumptions && msg.assumptions.length > 0 && (
                      <div className="px-6 py-4 border-t border-[#E2E5EB] bg-[#FAFBFD]">
                        <p className="text-xs font-medium text-[#5B6270] mb-3">
                          Assumptions challenged ({msg.assumptions.length})
                        </p>
                        <div className="divide-y divide-[#E7EAF0]">
                          {msg.assumptions.map((item, index) => (
                            <div
                              key={index}
                              className="py-2.5 first:pt-0 last:pb-0 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs leading-relaxed"
                            >
                              <div>
                                <span className="text-[#6B7280] block mb-0.5">Hidden premise</span>
                                <span className="text-[#111318] font-medium">
                                  {item.assumption}
                                </span>
                              </div>
                              <div>
                                <span className="text-[#6B7280] block mb-0.5">Counterpoint</span>
                                <span className="text-[#374151]">{item.counterpoint}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Recorded Claim Footer Line */}
                    {msg.recordedClaimText && (
                      <div className="px-6 py-3 border-t border-[#E2E5EB] bg-white text-xs text-[#5B6270] flex items-baseline gap-2">
                        <span className="font-medium text-[#111318] shrink-0">Saved to record</span>
                        <span aria-hidden="true">·</span>
                        <span className="italic truncate">&ldquo;{msg.recordedClaimText}&rdquo;</span>
                      </div>
                    )}
                  </article>
                );
              })}

              {sending && (
                <div className="bg-white border border-[#E2E5EB] rounded-lg px-6 py-5">
                  <p className="font-editorial text-sm font-semibold text-[#111318] mb-2">
                    Whetstone
                  </p>
                  <p className="text-sm text-[#5B6270]">
                    Cross-examining your statement against your record...
                  </p>
                </div>
              )}

              <div ref={endRef} />
            </div>
          )}
        </div>
      </div>

      {/* Composer */}
      <div className="border-t border-[#E2E5EB] bg-white px-6 py-4 shrink-0">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto">
          {sendError && (
            <div
              role="alert"
              className="mb-3 px-4 py-2.5 rounded-md bg-[#FDF6F7] border border-[#F1CFD5] text-xs text-[#A3162E]"
            >
              {sendError}
            </div>
          )}

          <div className="border border-[#D5DAE3] focus-within:border-[#111318] rounded-lg bg-[#FAFBFD] transition-colors">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={3}
              maxLength={6000}
              disabled={sending}
              placeholder={
                mode === 'accountability'
                  ? 'Explain your latest decision, excuse, or plan. Whetstone will check it against what you said before...'
                  : mode === 'devils_advocate'
                    ? 'State your position clearly. Whetstone will argue the strongest case against it...'
                    : 'Lay out your reasoning. Whetstone will expose the unstated bets and second-order risks...'
              }
              className="w-full px-4 pt-3.5 pb-2 bg-transparent text-sm text-[#111318] placeholder:text-[#7A8291] resize-none focus:outline-none leading-relaxed"
            />
            <div className="px-4 py-2.5 flex items-center justify-between gap-4 border-t border-[#E9ECF1]">
              <span className="text-xs text-[#6B7280] font-mono tabular-nums">
                {input.length}/6000 · Ctrl+Enter to send
              </span>
              <button
                type="submit"
                disabled={sending || input.trim().length === 0}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-md hover:bg-[#252A34] disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>{sending ? 'Cross-examining...' : 'Challenge Me'}</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
