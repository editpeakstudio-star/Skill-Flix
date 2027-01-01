import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  BookOpen,
  Copy,
  ExternalLink,
  GraduationCap,
  LogOut,
  Play,
  PlayCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatMoney } from '../lib/dataService';
import { copyToClipboard } from '../lib/clipboard';
import { isSafeUrl } from '../lib/firebase';
import { flattenCourseEpisodes } from '../lib/videoUtils';
import { CourseArtwork } from '../components/CourseArtwork';
import { CourseCard } from '../components/CourseCard';

type DashTab = 'courses' | 'orders' | 'referrals' | 'profile';
type CourseFilter = 'all' | 'active' | 'completed';

function getLastLessonStorageKey(uid: string): string {
  return `skillflix_last_lesson_v1_${uid}`;
}

function readLastLessonsMap(uid: string): Record<string, string> {
  if (!uid || typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(getLastLessonStorageKey(uid));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export const UserDashboardPage: React.FC = () => {
  const {
    currentUser,
    courses,
    publishedCourses,
    categories,
    orders,
    currency,
    setCurrency,
    paymentConfig,
    loading,
    firebaseConnectionState,
    updateOwnProfile,
    logout,
    notify,
  } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const requestedTab = searchParams.get('tab');
  const resolveTab = (value: string | null): DashTab => {
    if (value === 'orders' || value === 'referrals' || value === 'profile' || value === 'courses') {
      return value;
    }
    return 'courses';
  };

  const [tab, setTab] = useState<DashTab>(() => resolveTab(requestedTab));
  const [courseFilter, setCourseFilter] = useState<CourseFilter>('all');
  const [exploreCategory, setExploreCategory] = useState<string>('all');
  const [lastLessonsMap, setLastLessonsMap] = useState<Record<string, string>>({});

  const [displayName, setDisplayName] = useState(currentUser?.displayName || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [bio, setBio] = useState(currentUser?.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (requestedTab) {
      setTab(resolveTab(requestedTab));
    }
  }, [requestedTab]);

  useEffect(() => {
    if (currentUser?.uid) {
      setLastLessonsMap(readLastLessonsMap(currentUser.uid));
      setDisplayName(currentUser.displayName || '');
      setPhone(currentUser.phone || '');
      setBio(currentUser.bio || '');
    }
  }, [currentUser?.uid, currentUser?.displayName, currentUser?.phone, currentUser?.bio]);

  const enrolledIdsSet = useMemo(
    () => new Set(currentUser?.enrolledCourseIds || []),
    [currentUser?.enrolledCourseIds]
  );

  // Strictly only packages purchased/enrolled by the logged-in user
  const enrolledCourses = useMemo(
    () => courses.filter((c) => enrolledIdsSet.has(c.id)),
    [courses, enrolledIdsSet]
  );

  const myOrders = useMemo(
    () => orders.filter((o) => o.userId === currentUser?.uid),
    [orders, currentUser]
  );

  // Available courses from live catalog that the user has not purchased yet
  const availableCourses = useMemo(
    () => publishedCourses.filter((c) => !enrolledIdsSet.has(c.id)),
    [publishedCourses, enrolledIdsSet]
  );

  const exploreCategoryOptions = useMemo(() => {
    const presentIds = new Set(availableCourses.map((c) => c.categoryId));
    const ordered = categories.filter((cat) => presentIds.has(cat.id));
    return ordered.map((cat) => ({ id: cat.id, name: cat.name }));
  }, [availableCourses, categories]);

  useEffect(() => {
    if (
      exploreCategory !== 'all' &&
      !exploreCategoryOptions.some((opt) => opt.id === exploreCategory)
    ) {
      setExploreCategory('all');
    }
  }, [exploreCategory, exploreCategoryOptions]);

  const filteredAvailableCourses = useMemo(() => {
    if (exploreCategory === 'all') return availableCourses;
    return availableCourses.filter((c) => c.categoryId === exploreCategory);
  }, [availableCourses, exploreCategory]);

  const courseStats = useMemo(() => {
    const completedSet = new Set(currentUser?.completedLessonIds || []);
    const items = enrolledCourses.map((course) => {
      const episodes = flattenCourseEpisodes(course);
      const total = episodes.length;
      const done = total > 0 ? episodes.filter((l) => completedSet.has(l.id)).length : 0;
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      const isCompleted = total > 0 && done === total;

      const savedLessonId = lastLessonsMap[course.id];
      const savedLesson = savedLessonId ? episodes.find((l) => l.id === savedLessonId) : undefined;
      const firstIncomplete = episodes.find((l) => !completedSet.has(l.id));
      const resumeLesson = savedLesson || firstIncomplete || episodes[0] || null;

      return { course, done, total, pct, isCompleted, resumeLesson };
    });

    const activeCount = items.filter((i) => !i.isCompleted).length;
    const completedCount = items.filter((i) => i.isCompleted).length;
    const filtered = items.filter((i) => {
      if (courseFilter === 'active') return !i.isCompleted;
      if (courseFilter === 'completed') return i.isCompleted;
      return true;
    });

    return { items, activeCount, completedCount, filtered };
  }, [enrolledCourses, currentUser?.completedLessonIds, lastLessonsMap, courseFilter]);

  if (!currentUser) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateOwnProfile({
        displayName: displayName.trim(),
        phone: phone.trim(),
        bio: bio.trim(),
      });
    } catch (err) {
      notify('Update failed', err instanceof Error ? err.message : 'Unable to save profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const copyReferral = async () => {
    const ok = await copyToClipboard(currentUser.referralCode);
    if (ok) {
      notify('Referral code copied', currentUser.referralCode, 'info');
    } else {
      notify('Copy failed', 'Please copy your referral code manually.', 'error');
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#060911] pb-20 text-slate-100">
      {/* Ambient cyan-blue-purple washes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-0 h-80 w-80 rounded-full bg-cyan-500/[0.12] blur-[110px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-48 h-80 w-80 rounded-full bg-blue-600/[0.11] blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[34rem] h-72 w-72 -translate-x-1/2 rounded-full bg-purple-600/[0.1] blur-[130px]"
      />

      <div className="relative z-10 mx-auto max-w-6xl px-3.5 pt-3 sm:px-6 sm:pt-5">
        {/* Learning Dashboard Header */}
        <section className="relative overflow-hidden rounded-2xl border border-cyan-400/15 bg-gradient-to-br from-[#0D1729]/95 via-[#0A111F]/95 to-[#110D28]/95 px-4 py-3.5 shadow-[0_16px_42px_rgba(0,0,0,0.46)] sm:rounded-3xl sm:px-6 sm:py-4.5">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[2px] w-full bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-500"
          />
          <div className="flex flex-row items-center justify-between gap-3 sm:gap-4">
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/25 bg-cyan-500/12 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-200 sm:gap-1.5 sm:text-[11px]">
                <GraduationCap className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                My Course Packages
              </span>
              <h1 className="mt-1.5 font-display text-xl font-bold leading-tight tracking-tight text-white sm:mt-2 sm:text-2xl">
                {tab === 'courses' ? 'My Courses' : `Welcome, ${currentUser.displayName}`}
              </h1>
              <p className="mt-0.5 truncate text-[11px] text-slate-400 sm:text-xs">
                {currentUser.displayName} · {currentUser.email}
              </p>
            </div>

            <div className="shrink-0">
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/20 bg-white/[0.04] px-2.5 py-1.5 backdrop-blur-md sm:gap-2 sm:rounded-2xl sm:px-3.5 sm:py-2">
                <span className="font-mono text-base font-bold leading-none text-cyan-300 tabular-nums sm:text-lg">
                  {enrolledCourses.length}
                </span>
                <span className="text-[10px] font-medium leading-tight text-slate-300 sm:text-[11px]">
                  Purchased
                  <br />
                  {enrolledCourses.length === 1 ? 'Package' : 'Packages'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Primary Dashboard Tabs */}
        <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-0.5 sm:mt-4">
          {[
            { id: 'courses' as DashTab, label: 'My Courses', icon: BookOpen },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all sm:gap-2 sm:px-4 sm:py-2 ${
                tab === item.id
                  ? 'border-cyan-300/40 bg-gradient-to-r from-cyan-500 via-blue-600 to-purple-600 text-white shadow-[0_6px_20px_rgba(6,182,212,0.3)]'
                  : 'border-white/[0.09] bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white'
              }`}
            >
              <item.icon className="h-3.5 w-3.5" aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </div>

        {/* ---- TAB: MY COURSES (PURCHASED + AUTOMATIC COURSE DISCOVERY) ---- */}
        {tab === 'courses' && (
          <div className="mt-3.5 space-y-5 sm:mt-5 sm:space-y-7">
            {/* Section 1: Purchased Courses (when user has >= 1) */}
            {enrolledCourses.length > 0 && (
              <section aria-label="Your purchased courses" className="space-y-3 sm:space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div>
                    <h2 className="font-display text-base font-bold text-white sm:text-xl">
                      Your Purchased Courses
                    </h2>
                    <p className="mt-0.5 text-[11px] text-slate-400 sm:text-xs">
                      Pick up right where you left off in your enrolled packages.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:gap-2">
                    {[
                      { id: 'all' as CourseFilter, label: `All (${courseStats.items.length})` },
                      { id: 'active' as CourseFilter, label: `Active (${courseStats.activeCount})` },
                      { id: 'completed' as CourseFilter, label: `Completed (${courseStats.completedCount})` },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setCourseFilter(f.id)}
                        className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition-all sm:px-4 sm:py-2 ${
                          courseFilter === f.id
                            ? 'border-cyan-300/35 bg-cyan-500/20 text-cyan-100 shadow-[0_0_16px_rgba(6,182,212,0.2)]'
                            : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:bg-white/[0.07] hover:text-slate-200'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {courseStats.filtered.length === 0 ? (
                  <div className="rounded-3xl border border-white/[0.08] bg-[#0C1220]/85 p-8 text-center text-sm text-slate-400">
                    {courseFilter === 'completed'
                      ? 'You have not completed a package yet. Finish all episodes in an active package to see it here.'
                      : 'All your purchased packages are completed! Great work.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
                    {courseStats.filtered.map((item, idx) => {
                      const { course, done, total, pct, isCompleted, resumeLesson } = item;
                      const packageUrl = `/courses/${course.slug}`;
                      const resumeUrl =
                        resumeLesson && !isCompleted
                          ? `/courses/${course.slug}?episode=${encodeURIComponent(resumeLesson.id)}`
                          : packageUrl;

                      return (
                        <article
                          key={course.id}
                          style={{ animationDelay: `${idx * 45}ms` }}
                          className="group flex flex-col overflow-hidden rounded-2xl border border-cyan-400/20 bg-gradient-to-b from-[#0E1728]/95 to-[#0A101C]/95 shadow-[0_14px_36px_rgba(0,0,0,0.44)] transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/45 hover:shadow-[0_18px_42px_-10px_rgba(6,182,212,0.3)] animate-fade-slide sm:rounded-3xl"
                        >
                          <Link to={packageUrl} className="relative block overflow-hidden">
                            <CourseArtwork
                              course={course}
                              className="aspect-[16/10] w-full"
                            />
                            <span
                              className={`absolute left-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold text-white shadow-md backdrop-blur-sm ${
                                isCompleted ? 'bg-emerald-500/90' : 'bg-cyan-500/85'
                              }`}
                            >
                              <Award className="h-3 w-3" aria-hidden="true" />
                              {isCompleted ? 'Completed' : 'Enrolled'}
                            </span>
                            <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-md border border-cyan-400/30 bg-[#060B14]/85 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-200 backdrop-blur-sm tabular-nums">
                              <PlayCircle className="h-3 w-3 text-cyan-400" aria-hidden="true" />
                              {total} {total === 1 ? 'Ep' : 'Eps'}
                            </span>
                          </Link>

                          <div className="flex flex-1 flex-col p-4 sm:p-5">
                            <Link to={packageUrl} className="block">
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
                                {course.categoryName} · {course.level}
                              </p>
                              <h3 className="mt-1 line-clamp-2 font-display text-base font-bold leading-snug text-white transition-colors group-hover:text-cyan-200 sm:text-lg">
                                {course.title}
                              </h3>
                            </Link>

                            <div className="mt-4 space-y-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-slate-400 tabular-nums">
                                  {done}/{total} episodes
                                </span>
                                <span
                                  className={`font-mono font-bold tabular-nums ${
                                    isCompleted ? 'text-emerald-300' : 'text-cyan-300'
                                  }`}
                                >
                                  {pct}%
                                </span>
                              </div>
                              <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    isCompleted
                                      ? 'bg-gradient-to-r from-emerald-500 to-teal-300'
                                      : 'bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-500'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>

                            <div className="mt-auto pt-4">
                              <Link
                                to={resumeUrl}
                                className={`inline-flex w-full items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold text-white transition-all ${
                                  isCompleted
                                    ? 'border border-emerald-400/35 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30'
                                    : 'bg-gradient-to-r from-cyan-500 via-blue-600 to-purple-600 shadow-[0_6px_18px_rgba(6,182,212,0.3)] hover:brightness-110'
                                }`}
                              >
                                <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                                Continue Learning
                              </Link>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Section 2: Explore All Skill Programs (matching CoursesPage design & CourseCard grid) */}
            <section
              aria-label="Explore all skill programs"
              className="overflow-hidden rounded-3xl border border-purple-500/20 bg-[#000000] shadow-[0_24px_60px_rgba(0,0,0,0.5)]"
            >
              {/* Royal purple header band */}
              <div className="bg-hero-royal px-4 py-5 text-white sm:px-7 sm:py-8">
                <div className="flex flex-col justify-between gap-3 sm:gap-5 lg:flex-row lg:items-end">
                  <div>
                    <p className="text-xs font-semibold text-purple-200 sm:text-sm">Course Catalog</p>
                    <h2 className="mt-1 font-display text-2xl font-bold leading-tight tracking-tight sm:mt-1.5 sm:text-4xl">
                      Explore All <span className="text-brand-light-gradient">Skill Programs</span>
                    </h2>
                    <p className="mt-1.5 max-w-2xl text-xs text-purple-100/80 sm:mt-2 sm:text-sm">
                      Browse every published course on Skill Flix.
                    </p>
                  </div>

                  <div className="inline-flex self-start rounded-full border border-white/20 bg-white/10 p-1 backdrop-blur-md">
                    <button
                      type="button"
                      onClick={() => setCurrency('INR')}
                      className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors sm:px-4 sm:py-1.5 ${
                        currency === 'INR' ? 'bg-white text-[#2A0A6D]' : 'text-purple-100 hover:text-white'
                      }`}
                    >
                      ₹ INR
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurrency('USD')}
                      className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors sm:px-4 sm:py-1.5 ${
                        currency === 'USD' ? 'bg-white text-[#2A0A6D]' : 'text-purple-100 hover:text-white'
                      }`}
                    >
                      $ USD
                    </button>
                  </div>
                </div>
              </div>

              <div className="px-4 pb-8 pt-5 sm:px-7 sm:pb-10 sm:pt-6">
                {/* Category Filter Pills */}
                {exploreCategoryOptions.length > 1 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:gap-2">
                    <button
                      type="button"
                      onClick={() => setExploreCategory('all')}
                      className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all sm:px-4 sm:py-2 ${
                        exploreCategory === 'all'
                          ? 'border-purple-400/50 bg-brand-gradient text-white shadow-violet-glow'
                          : 'border-white/15 bg-white/[0.06] text-purple-100/80 hover:bg-white/12 hover:text-white'
                      }`}
                    >
                      All Courses ({availableCourses.length})
                    </button>
                    {exploreCategoryOptions.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setExploreCategory(cat.id)}
                        className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all sm:px-4 sm:py-2 ${
                          exploreCategory === cat.id
                            ? 'border-purple-400/50 bg-brand-gradient text-white shadow-violet-glow'
                            : 'border-white/15 bg-white/[0.06] text-purple-100/80 hover:bg-white/12 hover:text-white'
                        }`}
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                )}

                <p className="mt-3 text-xs font-medium text-slate-300 tabular-nums sm:mt-4">
                  Showing {filteredAvailableCourses.length} of {availableCourses.length} published courses
                </p>

                {/* Loading / Offline / Empty / CourseCard Grid */}
                {loading && publishedCourses.length === 0 ? (
                  <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {[0, 1, 2].map((skeleton) => (
                      <div
                        key={skeleton}
                        className="overflow-hidden rounded-3xl border border-purple-900/[0.08] bg-white"
                      >
                        <div className="aspect-[4/3] w-full animate-pulse bg-purple-100" />
                        <div className="space-y-3 p-6">
                          <div className="h-3 w-24 animate-pulse rounded-full bg-purple-100" />
                          <div className="h-5 w-3/4 animate-pulse rounded-full bg-slate-200" />
                          <div className="h-3 w-full animate-pulse rounded-full bg-slate-100" />
                          <div className="h-9 w-full animate-pulse rounded-full bg-purple-100" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : firebaseConnectionState === 'offline' && publishedCourses.length === 0 ? (
                  <div className="mt-8 rounded-3xl border border-amber-300/30 bg-white p-10 text-center shadow-card-soft">
                    <AlertCircle className="mx-auto h-8 w-8 text-amber-500" aria-hidden="true" />
                    <p className="mt-3 font-display text-lg font-bold text-[#0E0A1F]">
                      Unable to load courses right now
                    </p>
                    <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
                      Please check your internet connection and refresh the page to fetch the latest SkillFlix catalog.
                    </p>
                    <button
                      type="button"
                      onClick={() => window.location.reload()}
                      className="mt-5 rounded-full bg-brand-gradient px-5 py-2.5 text-xs font-semibold text-white shadow-violet-glow"
                    >
                      Retry Loading
                    </button>
                  </div>
                ) : availableCourses.length === 0 && enrolledCourses.length > 0 ? (
                  <div className="mt-8 rounded-3xl border border-purple-200 bg-white p-10 text-center shadow-card-soft">
                    <Award className="mx-auto h-8 w-8 text-[#7B1FFE]" aria-hidden="true" />
                    <p className="mt-2 font-display text-lg font-bold text-[#0E0A1F]">
                      You have unlocked every published package!
                    </p>
                    <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
                      All currently published courses are active in your purchased library above.
                    </p>
                  </div>
                ) : filteredAvailableCourses.length === 0 ? (
                  <div className="mt-8 rounded-3xl border border-purple-200 bg-white p-14 text-center shadow-card-soft">
                    <p className="font-display text-lg font-bold text-[#0E0A1F]">
                      {publishedCourses.length === 0
                        ? 'No published courses available yet'
                        : 'No matching courses found'}
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      {publishedCourses.length === 0
                        ? 'Please check back shortly for new Skill Flix programs.'
                        : 'Try choosing a different category.'}
                    </p>
                    {exploreCategory !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setExploreCategory('all')}
                        className="mt-5 rounded-full bg-brand-gradient px-5 py-2.5 text-xs font-semibold text-white shadow-violet-glow"
                      >
                        Reset Filter
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {filteredAvailableCourses.map((course) => (
                      <CourseCard key={course.id} course={course} />
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {/* ---- TAB: ORDER HISTORY ---- */}
        {tab === 'orders' && (
          <div className="mt-6 space-y-4">
            <div className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0C1220]/90 shadow-[0_14px_40px_rgba(0,0,0,0.4)]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-white/[0.08] bg-white/[0.03] text-xs text-slate-400">
                    <tr>
                      <th className="px-6 py-3.5 font-semibold">Order</th>
                      <th className="px-6 py-3.5 font-semibold">Package</th>
                      <th className="px-6 py-3.5 font-semibold">Method & Reference</th>
                      <th className="px-6 py-3.5 font-semibold">Date</th>
                      <th className="px-6 py-3.5 font-semibold">Status</th>
                      <th className="px-6 py-3.5 text-right font-semibold">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {myOrders.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-10 text-center text-xs text-slate-400">
                          No orders recorded yet.
                        </td>
                      </tr>
                    ) : (
                      myOrders.map((ord) => {
                        const modeLabel = ord.paymentMode === 'automatic' ? 'Online Gateway' : 'Manual UPI';
                        const refText = ord.utrNumber || ord.gatewayPaymentId || ord.transactionRef;
                        const safeShot =
                          ord.screenshotUrl && isSafeUrl(ord.screenshotUrl) ? ord.screenshotUrl : '';
                        return (
                          <tr key={ord.id} className="align-top hover:bg-white/[0.03]">
                            <td className="px-6 py-4 font-mono text-xs text-slate-300 tabular-nums">
                              {ord.orderNumber}
                            </td>
                            <td className="px-6 py-4">
                              <p className="font-semibold text-white">{ord.courseTitle}</p>
                              {ord.status === 'pending' && (
                                <p className="mt-1 text-[11px] text-amber-200/85">
                                  Awaiting payment verification. Course unlocks once confirmed.
                                </p>
                              )}
                              {ord.status === 'rejected' && (
                                <p className="mt-1 text-[11px] text-rose-300">
                                  {ord.rejectionReason
                                    ? `Rejected: ${ord.rejectionReason}`
                                    : 'Payment submission was rejected. Please re-check your details or contact support.'}
                                </p>
                              )}
                            </td>
                            <td className="px-6 py-4 text-xs text-slate-300">
                              <p className="font-medium text-slate-100">
                                {modeLabel} · {ord.paymentMethod}
                              </p>
                              {refText && refText !== 'PENDING-VERIFICATION' && (
                                <p className="mt-0.5 break-all font-mono text-[11px] text-slate-400">
                                  Ref: {refText}
                                </p>
                              )}
                              {safeShot && (
                                <a
                                  href={safeShot}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-300 hover:underline"
                                >
                                  View Receipt <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                </a>
                              )}
                            </td>
                            <td className="px-6 py-4 text-xs text-slate-400 tabular-nums">
                              {new Date(ord.createdAt).toLocaleDateString()}
                            </td>
                            <td className="px-6 py-4">
                              <span
                                className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                                  ord.status === 'paid'
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : ord.status === 'pending'
                                      ? 'bg-amber-500/20 text-amber-200'
                                      : 'bg-rose-500/20 text-rose-200'
                                }`}
                              >
                                {ord.status === 'pending'
                                  ? 'Pending'
                                  : ord.status === 'paid'
                                    ? 'Approved'
                                    : ord.status === 'rejected'
                                      ? 'Rejected'
                                      : ord.status}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-right font-mono font-semibold text-white tabular-nums">
                              {formatMoney(ord.amountInr, ord.amountUsd, currency)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {(paymentConfig.supportEmail || paymentConfig.supportWhatsapp) && (
              <div className="rounded-2xl border border-white/[0.08] bg-[#0C1220]/70 px-5 py-3.5 text-xs text-slate-400">
                Questions about a pending or rejected payment? Contact{' '}
                {paymentConfig.supportEmail && (
                  <a
                    href={`mailto:${paymentConfig.supportEmail}`}
                    className="font-semibold text-cyan-300 hover:underline"
                  >
                    {paymentConfig.supportEmail}
                  </a>
                )}
                {paymentConfig.supportEmail && paymentConfig.supportWhatsapp ? ' · ' : ''}
                {paymentConfig.supportWhatsapp && (
                  <span className="font-medium text-slate-200">{paymentConfig.supportWhatsapp}</span>
                )}
              </div>
            )}
          </div>
        )}

        {/* ---- TAB: REFERRALS & COMMISSION ---- */}
        {tab === 'referrals' && (
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="rounded-3xl bg-gradient-to-br from-[#0E7490] via-[#0284C7] to-[#1D4ED8] p-6 text-white shadow-[0_14px_38px_rgba(6,182,212,0.3)]">
              <p className="text-xs font-medium text-cyan-100">Total Paid Affiliate Earnings</p>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums">
                {formatMoney(
                  currentUser.referralEarningsInr,
                  Math.round(currentUser.referralEarningsInr / 83),
                  currency
                )}
              </p>
              <p className="mt-2 text-xs text-cyan-100/80">Real-time payouts &amp; commission tracking</p>
            </div>
            <div className="rounded-3xl border border-white/[0.08] bg-[#0C1220]/90 p-6 shadow-[0_14px_38px_rgba(0,0,0,0.4)] md:col-span-2">
              <p className="text-xs font-semibold text-cyan-300">Skill Flix Affiliate Program</p>
              <h3 className="mt-1 font-display text-xl font-bold text-white">
                Track Earnings &amp; Manage Course Links
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                View your real-time earnings inside the Affiliate Dashboard, or create course-specific tracking links inside Affiliate Links.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Link
                  to="/affiliate/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-2.5 text-xs font-bold text-white shadow-[0_8px_20px_rgba(6,182,212,0.3)]"
                >
                  Open Affiliate Dashboard
                </Link>
                <Link
                  to="/affiliate/links"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.14] bg-white/[0.06] px-5 py-2.5 text-xs font-semibold text-white hover:bg-white/[0.12]"
                >
                  Affiliate Links
                </Link>
                {currentUser.referralCode && (
                  <button
                    type="button"
                    onClick={copyReferral}
                    className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/25 bg-cyan-500/15 px-4 py-2.5 font-mono text-xs font-semibold text-cyan-200"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    {currentUser.referralCode}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ---- TAB: PROFILE SETTINGS ---- */}
        {tab === 'profile' && (
          <form
            id="settings"
            onSubmit={handleSaveProfile}
            className="mt-6 max-w-2xl scroll-mt-24 space-y-5 rounded-3xl border border-white/[0.08] bg-[#0C1220]/90 p-6 shadow-[0_14px_40px_rgba(0,0,0,0.4)] sm:p-8"
          >
            <h2 className="font-display text-xl font-bold text-white">Profile Information</h2>
            <div>
              <label className="block text-xs font-semibold text-slate-300">Display Name</label>
              <input
                type="text"
                required
                maxLength={100}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1.5 w-full rounded-2xl border border-white/[0.12] bg-[#070B14] px-4 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300">Email Address</label>
              <input
                type="email"
                disabled
                value={currentUser.email}
                className="mt-1.5 w-full rounded-2xl border border-white/[0.08] bg-white/[0.04] px-4 py-2.5 text-sm text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300">Phone Number</label>
              <input
                type="tel"
                maxLength={30}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1.5 w-full rounded-2xl border border-white/[0.12] bg-[#070B14] px-4 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300">Short Bio</label>
              <textarea
                rows={4}
                maxLength={500}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share what skills you are focusing on..."
                className="mt-1.5 w-full rounded-2xl border border-white/[0.12] bg-[#070B14] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <button
                type="submit"
                disabled={savingProfile}
                className="rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 px-7 py-3 text-sm font-bold text-white shadow-[0_8px_22px_rgba(6,182,212,0.34)] disabled:opacity-60"
              >
                {savingProfile ? 'Saving...' : 'Save Profile'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  navigate('/');
                }}
                className="inline-flex items-center gap-2 rounded-full border border-rose-500/30 bg-rose-500/10 px-6 py-3 text-sm font-semibold text-rose-300 transition-colors hover:bg-rose-500/20 hover:text-rose-200"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
