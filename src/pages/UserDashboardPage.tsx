import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Circle,
  Copy,
  LogOut,
  Receipt,
  Settings,
  Share2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatMoney } from '../lib/dataService';
import { CourseArtwork } from '../components/CourseArtwork';

type DashTab = 'courses' | 'orders' | 'referrals' | 'profile';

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

  const [tab, setTab] = useState<DashTab>('courses');
  const [activeCourseId, setActiveCourseId] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState(currentUser?.displayName || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [bio, setBio] = useState(currentUser?.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const enrolledCourses = useMemo(
    () => courses.filter((c) => currentUser?.enrolledCourseIds.includes(c.id)),
    [courses, currentUser]
  );

  const myOrders = useMemo(
    () => orders.filter((o) => o.userId === currentUser?.uid),
    [orders, currentUser]
  );

  const activeCourse =
    enrolledCourses.find((c) => c.id === activeCourseId) || enrolledCourses[0] || null;

  if (!currentUser) return null;

  const getCourseProgress = (courseId: string) => {
    const crs = courses.find((c) => c.id === courseId);
    if (!crs) return { done: 0, total: 0, pct: 0 };
    const lessonIds = crs.modules.flatMap((m) => m.lessons.map((l) => l.id));
    const total = lessonIds.length;
    if (total === 0) return { done: 0, total: 0, pct: 0 };
    const done = lessonIds.filter((id) => currentUser.completedLessonIds.includes(id)).length;
    return { done, total, pct: Math.round((done / total) * 100) };
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateOwnProfile({ displayName: displayName.trim(), phone: phone.trim(), bio: bio.trim() });
    } finally {
      setSavingProfile(false);
    }
  };

  const copyReferral = () => {
    navigator.clipboard?.writeText(currentUser.referralCode);
    notify('Referral code copied', currentUser.referralCode, 'info');
  };

  return (
    <div className="min-h-screen bg-[#F6F2FF]">
      {/* Royal purple header band */}
      <section className="bg-hero-royal pb-10 pt-10 text-white">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-5 sm:flex-row sm:items-end sm:px-8">
          <div>
            <p className="text-sm font-semibold text-purple-200">Learner Dashboard</p>
            <h1 className="mt-1 font-display text-3xl font-bold">
              Welcome, {currentUser.displayName}
            </h1>
            <p className="mt-1 text-sm text-purple-100/80">
              {currentUser.email} · <span className="capitalize text-white font-medium">{currentUser.role}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/');
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-5 pb-16 pt-6 sm:px-8">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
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
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                tab === item.id
                  ? 'bg-brand-gradient text-white shadow-violet-glow'
                  : 'border border-purple-200 bg-white text-slate-600 hover:text-[#2A0A6D]'
              }`}
            >
              <item.icon className="h-3.5 w-3.5" aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </div>

        {/* TAB: My Courses */}
        {tab === 'courses' && (
          <div className="mt-7">
            {enrolledCourses.length === 0 ? (
              <div className="rounded-3xl border border-purple-900/[0.08] bg-white p-14 text-center shadow-card-soft">
                <BookOpen className="mx-auto h-9 w-9 text-[#7B1FFE]" aria-hidden="true" />
                <h2 className="mt-4 font-display text-xl font-bold text-[#0E0A1F]">No courses enrolled yet</h2>
                <p className="mt-2 text-sm text-slate-600">
                  Explore our catalog to enroll in your first skill program.
                </p>
                <Link
                  to="/courses"
                  className="mt-6 inline-block rounded-full bg-brand-gradient px-6 py-3 text-sm font-semibold text-white shadow-violet-glow"
                >
                  Browse Courses
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-4">
                  {enrolledCourses.map((crs) => {
                    const prog = getCourseProgress(crs.id);
                    const isSelected = activeCourse?.id === crs.id;
                    return (
                      <button
                        key={crs.id}
                        type="button"
                        onClick={() => setActiveCourseId(crs.id)}
                        className={`w-full overflow-hidden rounded-3xl border text-left transition-all ${
                          isSelected
                            ? 'border-[#7B1FFE] bg-white shadow-[0_14px_35px_-12px_rgba(123,31,254,0.3)]'
                            : 'border-purple-900/[0.08] bg-white shadow-card-soft hover:border-purple-300'
                        }`}
                      >
                        <CourseArtwork course={crs} className="h-28 w-full" />
                        <div className="p-4">
                          <p className="font-display text-base font-bold text-[#0E0A1F]">{crs.title}</p>
                          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-purple-100">
                            <div
                              className="h-full bg-brand-gradient transition-all duration-300"
                              style={{ width: `${prog.pct}%` }}
                            />
                          </div>
                          <p className="mt-2 text-xs font-medium text-slate-500 tabular-nums">
                            {prog.done} of {prog.total} lessons · {prog.pct}% complete
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {activeCourse && (
                  <div className="space-y-6 lg:col-span-8">
                    <div className="rounded-3xl border border-purple-900/[0.08] bg-white p-6 shadow-card-soft">
                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div>
                          <p className="text-xs font-semibold text-[#7B1FFE]">{activeCourse.categoryName}</p>
                          <h2 className="mt-1 font-display text-2xl font-bold text-[#0E0A1F]">
                            {activeCourse.title}
                          </h2>
                        </div>
                        {getCourseProgress(activeCourse.id).pct === 100 && (
                          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs font-semibold text-emerald-700">
                            <Award className="h-4 w-4" aria-hidden="true" />
                            Certificate Unlocked
                          </div>
                        )}
                      </div>

                      <div className="mt-6 space-y-4">
                        {activeCourse.modules.map((mod, mIdx) => (
                          <div key={mod.id} className="overflow-hidden rounded-2xl border border-purple-900/[0.08] bg-[#FBF9FF]">
                            <div className="border-b border-purple-900/[0.07] px-5 py-3">
                              <span className="font-mono text-xs font-semibold text-[#7B1FFE]">Module {mIdx + 1}</span>
                              <p className="font-display text-sm font-bold text-[#0E0A1F]">{mod.title}</p>
                            </div>
                            <ul className="divide-y divide-purple-900/[0.05] bg-white">
                              {mod.lessons.map((lesson) => {
                                const done = currentUser.completedLessonIds.includes(lesson.id);
                                return (
                                  <li key={lesson.id}>
                                    <button
                                      type="button"
                                      onClick={() => toggleLessonComplete(lesson.id)}
                                      className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left text-sm transition-colors hover:bg-purple-50/50"
                                    >
                                      <span className="flex items-center gap-3">
                                        {done ? (
                                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                                        ) : (
                                          <Circle className="h-4 w-4 shrink-0 text-purple-300" aria-hidden="true" />
                                        )}
                                        <span className={done ? 'text-slate-400 line-through' : 'text-[#0E0A1F] font-medium'}>
                                          {lesson.title}
                                        </span>
                                      </span>
                                      <span className="shrink-0 font-mono text-xs text-slate-500 tabular-nums">
                                        {lesson.duration}
                                      </span>
                                    </button>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB: Order History */}
        {tab === 'orders' && (
          <div className="mt-7 overflow-hidden rounded-3xl border border-purple-900/[0.08] bg-white shadow-card-soft">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-purple-900/[0.08] bg-[#FBF9FF] text-xs text-slate-500">
                  <tr>
                    <th className="px-6 py-3.5 font-semibold">Order</th>
                    <th className="px-6 py-3.5 font-semibold">Course</th>
                    <th className="px-6 py-3.5 font-semibold">Method</th>
                    <th className="px-6 py-3.5 font-semibold">Date</th>
                    <th className="px-6 py-3.5 font-semibold">Status</th>
                    <th className="px-6 py-3.5 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-900/[0.06]">
                  {myOrders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-slate-500">
                        No orders recorded yet.
                      </td>
                    </tr>
                  ) : (
                    myOrders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-purple-50/40">
                        <td className="px-6 py-4 font-mono text-xs text-slate-600 tabular-nums">
                          {ord.orderNumber}
                        </td>
                        <td className="px-6 py-4 font-semibold text-[#0E0A1F]">{ord.courseTitle}</td>
                        <td className="px-6 py-4 text-slate-600">{ord.paymentMethod}</td>
                        <td className="px-6 py-4 text-slate-500 tabular-nums">
                          {new Date(ord.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 capitalize text-xs font-bold text-emerald-600">
                          {ord.status}
                        </td>
                        <td className="px-6 py-4 text-right font-mono font-semibold text-[#0E0A1F] tabular-nums">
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

        {/* TAB: Referrals & Commission */}
        {tab === 'referrals' && (
          <div className="mt-7 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-3xl bg-affiliate-royal p-6 text-white shadow-card-soft">
              <p className="text-xs font-medium text-purple-200">Total Paid Affiliate Earnings</p>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums">
                {formatMoney(currentUser.referralEarningsInr, Math.round(currentUser.referralEarningsInr / 83), currency)}
              </p>
              <p className="mt-2 text-xs text-purple-200/80">Real-time payouts &amp; commission tracking</p>
            </div>
            <div className="rounded-3xl border border-purple-900/[0.08] bg-white p-6 shadow-card-soft md:col-span-2">
              <p className="text-xs font-semibold text-[#7B1FFE]">Skill Flix Affiliate Program</p>
              <h3 className="mt-1 font-display text-xl font-bold text-[#0E0A1F]">
                Share Your Unique Referral Link &amp; Earn
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Open your dedicated Affiliate Dashboard to copy your unique referral URL, monitor clicks, unique visitors, referred signups, verified orders, and real-time commission payouts.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Link
                  to="/affiliate/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-full bg-brand-gradient px-6 py-2.5 text-xs font-bold text-white shadow-violet-glow"
                >
                  Open Affiliate Dashboard
                </Link>
                <Link
                  to="/affiliate"
                  className="inline-flex items-center gap-1.5 rounded-full border border-purple-200 bg-[#FBF9FF] px-5 py-2.5 text-xs font-semibold text-[#2A0A6D] hover:bg-purple-50"
                >
                  Program Details &amp; Join
                </Link>
                {currentUser.referralCode && (
                  <button
                    type="button"
                    onClick={copyReferral}
                    className="inline-flex items-center gap-1.5 rounded-full border border-purple-100 bg-purple-50 px-4 py-2.5 font-mono text-xs font-semibold text-[#4C1D95]"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    {currentUser.referralCode}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB: Profile Settings */}
        {tab === 'profile' && (
          <form
            onSubmit={handleSaveProfile}
            className="mt-7 max-w-2xl space-y-5 rounded-3xl border border-purple-900/[0.08] bg-white p-6 shadow-card-soft sm:p-8"
          >
            <h2 className="font-display text-xl font-bold text-[#0E0A1F]">Profile Information</h2>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Display Name</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1.5 w-full rounded-2xl border border-purple-200 bg-[#FBF9FF] px-4 py-2.5 text-sm text-[#0E0A1F] focus:border-[#7B1FFE] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Email Address</label>
              <input
                type="email"
                disabled
                value={currentUser.email}
                className="mt-1.5 w-full rounded-2xl border border-purple-100 bg-slate-50 px-4 py-2.5 text-sm text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Phone Number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1.5 w-full rounded-2xl border border-purple-200 bg-[#FBF9FF] px-4 py-2.5 text-sm text-[#0E0A1F] focus:border-[#7B1FFE] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Short Bio</label>
              <textarea
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share what skills you are focusing on..."
                className="mt-1.5 w-full rounded-2xl border border-purple-200 bg-[#FBF9FF] px-4 py-2.5 text-sm text-[#0E0A1F] placeholder:text-slate-400 focus:border-[#7B1FFE] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-full bg-brand-gradient px-7 py-3 text-sm font-bold text-white shadow-violet-glow disabled:opacity-60"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
