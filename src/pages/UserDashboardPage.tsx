import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Award,
  BookOpen,
  Copy,
  ExternalLink,
  Flame,
  GraduationCap,
  LogOut,
  Play,
  PlayCircle,
  Receipt,
  Settings,
  Share2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatMoney } from '../lib/dataService';
import { isSafeUrl } from '../lib/firebase';
import { flattenCourseEpisodes } from '../lib/videoUtils';
import { CourseArtwork } from '../components/CourseArtwork';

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
    orders,
    currency,
    paymentConfig,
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

  // Strictly only packages purchased/enrolled by the logged-in user
  const enrolledCourses = useMemo(
    () => courses.filter((c) => currentUser?.enrolledCourseIds.includes(c.id)),
    [courses, currentUser]
  );

  const myOrders = useMemo(
    () => orders.filter((o) => o.userId === currentUser?.uid),
    [orders, currentUser]
  );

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
    } finally {
      setSavingProfile(false);
    }
  };

  const copyReferral = () => {
    navigator.clipboard?.writeText(currentUser.referralCode);
    notify('Referral code copied', currentUser.referralCode, 'info');
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#060911] pb-20 text-slate-100">
      {/* Ambient cyan-blue washes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-0 h-80 w-80 rounded-full bg-cyan-500/[0.12] blur-[110px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-48 h-80 w-80 rounded-full bg-blue-600/[0.11] blur-[120px]"
      />

      <div className="relative z-10 mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-9">
        {/* Learning Dashboard Header */}
        <section className="relative overflow-hidden rounded-3xl border border-cyan-400/15 bg-gradient-to-br from-[#0D1729]/95 via-[#0A111F]/95 to-[#081322]/95 p-5 shadow-[0_20px_54px_rgba(0,0,0,0.48)] sm:p-7">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[2px] w-full bg-gradient-to-r from-cyan-400 via-sky-500 to-blue-600"
          />
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/25 bg-cyan-500/12 px-3 py-1 text-[11px] font-semibold text-cyan-200">
                <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                My Course Packages
              </span>
              <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-4xl">
                {tab === 'courses' ? 'My Courses' : `Welcome, ${currentUser.displayName}`}
              </h1>
              <p className="mt-1.5 text-xs text-slate-400 sm:text-sm">
                {currentUser.displayName} · {currentUser.email}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-cyan-400/20 bg-white/[0.04] px-4 py-2.5 backdrop-blur-md">
                <span className="font-mono text-xl font-bold text-cyan-300 tabular-nums">
                  {enrolledCourses.length}
                </span>
                <span className="text-[11px] font-medium leading-tight text-slate-300">
                  Purchased
                  <br />
                  {enrolledCourses.length === 1 ? 'Package' : 'Packages'}
                </span>
              </div>

              <button
                type="button"
                onClick={async () => {
                  await logout();
                  navigate('/');
                }}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/[0.12] bg-white/[0.05] px-4 py-2.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.12] hover:text-white"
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
              onClick={() => setTab(item.id)}
              className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 py-2.5 text-xs font-semibold transition-all ${
                tab === item.id
                  ? 'border-cyan-300/40 bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-[0_6px_20px_rgba(6,182,212,0.3)]'
                  : 'border-white/[0.09] bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white'
              }`}
            >
              <item.icon className="h-3.5 w-3.5" aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </div>

        {/* ---- TAB: MY COURSES (PACKAGE-BASED GRID) ---- */}
        {tab === 'courses' && (
          <div className="mt-6 space-y-6">
            {enrolledCourses.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {[
                    { id: 'all' as CourseFilter, label: `All Packages (${courseStats.items.length})` },
                    { id: 'active' as CourseFilter, label: `Active (${courseStats.activeCount})` },
                    { id: 'completed' as CourseFilter, label: `Completed (${courseStats.completedCount})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setCourseFilter(f.id)}
                      className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-xs font-semibold transition-all ${
                        courseFilter === f.id
                          ? 'border-cyan-300/35 bg-cyan-500/20 text-cyan-100 shadow-[0_0_16px_rgba(6,182,212,0.2)]'
                          : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:bg-white/[0.07] hover:text-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <p className="hidden text-xs text-slate-400 sm:block">
                  Tap any package to open its episodes
                </p>
              </div>
            )}

            {enrolledCourses.length === 0 ? (
              <div className="rounded-3xl border border-white/[0.08] bg-[#0C1220]/90 p-10 text-center shadow-[0_18px_46px_rgba(0,0,0,0.4)] animate-fade-slide sm:p-12">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-400/25 bg-cyan-500/12 text-cyan-300">
                  <BookOpen className="h-7 w-7" aria-hidden="true" />
                </div>
                <h2 className="mt-4 font-display text-xl font-bold text-white">
                  No packages purchased yet
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
                  Choose a Skill Flix package to unlock all of its video episodes and track your progress here.
                </p>
                <Link
                  to="/courses"
                  className="mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-[0_8px_22px_rgba(6,182,212,0.34)] transition-transform hover:-translate-y-0.5"
                >
                  Browse Course Packages
                </Link>
              </div>
            ) : courseStats.filtered.length === 0 ? (
              <div className="rounded-3xl border border-white/[0.08] bg-[#0C1220]/85 p-10 text-center text-sm text-slate-400">
                {courseFilter === 'completed'
                  ? 'You have not completed a package yet. Finish all episodes in an active package to see it here.'
                  : 'All your purchased packages are completed! Great work.'}
              </div>
            ) : (
              /* 2-column mobile-friendly package cards */
              <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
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
                      className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-b from-[#0E1728]/95 to-[#0A101C]/95 shadow-[0_14px_36px_rgba(0,0,0,0.44)] transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/40 hover:shadow-[0_18px_42px_-10px_rgba(6,182,212,0.3)] animate-fade-slide sm:rounded-3xl"
                    >
                      <Link to={packageUrl} className="relative block overflow-hidden">
                        <CourseArtwork
                          course={course}
                          className="aspect-[16/10] w-full"
                        />
                        {isCompleted && (
                          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-emerald-500/90 px-2 py-0.5 text-[10px] font-bold text-white shadow-md backdrop-blur-sm sm:left-3 sm:top-3 sm:px-2.5 sm:py-1">
                            <Award className="h-3 w-3" aria-hidden="true" />
                            Done
                          </span>
                        )}
                        <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md border border-cyan-400/30 bg-[#060B14]/85 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-200 backdrop-blur-sm tabular-nums sm:bottom-2.5 sm:right-2.5">
                          <PlayCircle className="h-3 w-3 text-cyan-400" aria-hidden="true" />
                          {total} {total === 1 ? 'Ep' : 'Eps'}
                        </span>
                      </Link>

                      <div className="flex flex-1 flex-col p-3 sm:p-5">
                        <Link to={packageUrl} className="block">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan-400 sm:text-[11px]">
                            {course.level}
                          </p>
                          <h2 className="mt-1 line-clamp-2 font-display text-sm font-bold leading-snug text-white transition-colors group-hover:text-cyan-200 sm:text-lg">
                            {course.title}
                          </h2>
                        </Link>

                        <div className="mt-3 space-y-1.5 sm:mt-4">
                          <div className="flex items-center justify-between text-[10px] sm:text-xs">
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
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08] sm:h-2">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                isCompleted
                                  ? 'bg-gradient-to-r from-emerald-500 to-teal-300'
                                  : 'bg-gradient-to-r from-cyan-400 to-blue-500'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        <div className="mt-auto flex flex-col gap-2 pt-3 sm:pt-4">
                          <Link
                            to={resumeUrl}
                            className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-bold text-white transition-all sm:rounded-full sm:py-2.5 sm:text-xs ${
                              isCompleted
                                ? 'border border-emerald-400/35 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30'
                                : 'bg-gradient-to-r from-cyan-500 to-blue-600 shadow-[0_6px_18px_rgba(6,182,212,0.3)] hover:brightness-110'
                            }`}
                          >
                            <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                            {isCompleted ? 'Open Package' : 'Open Episodes'}
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Compact Keep Learning Motivational Section */}
            <section
              aria-label="Keep learning motivation"
              className="flex flex-col justify-between gap-4 rounded-3xl border border-cyan-400/20 bg-gradient-to-r from-[#0C1829]/90 via-[#0A1322]/90 to-[#0B1628]/90 p-5 shadow-[0_14px_38px_rgba(0,0,0,0.36)] sm:flex-row sm:items-center sm:p-6"
            >
              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500/25 to-blue-600/25 text-cyan-300 ring-1 ring-cyan-300/25">
                  <Flame className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-white sm:text-base">
                    Keep Learning
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
                    {enrolledCourses.length === 0
                      ? 'Every skill starts with Episode 01. Pick a package and start building momentum today.'
                      : courseStats.activeCount > 0
                        ? `You have ${courseStats.activeCount} active ${courseStats.activeCount === 1 ? 'package' : 'packages'} in progress. Watch one episode a day to compound fast.`
                        : 'Awesome work completing all your purchased packages! Explore new packages to keep growing.'}
                  </p>
                </div>
              </div>
              <Link
                to="/courses"
                className="inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-cyan-400/25 bg-cyan-500/10 px-5 py-2.5 text-xs font-semibold text-cyan-100 transition-colors hover:bg-cyan-500/20"
              >
                Explore Packages
              </Link>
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
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1.5 w-full rounded-2xl border border-white/[0.12] bg-[#070B14] px-4 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300">Short Bio</label>
              <textarea
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share what skills you are focusing on..."
                className="mt-1.5 w-full rounded-2xl border border-white/[0.12] bg-[#070B14] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 px-7 py-3 text-sm font-bold text-white shadow-[0_8px_22px_rgba(6,182,212,0.34)] disabled:opacity-60"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
