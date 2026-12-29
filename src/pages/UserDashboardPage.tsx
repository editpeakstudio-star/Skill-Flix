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
    <div className="min-h-screen bg-[#070912] py-10">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        {/* Header strip */}
        <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-8 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-[#FF6B35]">Learner Dashboard</p>
            <h1 className="mt-1 font-display text-3xl font-bold text-white">
              Welcome, {currentUser.displayName}
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              {currentUser.email} · Role: <span className="capitalize text-slate-200">{currentUser.role}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {currentUser.role === 'admin' && (
              <Link
                to="/admin"
                className="rounded-lg bg-brand-gradient px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
              >
                Open Admin Panel
              </Link>
            )}
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-white/5 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-6 flex items-center gap-2 overflow-x-auto pb-2">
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
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                tab === item.id
                  ? 'bg-white text-slate-950'
                  : 'bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]'
              }`}
            >
              <item.icon className="h-3.5 w-3.5" aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </div>

        {/* TAB: My Courses */}
        {tab === 'courses' && (
          <div className="mt-8">
            {enrolledCourses.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#121829] p-14 text-center">
                <BookOpen className="mx-auto h-8 w-8 text-slate-500" aria-hidden="true" />
                <h2 className="mt-4 font-display text-xl font-bold text-white">No courses enrolled yet</h2>
                <p className="mt-2 text-sm text-slate-400">
                  Explore our catalog to enroll in your first skill program.
                </p>
                <Link
                  to="/courses"
                  className="mt-6 inline-block rounded-lg bg-brand-gradient px-5 py-2.5 text-sm font-semibold text-white"
                >
                  Browse Courses
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-4">
                  {enrolledCourses.map((crs) => {
                    const prog = getCourseProgress(crs.id);
                    const isSelected = activeCourse?.id === crs.id;
                    return (
                      <button
                        key={crs.id}
                        type="button"
                        onClick={() => setActiveCourseId(crs.id)}
                        className={`w-full overflow-hidden rounded-2xl border text-left transition-colors ${
                          isSelected
                            ? 'border-[#FF6B35] bg-[#171F33]'
                            : 'border-white/[0.08] bg-[#121829] hover:border-white/20'
                        }`}
                      >
                        <CourseArtwork course={crs} className="h-28 w-full" />
                        <div className="p-4">
                          <p className="font-display text-base font-bold text-white">{crs.title}</p>
                          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full bg-brand-gradient transition-all duration-300"
                              style={{ width: `${prog.pct}%` }}
                            />
                          </div>
                          <p className="mt-2 text-xs text-slate-400 tabular-nums">
                            {prog.done} of {prog.total} lessons · {prog.pct}% complete
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {activeCourse && (
                  <div className="space-y-6 lg:col-span-8">
                    <div className="rounded-2xl border border-white/[0.08] bg-[#121829] p-6">
                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div>
                          <p className="text-xs text-[#FF6B35] font-medium">{activeCourse.categoryName}</p>
                          <h2 className="mt-1 font-display text-2xl font-bold text-white">
                            {activeCourse.title}
                          </h2>
                        </div>
                        {getCourseProgress(activeCourse.id).pct === 100 && (
                          <div className="inline-flex items-center gap-2 rounded-lg bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-400">
                            <Award className="h-4 w-4" aria-hidden="true" />
                            Certificate Unlocked
                          </div>
                        )}
                      </div>

                      <div className="mt-6 space-y-5">
                        {activeCourse.modules.map((mod, mIdx) => (
                          <div key={mod.id} className="rounded-xl border border-white/[0.06] bg-[#0D111E] overflow-hidden">
                            <div className="border-b border-white/[0.06] px-5 py-3">
                              <span className="font-mono text-xs text-slate-500">Module {mIdx + 1}</span>
                              <p className="font-display text-sm font-semibold text-white">{mod.title}</p>
                            </div>
                            <ul className="divide-y divide-white/[0.05]">
                              {mod.lessons.map((lesson) => {
                                const done = currentUser.completedLessonIds.includes(lesson.id);
                                return (
                                  <li key={lesson.id}>
                                    <button
                                      type="button"
                                      onClick={() => toggleLessonComplete(lesson.id)}
                                      className="flex w-full items-center justify-between gap-4 px-5 py-3 text-left text-sm hover:bg-white/[0.03] transition-colors"
                                    >
                                      <span className="flex items-center gap-3">
                                        {done ? (
                                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                                        ) : (
                                          <Circle className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                                        )}
                                        <span className={done ? 'text-slate-400 line-through' : 'text-slate-200'}>
                                          {lesson.title}
                                        </span>
                                      </span>
                                      <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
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
          <div className="mt-8 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121829]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] text-xs text-slate-400">
                  <tr>
                    <th className="px-6 py-3.5 font-medium">Order</th>
                    <th className="px-6 py-3.5 font-medium">Course</th>
                    <th className="px-6 py-3.5 font-medium">Method</th>
                    <th className="px-6 py-3.5 font-medium">Date</th>
                    <th className="px-6 py-3.5 font-medium">Status</th>
                    <th className="px-6 py-3.5 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {myOrders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-slate-400">
                        No orders recorded yet.
                      </td>
                    </tr>
                  ) : (
                    myOrders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-white/[0.02]">
                        <td className="px-6 py-4 font-mono text-xs text-slate-300 tabular-nums">
                          {ord.orderNumber}
                        </td>
                        <td className="px-6 py-4 font-medium text-white">{ord.courseTitle}</td>
                        <td className="px-6 py-4 text-slate-400">{ord.paymentMethod}</td>
                        <td className="px-6 py-4 text-slate-400 tabular-nums">
                          {new Date(ord.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 capitalize text-xs font-semibold text-emerald-400">
                          {ord.status}
                        </td>
                        <td className="px-6 py-4 text-right font-mono text-white tabular-nums">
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

        {/* TAB: Referrals */}
        {tab === 'referrals' && (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-white/[0.08] bg-[#121829] p-6">
              <p className="text-xs text-slate-400">Total Affiliate Earnings</p>
              <p className="mt-2 font-display text-3xl font-bold text-white tabular-nums">
                {formatMoney(currentUser.referralEarningsInr, Math.round(currentUser.referralEarningsInr / 83), currency)}
              </p>
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-[#121829] p-6 md:col-span-2">
              <p className="text-xs text-slate-400">Your Personal Referral Code</p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <code className="rounded-lg border border-white/10 bg-[#070912] px-4 py-2 font-mono text-base font-semibold text-white">
                  {currentUser.referralCode}
                </code>
                <button
                  type="button"
                  onClick={copyReferral}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand-gradient px-4 py-2 text-xs font-semibold text-white"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy Code
                </button>
              </div>
              <p className="mt-3 text-xs text-slate-400">
                Share this code with aspiring learners to track enrollments inside your SKILL FLIX affiliate account.
              </p>
            </div>
          </div>
        )}

        {/* TAB: Profile Settings */}
        {tab === 'profile' && (
          <form
            onSubmit={handleSaveProfile}
            className="mt-8 max-w-2xl space-y-5 rounded-2xl border border-white/[0.08] bg-[#121829] p-6 sm:p-8"
          >
            <h2 className="font-display text-xl font-bold text-white">Profile Information</h2>
            <div>
              <label className="block text-xs font-medium text-slate-300">Display Name</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#070912] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B35] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Email Address</label>
              <input
                type="email"
                disabled
                value={currentUser.email}
                className="mt-1.5 w-full rounded-lg border border-white/5 bg-[#070912]/60 px-3.5 py-2.5 text-sm text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Phone Number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#070912] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B35] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Short Bio</label>
              <textarea
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share what skills you are focusing on..."
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#070912] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#FF6B35] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-lg bg-brand-gradient px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
