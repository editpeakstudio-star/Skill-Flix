import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, Globe, Target, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ASSETS, INSTRUCTORS } from '../data/seedData';

export const AboutPage: React.FC = () => {
  const { publishedCourses } = useApp();
  const totalStudents = publishedCourses.reduce((sum, c) => sum + (c.studentsCount || 0), 0);

  return (
    <div className="min-h-screen bg-[#F6F2FF]">
      <section className="bg-hero-royal py-14 text-white sm:py-16">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold text-purple-200">About Skill Flix</p>
            <h1 className="mt-2 font-display text-4xl font-bold tracking-tight sm:text-5xl text-balance">
              Practical Digital Education Built For{' '}
              <span className="text-brand-light-gradient">Real Outcomes</span>
            </h1>
            <p className="mt-4 text-base leading-relaxed text-purple-100/85">
              We built Skill Flix so students, creators, homemakers, and working professionals can learn high-demand digital skills without fluff — combining structured courses with mentorship and real monetization tracks.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            { icon: Users, value: `${Math.round(totalStudents / 1000)}K+`, label: 'Active Learners' },
            { icon: Award, value: `${publishedCourses.length}`, label: 'Published Programs' },
            { icon: Target, value: '6', label: 'Income Pathways' },
            { icon: Globe, value: '24/7', label: 'Global Access' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-3xl border border-purple-900/[0.08] bg-white p-6 shadow-card-soft"
            >
              <stat.icon className="h-5 w-5 text-[#7B1FFE]" aria-hidden="true" />
              <p className="mt-3 font-display text-2xl font-bold text-[#0E0A1F] tabular-nums sm:text-3xl">
                {stat.value}
              </p>
              <p className="mt-1 text-xs text-slate-600 sm:text-sm">{stat.label}</p>
            </div>
          ))}
        </div>

        <div className="mt-16 grid grid-cols-1 items-center gap-12 rounded-3xl border border-purple-900/[0.08] bg-white p-6 shadow-card-soft sm:p-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="aspect-[3/4] overflow-hidden rounded-3xl bg-[#160434]">
              <img
                src={ASSETS.founderPortrait}
                alt="Aarav Mehta, Founder"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-top"
              />
            </div>
          </div>
          <div className="space-y-5 lg:col-span-7">
            <p className="text-sm font-semibold text-[#7B1FFE]">Founder’s Note</p>
            <h2 className="font-display text-3xl font-bold text-[#0E0A1F]">Aarav Mehta</h2>
            <p className="text-sm font-medium text-slate-500">
              Founder & Digital Strategist · Noida, Uttar Pradesh
            </p>
            <p className="text-base leading-relaxed text-slate-700">
              Traditional classrooms teach theory long after the digital market has moved on. When we built Skill Flix, our goal was clear: bring together practitioners who actively edit, market, build AI workflows, and scale agencies — and record their exact operating systems into accessible courses.
            </p>
            <p className="text-base leading-relaxed text-slate-600">
              Whether you are starting from your phone or scaling a full digital agency, our mission is to give you clarity, community accountability, and skills that compound.
            </p>
            <div className="pt-2">
              <Link
                to="/courses"
                className="inline-flex items-center gap-2 rounded-full bg-brand-gradient px-6 py-3 text-sm font-semibold text-white shadow-violet-glow"
              >
                Explore All Programs
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-16">
          <h2 className="font-display text-2xl font-bold text-[#0E0A1F] sm:text-3xl">
            Faculty & <span className="text-brand-gradient">Mentors</span>
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {INSTRUCTORS.map((inst) => (
              <div
                key={inst.id}
                className="rounded-2xl border border-purple-900/[0.08] bg-white p-5 shadow-card-soft"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-gradient/12 font-display text-sm font-bold text-[#6D28D9]">
                  {inst.initials}
                </div>
                <p className="mt-4 font-display text-base font-bold text-[#0E0A1F]">{inst.name}</p>
                <p className="text-xs text-slate-500">{inst.role}</p>
                <p className="mt-2 text-xs font-semibold text-[#7B1FFE]">{inst.specialty}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
