import { useState } from 'react';
import { ArrowRight } from 'lucide-react';

interface LandingViewProps {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  authError: string | null;
}

export function LandingView({ onSignIn, signingIn, authError }: LandingViewProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#111318] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="w-full border-b border-[#E2E5EB] bg-[#F6F7F9]/95 backdrop-blur-sm sticky top-0 z-20">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-editorial text-xl font-semibold tracking-tight text-[#111318] whitespace-nowrap shrink-0"
          >
            Whetstone
          </a>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[#5B6270]">
            <a
              href="#how-it-works"
              className="hover:text-[#111318] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              How it works
            </a>
            <a
              href="#receipts"
              className="hover:text-[#111318] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              The Receipts
            </a>
            <a
              href="#patterns"
              className="hover:text-[#111318] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Pattern Ledger
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="px-4 py-2 text-sm font-medium bg-[#111318] text-white rounded-md hover:bg-[#252A34] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {signingIn ? 'Signing in...' : 'Sign in'}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Split Editorial Hero */}
        <section className="max-w-[1200px] mx-auto px-6 pt-14 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between py-2">
              <div>
                <p className="text-xs font-mono text-[#5B6270] mb-5">
                  Devil&apos;s advocate · Longitudinal memory · Contradiction ledger
                </p>
                <h1 className="font-editorial text-[clamp(2.35rem,4.2vw,3.65rem)] leading-[1.08] tracking-tight font-semibold text-[#111318] mb-6 max-w-xl">
                  Stop arguing with a mirror that always nods.
                </h1>
                <p className="text-base text-[#4A5160] leading-relaxed max-w-lg mb-8">
                  Most AI chats agree with whatever framing you bring them. Whetstone takes the
                  opposing side, remembers what you promised last week, tracks the excuses you
                  recycle, and puts your own contradictions side by side.
                </p>
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={onSignIn}
                    disabled={signingIn}
                    className="inline-flex items-center gap-2.5 px-5 py-3 text-sm font-medium bg-[#111318] text-white rounded-md hover:bg-[#252A34] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>{signingIn ? 'Connecting Google Account...' : 'Start Sparring with Google'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <a
                    href="#receipts"
                    className="px-4 py-3 text-sm font-medium text-[#111318] hover:text-[#C81E3A] transition-colors whitespace-nowrap"
                  >
                    See how receipts work
                  </a>
                </div>

                {authError && (
                  <p className="mt-4 text-sm text-[#C81E3A]" role="alert">
                    {authError}
                  </p>
                )}

                <p className="mt-5 text-xs text-[#6B7280]">
                  Private to your Google account. Every claim, contradiction, and pattern can be
                  edited or deleted at any time.
                </p>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="w-full h-full min-h-[320px] lg:min-h-[440px] rounded-lg overflow-hidden border border-[#E2E5EB] bg-[#E8EBEF]">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/hero_whetstone_editorial_1797759569073.jpg"
                    alt="Dark slate whetstone, open linen notebook with ink notes, and matte black steel ruler on a concrete desk"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col justify-between p-8 bg-gradient-to-br from-[#ECEFF3] to-[#DDE2E9] text-[#111318]">
                    <span className="font-mono text-xs text-[#5B6270]">Editorial Dossier</span>
                    <div>
                      <p className="font-editorial text-2xl font-semibold mb-2">
                        Friction clarifies what flattery hides.
                      </p>
                      <p className="text-sm text-[#4A5160]">
                        Every conversation is cross-checked against your own dated statements.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full-width 3-column architectural strip below split hero */}
          <div
            id="how-it-works"
            className="mt-16 pt-12 border-t border-[#E2E5EB] grid grid-cols-1 md:grid-cols-3 gap-10"
          >
            <div>
              <p className="font-mono text-xs text-[#5B6270] mb-2 tabular-nums">01.</p>
              <h2 className="font-editorial text-xl font-semibold text-[#111318] mb-2">
                Unflinching pushback
              </h2>
              <p className="text-sm text-[#4A5160] leading-relaxed">
                Switch between Devil&apos;s Advocate, Stress-Test, and Receipts &amp; Truth. Zero
                hollow validation, zero polite hedging—just the strongest counter-case.
              </p>
            </div>
            <div>
              <p className="font-mono text-xs text-[#5B6270] mb-2 tabular-nums">02.</p>
              <h2 className="font-editorial text-xl font-semibold text-[#111318] mb-2">
                Memory across weeks
              </h2>
              <p className="text-sm text-[#4A5160] leading-relaxed">
                Commitments, values, excuses, and assumptions are extracted automatically and stored
                with dates so last Tuesday&apos;s promise still counts today.
              </p>
            </div>
            <div>
              <p className="font-mono text-xs text-[#5B6270] mb-2 tabular-nums">03.</p>
              <h2 className="font-editorial text-xl font-semibold text-[#111318] mb-2">
                Receipts, not vibes
              </h2>
              <p className="text-sm text-[#4A5160] leading-relaxed">
                When your current rationalization clashes with a prior promise, Whetstone quotes
                both statements verbatim and lets you own or dispute the verdict.
              </p>
            </div>
          </div>
        </section>

        {/* Concrete Mechanism Section: Receipts Example */}
        <section id="receipts" className="border-t border-[#E2E5EB] bg-white">
          <div className="max-w-[1200px] mx-auto px-6 py-16 lg:py-20">
            <div className="max-w-2xl mb-10">
              <p className="font-mono text-xs text-[#C81E3A] mb-2">Contradiction Ledger</p>
              <h2 className="font-editorial text-3xl font-semibold tracking-tight text-[#111318] mb-3">
                What hypocrisy looks like when your own record talks back.
              </h2>
              <p className="text-sm text-[#4A5160] leading-relaxed">
                Every contradiction is filed with exact dates, verbatim quotes, and a concise
                verdict so you cannot quietly move the goalposts.
              </p>
            </div>

            <div className="border border-[#E2E5EB] rounded-lg bg-[#F6F7F9]">
              <div className="px-6 py-4 border-b border-[#E2E5EB] flex flex-wrap items-center justify-between gap-4 text-xs text-[#5B6270]">
                <span>Notable contradiction · Work Boundaries · Unresolved</span>
                <span className="font-mono tabular-nums">Gap: 6 days</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#E2E5EB] bg-white">
                <div className="p-6">
                  <p className="font-mono text-xs text-[#5B6270] mb-3 tabular-nums">
                    What you said · 11 days ago
                  </p>
                  <blockquote className="font-editorial italic text-lg text-[#111318] leading-snug">
                    &ldquo;No morning meetings before 11am; I am protecting two hours every day to
                    finally launch my independent product.&rdquo;
                  </blockquote>
                </div>
                <div className="p-6">
                  <p className="font-mono text-xs text-[#C81E3A] mb-3 tabular-nums">
                    What you said · 5 days ago
                  </p>
                  <blockquote className="font-editorial italic text-lg text-[#111318] leading-snug">
                    &ldquo;I only skipped my build block this week because the redesign brief was
                    genuinely urgent and political.&rdquo;
                  </blockquote>
                </div>
              </div>
              <div className="px-6 py-5 border-t border-[#E2E5EB] bg-white rounded-b-lg">
                <p className="text-xs font-medium text-[#111318] mb-1">Verdict</p>
                <p className="text-sm text-[#4A5160] leading-relaxed">
                  Six days after declaring mornings non-negotiable, you handed them back the first
                  time saying no felt mildly awkward. The bottleneck is not your calendar—it is your
                  aversion to disappointing people in the short term.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Pattern Ledger Preview */}
        <section id="patterns" className="border-t border-[#E2E5EB] bg-[#F6F7F9]">
          <div className="max-w-[1200px] mx-auto px-6 py-16 lg:py-20 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="max-w-xl">
              <p className="font-mono text-xs text-[#5B6270] mb-2">Longitudinal Audits</p>
              <h2 className="font-editorial text-3xl font-semibold tracking-tight text-[#111318] mb-3">
                Catch the recurring loop before it costs you another quarter.
              </h2>
              <p className="text-sm text-[#4A5160] leading-relaxed">
                Run an on-demand Pattern Audit across every claim and contradiction in your
                archive. Whetstone names the recurring rationalization and gives you the one
                question you have been dodging.
              </p>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="inline-flex items-center gap-2.5 px-5 py-3 text-sm font-medium bg-[#111318] text-white rounded-md hover:bg-[#252A34] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{signingIn ? 'Signing in...' : 'Open Your Private Dossier'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E2E5EB] bg-white">
        <div className="max-w-[1200px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B7280]">
          <span>Whetstone — Private intellectual sparring and accountability archive.</span>
          <button
            type="button"
            onClick={onSignIn}
            className="text-[#111318] hover:underline underline-offset-4 font-medium cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      </footer>
    </div>
  );
}
