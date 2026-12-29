import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  ChevronDown,
  PlayCircle,
  ShieldCheck,
  Star,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ASSETS,
  FAQ_ITEMS,
  INCOME_SOURCES,
  INSTRUCTORS,
  TESTIMONIALS,
  TOP_PERFORMERS,
} from '../data/seedData';
import { CourseCard } from '../components/CourseCard';

export const HomePage: React.FC = () => {
  const { publishedCourses, categories, currency, setCurrency, settings } = useApp();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const filteredCourses = useMemo(() => {
    if (selectedCategory === 'all') return publishedCourses;
    return publishedCourses.filter((c) => c.categoryId === selectedCategory);
  }, [publishedCourses, selectedCategory]);

  const totalVideos = useMemo(
    () => publishedCourses.reduce((sum, c) => sum + c.videoCount, 0),
    [publishedCourses]
  );

  return (
    <div className="bg-[#070912] text-slate-100">
      {/* Slim optional announcement banner */}
      {settings.announcementBanner && (
        <div className="border-b border-white/[0.06] bg-[#0D111E] px-5 py-2 text-center text-xs text-slate-300">
          <span>{settings.announcementBanner}</span>
          <Link to="/courses" className="ml-2 font-semibold text-[#FF6B35] hover:underline whitespace-nowrap">
            Explore Courses
          </Link>
        </div>
      )}

      {/* 1. Hero Section (Split balanced grid + full-width KPI strip below) */}
      <section className="relative overflow-hidden border-b border-white/[0.06]">
        <div className="mx-auto max-w-7xl px-5 pb-14 pt-12 sm:px-8 lg:pb-20 lg:pt-16">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-sm font-medium text-[#FF6B35]">
                Digital Skills & Career Learning Platform
              </p>
              <h1 className="mt-4 max-w-xl font-display text-[clamp(2.35rem,4.4vw,3.85rem)] font-bold leading-[1.06] tracking-tight text-white text-balance">
                Where Your Potential Meets <span className="text-brand-gradient">Real Possibility.</span>
              </h1>
              <p className="mt-5 max-w-lg text-base leading-relaxed text-slate-400">
                Explore structured, self-paced programs built by practitioners. Master high-demand digital skills, build your portfolio, and unlock sustainable income streams from anywhere.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to="/courses"
                  className="inline-flex items-center gap-2 rounded-lg bg-brand-gradient px-6 py-3 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-opacity hover:opacity-92"
                >
                  Start Learning Now
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/income-sources"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-6 py-3 text-sm font-medium text-slate-200 whitespace-nowrap shrink-0 transition-colors hover:bg-white/[0.05]"
                >
                  Explore Income Tracks
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-400 tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                  <strong className="font-semibold text-white">4.9/5</strong> Average Rating
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="font-semibold text-white">150k+</strong> Active Learners
                </span>
                <span aria-hidden="true">·</span>
                <span>Lifetime Access</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[280px] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D111E] sm:min-h-[380px]">
                <img
                  src={ASSETS.heroStudio}
                  alt="SKILL FLIX dark creator workspace studio"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#070912]/80 via-[#070912]/20 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-slate-300">Featured Program</p>
                    <p className="font-display text-lg font-bold text-white">AI & Automation Pro</p>
                  </div>
                  <Link
                    to="/courses/ai-automation-pro"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#070912]/80 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm hover:bg-brand-gradient transition-colors whitespace-nowrap shrink-0"
                  >
                    <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    View Syllabus
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width KPI strip below hero split */}
          <div className="mt-12 grid grid-cols-2 gap-6 border-t border-white/[0.08] pt-8 md:grid-cols-4">
            {[
              { label: 'Active Learners', value: '150,000+' },
              { label: 'Published Programs', value: `${publishedCourses.length}` },
              { label: 'Recorded Video Lessons', value: `${totalVideos}+` },
              { label: 'Income Pathways', value: `${INCOME_SOURCES.length}` },
            ].map((stat) => (
              <div key={stat.label}>
                <p className="font-display text-2xl font-bold text-white tabular-nums sm:text-3xl">
                  {stat.value}
                </p>
                <p className="mt-1 text-xs text-slate-400 sm:text-sm">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Flagship Course Catalog Section (SkillsBazzar signature section) */}
      <section id="courses" className="border-b border-white/[0.06] bg-[#0D111E] py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-[#FF6B35]">Popular Courses</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl text-balance">
                Pick A Course To Get Started
              </h2>
              <p className="mt-3 text-base text-slate-400">
                Choose from structured skill packages updated live from our academy dashboard. Switch currency anytime.
              </p>
            </div>

            {/* Currency toggle (INR / USD - matching reference repo) */}
            <div className="flex items-center gap-3 self-start lg:self-auto">
              <div className="inline-flex rounded-lg border border-white/10 bg-[#070912] p-1">
                <button
                  type="button"
                  onClick={() => setCurrency('INR')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    currency === 'INR' ? 'bg-brand-gradient text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  ₹ INR
                </button>
                <button
                  type="button"
                  onClick={() => setCurrency('USD')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    currency === 'USD' ? 'bg-brand-gradient text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  $ USD
                </button>
              </div>
              <Link
                to="/courses"
                className="text-sm font-medium text-slate-300 hover:text-white whitespace-nowrap shrink-0"
              >
                View All →
              </Link>
            </div>
          </div>

          {/* Interactive category filter buttons */}
          <div className="mt-8 flex items-center gap-2 overflow-x-auto pb-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-white text-slate-950'
                  : 'bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]'
              }`}
            >
              All Programs ({publishedCourses.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  selectedCategory === cat.id
                    ? 'bg-white text-slate-950'
                    : 'bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {filteredCourses.length === 0 ? (
            <div className="mt-10 rounded-2xl border border-white/[0.08] bg-[#121829] p-12 text-center">
              <p className="font-display text-lg font-semibold text-white">No courses in this category yet</p>
              <p className="mt-1 text-sm text-slate-400">
                Publish a new course in this category from the Admin Panel and it will appear here immediately.
              </p>
            </div>
          ) : (
            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredCourses.map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 3. About & Founder Story */}
      <section className="border-b border-white/[0.06] py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="aspect-[3/4] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121829]">
                <img
                  src={ASSETS.founderPortrait}
                  alt="Aarav Mehta, Founder of SKILL FLIX"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-top"
                />
              </div>
            </div>
            <div className="lg:col-span-7">
              <p className="text-sm font-medium text-[#FF6B35]">About SKILL FLIX</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl text-balance">
                Learn. Apply. Build Real Independence.
              </h2>
              <p className="mt-5 text-base leading-relaxed text-slate-300">
                SKILL FLIX is a results-driven e-learning platform built around one practical promise: bridge the gap between watching tutorials and earning real income. Founded by <strong className="text-white">Aarav Mehta</strong> in Noida, we bring together practitioners across editing, marketing, AI, content, and agency building.
              </p>
              <p className="mt-4 text-base leading-relaxed text-slate-400">
                Inside SKILL FLIX, learners choose from six structured earning tracks: Affiliate Marketing, Creative Freelancing, Digital Product Selling, Creator & Brand Income, AI Services & Automation, and Dropshipping & Agencies.
              </p>

              <div className="mt-8 grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-8 sm:grid-cols-3">
                <div>
                  <p className="font-display text-lg font-bold text-white">6 Tracks</p>
                  <p className="mt-0.5 text-xs text-slate-400">Monetization pathways</p>
                </div>
                <div>
                  <p className="font-display text-lg font-bold text-white">12+ Mentors</p>
                  <p className="mt-0.5 text-xs text-slate-400">Active practitioners</p>
                </div>
                <div>
                  <p className="font-display text-lg font-bold text-white">24×7 Access</p>
                  <p className="mt-0.5 text-xs text-slate-400">Self-paced streaming</p>
                </div>
              </div>

              <div className="mt-8 flex flex-wrap gap-4">
                <Link
                  to="/about"
                  className="inline-flex items-center gap-2 rounded-lg bg-white/[0.08] px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/[0.14] transition-colors"
                >
                  Read Our Story
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/income-sources"
                  className="inline-flex items-center gap-2 px-2 py-2.5 text-sm font-medium text-[#FF6B35] hover:underline"
                >
                  View All 6 Income Sources
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Top Performers & Why Learners Choose SKILL FLIX */}
      <section className="border-b border-white/[0.06] bg-[#0D111E] py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="grid grid-cols-1 gap-16 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-sm font-medium text-[#FF6B35]">Rise With The Best</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
                Top Performers
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-400">
                Real milestones from learners applying editing, marketing, and AI systems consistently.
              </p>

              <div className="mt-8 divide-y divide-white/[0.08] rounded-2xl border border-white/[0.08] bg-[#121829]">
                {TOP_PERFORMERS.map((perf) => (
                  <div key={perf.id} className="flex items-center gap-4 p-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-gradient/15 font-display text-sm font-bold text-[#FF6B35]">
                      {perf.initials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white">{perf.name}</p>
                      <p className="truncate text-xs text-slate-400">
                        {perf.city} · {perf.track}
                      </p>
                    </div>
                    <p className="hidden text-right text-xs font-medium text-emerald-400 sm:block">
                      {perf.milestone}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7">
              <p className="text-sm font-medium text-[#FF6B35]">Built For Remote Learning</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
                Why Learners Choose SKILL FLIX
              </h2>
              <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2">
                {[
                  {
                    icon: BookOpen,
                    title: 'Practical, Structured Curricula',
                    desc: 'No endless theory. Every module walks through real client workflows, tools, and step-by-step projects.',
                  },
                  {
                    icon: Users,
                    title: 'Active Mentor Community',
                    desc: 'Learn alongside students, freelancers, and agency owners with dedicated support channels.',
                  },
                  {
                    icon: ShieldCheck,
                    title: 'Lifetime Access & Updates',
                    desc: 'Revisit lessons anytime on phone, tablet, or desktop and get future updates automatically.',
                  },
                  {
                    icon: Award,
                    title: 'Verified Completion Certificates',
                    desc: 'Track lesson progress inside your dashboard and unlock a certificate as soon as you finish.',
                  },
                ].map((feature) => (
                  <div
                    key={feature.title}
                    className="rounded-2xl border border-white/[0.08] bg-[#121829] p-6"
                  >
                    <feature.icon className="h-5 w-5 text-[#FF6B35]" aria-hidden="true" />
                    <h3 className="mt-4 font-display text-lg font-semibold text-white">
                      {feature.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-400">{feature.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Instructors & Testimonials */}
      <section className="border-b border-white/[0.06] py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#FF6B35]">Industry Practitioners</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
              Meet Our Instructors
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {INSTRUCTORS.map((inst) => (
              <div
                key={inst.id}
                className="flex items-center gap-3.5 rounded-xl border border-white/[0.08] bg-[#121829] p-4"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] font-display text-sm font-bold text-white">
                  {inst.initials}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{inst.name}</p>
                  <p className="truncate text-xs text-slate-400">{inst.role}</p>
                  <p className="mt-0.5 text-xs text-[#FF6B35]">{inst.specialty}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-20">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-[#FF6B35]">Testimonials</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
                What Our Students Say
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
              {TESTIMONIALS.map((t) => (
                <figure
                  key={t.id}
                  className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121829] p-7"
                >
                  <blockquote className="text-sm leading-relaxed text-slate-300">
                    “{t.quote}”
                  </blockquote>
                  <figcaption className="mt-6 flex items-center justify-between gap-4 border-t border-white/[0.07] pt-5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.07] font-display text-xs font-bold text-white">
                        {t.initials}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-white">{t.name}</p>
                        <p className="text-xs text-slate-400">
                          {t.location} · {t.courseTitle}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-400 tabular-nums">
                      <Star className="h-3.5 w-3.5 fill-amber-400" aria-hidden="true" />
                      {t.rating}.0
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. How It Works + FAQ */}
      <section className="py-20 bg-[#0D111E]">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#FF6B35]">Simple Onboarding</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
              How It Works
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Select Your Program',
                desc: 'Compare skill tracks from communication to AI automation and pick the bundle aligned with your goal.',
              },
              {
                step: '02',
                title: 'Review Syllabus & Details',
                desc: 'Explore the module breakdown, video count, instructor profile, and paired income pathway before enrolling.',
              },
              {
                step: '03',
                title: 'Enroll & Start Learning',
                desc: 'Complete enrollment to unlock instant lifetime access inside your personal SKILL FLIX learner dashboard.',
              },
            ].map((item) => (
              <div key={item.step} className="rounded-2xl border border-white/[0.08] bg-[#121829] p-7">
                <span className="font-mono text-sm font-semibold text-[#FF6B35] tabular-nums">
                  {item.step}
                </span>
                <h3 className="mt-3 font-display text-xl font-bold text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{item.desc}</p>
              </div>
            ))}
          </div>

          {/* FAQ Accordion */}
          <div className="mt-20 grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="text-sm font-medium text-[#FF6B35]">FAQ</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
                Got Questions?
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-400">
                Everything you need to know about enrolling, certifications, lifetime access, and support.
              </p>
              <Link
                to="/contact"
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-white hover:text-[#FF6B35] transition-colors"
              >
                <TrendingUp className="h-4 w-4 text-[#FF6B35]" aria-hidden="true" />
                Contact Support Team
              </Link>
            </div>

            <div className="divide-y divide-white/[0.08] rounded-2xl border border-white/[0.08] bg-[#121829] lg:col-span-8">
              {FAQ_ITEMS.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={faq.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
                    >
                      <span className="font-display text-base font-semibold text-white">{faq.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#FF6B35]' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <div className="px-6 pb-5 text-sm leading-relaxed text-slate-400 animate-fade-slide">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
