import { useMemo, useState } from 'react';
import { ArrowUpRight, Plus, Search, Trash2 } from 'lucide-react';
import {
  CLAIM_KIND_LABELS,
  type ClaimKind,
  type ClaimStatus,
  type MemoryClaim,
} from '../types';

interface RecordViewProps {
  claims: MemoryClaim[];
  onAddClaim: (params: {
    statement: string;
    kind: ClaimKind;
    topic: string;
  }) => Promise<void>;
  onUpdateStatus: (id: string, status: ClaimStatus) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onChallengeClaim: (claim: MemoryClaim) => void;
}

const STATUS_STYLE: Record<ClaimStatus, { label: string; className: string }> = {
  active: { label: 'Active', className: 'text-[#111318] font-medium' },
  kept: { label: 'Kept', className: 'text-[#15803D] font-medium' },
  broken: { label: 'Broken', className: 'text-[#C81E3A] font-semibold' },
  revised: { label: 'Revised', className: 'text-[#5B6270] font-medium' },
};

export function RecordView({
  claims,
  onAddClaim,
  onUpdateStatus,
  onDelete,
  onChallengeClaim,
}: RecordViewProps) {
  const [kindFilter, setKindFilter] = useState<'all' | ClaimKind>('all');
  const [queryText, setQueryText] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  const [statement, setStatement] = useState('');
  const [kind, setKind] = useState<ClaimKind>('commitment');
  const [topic, setTopic] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return claims.filter((c) => {
      if (kindFilter !== 'all' && c.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        c.statement.toLowerCase().includes(q) || c.topic.toLowerCase().includes(q)
      );
    });
  }, [claims, kindFilter, queryText]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statement.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onAddClaim({
        statement: statement.trim(),
        kind,
        topic: topic.trim() || 'General',
      });
      setStatement('');
      setTopic('');
      setShowAddForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatus = async (id: string, status: ClaimStatus) => {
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
            <p className="font-mono text-xs text-[#5B6270] mb-2">Memory Archive</p>
            <h1 className="font-editorial text-3xl font-semibold tracking-tight text-[#111318] mb-2">
              The Record
            </h1>
            <p className="text-sm text-[#4A5160] max-w-2xl leading-relaxed">
              Every promise, stated value, assumption, and excuse Whetstone holds in memory when
              cross-examining your future sessions.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-[#111318] text-white rounded-md hover:bg-[#252A34] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showAddForm ? 'Close Form' : 'Log Statement'}</span>
          </button>
        </div>

        {/* Manual Claim Logger */}
        {showAddForm && (
          <form
            onSubmit={handleAddSubmit}
            className="mb-6 p-6 bg-white border border-[#111318] rounded-lg space-y-4"
          >
            <div className="flex items-center justify-between gap-4">
              <p className="font-editorial text-lg font-semibold text-[#111318]">
                Put a commitment or belief on the record
              </p>
              <span className="font-mono text-xs text-[#6B7280] tabular-nums">
                {statement.length}/400
              </span>
            </div>

            <textarea
              value={statement}
              onChange={(e) => setStatement(e.target.value)}
              maxLength={400}
              rows={2}
              required
              placeholder='e.g. "I will not check work Slack after 7pm on weekdays for the rest of the month."'
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAFBFD] border border-[#D5DAE3] rounded-md text-[#111318] placeholder:text-[#7A8291] focus:outline-none focus:border-[#111318]"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#5B6270] mb-1.5">
                  Category
                </label>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as ClaimKind)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#D5DAE3] rounded-md text-[#111318] focus:outline-none focus:border-[#111318]"
                >
                  {(Object.keys(CLAIM_KIND_LABELS) as ClaimKind[]).map((k) => (
                    <option key={k} value={k}>
                      {CLAIM_KIND_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5B6270] mb-1.5">
                  Topic
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Work Boundaries, Health, Money"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#D5DAE3] rounded-md text-[#111318] placeholder:text-[#7A8291] focus:outline-none focus:border-[#111318]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3.5 py-2 text-xs font-medium text-[#5B6270] hover:text-[#111318] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || statement.trim().length === 0}
                className="px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-md hover:bg-[#252A34] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {submitting ? 'Saving...' : 'Save to Record'}
              </button>
            </div>
          </form>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#E9ECF1] rounded-md self-start">
            {(['all', 'commitment', 'value', 'excuse', 'assumption', 'decision'] as const).map(
              (k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKindFilter(k)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    kindFilter === k
                      ? 'bg-white text-[#111318] shadow-xs'
                      : 'text-[#5B6270] hover:text-[#111318]'
                  }`}
                >
                  {k === 'all' ? 'All' : CLAIM_KIND_LABELS[k]}
                </button>
              )
            )}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-[#7A8291] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search statements or topics..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#D5DAE3] rounded-md text-[#111318] placeholder:text-[#7A8291] focus:outline-none focus:border-[#111318]"
            />
          </div>
        </div>

        {/* High-Density Editorial Ledger */}
        {filtered.length === 0 ? (
          <div className="bg-white border border-[#E2E5EB] rounded-lg p-10 text-center">
            <p className="font-editorial text-xl font-semibold text-[#111318] mb-2">
              {claims.length === 0 ? 'Your record is empty.' : 'No statements match this filter.'}
            </p>
            <p className="text-sm text-[#5B6270] max-w-md mx-auto">
              {claims.length === 0
                ? 'Statements are filed automatically during sparring sessions, or you can log a commitment manually right now.'
                : 'Try switching back to All or clearing your search query.'}
            </p>
          </div>
        ) : (
          <div className="bg-white border border-[#E2E5EB] rounded-lg overflow-hidden">
            <div className="hidden md:grid md:grid-cols-12 gap-4 px-5 py-3 border-b border-[#E2E5EB] bg-[#FAFBFD] text-xs font-medium text-[#5B6270]">
              <div className="col-span-2">Date</div>
              <div className="col-span-6">Statement &amp; Context</div>
              <div className="col-span-2">Status</div>
              <div className="col-span-2 text-right">Actions</div>
            </div>

            <div className="divide-y divide-[#E2E5EB]">
              {filtered.map((claim) => {
                const st = STATUS_STYLE[claim.status] ?? STATUS_STYLE.active;
                const isTerminal = claim.status === 'kept' || claim.status === 'broken';

                return (
                  <div
                    key={claim.id}
                    className="px-5 py-4 hover:bg-[#FAFBFD] transition-colors grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-start"
                  >
                    <div className="md:col-span-2 text-xs font-mono text-[#5B6270] tabular-nums pt-0.5">
                      {claim.recordedDate}
                    </div>

                    <div className="md:col-span-6 min-w-0">
                      <p className="text-sm text-[#111318] leading-relaxed mb-1">
                        &ldquo;{claim.statement}&rdquo;
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
                        <span className="font-medium text-[#4A5160]">
                          {CLAIM_KIND_LABELS[claim.kind] || claim.kind}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{claim.topic}</span>
                      </div>
                    </div>

                    <div className="md:col-span-2 text-xs pt-0.5">
                      <span className={st.className}>{st.label}</span>
                      {!isTerminal && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busyId === claim.id}
                            onClick={() => void handleStatus(claim.id, 'kept')}
                            className="text-[11px] font-medium text-[#15803D] hover:underline cursor-pointer"
                          >
                            Kept
                          </button>
                          <span className="text-[#D1D5DB]" aria-hidden="true">
                            /
                          </span>
                          <button
                            type="button"
                            disabled={busyId === claim.id}
                            onClick={() => void handleStatus(claim.id, 'broken')}
                            className="text-[11px] font-medium text-[#C81E3A] hover:underline cursor-pointer"
                          >
                            Broken
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="md:col-span-2 flex items-center md:justify-end gap-3 pt-0.5">
                      <button
                        type="button"
                        onClick={() => onChallengeClaim(claim)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#111318] hover:text-[#C81E3A] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <span>Challenge</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDelete(claim.id)}
                        className="text-[#6B7280] hover:text-[#C81E3A] transition-colors cursor-pointer"
                        title="Delete statement"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
