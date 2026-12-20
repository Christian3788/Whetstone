import { useMemo, useState } from 'react';
import { ArrowUpRight, Check, RefreshCw, Trash2 } from 'lucide-react';
import {
  PATTERN_CATEGORY_LABELS,
  type PatternAuditResponse,
  type PatternStatus,
  type RecurringPattern,
} from '../types';

interface PatternsViewProps {
  patterns: RecurringPattern[];
  claimsCount: number;
  auditing: boolean;
  auditError: string | null;
  auditResult: PatternAuditResponse | null;
  onRunAudit: () => Promise<void>;
  onUpdateStatus: (id: string, status: PatternStatus) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSparOnPrompt: (promptText: string) => void;
}

const STATUS_LABELS: Record<PatternStatus, string> = {
  active: 'Active',
  acknowledged: 'Acknowledged',
  resolved: 'Resolved',
};

export function PatternsView({
  patterns,
  claimsCount,
  auditing,
  auditError,
  auditResult,
  onRunAudit,
  onUpdateStatus,
  onDelete,
  onSparOnPrompt,
}: PatternsViewProps) {
  const [filter, setFilter] = useState<'all' | PatternStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (filter === 'all') return patterns;
    return patterns.filter((p) => p.status === filter);
  }, [patterns, filter]);

  const handleStatusChange = async (id: string, status: PatternStatus) => {
    setBusyId(id);
    try {
      await onUpdateStatus(id, status);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-6 py-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="font-mono text-xs text-[#5B6270] mb-2">Longitudinal Dossier</p>
            <h1 className="font-editorial text-3xl font-semibold tracking-tight text-[#111318] mb-2">
              Recurring Patterns &amp; Blind Spots
            </h1>
            <p className="text-sm text-[#4A5160] max-w-2xl leading-relaxed">
              Habits of thought that repeat across sessions—avoidance loops, shifting goalposts,
              and polished rationalizations you rely on when pressed.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void onRunAudit()}
            disabled={auditing || claimsCount < 2}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#111318] text-white rounded-md hover:bg-[#252A34] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${auditing ? 'animate-spin' : ''}`} />
            <span>{auditing ? 'Auditing Record...' : 'Run Pattern Audit'}</span>
          </button>
        </div>

        {auditError && (
          <div
            role="alert"
            className="mb-6 px-4 py-3 rounded-md bg-[#FDF6F7] border border-[#F1CFD5] text-xs text-[#A3162E]"
          >
            {auditError}
          </div>
        )}

        {/* Latest Pattern Audit Synthesis */}
        {auditResult && (
          <section className="mb-8 bg-white border border-[#111318] rounded-lg overflow-hidden">
            <div className="px-6 py-3.5 border-b border-[#E2E5EB] bg-[#FAFBFD] flex items-center justify-between gap-4 text-xs text-[#5B6270]">
              <span className="font-medium text-[#111318]">Latest Longitudinal Audit</span>
              <span>Synthesized from your full record</span>
            </div>
            <div className="p-6">
              <h2 className="font-editorial text-2xl font-semibold text-[#111318] leading-snug mb-3">
                {auditResult.headlineVerdict}
              </h2>
              <p className="text-sm text-[#374151] leading-relaxed mb-6">
                {auditResult.hardTruth}
              </p>
              <div className="pt-4 border-t border-[#E2E5EB] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#C81E3A] mb-1">
                    Question you have not answered yet
                  </p>
                  <p className="font-editorial italic text-base text-[#111318]">
                    &ldquo;{auditResult.unexaminedQuestion}&rdquo;
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSparOnPrompt(
                      `Cross-examine me on this blind spot from my audit: "${auditResult.unexaminedQuestion}"`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-md hover:bg-[#252A34] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Spar on This</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Filter bar */}
        <div className="flex items-center justify-between gap-4 mb-6">
          <div className="inline-flex items-center gap-1 p-1 bg-[#E9ECF1] rounded-md">
            {(['all', 'active', 'acknowledged', 'resolved'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  filter === tab
                    ? 'bg-white text-[#111318] shadow-xs'
                    : 'text-[#5B6270] hover:text-[#111318]'
                }`}
              >
                {tab === 'all' ? 'All Patterns' : STATUS_LABELS[tab]}
              </button>
            ))}
          </div>

          <span className="text-xs font-mono text-[#6B7280] tabular-nums">
            {filtered.length} tracked
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white border border-[#E2E5EB] rounded-lg p-10 text-center">
            <p className="font-editorial text-xl font-semibold text-[#111318] mb-2">
              {patterns.length === 0
                ? 'No recurring patterns surfaced yet.'
                : 'No patterns match this filter.'}
            </p>
            <p className="text-sm text-[#5B6270] max-w-md mx-auto">
              {claimsCount < 2
                ? 'Log at least two claims or complete a couple of sparring turns, then run a Pattern Audit to surface blind spots.'
                : 'Click "Run Pattern Audit" above to analyze your saved claims and contradictions for recurring loops.'}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {filtered.map((pattern) => {
              const isResolved = pattern.status === 'resolved';
              return (
                <article
                  key={pattern.id}
                  className="bg-white border border-[#E2E5EB] rounded-lg overflow-hidden"
                >
                  <div className="px-6 py-5">
                    <div className="flex flex-wrap items-start justify-between gap-4 mb-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B6270] mb-1.5">
                          <span className="font-medium text-[#111318]">
                            {PATTERN_CATEGORY_LABELS[pattern.category] || pattern.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{STATUS_LABELS[pattern.status]}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            First seen {pattern.firstSeenDate} · Last {pattern.lastSeenDate}
                          </span>
                        </div>
                        <h2 className="font-editorial text-xl font-semibold text-[#111318]">
                          {pattern.title}
                        </h2>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="font-mono text-lg font-medium text-[#111318] tabular-nums">
                          {pattern.occurrences}×
                        </p>
                        <p className="text-[11px] text-[#6B7280]">occurrences</p>
                      </div>
                    </div>

                    <p className="text-sm text-[#4A5160] leading-relaxed mb-4">
                      {pattern.description}
                    </p>

                    {pattern.evidenceQuotes.length > 0 && (
                      <div className="pt-4 border-t border-[#ECEFF4]">
                        <p className="text-xs font-medium text-[#6B7280] mb-2">
                          Evidence from your record
                        </p>
                        <ul className="space-y-1.5">
                          {pattern.evidenceQuotes.map((quote, idx) => (
                            <li
                              key={idx}
                              className="text-xs text-[#374151] leading-relaxed flex gap-2"
                            >
                              <span className="font-mono text-[#9CA3AF] tabular-nums shrink-0">
                                {String(idx + 1).padStart(2, '0')}.
                              </span>
                              <span className="italic">&ldquo;{quote}&rdquo;</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div className="px-6 py-3.5 border-t border-[#E2E5EB] bg-[#FAFBFD] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {!isResolved && pattern.status !== 'acknowledged' && (
                        <button
                          type="button"
                          disabled={busyId === pattern.id}
                          onClick={() => void handleStatusChange(pattern.id, 'acknowledged')}
                          className="px-3 py-1.5 text-xs font-medium bg-white border border-[#D5DAE3] text-[#111318] rounded-md hover:bg-[#F1F3F6] disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          Acknowledge
                        </button>
                      )}
                      {!isResolved && (
                        <button
                          type="button"
                          disabled={busyId === pattern.id}
                          onClick={() => void handleStatusChange(pattern.id, 'resolved')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#111318] text-white rounded-md hover:bg-[#252A34] disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Mark Broken / Resolved</span>
                        </button>
                      )}
                      {isResolved && (
                        <span className="text-xs text-[#5B6270]">
                          Marked resolved on the record
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onSparOnPrompt(
                            `Challenge me directly on this recurring pattern I keep falling into: "${pattern.title}" — ${pattern.description}`
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#111318] hover:text-[#C81E3A] transition-colors cursor-pointer"
                      >
                        <span>Spar on this</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => void onDelete(pattern.id)}
                      className="text-[#6B7280] hover:text-[#C81E3A] transition-colors cursor-pointer"
                      title="Delete pattern"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
