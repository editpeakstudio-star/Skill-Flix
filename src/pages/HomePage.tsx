import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  ChevronDown,
  GraduationCap,
  ShieldCheck,
  Star,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ASSETS,
  FAQ_ITEMS,
  INSTRUCTORS,
  TESTIMONIALS,
} from '../data/seedData';
import { CourseCard } from '../components/CourseCard';
import { CourseShowcaseCarousel } from '../components/CourseShowcaseCarousel';
import { FloatingIcon } from '../components/FloatingIcon';

export const HomePage: React.FC = () => {
  const {
    publishedCourses,
    categories,
    currency,
    setCurrency,
    currentUser,
    settings,
  } = useApp();

  const activeTestimonials =
    settings.testimonials && settings.testimonials.length > 0
      ? settings.testimonials
      : TESTIMONIALS;
  const activeFaqs =
    settings.faqs && settings.faqs.length > 0 ? settings.faqs : FAQ_ITEMS;
  const activeBanners = (settings.banners || []).filter((b) => b.active && b.title.trim());

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroSrc, setHeroSrc] = useState<string>(ASSETS.heroCreator);
  const [heroRetryStage, setHeroRetryStage] = useState<number>(0);

  const filteredCourses = useMemo(() => {
    if (selectedCategory === 'all') return publishedCourses;
    return publishedCourses.filter((c) => c.categoryId === selectedCategory);
  }, [publishedCourses, selectedCategory]);

  // Ordered showcase packages for the Our Courses carousel (uses real live/loaded course records)
  const showcaseCourses = useMemo(() => {
    const preferredOrder = ['editing-pro', 'content-creation', 'mentorship'];
    const ordered: typeof publishedCourses = [];
    for (const slug of preferredOrder) {
      const match = publishedCourses.find((c) => c.slug === slug);
      if (match) ordered.push(match);
    }
    return ordered.length > 0 ? ordered : publishedCourses.slice(0, 3);
  }, [publishedCourses]);

  // Real computed total from actual course records (no fabricated numbers)
  const totalStudentsCount = useMemo(
    () => publishedCourses.reduce((sum, c) => sum + (c.studentsCount || 0), 0),
    [publishedCourses]
  );

  const formattedStudents = useMemo(() => {
    if (totalStudentsCount >= 1000) {
      return `${Math.round(totalStudentsCount / 1000)}K+`;
    }
    return `${totalStudentsCount}`;
  }, [totalStudentsCount]);

  return (
    <div className="w-full overflow-x-hidden bg-[#F6F2FF] text-[#0E0A1F]">
      {/* ============================================================
          1. HERO SECTION (Dark navy & electric-blue hero matching reference)
      ============================================================ */}
      <section className="relative overflow-hidden bg-[#020817] text-white">
        {/* Deep navy radial base + electric-blue ambient glows */}
        <div
          className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_78%_56%_at_50%_30%,#0B3391_0%,#051646_42%,#020817_82%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-24 -top-10 z-0 h-[360px] w-[360px] rotate-12 rounded-full bg-[#1D4ED8]/40 blur-[100px] sm:h-[460px] sm:w-[460px]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -left-24 bottom-16 z-0 h-[320px] w-[320px] rounded-full bg-[#0B3B9E]/40 blur-[95px] sm:h-[420px] sm:w-[420px]"
          aria-hidden="true"
        />
        {/* Sweeping dark navy wave contours matching reference depth */}
        <svg
          className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[58%] w-full opacity-90"
          viewBox="0 0 1440 520"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0,180 C340,290 660,30 1080,145 C1240,190 1350,150 1440,110 L1440,520 L0,520 Z"
            fill="url(#sf-hero-ribbon-1)"
          />
          <path
            d="M0,290 C380,140 760,380 1190,235 C1300,198 1380,210 1440,225 L1440,520 L0,520 Z"
            fill="url(#sf-hero-ribbon-2)"
          />
          <defs>
            <linearGradient id="sf-hero-ribbon-1" x1="0" y1="0" x2="1440" y2="520" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="rgba(14, 52, 148, 0.34)" />
              <stop offset="55%" stopColor="rgba(3, 12, 38, 0.72)" />
              <stop offset="100%" stopColor="rgba(7, 29, 92, 0.45)" />
            </linearGradient>
            <linearGradient id="sf-hero-ribbon-2" x1="0" y1="0" x2="1440" y2="520" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="rgba(2, 8, 24, 0.88)" />
              <stop offset="60%" stopColor="rgba(3, 14, 46, 0.9)" />
              <stop offset="100%" stopColor="rgba(12, 46, 134, 0.42)" />
            </linearGradient>
          </defs>
        </svg>

        <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center px-5 pb-6 pt-12 text-center sm:px-8 sm:pb-8 sm:pt-16 lg:pb-10 lg:pt-20">
          {/* Central Glowing Circular Creator Visual + Floating Icons */}
          <div className="relative isolate flex w-full max-w-[380px] items-center justify-center sm:max-w-[460px] lg:max-w-[520px]">
            {/* Outer soft cinematic blue radial glow extending behind icons */}
            <div
              className="pointer-events-none absolute z-0 h-[310px] w-[310px] rounded-full bg-[radial-gradient(circle,rgba(37,99,235,0.34)_0%,rgba(29,78,216,0.16)_46%,transparent_72%)] blur-xl sm:h-[420px] sm:w-[420px] lg:h-[480px] lg:w-[480px]"
              aria-hidden="true"
            />
            {/* Secondary translucent midnight-blue ring halo hugging the circle */}
            <div
              className="pointer-events-none absolute z-0 h-[254px] w-[254px] rounded-full bg-[radial-gradient(circle,rgba(29,78,216,0.22)_0%,rgba(6,24,78,0.48)_66%,transparent_74%)] min-[390px]:h-[270px] min-[390px]:w-[270px] sm:h-[338px] sm:w-[338px] lg:h-[388px] lg:w-[388px]"
              aria-hidden="true"
            />
            {/* Outer decorative dotted circular orbital ring */}
            <div
              className="pointer-events-none absolute z-0 h-[276px] w-[276px] rounded-full border border-dashed border-sky-200/35 min-[390px]:h-[294px] min-[390px]:w-[294px] sm:h-[368px] sm:w-[368px] lg:h-[418px] lg:w-[418px]"
              aria-hidden="true"
            />
            {/* Ambient pulsing electric-blue glow */}
            <div
              className="animate-ring-glow pointer-events-none absolute z-0 h-[238px] w-[238px] rounded-full bg-[#2563EB]/48 blur-2xl min-[390px]:h-[252px] min-[390px]:w-[252px] sm:h-[316px] sm:w-[316px] lg:h-[362px] lg:w-[362px]"
              aria-hidden="true"
            />

            {/* Main circular portrait ring — bottom clipped to circle while top remains uncropped */}
            <div className="relative z-10 h-[222px] w-[222px] transform-gpu min-[390px]:h-[238px] min-[390px]:w-[238px] sm:h-[300px] sm:w-[300px] lg:h-[344px] lg:w-[344px]">
              {/* Layer 1: Large glowing electric-blue circular backdrop + bright white/light-blue border */}
              <div
                className="absolute inset-0 z-0 rounded-full border-[3.5px] border-[#E0F2FE] bg-[radial-gradient(circle_at_50%_26%,#1052D4_0%,#061B54_58%,#02091E_100%)] shadow-[0_0_24px_rgba(56,189,248,0.75),0_0_68px_rgba(37,99,235,0.85),inset_0_0_32px_rgba(37,99,235,0.52)] sm:border-[4px]"
                aria-hidden="true"
              />
              {/* Layer 2: Uncropped full-head student portrait aligned flush to the inner bottom semicircle */}
              <div className="pointer-events-none absolute -top-[18%] bottom-[4px] left-[4px] right-[4px] z-10 flex transform-gpu items-end justify-center overflow-hidden rounded-b-full">
                <img
                  src={heroSrc}
                  alt="Skill Flix young creator wearing Skill Flix hoodie and holding a laptop"
                  width={500}
                  height={560}
                  loading="eager"
                  fetchPriority="high"
                  decoding="sync"
                  onError={() => {
                    if (heroRetryStage === 0) {
                      setHeroRetryStage(1);
                      setHeroSrc(`${ASSETS.heroCreator}${ASSETS.heroCreator.includes('?') ? '&' : '?'}retry=1`);
                    } else if (heroRetryStage === 1) {
                      setHeroRetryStage(2);
                      setHeroSrc(`${ASSETS.heroCreator}${ASSETS.heroCreator.includes('?') ? '&' : '?'}retry=2`);
                    }
                  }}
                  className="block h-auto w-full select-none object-contain object-bottom opacity-100"
                />
              </div>
            </div>

            {/* Floating glossy electric-blue spheres (above circle & dotted ring) */}
            <span
              className="animate-float-c pointer-events-none absolute left-2 top-[39%] z-20 h-4.5 w-4.5 rounded-full bg-gradient-to-br from-[#93C5FD] via-[#2563EB] to-[#081C66] shadow-[0_8px_18px_rgba(37,99,235,0.58)] min-[390px]:left-3 min-[390px]:h-5 min-[390px]:w-5 sm:left-4 sm:h-6 sm:w-6"
              aria-hidden="true"
            />
            <span
              className="animate-float-a pointer-events-none absolute right-0 top-[49%] z-20 h-5.5 w-5.5 rounded-full bg-gradient-to-br from-[#7DD3FC] via-[#1D4ED8] to-[#061857] shadow-[0_8px_20px_rgba(37,99,235,0.62)] min-[390px]:right-1 min-[390px]:h-6 min-[390px]:w-6 sm:right-2 sm:h-7 sm:w-7"
              aria-hidden="true"
            />
            <span
              className="animate-float-b pointer-events-none absolute right-11 top-0 z-20 h-3.5 w-3.5 rounded-full bg-gradient-to-br from-[#BAE6FD] via-[#38BDF8] to-[#1D4ED8] shadow-[0_0_14px_rgba(56,189,248,0.65)] min-[390px]:right-14 sm:right-16 sm:h-4 sm:w-4"
              aria-hidden="true"
            />

            {/* Floating Creative Software Icon Tiles (clearly outside the glowing circle, never clipped) */}
            <FloatingIcon
              variant="pr"
              className="animate-float-a absolute -left-2 top-3 z-20 min-[390px]:-left-1 min-[390px]:top-4 sm:-left-1 sm:top-6"
            />
            <FloatingIcon
              variant="ae"
              className="animate-float-b absolute -right-2 top-7 z-20 min-[390px]:-right-1 min-[390px]:top-8 sm:-right-1 sm:top-10"
            />
            <FloatingIcon
              variant="youtube"
              className="animate-float-c absolute bottom-6 -left-1 z-20 min-[390px]:bottom-7 min-[390px]:left-0 sm:bottom-9 sm:left-0"
            />
            <FloatingIcon
              variant="clapper"
              className="animate-float-d absolute bottom-1 -right-1 z-20 min-[390px]:bottom-2 min-[390px]:right-1 sm:bottom-4 sm:right-1"
            />
          </div>

          {/* Real Student-Count Badge directly below the central circular visual */}
          <div className="relative z-20 mt-6 inline-flex items-center gap-2 rounded-full border border-white/65 bg-gradient-to-b from-[#DBEAFE] to-[#BFDBFE] px-5 py-2 text-sm font-bold text-[#06132E] shadow-[0_12px_28px_-6px_rgba(37,99,235,0.58),0_0_20px_rgba(59,130,246,0.28)] sm:mt-7 sm:px-6 sm:py-2.5 sm:text-[15px]">
            <GraduationCap className="h-4 w-4 text-[#06132E] sm:h-[18px] sm:w-[18px]" aria-hidden="true" />
            <span className="tabular-nums">{formattedStudents} Students</span>
          </div>

          {/* Main Headline */}
          <h1 className="mt-6 max-w-3xl font-display text-[clamp(2.15rem,7.2vw,3.95rem)] font-bold leading-[1.12] tracking-tight text-white sm:mt-7">
            <span className="block">Learn New Skills,</span>
            <span className="block">
              Build a{' '}
              <span className="relative inline-block bg-gradient-to-r from-[#38BDF8] via-[#2596FF] to-[#1D6BFF] bg-clip-text text-transparent">
                Better Future
                <svg
                  className="pointer-events-none absolute -bottom-1.5 left-0 w-full sm:-bottom-2"
                  viewBox="0 0 280 14"
                  fill="none"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M4 11C74 3.5 198 2.5 276 8.5"
                    stroke="url(#sf-hero-blue-underline)"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                  />
                  <defs>
                    <linearGradient
                      id="sf-hero-blue-underline"
                      x1="0"
                      y1="0"
                      x2="280"
                      y2="0"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop stopColor="#0EA5E9" />
                      <stop offset="0.55" stopColor="#2596FF" />
                      <stop offset="1" stopColor="#1D6BFF" />
                    </linearGradient>
                  </defs>
                </svg>
              </span>
              <span className="text-white">.</span>
            </span>
          </h1>

          {/* Short Supporting Description */}
          <p className="mt-6 max-w-md text-[15px] leading-[1.65] text-[#CBD5E1]/95 sm:mt-7 sm:max-w-xl sm:text-base lg:text-[17px]">
            Expert-led digital skill, flexible self-paced learning, and a supportive creator community built to help you learn, practice, and grow.
          </p>
        </div>

        {/* Wider, Smoother Two-Layer Curved Wave Transition (Existing colors unchanged) */}
        <div className="pointer-events-none relative -mb-px w-full leading-none" aria-hidden="true">
          <svg
            className="block h-24 w-full sm:h-32 lg:h-40"
            viewBox="0 0 1440 200"
            preserveAspectRatio="none"
          >
            <path
              d="M0,46 C300,12 620,96 960,52 C1190,22 1340,36 1440,50 L1440,200 L0,200 Z"
              fill="rgba(37,99,235,0.22)"
            />
            <path
              d="M0,128 C330,86 670,180 1010,124 C1220,90 1350,108 1440,122 L1440,200 L0,200 Z"
              fill="#060407"
            />
          </svg>
        </div>
      </section>

      {/* ============================================================
          2. OUR COURSES SHOWCASE & POPULAR COURSES SECTION
      ============================================================ */}
      <section
        id="courses"
        className="bg-courses-showcase relative overflow-x-hidden pb-14 pt-10 text-white sm:pb-20 sm:pt-14"
      >
        {/* Seamless blend from the lower curve's existing #060407 base into bg-courses-showcase */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-[#060407] to-transparent"
          aria-hidden="true"
        />
        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8">
          {/* 1. Section Header matching reference */}
          <div className="flex flex-col items-center text-center">
            <span className="inline-flex items-center rounded-full border border-white/[0.15] bg-white/[0.06] px-5 py-2 text-[11px] font-semibold tracking-[0.22em] text-white/95 backdrop-blur-md sm:text-xs">
              WELCOME TO SKILLFLIX
            </span>
            <h2 className="text-pink-purple-gradient mt-5 font-display text-[clamp(2.25rem,9vw,3.75rem)] font-extrabold leading-[1.04] tracking-tight uppercase">
              OUR COURSES
            </h2>
          </div>

          {/* 2. Featured Course Carousel */}
          <div className="mt-8 sm:mt-10">
            <CourseShowcaseCarousel courses={showcaseCourses} />
          </div>

          {/* 3. Lower Section Header: POPULAR COURSES */}
          <div className="mt-16 border-t border-white/[0.08] pt-14 text-center sm:mt-20 sm:pt-16">
            <p className="text-xs font-semibold tracking-[0.2em] text-white/90 uppercase sm:text-sm">
              POPULAR COURSES
            </p>
            <h3 className="text-pink-purple-gradient mx-auto mt-3 max-w-3xl font-display text-[clamp(1.75rem,6.8vw,3rem)] font-extrabold leading-[1.1] tracking-tight text-balance uppercase">
              PICK A SKILL TO GET STARTED
            </h3>
            <p className="mx-auto mt-3 max-w-xl text-sm text-zinc-400 sm:text-base">
              Upgrade your skills across Editing, Content Creation, and Founder Mentorship — synced live with Skill Flix Pro.
            </p>
          </div>

          {/* Existing Category Filter Controls & Currency Switch */}
          <div className="mt-8 flex flex-col items-center justify-between gap-4 sm:flex-row">
            <div className="flex w-full items-center gap-2 overflow-x-auto pb-1 sm:w-auto">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`min-h-[40px] rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                  selectedCategory === 'all'
                    ? 'bg-gradient-to-r from-[#FF0F6E] to-[#B026FF] text-white shadow-[0_8px_22px_-8px_rgba(255,15,110,0.65)]'
                    : 'border border-white/15 bg-white/[0.06] text-zinc-200 hover:border-white/30 hover:text-white'
                }`}
              >
                All ({publishedCourses.length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`min-h-[40px] rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                    selectedCategory === cat.id
                      ? 'bg-gradient-to-r from-[#FF0F6E] to-[#B026FF] text-white shadow-[0_8px_22px_-8px_rgba(255,15,110,0.65)]'
                      : 'border border-white/15 bg-white/[0.06] text-zinc-200 hover:border-white/30 hover:text-white'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <div className="inline-flex shrink-0 items-center rounded-full border border-white/15 bg-white/[0.06] p-1">
              <button
                type="button"
                onClick={() => setCurrency('INR')}
                className={`min-h-[34px] rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  currency === 'INR'
                    ? 'bg-gradient-to-r from-[#FF0F6E] to-[#B026FF] text-white'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                ₹ INR
              </button>
              <button
                type="button"
                onClick={() => setCurrency('USD')}
                className={`min-h-[34px] rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  currency === 'USD'
                    ? 'bg-gradient-to-r from-[#FF0F6E] to-[#B026FF] text-white'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                $ USD
              </button>
            </div>
          </div>

          {filteredCourses.length === 0 ? (
            <div className="mt-10 rounded-3xl border border-white/10 bg-[#0B0B10] p-12 text-center">
              <p className="font-display text-lg font-bold text-white">No courses in this category yet</p>
              <p className="mt-1 text-sm text-zinc-400">
                New courses in this category are coming soon. Check back shortly!
              </p>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredCourses.map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
          )}

          <div className="mt-10 text-center">
            <Link
              to="/courses"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-6 py-3 text-sm font-semibold text-white transition-all hover:border-pink-400/50 hover:bg-white/[0.12]"
            >
              View All Courses
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* ============================================================
          4. WHY CHOOSE SKILL FLIX
      ============================================================ */}
      <section className="bg-[#F6F2FF] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold text-[#7B1FFE]">Built For Modern Learners</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0E0A1F] sm:text-4xl">
              Why Choose <span className="text-brand-gradient">Skill Flix</span>
            </h2>
            <p className="mt-3 text-sm text-slate-600 sm:text-base">
              Designed for smooth learning on phone, tablet, or desktop — without distractions or outdated theory.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: BookOpen,
                title: 'Practical Curricula',
                desc: 'Step-by-step video lessons covering editing, marketing, AI tools, and real client workflows.',
              },
              {
                icon: Users,
                title: 'Growing Community',
                desc: 'Learn beside creators, freelancers, and students with guided mentorship channels.',
              },
              {
                icon: ShieldCheck,
                title: 'Lifetime Access',
                desc: 'Study at your own pace from anywhere and unlock future module updates automatically.',
              },
              {
                icon: Award,
                title: 'Verified Certificates',
                desc: 'Track lesson completion in your dashboard and unlock a certificate when you finish.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-3xl border border-purple-900/[0.08] bg-white p-6 shadow-card-soft transition-transform duration-200 hover:-translate-y-1"
              >
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-violet-glow">
                  <item.icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-5 font-display text-lg font-bold text-[#0E0A1F]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================
          5. STUDENT TESTIMONIALS
      ============================================================ */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold text-[#7B1FFE]">Student Stories</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0E0A1F] sm:text-4xl">
              Loved By <span className="text-brand-gradient">Learners</span>
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            {activeTestimonials.map((t) => (
              <figure
                key={t.id}
                className="flex flex-col justify-between rounded-3xl border border-purple-900/[0.08] bg-[#FBF9FF] p-6 shadow-card-soft sm:p-7"
              >
                <div className="flex items-center gap-1 text-amber-400">
                  {Array.from({ length: t.rating }).map((_, idx) => (
                    <Star key={idx} className="h-4 w-4 fill-amber-400" aria-hidden="true" />
                  ))}
                </div>
                <blockquote className="mt-4 text-sm leading-relaxed text-slate-700 sm:text-[15px]">
                  “{t.quote}”
                </blockquote>
                <figcaption className="mt-6 flex items-center justify-between gap-4 border-t border-purple-900/[0.08] pt-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-gradient font-display text-xs font-bold text-white">
                      {t.initials}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#0E0A1F]">{t.name}</p>
                      <p className="text-xs text-slate-500">
                        {t.location} · {t.courseTitle}
                      </p>
                    </div>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================
          6. INSTRUCTOR SECTION
      ============================================================ */}
      <section className="bg-[#F6F2FF] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm font-semibold text-[#7B1FFE]">Learn From Practitioners</p>
              <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#0E0A1F] sm:text-4xl">
                Meet Our <span className="text-brand-gradient">Instructors</span>
              </h2>
            </div>
            <Link
              to="/about"
              className="text-sm font-semibold text-[#6D28D9] hover:text-[#2A0A6D] whitespace-nowrap"
            >
              About Our Faculty →
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {INSTRUCTORS.map((inst) => (
              <div
                key={inst.id}
                className="flex items-center gap-3.5 rounded-2xl border border-purple-900/[0.08] bg-white p-4 shadow-card-soft transition-transform duration-150 hover:-translate-y-0.5"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7B1FFE]/15 to-[#A855F7]/25 font-display text-sm font-bold text-[#4C1D95]">
                  {inst.initials}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold text-[#0E0A1F]">
                    {inst.name}
                  </p>
                  <p className="truncate text-xs text-slate-500">{inst.role}</p>
                  <p className="mt-0.5 text-xs font-medium text-[#7B1FFE]">{inst.specialty}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================
          7. AFFILIATE PARTNER PROGRAM — EARN UP TO 50% COMMISSION
      ============================================================ */}
      <section className="relative overflow-hidden bg-affiliate-royal py-20 text-white">
        <div
          className="pointer-events-none absolute -right-24 top-10 h-80 w-80 rounded-full bg-[#A855F7]/25 blur-[100px]"
          aria-hidden="true"
        />
        <div className="relative z-10 mx-auto max-w-7xl px-5 sm:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-purple-300/25 bg-white/10 px-4 py-1.5 text-xs font-semibold text-purple-100 backdrop-blur-md">
                <Wallet className="h-3.5 w-3.5 text-purple-300" aria-hidden="true" />
                Affiliate Partner Program
              </div>

              <h2 className="mt-4 font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-5xl text-balance">
                Earn Up to <span className="text-brand-light-gradient">50% Commission</span>
              </h2>

              <p className="mt-4 max-w-xl text-base leading-relaxed text-purple-100/80">
                Share Skill Flix programs with your audience using your personal referral code inside the Learner Dashboard and track every verified enrollment commission transparently.
              </p>

              <ul className="mt-6 space-y-3 text-sm text-purple-100/90">
                {[
                  'Unique personal referral code generated for every account',
                  'Track live referral earnings inside your Learner Dashboard',
                  'Zero inventory, instant digital course delivery',
                ].map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-purple-400/25 text-purple-200">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  to={currentUser ? '/dashboard' : '/register'}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-bold text-[#2A0A6D] shadow-lg transition-transform hover:-translate-y-0.5"
                >
                  {currentUser ? 'Open Affiliate Dashboard' : 'Join Partner Program'}
                  <ArrowRight className="h-4 w-4 text-[#7B1FFE]" aria-hidden="true" />
                </Link>
                <Link
                  to="/income-sources"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-md hover:bg-white/20"
                >
                  Explore Income Tracks
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur-xl sm:p-8">
                <p className="text-xs font-semibold uppercase tracking-wider text-purple-200/80">
                  How Partner Earnings Work
                </p>
                <div className="mt-5 space-y-5">
                  {[
                    {
                      step: '01',
                      title: 'Enroll & Unlock Your Code',
                      desc: 'Get your unique referral code inside the Skill Flix dashboard.',
                    },
                    {
                      step: '02',
                      title: 'Recommend With Value',
                      desc: 'Share honest walkthroughs of courses with students and creators.',
                    },
                    {
                      step: '03',
                      title: 'Earn Commission',
                      desc: 'Receive up to 50% commission tracked automatically on your account.',
                    },
                  ].map((s) => (
                    <div key={s.step} className="flex items-start gap-4">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-gradient font-mono text-xs font-bold text-white tabular-nums">
                        {s.step}
                      </span>
                      <div>
                        <h3 className="font-display text-base font-bold text-white">{s.title}</h3>
                        <p className="mt-0.5 text-xs leading-relaxed text-purple-200/75">{s.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          8. FAQ SECTION
      ============================================================ */}
      <section className="bg-[#F6F2FF] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="text-sm font-semibold text-[#7B1FFE]">FAQ</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0E0A1F]">
                Got <span className="text-brand-gradient">Questions?</span>
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Everything you need to know about Skill Flix courses, lifetime access, certificates, and support.
              </p>
              <Link
                to="/contact"
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#2A0A6D] shadow-sm border border-purple-200 hover:bg-purple-50"
              >
                <TrendingUp className="h-4 w-4 text-[#7B1FFE]" aria-hidden="true" />
                Contact Support
              </Link>
            </div>

            <div className="divide-y divide-purple-900/[0.08] overflow-hidden rounded-3xl border border-purple-900/[0.08] bg-white shadow-card-soft lg:col-span-8">
              {activeFaqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={faq.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-purple-50/40"
                    >
                      <span className="font-display text-base font-bold text-[#0E0A1F]">
                        {faq.q}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-purple-500 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#7B1FFE]' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <div className="px-6 pb-5 text-sm leading-relaxed text-slate-600 animate-fade-slide">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {activeBanners.length > 0 && (
              <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:col-span-12">
                {activeBanners.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-col justify-between gap-4 rounded-3xl border border-purple-300/40 bg-hero-royal p-6 text-white sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="font-display text-lg font-bold">{b.title}</p>
                      {b.subtitle && <p className="mt-1 text-xs text-purple-100/85">{b.subtitle}</p>}
                    </div>
                    {b.ctaLabel && b.ctaUrl && (
                      <Link
                        to={b.ctaUrl.startsWith('/') ? b.ctaUrl : '/courses'}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-5 py-2 text-xs font-bold text-[#2A0A6D] hover:bg-purple-50"
                      >
                        {b.ctaLabel}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
