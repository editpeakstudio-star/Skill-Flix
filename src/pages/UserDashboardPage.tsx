import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Circle,
  Copy,
  Flame,
  GraduationCap,
  LogOut,
  Play,
  Receipt,
  Settings,
  Share2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatMoney } from '../lib/dataService';
import { CourseArtwork } from '../components/CourseArtwork';
import type { Course } from '../types';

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

function writeLastLesson(uid: string, courseId: string, lessonId: string): void {
  if (!uid || typeof window === 'undefined') return;
  try {
    const current = readLastLessonsMap(uid);
    current[courseId] = lessonId;
    window.localStorage.setItem(getLastLessonStorageKey(uid), JSON.stringify(current));
  } catch {
    // ignore storage quota errors
  }
}

export const UserDashboardPage: React.FC = () => {
  const {
    currentUser,
    courses,
    orders,
    currency,
    toggleLessonComplete,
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
  const [activeCourseId, setActiveCourseId] = useState<string | null>(null);
  const [focusedLessonId, setFocusedLessonId] = useState<string | null>(null);
  const [lastLessonsMap, setLastLessonsMap] = useState<Record<string, string>>({});

  const lessonRowRefs = useRef<Record<string, HTMLLIElement | null>>({});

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

  // Strictly only courses enrolled by the logged-in user
  const enrolledCourses = useMemo(
    () => courses.filter((c) => currentUser?.enrolledCourseIds.includes(c.id)),
    [courses, currentUser]
  );

  const myOrders = useMemo(
    () => orders.filter((o) => o.userId === currentUser?.uid),
    [orders, currentUser]
  );

  const getCourseProgress = (course: Course) => {
    const lessons = course.modules.flatMap((m) => m.lessons);
    const total = lessons.length;
    if (total === 0) return { done: 0, total: 0, pct: 0, lessons };
    const completedSet = new Set(currentUser?.completedLessonIds || []);
    const done = lessons.filter((l) => completedSet.has(l.id)).length;
    return { done, total, pct: Math.round((done / total) * 100), lessons };
  };

  const courseStats = useMemo(() => {
    const completedSet = new Set(currentUser?.completedLessonIds || []);
    const items = enrolledCourses.map((course) => {
      const lessons = course.modules.flatMap((m) => m.lessons);
      const total = lessons.length;
      const done = total > 0 ? lessons.filter((l) => completedSet.has(l.id)).length : 0;
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      const isCompleted = total > 0 && done === total;

      const savedLessonId = lastLessonsMap[course.id];
      const savedLesson = savedLessonId ? lessons.find((l) => l.id === savedLessonId) : undefined;
      const firstIncomplete = lessons.find((l) => !completedSet.has(l.id));
      const resumeLesson = savedLesson || firstIncomplete || lessons[0] || null;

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

  const activeCourse =
    enrolledCourses.find((c) => c.id === activeCourseId) || null;

  // Scroll smoothly to the resumed lesson when opening a course
  useEffect(() => {
    if (!activeCourse || !focusedLessonId) return;
    const timer = window.setTimeout(() => {
      const el = lessonRowRefs.current[focusedLessonId];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 100);
    return () => window.clearTimeout(timer);
  }, [activeCourse, focusedLessonId]);

  if (!currentUser) return null;

  const handleOpenCourseAtResume = (course: Course, resumeLessonId?: string | null) => {
    setActiveCourseId(course.id);
    if (resumeLessonId) {
      setFocusedLessonId(resumeLessonId);
      writeLastLesson(currentUser.uid, course.id, resumeLessonId);
      setLastLessonsMap((prev) => ({ ...prev, [course.id]: resumeLessonId }));
    } else {
      setFocusedLessonId(null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLessonClick = async (courseId: string, lessonId: string) => {
    setFocusedLessonId(lessonId);
    writeLastLesson(currentUser.uid, courseId, lessonId);
    setLastLessonsMap((prev) => ({ ...prev, [courseId]: lessonId }));
    await toggleLessonComplete(lessonId);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateOwnProfile({
        displayName: displayName.trim(),
        phone: phone.trim(),
        bio: bio.trim(),
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const copyReferral = () => {
    navigator.clipboard?.writeText(currentUser.referralCode);
    notify('Referral code copied', currentUser.referralCode, 'info');
  };

  const activeCourseProgress = activeCourse ? getCourseProgress(activeCourse) : null;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#090711] pb-20 text-slate-100">
      {/* Ambient dark plum & electric blue washes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-0 h-80 w-80 rounded-full bg-[#6D28D9]/[0.16] blur-[110px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-48 h-80 w-80 rounded-full bg-[#2563EB]/[0.11] blur-[120px]"
      />

      <div className="relative z-10 mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-9">
        {/* Learning Dashboard Header */}
        <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-[#191328]/95 via-[#12101E]/95 to-[#0E1322]/95 p-5 shadow-[0_20px_54px_rgba(0,0,0,0.48)] sm:p-7">
          <div
            aria-hidden="true"
            className="h-[2px] w-full bg-gradient-to-r from-[#7C3AED] via-[#3B82F6] to-[#22D3EE] absolute inset-x-0 top-0"
          />
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-300/25 bg-indigo-500/15 px-3 py-1 text-[11px] font-semibold text-indigo-200">
                <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                Learning Dashboard
              </span>
              <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-4xl">
                {tab === 'courses' ? 'My Courses' : `Welcome, ${currentUser.displayName}`}
              </h1>
              <p className="mt-1.5 text-xs text-slate-400 sm:text-sm">
                {currentUser.displayName} · {currentUser.email}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-white/[0.1] bg-white/[0.05] px-4 py-2.5 backdrop-blur-md">
                <span className="font-mono text-xl font-bold text-white tabular-nums">
                  {enrolledCourses.length}
                </span>
                <span className="text-[11px] font-medium leading-tight text-slate-300">
                  Enrolled
                  <br />
                  {enrolledCourses.length === 1 ? 'Course' : 'Courses'}
                </span>
              </div>

              <button
                type="button"
                onClick={async () => {
                  await logout();
                  navigate('/');
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.06] px-4 py-2.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.12] hover:text-white whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </div>
        </section>

        {/* Primary Dashboard Tabs */}
        <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { id: 'courses' as DashTab, label: 'My Courses', icon: BookOpen },
            { id: 'orders' as DashTab, label: 'Order History', icon: Receipt },
            { id: 'referrals' as DashTab, label: 'Affiliate & Referrals', icon: Share2 },
            { id: 'profile' as DashTab, label: 'Profile Settings', icon: Settings },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                if (item.id !== 'courses') setActiveCourseId(null);
              }}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                tab === item.id
                  ? 'border-indigo-300/35 bg-gradient-to-r from-[#6D28D9] to-[#2563EB] text-white shadow-[0_6px_20px_rgba(99,102,241,0.34)]'
                  : 'border-white/[0.09] bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white'
              }`}
            >
              <item.icon className="h-3.5 w-3.5" aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </div>

        {/* ---- TAB: MY COURSES ---- */}
        {tab === 'courses' && (
          <div className="mt-6 space-y-6">
            {activeCourse && activeCourseProgress ? (
              /* ---- Course Player / Lesson Resume View ---- */
              <div className="space-y-5 animate-fade-slide">
                <button
                  type="button"
                  onClick={() => {
                    setActiveCourseId(null);
                    setFocusedLessonId(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-300 transition-colors hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Back to My Courses
                </button>

                <div className="overflow-hidden rounded-3xl border border-white/[0.09] bg-[#12101D]/95 shadow-[0_20px_50px_rgba(0,0,0,0.46)]">
                  <div className="flex flex-col gap-5 border-b border-white/[0.08] p-5 sm:flex-row sm:items-center sm:p-6">
                    <CourseArtwork
                      course={activeCourse}
                      className="h-32 w-full shrink-0 rounded-2xl sm:h-28 sm:w-48"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-purple-300">
                          {activeCourse.categoryName}
                        </span>
                        <span className="rounded-full border border-white/[0.12] bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
                          {activeCourse.level}
                        </span>
                        {activeCourseProgress.total > 0 && activeCourseProgress.pct === 100 && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                            <Award className="h-3 w-3" aria-hidden="true" />
                            Completed
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1.5 font-display text-xl font-bold text-white sm:text-2xl">
                        {activeCourse.title}
                      </h2>
                      <div className="mt-3 flex items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              activeCourseProgress.pct === 100
                                ? 'bg-gradient-to-r from-[#10B981] to-[#34D399]'
                                : 'bg-gradient-to-r from-[#7C3AED] via-[#6366F1] to-[#38BDF8]'
                            }`}
                            style={{ width: `${activeCourseProgress.pct}%` }}
                          />
                        </div>
                        <span className="shrink-0 font-mono text-xs font-bold text-white tabular-nums">
                          {activeCourseProgress.pct}%
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-400 tabular-nums">
                        {activeCourseProgress.done} of {activeCourseProgress.total} lessons completed
                      </p>
                    </div>
                  </div>

                  {/* Modules & Lessons */}
                  <div className="space-y-4 p-5 sm:p-6">
                    {activeCourse.modules.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-400">
                        Lessons for this course will appear here once published.
                      </p>
                    ) : (
                      activeCourse.modules.map((mod, mIdx) => (
                        <div
                          key={mod.id}
                          className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B0914]/90"
                        >
                          <div className="border-b border-white/[0.07] bg-white/[0.03] px-5 py-3">
                            <span className="font-mono text-[11px] font-semibold text-purple-300">
                              Module {mIdx + 1}
                            </span>
                            <p className="font-display text-sm font-bold text-white">{mod.title}</p>
                          </div>
                          <ul className="divide-y divide-white/[0.05]">
                            {mod.lessons.map((lesson) => {
                              const done = currentUser.completedLessonIds.includes(lesson.id);
                              const isResumed = focusedLessonId === lesson.id;
                              return (
                                <li
                                  key={lesson.id}
                                  ref={(el) => {
                                    lessonRowRefs.current[lesson.id] = el;
                                  }}
                                  className={
                                    isResumed
                                      ? 'bg-gradient-to-r from-[#7C3AED]/[0.2] via-[#3B82F6]/[0.1] to-transparent ring-1 ring-inset ring-indigo-300/35'
                                      : ''
                                  }
                                >
                                  <button
                                    type="button"
                                    onClick={() => void handleLessonClick(activeCourse.id, lesson.id)}
                                    className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left text-sm transition-colors hover:bg-white/[0.04]"
                                  >
                                    <span className="flex min-w-0 items-center gap-3">
                                      {done ? (
                                        <CheckCircle2
                                          className="h-4 w-4 shrink-0 text-emerald-400"
                                          aria-hidden="true"
                                        />
                                      ) : (
                                        <Circle
                                          className={`h-4 w-4 shrink-0 ${
                                            isResumed ? 'text-indigo-300' : 'text-slate-500'
                                          }`}
                                          aria-hidden="true"
                                        />
                                      )}
                                      <span className="min-w-0">
                                        <span
                                          className={`block truncate ${
                                            done
                                              ? 'text-slate-400 line-through'
                                              : 'font-medium text-slate-100'
                                          }`}
                                        >
                                          {lesson.title}
                                        </span>
                                        {isResumed && (
                                          <span className="mt-0.5 block text-[10.5px] font-semibold text-indigo-300">
                                            Last watched lesson
                                          </span>
                                        )}
                                      </span>
                                    </span>
                                    <span className="shrink-0 font-mono text-xs text-slate-400 tabular-nums">
                                      {lesson.duration}
                                    </span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            ) : (
              /* ---- Horizontal Cards Learning Overview ---- */
              <>
                {enrolledCourses.length > 0 && (
                  /* Filter Pills: All Courses, Active, Completed */
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {[
                        { id: 'all' as CourseFilter, label: `All Courses (${courseStats.items.length})` },
                        { id: 'active' as CourseFilter, label: `Active (${courseStats.activeCount})` },
                        { id: 'completed' as CourseFilter, label: `Completed (${courseStats.completedCount})` },
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setCourseFilter(f.id)}
                          className={`rounded-full border px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                            courseFilter === f.id
                              ? 'border-purple-300/35 bg-purple-500/20 text-white shadow-[0_0_18px_rgba(124,58,237,0.22)]'
                              : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:bg-white/[0.07] hover:text-slate-200'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {enrolledCourses.length === 0 ? (
                  <div className="rounded-3xl border border-white/[0.08] bg-[#12101D]/90 p-12 text-center shadow-[0_18px_46px_rgba(0,0,0,0.4)] animate-fade-slide">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-purple-300/25 bg-purple-500/15 text-purple-300">
                      <BookOpen className="h-7 w-7" aria-hidden="true" />
                    </div>
                    <h2 className="mt-4 font-display text-xl font-bold text-white">
                      No courses enrolled yet
                    </h2>
                    <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
                      Explore our catalog to enroll in your first skill program and start tracking your learning progress here.
                    </p>
                    <Link
                      to="/courses"
                      className="mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#6D28D9] to-[#2563EB] px-6 py-3 text-sm font-semibold text-white shadow-[0_8px_22px_rgba(99,102,241,0.35)] transition-transform hover:-translate-y-0.5"
                    >
                      Browse Courses
                    </Link>
                  </div>
                ) : courseStats.filtered.length === 0 ? (
                  <div className="rounded-3xl border border-white/[0.08] bg-[#12101D]/85 p-10 text-center text-sm text-slate-400">
                    {courseFilter === 'completed'
                      ? 'You have not completed a course yet. Finish all lessons in an active course to see it here.'
                      : 'All your enrolled courses are completed! Great work.'}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {courseStats.filtered.map((item, idx) => {
                      const { course, done, total, pct, isCompleted, resumeLesson } = item;
                      return (
                        <article
                          key={course.id}
                          style={{ animationDelay: `${idx * 55}ms` }}
                          className="group flex flex-col gap-4 overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-r from-[#161325]/95 via-[#12101E]/95 to-[#101424]/95 p-4 shadow-[0_14px_38px_rgba(0,0,0,0.42)] transition-all duration-200 hover:border-indigo-300/30 hover:shadow-[0_18px_46px_rgba(79,70,229,0.2)] animate-fade-slide sm:flex-row sm:items-center sm:gap-6 sm:p-5"
                        >
                          {/* Actual Course Thumbnail */}
                          <div className="relative w-full shrink-0 overflow-hidden rounded-2xl sm:w-52 md:w-60">
                            <CourseArtwork
                              course={course}
                              className="h-36 w-full sm:h-32 md:h-36"
                            />
                            {isCompleted && (
                              <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-emerald-500/90 px-2.5 py-1 text-[10.5px] font-bold text-white shadow-md backdrop-blur-sm">
                                <Award className="h-3 w-3" aria-hidden="true" />
                                Completed
                              </span>
                            )}
                          </div>

                          {/* Course Info & Progress */}
                          <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-full border border-purple-300/25 bg-purple-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-purple-200">
                                  {course.level}
                                </span>
                                <span className="text-[11px] font-medium text-slate-400">
                                  {course.categoryName}
                                </span>
                              </div>
                              <h2 className="mt-2 line-clamp-2 font-display text-lg font-bold text-white sm:text-xl">
                                {course.title}
                              </h2>
                              {resumeLesson && !isCompleted && (
                                <p className="mt-1 truncate text-xs text-slate-400">
                                  Up next: <span className="text-slate-200">{resumeLesson.title}</span>
                                </p>
                              )}
                            </div>

                            {/* Progress Bar + Percentage */}
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-slate-400 tabular-nums">
                                  {done} of {total} lessons
                                </span>
                                <span
                                  className={`font-mono font-bold tabular-nums ${
                                    isCompleted ? 'text-emerald-300' : 'text-indigo-200'
                                  }`}
                                >
                                  {pct}%
                                </span>
                              </div>
                              <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    isCompleted
                                      ? 'bg-gradient-to-r from-[#059669] via-[#10B981] to-[#34D399] shadow-[0_0_12px_rgba(16,185,129,0.55)]'
                                      : 'bg-gradient-to-r from-[#7C3AED] via-[#6366F1] to-[#38BDF8] shadow-[0_0_12px_rgba(99,102,241,0.5)]'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </div>

                          {/* Continue Learning Action */}
                          <div className="flex shrink-0 sm:pl-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleOpenCourseAtResume(course, resumeLesson?.id || null)
                              }
                              className={`inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-xs font-bold text-white transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] sm:w-auto sm:text-sm whitespace-nowrap ${
                                isCompleted
                                  ? 'border border-emerald-400/35 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30'
                                  : 'bg-gradient-to-r from-[#6D28D9] via-[#4F46E5] to-[#2563EB] shadow-[0_8px_22px_rgba(99,102,241,0.35)]'
                              }`}
                            >
                              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                              {isCompleted ? 'Review Course' : 'Continue Learning'}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}

                {/* Compact Keep Learning Motivational Section */}
                <section
                  aria-label="Keep learning motivation"
                  className="flex flex-col justify-between gap-4 rounded-3xl border border-indigo-300/20 bg-gradient-to-r from-[#1B1230]/90 via-[#131326]/90 to-[#0E182B]/90 p-5 shadow-[0_14px_38px_rgba(0,0,0,0.36)] sm:flex-row sm:items-center sm:p-6"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F97316]/25 to-[#7C3AED]/25 text-amber-300 ring-1 ring-amber-300/25">
                      <Flame className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="font-display text-sm font-bold text-white sm:text-base">
                        Keep Learning
                      </h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
                        {enrolledCourses.length === 0
                          ? 'Every skill starts with lesson one. Pick a practical course and begin building momentum today.'
                          : courseStats.activeCount > 0
                            ? `You have ${courseStats.activeCount} active ${courseStats.activeCount === 1 ? 'course' : 'courses'} in progress. Just one focused lesson a day compounds fast.`
                            : 'Incredible work completing all your enrolled courses! Explore new tracks to keep growing.'}
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/courses"
                    className="inline-flex shrink-0 items-center justify-center rounded-full border border-white/[0.14] bg-white/[0.06] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/[0.12] whitespace-nowrap"
                  >
                    Explore More Courses
                  </Link>
                </section>
              </>
            )}
          </div>
        )}

        {/* ---- TAB: ORDER HISTORY ---- */}
        {tab === 'orders' && (
          <div className="mt-6 overflow-hidden rounded-3xl border border-white/[0.08] bg-[#12101D]/90 shadow-[0_14px_40px_rgba(0,0,0,0.4)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] bg-white/[0.03] text-xs text-slate-400">
                  <tr>
                    <th className="px-6 py-3.5 font-semibold">Order</th>
                    <th className="px-6 py-3.5 font-semibold">Course</th>
                    <th className="px-6 py-3.5 font-semibold">Method</th>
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
                    myOrders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-white/[0.03]">
                        <td className="px-6 py-4 font-mono text-xs text-slate-300 tabular-nums">
                          {ord.orderNumber}
                        </td>
                        <td className="px-6 py-4 font-semibold text-white">{ord.courseTitle}</td>
                        <td className="px-6 py-4 text-slate-300">{ord.paymentMethod}</td>
                        <td className="px-6 py-4 text-slate-400 tabular-nums">
                          {new Date(ord.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                              ord.status === 'paid'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : ord.status === 'pending'
                                  ? 'bg-amber-500/20 text-amber-200'
                                  : 'bg-rose-500/20 text-rose-200'
                            }`}
                          >
                            {ord.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right font-mono font-semibold text-white tabular-nums">
                          {formatMoney(ord.amountInr, ord.amountUsd, currency)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ---- TAB: REFERRALS & COMMISSION ---- */}
        {tab === 'referrals' && (
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="rounded-3xl bg-gradient-to-br from-[#5B21B6] via-[#7C3AED] to-[#2563EB] p-6 text-white shadow-[0_14px_38px_rgba(109,40,217,0.4)]">
              <p className="text-xs font-medium text-purple-100">Total Paid Affiliate Earnings</p>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums">
                {formatMoney(
                  currentUser.referralEarningsInr,
                  Math.round(currentUser.referralEarningsInr / 83),
                  currency
                )}
              </p>
              <p className="mt-2 text-xs text-purple-100/80">Real-time payouts &amp; commission tracking</p>
            </div>
            <div className="rounded-3xl border border-white/[0.08] bg-[#12101D]/90 p-6 shadow-[0_14px_38px_rgba(0,0,0,0.4)] md:col-span-2">
              <p className="text-xs font-semibold text-purple-300">Skill Flix Affiliate Program</p>
              <h3 className="mt-1 font-display text-xl font-bold text-white">
                Track Earnings &amp; Manage Course Links
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                View your real-time earnings inside the Affiliate Dashboard, or create course-specific tracking links inside Affiliate Links.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Link
                  to="/affiliate/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#6D28D9] to-[#2563EB] px-6 py-2.5 text-xs font-bold text-white shadow-[0_8px_20px_rgba(99,102,241,0.32)]"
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
                    className="inline-flex items-center gap-1.5 rounded-full border border-purple-300/25 bg-purple-500/15 px-4 py-2.5 font-mono text-xs font-semibold text-purple-200"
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
            className="mt-6 max-w-2xl scroll-mt-24 space-y-5 rounded-3xl border border-white/[0.08] bg-[#12101D]/90 p-6 shadow-[0_14px_40px_rgba(0,0,0,0.4)] sm:p-8"
          >
            <h2 className="font-display text-xl font-bold text-white">Profile Information</h2>
            <div>
              <label className="block text-xs font-semibold text-slate-300">Display Name</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1.5 w-full rounded-2xl border border-white/[0.12] bg-[#0B0914] px-4 py-2.5 text-sm text-white focus:border-purple-400 focus:outline-none"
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
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1.5 w-full rounded-2xl border border-white/[0.12] bg-[#0B0914] px-4 py-2.5 text-sm text-white focus:border-purple-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300">Short Bio</label>
              <textarea
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share what skills you are focusing on..."
                className="mt-1.5 w-full rounded-2xl border border-white/[0.12] bg-[#0B0914] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-purple-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-full bg-gradient-to-r from-[#6D28D9] to-[#2563EB] px-7 py-3 text-sm font-bold text-white shadow-[0_8px_22px_rgba(99,102,241,0.35)] disabled:opacity-60"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
