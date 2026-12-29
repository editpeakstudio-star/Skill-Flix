import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { INCOME_SOURCES } from '../data/seedData';

export const IncomeSourcesPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#070912] py-16">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="max-w-3xl">
          <p className="text-sm font-medium text-[#FF6B35]">Learn → Apply → Earn</p>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl text-balance">
            Six Structured Income Pathways
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-400">
            Every flagship program on SKILL FLIX pairs high-value technical training with a clear monetization model you can practice immediately after completing your modules.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {INCOME_SOURCES.map((src, idx) => (
            <div
              key={src.id}
              className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#121829] p-7"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-semibold text-[#FF6B35] tabular-nums">
                  Track {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="text-slate-400">{src.potentialRange}</span>
              </div>

              <h2 className="mt-4 font-display text-2xl font-bold text-white">{src.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{src.description}</p>

              <ul className="mt-5 space-y-2 border-t border-white/[0.07] pt-5 text-sm text-slate-300">
                {src.steps.map((step) => (
                  <li key={step} className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-6">
                <Link
                  to={`/courses/${src.pairedCourseSlug}`}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-white/[0.07] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-brand-gradient"
                >
                  Open {src.pairedCourseTitle}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          ))}
        </div>

        <p className="mt-12 text-center text-xs leading-relaxed text-slate-500">
          Results depend on individual effort, market conditions, and consistent execution. SKILL FLIX provides education and frameworks — not guaranteed earnings.
        </p>
      </div>
    </div>
  );
};
