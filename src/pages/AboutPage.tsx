import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, Globe, Target, Users } from 'lucide-react';
import { ASSETS, INSTRUCTORS } from '../data/seedData';

export const AboutPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#070912] py-16">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="max-w-3xl">
          <p className="text-sm font-medium text-[#FF6B35]">About SKILL FLIX</p>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl text-balance">
            Practical Digital Education Built For Real Outcomes
          </h1>
          <p className="mt-5 text-base leading-relaxed text-slate-400">
            We designed SKILL FLIX so students, creators, homemakers, and working professionals can learn high-income digital skills without fluff — combining structured self-paced programs with real monetization tracks and mentor support.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-2 gap-6 border-y border-white/[0.08] py-10 md:grid-cols-4">
          {[
            { icon: Users, value: '150,000+', label: 'Community Learners' },
            { icon: Award, value: '6', label: 'Flagship Programs' },
            { icon: Target, value: '6', label: 'Income Pathways' },
            { icon: Globe, value: '24×7', label: 'Global Access' },
          ].map((stat) => (
            <div key={stat.label}>
              <stat.icon className="h-5 w-5 text-[#FF6B35]" aria-hidden="true" />
              <p className="mt-3 font-display text-2xl font-bold text-white tabular-nums sm:text-3xl">
                {stat.value}
              </p>
              <p className="mt-1 text-xs text-slate-400 sm:text-sm">{stat.label}</p>
            </div>
          ))}
        </div>

        <div className="mt-16 grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="aspect-[3/4] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121829]">
              <img
                src={ASSETS.founderPortrait}
                alt="Aarav Mehta, Founder"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-top"
              />
            </div>
          </div>
          <div className="lg:col-span-7 space-y-5">
            <p className="text-sm font-medium text-[#FF6B35]">Founder’s Note</p>
            <h2 className="font-display text-3xl font-bold text-white">Aarav Mehta</h2>
            <p className="text-sm font-medium text-slate-400">
              Founder & Digital Strategist · Noida, Uttar Pradesh
            </p>
            <p className="text-base leading-relaxed text-slate-300">
              Traditional classrooms teach theory long after the digital market has moved on. When we started SKILL FLIX, our goal was straightforward: assemble practitioners who actively edit, market, build AI workflows, and scale agencies — and record their exact operating systems into structured, accessible courses.
            </p>
            <p className="text-base leading-relaxed text-slate-400">
              Whether you are starting from your phone with zero prior background or scaling an established online agency, our mission is to give you clarity, community accountability, and skills that compound over decades.
            </p>
            <div className="pt-4">
              <Link
                to="/courses"
                className="inline-flex items-center gap-2 rounded-lg bg-brand-gradient px-5 py-2.5 text-sm font-semibold text-white"
              >
                Explore All Programs
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-20">
          <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Faculty & Mentors
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {INSTRUCTORS.map((inst) => (
              <div
                key={inst.id}
                className="rounded-xl border border-white/[0.08] bg-[#121829] p-5"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-white/[0.07] font-display text-sm font-bold text-white">
                  {inst.initials}
                </div>
                <p className="mt-4 font-display text-base font-semibold text-white">{inst.name}</p>
                <p className="text-xs text-slate-400">{inst.role}</p>
                <p className="mt-2 text-xs text-[#FF6B35]">{inst.specialty}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
