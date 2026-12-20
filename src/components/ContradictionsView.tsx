import { useMemo, useState } from 'react';
import { Check, MessageSquareWarning, Search, Trash2, X } from 'lucide-react';
import type { ContradictionRecord, ContradictionStatus } from '../types';

interface ContradictionsViewProps {
  contradictions: ContradictionRecord[];
  onResolve: (id: string, status: ContradictionStatus, response: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSparOnContradiction: (record: ContradictionRecord) => void;
}

const SEVERITY_LABEL: Record<string, { label: string; className: string }> = {
  blatant: { label: 'Blatant contradiction', className: 'text-[#C81E3A] font-semibold' },
  notable: { label: 'Notable contradiction', className: 'text-[#B45309] font-medium' },
  minor: { label: 'Minor tension', className: 'text-[#5B6270] font-medium' },
};

const STATUS_LABEL: Record<ContradictionStatus, string> = {
  unresolved: 'Unresolved',
  owned: 'Owned',
  disputed: 'Disputed',
};

export function ContradictionsView({
  contradictions,
  onResolve,
  onDelete,
  onSparOnContradiction,
}: ContradictionsViewProps) {
  const [filter, setFilter] = useState<'all' | ContradictionStatus>('all');
  const [queryText, setQueryText] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const unresolved = contradictions.filter((c) => c.status === 'unresolved').length;
    const owned = contradictions.filter((c) => c.status === 'owned').length;
    const disputed = contradictions.filter((c) => c.status === 'disputed').length;
    return { total: contradictions.length, unresolved, owned, disputed };
  }, [contradictions]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return contradictions.filter((c) => {
      if (filter !== 'all' && c.status !== filter) return false;
      if (!q) return true;
      return (
        c.pastQuote.toLowerCase().includes(q) ||
        c.newQuote.toLowerCase().includes(q) ||
        c.verdict.toLowerCase().includes(q)
      );
    });
  }, [contradictions, filter, queryText]);

  const handleAction = async (id: string, status: ContradictionStatus) => {
    setBusyId(id);
    try {
      await onResolve(id, status, notes[id] ?? '');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-6 py-8">
      <div className="max-w-5xl mx-auto">
        <div className="mb-8">
          <p className="font-mono text-xs text-[#C81E3A] mb-2">Receipts Ledger</p>
          <h1 className="font-editorial text-3xl font-semibold tracking-tight text-[#111318] mb-2">
            Contradictions &amp; Hypocrisy
          </h1>
          <p className="text-sm text-[#4A5160] max-w-2xl leading-relaxed">
            Every time a newer statement clashes with an earlier promise or stated value, Whetstone
            files both quotes side by side. Own it to lock the acknowledgment, or dispute it on the
            record.
          </p>
        </div>

        {/* Clean architectural metrics strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 border border-[#E2E5EB] rounded-lg bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#E2E5EB] mb-6">
          <div className="p-4">
            <p className="text-xs text-[#6B7280] mb-1">Total Receipts</p>
            <p className="font-mono text-2xl font-medium text-[#111318] tabular-nums">
              {stats.total}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-[#6B7280] mb-1">Unresolved</p>
            <p className="font-mono text-2xl font-medium text-[#C81E3A] tabular-nums">
              {stats.unresolved}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-[#6B7280] mb-1">Owned</p>
            <p className="font-mono text-2xl font-medium text-[#111318] tabular-nums">
              {stats.owned}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-[#6B7280] mb-1">Disputed</p>
            <p className="font-mono text-2xl font-medium text-[#5B6270] tabular-nums">
              {stats.disputed}
            </p>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="inline-flex items-center gap-1 p-1 bg-[#E9ECF1] rounded-md self-start">
            {(['all', 'unresolved', 'owned', 'disputed'] as const).map((tab) => (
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
                {tab === 'all' ? 'All' : STATUS_LABEL[tab]}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#7A8291] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search quotes or verdicts..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#D5DAE3] rounded-md text-[#111318] placeholder:text-[#7A8291] focus:outline-none focus:border-[#111318]"
            />
          </div>
        </div>

        {/* Contradictions List */}
        {filtered.length === 0 ? (
          <div className="bg-white border border-[#E2E5EB] rounded-lg p-10 text-center">
            <p className="font-editorial text-xl font-semibold text-[#111318] mb-2">
              {contradictions.length === 0
                ? 'No contradictions logged yet.'
                : 'No receipts match this filter.'}
            </p>
            <p className="text-sm text-[#5B6270] max-w-md mx-auto">
              {contradictions.length === 0
                ? 'As you spar across days and weeks, any clash between past promises and new rationalizations will appear here automatically.'
                : 'Try switching the filter back to All or clearing your search query.'}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {filtered.map((item) => {
              const sev = SEVERITY_LABEL[item.severity] ?? SEVERITY_LABEL.notable;
              const isOwned = item.status === 'owned';

              return (
                <article
                  key={item.id}
                  className="bg-white border border-[#E2E5EB] rounded-lg overflow-hidden"
                >
                  {/* Quiet unboxed metadata bar */}
                  <div className="px-6 py-3.5 border-b border-[#E2E5EB] bg-[#FAFBFD] flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex flex-wrap items-center gap-2 text-[#5B6270]">
                      <span className={sev.className}>{sev.label}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#111318] font-medium">
                        {STATUS_LABEL[item.status]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {item.pastDate} vs {item.newDate}
                      </span>
                    </div>

                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => onSparOnContradiction(item)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111318] hover:text-[#C81E3A] transition-colors cursor-pointer"
                      >
                        <MessageSquareWarning className="w-3.5 h-3.5" />
                        <span>Cross-examine</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDelete(item.id)}
                        className="text-[#6B7280] hover:text-[#C81E3A] transition-colors cursor-pointer"
                        title="Delete receipt"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Side-by-Side Quote Spread */}
                  <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#E2E5EB]">
                    <div className="p-6">
                      <p className="font-mono text-xs text-[#6B7280] mb-2.5 tabular-nums">
                        Earlier · {item.pastDate}
                      </p>
                      <blockquote className="font-editorial italic text-base text-[#111318] leading-relaxed">
                        &ldquo;{item.pastQuote}&rdquo;
                      </blockquote>
                    </div>
                    <div className="p-6">
                      <p className="font-mono text-xs text-[#C81E3A] mb-2.5 tabular-nums">
                        Later · {item.newDate}
                      </p>
                      <blockquote className="font-editorial italic text-base text-[#111318] leading-relaxed">
                        &ldquo;{item.newQuote}&rdquo;
                      </blockquote>
                    </div>
                  </div>

                  {/* Verdict */}
                  <div className="px-6 py-4 border-t border-[#E2E5EB]">
                    <p className="text-xs font-medium text-[#5B6270] mb-1">Verdict</p>
                    <p className="text-sm text-[#111318] leading-relaxed">{item.verdict}</p>
                  </div>

                  {/* Resolution controls */}
                  <div className="px-6 py-4 border-t border-[#E2E5EB] bg-[#FAFBFD]">
                    {isOwned ? (
                      <div className="text-xs text-[#4A5160]">
                        <span className="font-semibold text-[#111318]">Owned on the record</span>
                        {item.userResponse && (
                          <>
                            <span className="mx-2" aria-hidden="true">
                              ·
                            </span>
                            <span>&ldquo;{item.userResponse}&rdquo;</span>
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                        <input
                          type="text"
                          maxLength={500}
                          value={notes[item.id] ?? item.userResponse}
                          onChange={(e) =>
                            setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          placeholder="Optional note: why this happened or why you dispute it..."
                          className="flex-1 px-3 py-2 text-xs bg-white border border-[#D5DAE3] rounded-md text-[#111318] placeholder:text-[#7A8291] focus:outline-none focus:border-[#111318]"
                        />
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => void handleAction(item.id, 'owned')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#111318] text-white rounded-md hover:bg-[#252A34] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Own It</span>
                          </button>
                          {item.status !== 'disputed' && (
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => void handleAction(item.id, 'disputed')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#D5DAE3] text-[#111318] rounded-md hover:bg-[#F1F3F6] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Dispute</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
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
