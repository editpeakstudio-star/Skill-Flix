import React, { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, Wallet } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { INCOME_SOURCES } from '../data/seedData';

const TRACK_ID_MAP: Record<string, string> = {
  freelancing: 'inc-2',
  'digital-products': 'inc-3',
};

export const IncomeSourcesPage: React.FC = () => {
  const { currentUser } = useApp();
  const [searchParams] = useSearchParams();
  const requestedTrack = searchParams.get('track') || '';
  const focusedId = TRACK_ID_MAP[requestedTrack] || '';

  useEffect(() => {
    if (!focusedId) return;
    const el = document.getElementById(focusedId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [focusedId]);

  return (
    <div className="min-h-screen bg-[#F6F2FF]">
      <section className="bg-affiliate-royal py-16 text-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-purple-300/25 bg-white/10 px-4 py-1.5 text-xs font-semibold text-purple-100">
            <Wallet className="h-3.5 w-3.5 text-purple-300" aria-hidden="true" />
            Affiliate Partner Program
          </div>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-bold tracking-tight sm:text-5xl text-balance">
            Earn Up to <span className="text-brand-light-gradient">50% Commission</span> & Six Digital Income Tracks
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-purple-100/80">
            Every flagship program pairs practical technical training with a clear earning model, plus our built-in affiliate referral program tracked inside your Skill Flix Dashboard.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to={currentUser ? '/affiliate/dashboard' : '/register'}
              className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-[#2A0A6D] shadow-lg"
            >
              {currentUser ? 'Open Affiliate Dashboard' : 'Get Started Free'}
              <ArrowRight className="h-4 w-4 text-[#7B1FFE]" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {INCOME_SOURCES.map((src, idx) => {
            const isFocused = focusedId === src.id;
            return (
              <div
                key={src.id}
                id={src.id}
                className={`flex flex-col rounded-3xl border bg-white p-7 shadow-card-soft transition-all ${
                  isFocused
                    ? 'border-[#7B1FFE] ring-2 ring-[#7B1FFE]/30'
                    : 'border-purple-900/[0.08]'
                }`}
              >
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="font-mono text-[#7B1FFE] tabular-nums">
                  Track {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="text-slate-500">{src.potentialRange}</span>
              </div>

              <h2 className="mt-4 font-display text-2xl font-bold text-[#0E0A1F]">{src.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{src.description}</p>

              <ul className="mt-5 space-y-2 border-t border-purple-900/[0.07] pt-5 text-sm text-slate-700">
                {src.steps.map((step) => (
                  <li key={step} className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-[#7B1FFE]" aria-hidden="true" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-6">
                <Link
                  to={`/courses/${src.pairedCourseSlug}`}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand-gradient px-4 py-2.5 text-xs font-semibold text-white shadow-violet-glow transition-opacity hover:opacity-92"
                >
                  Open {src.pairedCourseTitle}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
            );
          })}
        </div>

        <p className="mt-12 text-center text-xs leading-relaxed text-slate-500">
          Results depend on individual effort, market conditions, and consistent execution. Skill Flix provides education and frameworks — not guaranteed earnings.
        </p>
      </div>
    </div>
  );
};
