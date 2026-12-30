import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  ChevronDown,
  Clapperboard,
  GraduationCap,
  Headphones,
  Play,
  Rocket,
  ShieldCheck,
  Star,
  TrendingUp,
  Users,
  Video,
  Wallet,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ASSETS,
  FAQ_ITEMS,
  INSTRUCTORS,
  TESTIMONIALS,
} from '../data/seedData';
import { CourseCard } from '../components/CourseCard';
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

  const filteredCourses = useMemo(() => {
    if (selectedCategory === 'all') return publishedCourses;
    return publishedCourses.filter((c) => c.categoryId === selectedCategory);
  }, [publishedCourses, selectedCategory]);

  const featuredCourses = useMemo(
    () => publishedCourses.filter((c) => c.featured).slice(0, 3),
    [publishedCourses]
  );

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
          1. HERO SECTION (Mobile-first Android hero matching reference)
      ============================================================ */}
      <section className="relative overflow-hidden bg-hero-royal text-white">
        {/* Ambient radial violet light ribbons */}
        <div
          className="pointer-events-none absolute -left-24 top-16 h-72 w-72 rounded-full bg-[#A855F7]/25 blur-[90px]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-24 top-28 h-80 w-80 rounded-full bg-[#6366F1]/25 blur-[100px]"
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto max-w-7xl px-5 pb-20 pt-10 sm:px-8 sm:pt-14 lg:pb-28 lg:pt-20">
          <div className="flex flex-col items-center lg:grid lg:grid-cols-12 lg:items-center lg:gap-12">
            {/* Circular Hero Illustration + Floating 3D Icons */}
            <div className="relative mt-4 flex w-full max-w-[360px] items-center justify-center sm:mt-6 sm:max-w-[420px] lg:order-2 lg:col-span-6 lg:mt-4 lg:max-w-[480px] lg:justify-self-center">
              {/* Outer decorative dashed orbital ring */}
              <div
                className="pointer-events-none absolute h-[298px] w-[298px] rounded-full border border-dashed border-purple-200/35 sm:h-[364px] sm:w-[364px] lg:h-[420px] lg:w-[420px]"
                aria-hidden="true"
              />
              {/* Ambient glowing halo */}
              <div
                className="animate-ring-glow pointer-events-none absolute h-[270px] w-[270px] rounded-full bg-[#9333EA]/40 blur-2xl sm:h-[330px] sm:w-[330px] lg:h-[380px] lg:w-[380px]"
                aria-hidden="true"
              />

              {/* Main circular portrait ring — bottom clipped to circle while top remains uncropped */}
              <div className="relative h-[248px] w-[248px] sm:h-[304px] sm:w-[304px] lg:h-[354px] lg:w-[354px]">
                {/* Layer 1: Circular purple gradient backdrop + crisp white border & violet glow */}
                <div
                  className="absolute inset-0 rounded-full border-[5px] border-white/85 bg-[radial-gradient(circle_at_45%_28%,#7A28FF_0%,#5B11DC_60%,#4307AC_100%)] shadow-[0_24px_70px_-10px_rgba(123,31,254,0.85),0_0_0_10px_rgba(196,181,253,0.18)]"
                  aria-hidden="true"
                />
                {/* Layer 2: Uncropped full-head student portrait aligned flush to the inner bottom semicircle */}
                <div className="pointer-events-none absolute -top-[20%] bottom-[5px] left-[5px] right-[5px] flex items-end justify-center overflow-hidden rounded-b-full">
                  <img
                    src={ASSETS.heroCreator}
                    alt="Skill Flix young creator wearing Skill Flix hoodie and holding a laptop"
                    className="h-auto w-full select-none object-contain object-bottom"
                  />
                </div>
              </div>

              {/* Floating translucent purple glass spheres */}
              <span
                className="animate-float-c pointer-events-none absolute left-4 top-[38%] h-5 w-5 rounded-full bg-gradient-to-br from-purple-200 via-[#A855F7] to-[#4C1D95] shadow-lg"
                aria-hidden="true"
              />
              <span
                className="animate-float-a pointer-events-none absolute right-2 top-[48%] h-6 w-6 rounded-full bg-gradient-to-br from-purple-100 via-[#9333EA] to-[#3B0764] shadow-lg"
                aria-hidden="true"
              />
              <span
                className="animate-float-b pointer-events-none absolute right-14 top-3 h-3.5 w-3.5 rounded-full bg-purple-200/80 shadow"
                aria-hidden="true"
              />

              {/* Floating 3D Learning & Creative Software Icon Tiles */}
              <FloatingIcon
                variant="pr"
                className="animate-float-a absolute left-0 top-3 sm:-left-2 sm:top-5"
              />
              <FloatingIcon
                variant="ae"
                className="animate-float-b absolute right-0 top-7 sm:-right-2 sm:top-9"
              />
              <FloatingIcon
                variant="youtube"
                className="animate-float-c absolute bottom-6 left-1 sm:bottom-9 sm:-left-1"
              />
              <FloatingIcon
                variant="clapper"
                className="animate-float-d absolute bottom-2 right-2 sm:bottom-5 sm:right-0"
              />
            </div>

            {/* Hero Copy + Trust Indicator + CTAs */}
            <div className="mt-7 flex flex-col items-center text-center lg:order-1 lg:col-span-6 lg:mt-0 lg:items-start lg:text-left">
              {/* Real Student Count Trust Pill */}
              <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/95 px-4 py-1.5 text-sm font-bold text-[#1B0642] shadow-[0_12px_30px_-8px_rgba(76,29,149,0.45)]">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#7B1FFE]/12 text-[#7B1FFE]">
                  <GraduationCap className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="tabular-nums">{formattedStudents} Students</span>
              </div>

              {/* Main Headline */}
              <h1 className="mt-5 max-w-xl font-display text-[clamp(2.25rem,5.2vw,3.9rem)] font-bold leading-[1.08] tracking-tight text-white text-balance">
                Learn New Skills, Build a{' '}
                <span className="relative inline-block text-brand-light-gradient">
                  Better Future
                  <svg
                    className="pointer-events-none absolute -bottom-1.5 left-0 w-full"
                    viewBox="0 0 260 12"
                    fill="none"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M3 9C68 2.5 190 2.5 257 7.5"
                      stroke="url(#sf-underline-grad)"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                    <defs>
                      <linearGradient id="sf-underline-grad" x1="0" y1="0" x2="260" y2="0" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#C084FC" />
                        <stop offset="1" stopColor="#818CF8" />
                      </linearGradient>
                    </defs>
                  </svg>
                </span>
                .
              </h1>

              {/* Supporting Copy */}
              <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-purple-100/85 sm:text-base">
                Expert-led digital skill courses, flexible self-paced learning, and a supportive creator community built to help you learn, practice, and grow.
              </p>

              {/* Primary + Secondary CTAs */}
              <div className="mt-7 flex w-full flex-col items-center justify-center gap-3.5 sm:w-auto sm:flex-row lg:justify-start">
                <Link
                  to={currentUser ? '/dashboard' : '/register'}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-bold text-[#2A0A6D] shadow-[0_14px_34px_-8px_rgba(255,255,255,0.45)] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-purple-50 sm:w-auto whitespace-nowrap"
                >
                  Start Learning
                  <ArrowRight className="h-4 w-4 text-[#7B1FFE]" aria-hidden="true" />
                </Link>

                <Link
                  to="/courses"
                  className="inline-flex w-full items-center justify-center gap-2.5 rounded-full border border-white/25 bg-white/12 px-6 py-3 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/20 sm:w-auto whitespace-nowrap"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#2A0A6D]">
                    <Play className="h-3 w-3 fill-[#2A0A6D] ml-0.5" aria-hidden="true" />
                  </span>
                  Explore Courses
                </Link>
              </div>

              {/* 3-Column Trust Indicator Bar (Matching reference glass strip) */}
              <div className="mt-8 grid w-full max-w-xl grid-cols-3 divide-x divide-white/15 rounded-2xl border border-white/18 bg-white/10 p-3.5 backdrop-blur-xl sm:p-4">
                <div className="flex flex-col items-center px-2 text-center">
                  <Zap className="h-5 w-5 text-purple-200" aria-hidden="true" />
                  <span className="mt-1.5 text-[11px] font-semibold leading-tight text-white sm:text-xs">
                    Lifetime Access
                  </span>
                </div>
                <div className="flex flex-col items-center px-2 text-center">
                  <ShieldCheck className="h-5 w-5 text-purple-200" aria-hidden="true" />
                  <span className="mt-1.5 text-[11px] font-semibold leading-tight text-white sm:text-xs">
                    Certificates Provided
                  </span>
                </div>
                <div className="flex flex-col items-center px-2 text-center">
                  <Headphones className="h-5 w-5 text-purple-200" aria-hidden="true" />
                  <span className="mt-1.5 text-[11px] font-semibold leading-tight text-white sm:text-xs">
                    24/7 Support
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Sweeping Organic Wave Transition (Royal Purple -> Lavender-White) */}
        <div className="relative -mb-px w-full leading-none" aria-hidden="true">
          <svg
            className="block h-12 w-full sm:h-16 lg:h-24"
            viewBox="0 0 1440 120"
            preserveAspectRatio="none"
          >
            <path
              d="M0,48 C280,120 560,0 920,62 C1160,104 1320,82 1440,56 L1440,120 L0,120 Z"
              fill="rgba(216,180,254,0.32)"
            />
            <path
              d="M0,70 C360,12 720,128 1120,62 C1260,38 1360,46 1440,68 L1440,120 L0,120 Z"
              fill="#F6F2FF"
            />
          </svg>
        </div>
      </section>

      {/* ============================================================
          2. POPULAR COURSES SECTION
      ============================================================ */}
      <section id="courses" className="relative bg-[#F6F2FF] py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-col items-center text-center">
            <span className="inline-flex items-center rounded-full bg-brand-gradient px-4 py-1 text-xs font-semibold text-white shadow-violet-glow">
              Our Courses
            </span>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#0E0A1F] sm:text-4xl">
              Popular <span className="text-brand-gradient">Courses</span>
            </h2>
            <p className="mt-2 max-w-xl text-sm text-slate-600 sm:text-base">
              Upgrade your skills across Editing, Content Creation, and Founder Mentorship — synced live with Skill Flix Pro.
            </p>
          </div>

          {/* 3 Main Category Showcase Cards */}
          {categories.length > 0 && (
            <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
              {categories.slice(0, 3).map((cat) => {
                const isSelected = selectedCategory === cat.id;
                const lower = cat.name.toLowerCase();
                const Icon = lower.includes('edit')
                  ? Clapperboard
                  : lower.includes('content')
                    ? Video
                    : Rocket;
                const count = publishedCourses.filter((c) => c.categoryId === cat.id).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(isSelected ? 'all' : cat.id)}
                    className={`group flex flex-col items-start rounded-3xl border p-6 text-left transition-all duration-200 ${
                      isSelected
                        ? 'border-[#7B1FFE] bg-brand-gradient text-white shadow-violet-glow'
                        : 'border-purple-900/[0.08] bg-white text-[#0E0A1F] shadow-card-soft hover:-translate-y-1 hover:border-purple-400/60'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span
                        className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-[#7B1FFE]/10 text-[#7B1FFE]'
                        }`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          isSelected ? 'text-purple-100' : 'text-slate-500'
                        }`}
                      >
                        {count} {count === 1 ? 'course' : 'courses'}
                      </span>
                    </div>
                    <h3 className="mt-4 font-display text-lg font-bold">{cat.name}</h3>
                    <p
                      className={`mt-1 text-xs leading-relaxed ${
                        isSelected ? 'text-purple-100/90' : 'text-slate-600'
                      }`}
                    >
                      {cat.description}
                    </p>
                    {cat.topics && cat.topics.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {cat.topics.slice(0, 7).map((topic) => (
                          <span
                            key={topic}
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              isSelected
                                ? 'bg-white/15 text-white'
                                : 'bg-[#F6F2FF] text-[#4C1D95]'
                            }`}
                          >
                            {topic}
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Currency & Category Controls */}
          <div className="mt-8 flex flex-col items-center justify-between gap-4 sm:flex-row">
            <div className="flex w-full items-center gap-2 overflow-x-auto pb-1 sm:w-auto">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                  selectedCategory === 'all'
                    ? 'bg-[#0E0A1F] text-white shadow-sm'
                    : 'bg-white text-slate-600 border border-purple-900/10 hover:border-purple-400/50 hover:text-[#2A0A6D]'
                }`}
              >
                All ({publishedCourses.length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                    selectedCategory === cat.id
                      ? 'bg-[#0E0A1F] text-white shadow-sm'
                      : 'bg-white text-slate-600 border border-purple-900/10 hover:border-purple-400/50 hover:text-[#2A0A6D]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <div className="inline-flex shrink-0 items-center rounded-full border border-purple-200 bg-white p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setCurrency('INR')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  currency === 'INR'
                    ? 'bg-brand-gradient text-white'
                    : 'text-slate-600 hover:text-[#0E0A1F]'
                }`}
              >
                ₹ INR
              </button>
              <button
                type="button"
                onClick={() => setCurrency('USD')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  currency === 'USD'
                    ? 'bg-brand-gradient text-white'
                    : 'text-slate-600 hover:text-[#0E0A1F]'
                }`}
              >
                $ USD
              </button>
            </div>
          </div>

          {filteredCourses.length === 0 ? (
            <div className="mt-10 rounded-3xl border border-purple-200 bg-white p-12 text-center shadow-card-soft">
              <p className="font-display text-lg font-bold text-[#0E0A1F]">No courses in this category yet</p>
              <p className="mt-1 text-sm text-slate-600">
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
              className="inline-flex items-center gap-2 rounded-full border border-purple-300 bg-white px-6 py-3 text-sm font-semibold text-[#2A0A6D] shadow-sm transition-all hover:border-[#7B1FFE] hover:bg-purple-50"
            >
              View All Courses
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* ============================================================
          3. FEATURED COURSES SPOTLIGHT
      ============================================================ */}
      {featuredCourses.length > 0 && (
        <section className="bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-sm font-semibold text-[#7B1FFE]">Flagship Picks</p>
                <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#0E0A1F] sm:text-4xl">
                  Featured <span className="text-brand-gradient">Courses</span>
                </h2>
              </div>
              <p className="max-w-md text-sm text-slate-600">
                Our most comprehensive bundles combining technical mastery, project files, and real monetization blueprints.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {featuredCourses.map((course) => (
                <CourseCard key={course.id} course={course} variant="featured" />
              ))}
            </div>
          </div>
        </section>
      )}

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
