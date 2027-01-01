import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserCog,
  UserX,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatMoney } from '../../lib/dataService';
import { isAuthorizedAdminEmail, isSafeUrl } from '../../lib/firebase';
import type { Affiliate, Order, UserProfile, UserRole } from '../../types';

interface AdminUsersManagerProps {
  affiliatesList: Affiliate[];
  initialSearch?: string;
  onOpenAccessModal: (user: UserProfile) => void;
  onActivity: (title: string, detail: string) => void;
}

type RoleFilter = 'all' | 'student' | 'instructor' | 'affiliate' | 'admin';
type StatusFilter = 'all' | 'active' | 'suspended';

function getInitials(name: string, email: string): string {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function formatDateLabel(iso?: string): string {
  if (!iso) return 'Not recorded';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not recorded';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getEffectiveRole(user: UserProfile, activeAffiliateIds: Set<string>): {
  label: string;
  tone: 'admin' | 'affiliate' | 'instructor' | 'student';
} {
  if (isAuthorizedAdminEmail(user.email) || user.role === 'admin') {
    return { label: 'Admin', tone: 'admin' };
  }
  if (activeAffiliateIds.has(user.uid)) {
    return { label: 'Affiliate', tone: 'affiliate' };
  }
  if (user.role === 'instructor') {
    return { label: 'Instructor', tone: 'instructor' };
  }
  return { label: 'Student', tone: 'student' };
}

export const AdminUsersManager: React.FC<AdminUsersManagerProps> = ({
  affiliatesList,
  initialSearch = '',
  onOpenAccessModal,
  onActivity,
}) => {
  const {
    users,
    courses,
    orders,
    currency,
    updateUserRole,
    updateUserStatus,
    updateUserCourses,
    notify,
  } = useApp();

  const [search, setSearch] = useState(initialSearch);
  useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [initialSearch]);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
  const [roleMenuUserId, setRoleMenuUserId] = useState<string | null>(null);
  const [busyStatusUserId, setBusyStatusUserId] = useState<string | null>(null);
  const [busyRoleUserId, setBusyRoleUserId] = useState<string | null>(null);
  const [busyCourseKey, setBusyCourseKey] = useState<string | null>(null);

  const courseById = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);

  const activeAffiliateByUid = useMemo(() => {
    const map = new Map<string, Affiliate>();
    for (const aff of affiliatesList) {
      if (aff.status === 'active' || aff.status === 'pending') map.set(aff.userId, aff);
    }
    return map;
  }, [affiliatesList]);

  const activeAffiliateIds = useMemo(
    () => new Set(activeAffiliateByUid.keys()),
    [activeAffiliateByUid]
  );

  const ordersByUser = useMemo(() => {
    const map = new Map<string, Order[]>();
    for (const ord of orders) {
      const list = map.get(ord.userId) || [];
      list.push(ord);
      map.set(ord.userId, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    return map;
  }, [orders]);

  const stats = useMemo(() => {
    const activeCount = users.filter((u) => u.status === 'active').length;
    const suspendedCount = users.filter((u) => u.status === 'suspended').length;
    const enrolledTotal = users.reduce(
      (sum, u) => sum + (Array.isArray(u.enrolledCourseIds) ? u.enrolledCourseIds.length : 0),
      0
    );
    const affiliateCount = users.filter((u) => activeAffiliateIds.has(u.uid)).length;
    return {
      total: users.length,
      activeCount,
      suspendedCount,
      affiliateCount,
      enrolledTotal,
    };
  }, [users, activeAffiliateIds]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users
      .filter((u) => {
        const isAdm = isAuthorizedAdminEmail(u.email) || u.role === 'admin';
        const isAff = activeAffiliateIds.has(u.uid);
        const matchRole =
          roleFilter === 'all' ||
          (roleFilter === 'admin' && isAdm) ||
          (roleFilter === 'affiliate' && isAff && !isAdm) ||
          (roleFilter === 'instructor' && u.role === 'instructor' && !isAdm) ||
          (roleFilter === 'student' && u.role === 'student' && !isAdm);
        const matchStatus = statusFilter === 'all' || u.status === statusFilter;
        const matchQ =
          !q ||
          u.displayName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.phone || '').toLowerCase().includes(q) ||
          (u.referralCode || '').toLowerCase().includes(q) ||
          u.uid.toLowerCase().includes(q);
        return matchRole && matchStatus && matchQ;
      })
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  }, [users, search, roleFilter, statusFilter, activeAffiliateIds]);

  const handleToggleCourseAccess = async (user: UserProfile, courseId: string) => {
    const key = `${user.uid}:${courseId}`;
    const existing = Array.isArray(user.enrolledCourseIds) ? user.enrolledCourseIds : [];
    const hasAccess = existing.includes(courseId);
    const nextIds = hasAccess
      ? existing.filter((id) => id !== courseId)
      : [...existing, courseId];
    const courseTitle = courseById.get(courseId)?.title || courseId;

    setBusyCourseKey(key);
    try {
      await updateUserCourses(user.uid, nextIds);
      onActivity(
        `${hasAccess ? 'Revoked' : 'Granted'} course access`,
        `${user.displayName} · ${courseTitle}`
      );
    } catch (err) {
      notify('Update failed', err instanceof Error ? err.message : 'Unable to update course access.', 'error');
    } finally {
      setBusyCourseKey(null);
    }
  };

  const handleToggleStatus = async (user: UserProfile) => {
    if (isAuthorizedAdminEmail(user.email)) return;
    const nextStatus = user.status === 'active' ? 'suspended' : 'active';
    setBusyStatusUserId(user.uid);
    try {
      await updateUserStatus(user.uid, nextStatus);
      onActivity(`Account ${nextStatus}: ${user.displayName}`, user.email);
    } catch (err) {
      notify('Status update failed', err instanceof Error ? err.message : 'Unable to update user status.', 'error');
    } finally {
      setBusyStatusUserId(null);
    }
  };

  const handleRoleChange = async (user: UserProfile, nextRole: UserRole) => {
    if (isAuthorizedAdminEmail(user.email)) return;
    setBusyRoleUserId(user.uid);
    try {
      await updateUserRole(user.uid, nextRole);
      onActivity(`Changed role: ${user.displayName}`, `Set role to ${nextRole}`);
      setRoleMenuUserId(null);
    } catch (err) {
      notify('Role update failed', err instanceof Error ? err.message : 'Unable to change user role.', 'error');
    } finally {
      setBusyRoleUserId(null);
    }
  };

  const ROLE_FILTERS: { id: RoleFilter; label: string }[] = [
    { id: 'all', label: 'All Users' },
    { id: 'student', label: 'Students' },
    { id: 'affiliate', label: 'Affiliates' },
    { id: 'instructor', label: 'Instructors' },
    { id: 'admin', label: 'Admins' },
  ];

  return (
    <div className="space-y-5">
      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/[0.08] dark:bg-gradient-to-br dark:from-[#0E172B] dark:to-[#0A1120]">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Users</p>
            <Users className="h-4 w-4 text-cyan-500 dark:text-cyan-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {stats.total}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">Registered accounts</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/[0.08] dark:bg-gradient-to-br dark:from-[#0E172B] dark:to-[#0A1120]">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Active Accounts</p>
            <UserCheck className="h-4 w-4 text-emerald-500 dark:text-emerald-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {stats.activeCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {stats.suspendedCount} suspended
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/[0.08] dark:bg-gradient-to-br dark:from-[#0E172B] dark:to-[#0A1120]">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Active Affiliates</p>
            <Sparkles className="h-4 w-4 text-violet-500 dark:text-violet-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-violet-600 dark:text-violet-300 tabular-nums">
            {stats.affiliateCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">Verified partners</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/[0.08] dark:bg-gradient-to-br dark:from-[#0E172B] dark:to-[#0A1120]">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Course Enrollments</p>
            <BookOpen className="h-4 w-4 text-blue-500 dark:text-blue-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-blue-600 dark:text-blue-300 tabular-nums">
            {stats.enrolledTotal}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">Across {courses.length} packages</p>
        </div>
      </div>

      {/* Search + Role Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-white/[0.08] dark:bg-[#0B1325]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1 sm:max-w-sm">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, phone, referral code..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 transition-colors focus:border-cyan-500 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-[#060B16] dark:text-white dark:focus:border-cyan-400 dark:focus:bg-[#070D1A]"
              />
            </div>
            <select
              aria-label="Filter by account status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700 focus:border-cyan-500 focus:outline-none dark:border-white/10 dark:bg-[#060B16] dark:text-slate-200"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>

          {/* Segmented Role Filter Buttons */}
          <div
            role="tablist"
            aria-label="Filter users by role"
            className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-white/[0.06] dark:bg-[#060B16]"
          >
            {ROLE_FILTERS.map((item) => {
              const active = roleFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setRoleFilter(item.id)}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-all whitespace-nowrap ${
                    active
                      ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between px-1 text-xs text-slate-500 dark:text-slate-400">
        <span>
          Showing <strong className="text-slate-900 dark:text-white">{filteredUsers.length}</strong> of{' '}
          {users.length} users
        </span>
        {(search || roleFilter !== 'all' || statusFilter !== 'all') && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setRoleFilter('all');
              setStatusFilter('all');
            }}
            className="font-semibold text-cyan-600 hover:underline dark:text-cyan-400"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* User Profile Cards Grid */}
      {filteredUsers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-white/12 dark:bg-[#0B1325]">
          <Users className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
            No matching users found
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try adjusting your search query, role tab, or status filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {filteredUsers.map((u) => {
            const isProtectedAdmin = isAuthorizedAdminEmail(u.email);
            const roleInfo = getEffectiveRole(u, activeAffiliateIds);
            const affiliate = activeAffiliateByUid.get(u.uid);
            const enrolledIds = Array.isArray(u.enrolledCourseIds) ? u.enrolledCourseIds : [];
            const userOrders = ordersByUser.get(u.uid) || [];
            const paidUserOrders = userOrders.filter((o) => o.status === 'paid');
            const pendingUserOrders = userOrders.filter((o) => o.status === 'pending');
            const totalSpentInr = paidUserOrders.reduce((s, o) => s + (Number(o.amountInr) || 0), 0);
            const totalSpentUsd = paidUserOrders.reduce((s, o) => s + (Number(o.amountUsd) || 0), 0);
            const completedLessonsCount = Array.isArray(u.completedLessonIds)
              ? u.completedLessonIds.length
              : 0;
            const isExpanded = expandedUserId === u.uid;
            const isRoleOpen = roleMenuUserId === u.uid;
            const hasAvatar = Boolean(u.avatarUrl && isSafeUrl(u.avatarUrl));

            const avatarGradient =
              roleInfo.tone === 'admin'
                ? 'from-violet-500 to-blue-600'
                : roleInfo.tone === 'affiliate'
                  ? 'from-cyan-500 to-violet-600'
                  : roleInfo.tone === 'instructor'
                    ? 'from-blue-500 to-indigo-600'
                    : 'from-cyan-600 to-blue-700';

            const roleTextColor =
              roleInfo.tone === 'admin'
                ? 'text-violet-600 dark:text-violet-300'
                : roleInfo.tone === 'affiliate'
                  ? 'text-cyan-600 dark:text-cyan-300'
                  : roleInfo.tone === 'instructor'
                    ? 'text-blue-600 dark:text-blue-300'
                    : 'text-slate-600 dark:text-slate-300';

            const statusDotColor =
              u.status === 'active'
                ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]'
                : 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.6)]';

            return (
              <article
                key={u.uid}
                className={`group relative overflow-hidden rounded-2xl border bg-white transition-all duration-200 dark:bg-gradient-to-br dark:from-[#0E172B] dark:via-[#0B1324] dark:to-[#080E1C] ${
                  isExpanded
                    ? 'border-cyan-500/50 shadow-[0_14px_40px_rgba(6,182,212,0.12)] dark:border-cyan-400/40'
                    : 'border-slate-200 hover:border-blue-400/50 hover:shadow-[0_10px_30px_rgba(0,0,0,0.08)] dark:border-white/[0.08] dark:hover:border-cyan-400/30 dark:hover:shadow-[0_12px_36px_rgba(0,0,0,0.45)]'
                }`}
              >
                {/* Subtle top accent gradient line */}
                <div
                  aria-hidden="true"
                  className={`h-[2px] w-full bg-gradient-to-r opacity-70 ${
                    roleInfo.tone === 'admin'
                      ? 'from-violet-500 via-blue-500 to-cyan-400'
                      : roleInfo.tone === 'affiliate'
                        ? 'from-cyan-400 via-blue-500 to-violet-500'
                        : 'from-blue-500/60 via-cyan-400/60 to-transparent'
                  }`}
                />

                <div className="p-4 sm:p-5">
                  {/* Profile Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3.5">
                      {hasAvatar ? (
                        <img
                          src={u.avatarUrl}
                          alt={u.displayName}
                          loading="lazy"
                          decoding="async"
                          className="h-12 w-12 shrink-0 rounded-2xl object-cover ring-2 ring-cyan-500/30"
                        />
                      ) : (
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${avatarGradient} font-display text-sm font-bold text-white shadow-inner`}
                        >
                          {getInitials(u.displayName, u.email)}
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <h3 className="truncate font-display text-base font-bold text-slate-900 dark:text-white">
                            {u.displayName || 'Unnamed Learner'}
                          </h3>
                          {isProtectedAdmin && (
                            <ShieldCheck
                              className="h-4 w-4 shrink-0 text-violet-500 dark:text-violet-400"
                              aria-label="Authorized admin"
                            />
                          )}
                        </div>

                        <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-500 dark:text-slate-400">
                          <Mail className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
                          <span className="truncate">{u.email}</span>
                        </p>

                        {/* Clean unboxed metadata row */}
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium">
                          <span className="inline-flex items-center gap-1.5 capitalize text-slate-700 dark:text-slate-200">
                            <span className={`h-2 w-2 rounded-full ${statusDotColor}`} aria-hidden="true" />
                            {u.status}
                          </span>
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className={roleTextColor}>{roleInfo.label}</span>
                          {u.phone && (
                            <>
                              <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                                ·
                              </span>
                              <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                                <Phone className="h-3 w-3 opacity-70" aria-hidden="true" />
                                {u.phone}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Expand / Collapse Details Button */}
                    <button
                      type="button"
                      onClick={() => setExpandedUserId(isExpanded ? null : u.uid)}
                      aria-expanded={isExpanded}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition-colors hover:border-cyan-400/50 hover:text-cyan-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:border-cyan-400/40 dark:hover:text-cyan-300"
                    >
                      {isExpanded ? (
                        <>
                          Hide <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </>
                      ) : (
                        <>
                          Details <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </>
                      )}
                    </button>
                  </div>

                  {/* Timestamps & Spend Strip */}
                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-white/[0.06] dark:bg-[#060B16]/80">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                        <Calendar className="h-3 w-3 shrink-0 text-blue-500 dark:text-cyan-400" aria-hidden="true" />
                        Joined
                      </p>
                      <p className="mt-0.5 truncate text-xs font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
                        {formatDateLabel(u.createdAt)}
                      </p>
                    </div>
                    <div className="min-w-0 border-l border-slate-200 pl-2.5 dark:border-white/[0.07]">
                      <p className="flex items-center gap-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                        <Clock className="h-3 w-3 shrink-0 text-violet-500 dark:text-violet-400" aria-hidden="true" />
                        Last Active
                      </p>
                      <p className="mt-0.5 truncate text-xs font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
                        {formatDateLabel(u.updatedAt || u.createdAt)}
                      </p>
                    </div>
                    <div className="min-w-0 border-l border-slate-200 pl-2.5 dark:border-white/[0.07]">
                      <p className="flex items-center gap-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                        <CreditCard className="h-3 w-3 shrink-0 text-emerald-500 dark:text-emerald-400" aria-hidden="true" />
                        Verified Spend
                      </p>
                      <p className="mt-0.5 truncate font-mono text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                        {formatMoney(totalSpentInr, totalSpentUsd, currency)}
                      </p>
                    </div>
                  </div>

                  {/* Purchased Courses Summary */}
                  <div className="mt-3.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        Course Access ({enrolledIds.length}/{courses.length})
                      </span>
                      {pendingUserOrders.length > 0 && (
                        <span className="font-semibold text-amber-600 dark:text-amber-300">
                          {pendingUserOrders.length} pending order{pendingUserOrders.length > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                      {enrolledIds.length === 0 ? (
                        <span className="italic text-slate-400">No active course packages unlocked yet</span>
                      ) : (
                        <p className="line-clamp-2 leading-relaxed text-slate-700 dark:text-cyan-200/90">
                          {enrolledIds
                            .map((cid) => courseById.get(cid)?.title || cid)
                            .join(' · ')}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5 dark:border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => onOpenAccessModal(u)}
                      className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-[0_6px_18px_rgba(6,182,212,0.25)] transition-opacity hover:opacity-95 whitespace-nowrap sm:flex-none"
                    >
                      <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                      Grant Access
                    </button>

                    <div className="relative flex-1 sm:flex-none">
                      <button
                        type="button"
                        disabled={isProtectedAdmin || busyRoleUserId === u.uid}
                        onClick={() => setRoleMenuUserId(isRoleOpen ? null : u.uid)}
                        className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-violet-400/50 hover:text-violet-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/12 dark:bg-white/[0.03] dark:text-slate-200 dark:hover:border-violet-400/40 dark:hover:text-violet-300 whitespace-nowrap"
                      >
                        {busyRoleUserId === u.uid ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <UserCog className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        Manage Role
                      </button>

                      {isRoleOpen && !isProtectedAdmin && (
                        <div className="absolute left-0 top-full z-20 mt-1.5 w-40 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-white/12 dark:bg-[#0E172B]">
                          {(['student', 'instructor'] as UserRole[]).map((roleOption) => {
                            const selected = u.role === roleOption;
                            return (
                              <button
                                key={roleOption}
                                type="button"
                                onClick={() => void handleRoleChange(u, roleOption)}
                                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold capitalize transition-colors ${
                                  selected
                                    ? 'bg-violet-500/15 text-violet-600 dark:text-violet-300'
                                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.06]'
                                }`}
                              >
                                {roleOption}
                                {selected && (
                                  <span className="h-1.5 w-1.5 rounded-full bg-violet-500" aria-hidden="true" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isProtectedAdmin || busyStatusUserId === u.uid}
                      onClick={() => void handleToggleStatus(u)}
                      className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap sm:ml-auto sm:flex-none ${
                        u.status === 'active'
                          ? 'border-rose-500/30 bg-rose-500/[0.08] text-rose-600 hover:bg-rose-500/15 dark:text-rose-300'
                          : 'border-emerald-500/30 bg-emerald-500/[0.08] text-emerald-600 hover:bg-emerald-500/15 dark:text-emerald-300'
                      }`}
                    >
                      {busyStatusUserId === u.uid ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : u.status === 'active' ? (
                        <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {u.status === 'active' ? 'Suspend Account' : 'Activate Account'}
                    </button>
                  </div>

                  {/* Expandable Subscription, Access Details & Course-Wise Toggle Switches */}
                  {isExpanded && (
                    <div className="mt-4 space-y-4 border-t border-slate-200 pt-4 dark:border-white/[0.08] animate-fade-slide">
                      {/* Subscription & Access Overview */}
                      <div>
                        <h4 className="text-[11px] font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                          Subscription &amp; Access Details
                        </h4>
                        <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                          <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 dark:border-white/[0.06] dark:bg-[#060B16]">
                            <p className="text-[10px] text-slate-500">Paid Orders</p>
                            <p className="mt-0.5 font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                              {paidUserOrders.length}
                            </p>
                          </div>
                          <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 dark:border-white/[0.06] dark:bg-[#060B16]">
                            <p className="text-[10px] text-slate-500">Lessons Done</p>
                            <p className="mt-0.5 font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                              {completedLessonsCount}
                            </p>
                          </div>
                          <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 dark:border-white/[0.06] dark:bg-[#060B16]">
                            <p className="text-[10px] text-slate-500">Referral Code</p>
                            <p className="mt-0.5 truncate font-mono text-xs font-bold text-violet-600 dark:text-violet-300">
                              {affiliate?.referralCode || u.referralCode || '—'}
                            </p>
                          </div>
                          <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 dark:border-white/[0.06] dark:bg-[#060B16]">
                            <p className="text-[10px] text-slate-500">Affiliate Earned</p>
                            <p className="mt-0.5 font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                              ₹{(Number(u.referralEarningsInr) || 0).toLocaleString('en-IN')}
                            </p>
                          </div>
                        </div>
                        {u.state && (
                          <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                            State / Region: <span className="font-medium text-slate-700 dark:text-slate-200">{u.state}</span>
                          </p>
                        )}
                      </div>

                      {/* Course-Wise Access Toggle Switches */}
                      <div>
                        <div className="flex items-center justify-between">
                          <h4 className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                            Course-Wise Access Controls
                          </h4>
                          <span className="text-[10px] text-slate-400">Changes save immediately</span>
                        </div>
                        {courses.length === 0 ? (
                          <p className="mt-2 text-xs text-slate-400">No courses available.</p>
                        ) : (
                          <div className="mt-2 space-y-1.5">
                            {courses.map((c) => {
                              const unlocked = enrolledIds.includes(c.id);
                              const toggleKey = `${u.uid}:${c.id}`;
                              const saving = busyCourseKey === toggleKey;
                              return (
                                <div
                                  key={c.id}
                                  className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition-colors ${
                                    unlocked
                                      ? 'border-cyan-500/30 bg-cyan-500/[0.06] dark:border-cyan-400/25 dark:bg-cyan-500/[0.08]'
                                      : 'border-slate-100 bg-slate-50 dark:border-white/[0.06] dark:bg-[#060B16]'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                                      {c.title}
                                    </p>
                                    <p className="mt-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                                      {formatMoney(c.priceInr, c.priceUsd, currency)} ·{' '}
                                      <span
                                        className={
                                          unlocked
                                            ? 'font-sans font-semibold text-emerald-600 dark:text-emerald-400'
                                            : 'font-sans text-slate-400'
                                        }
                                      >
                                        {unlocked ? 'Access Granted' : 'Locked'}
                                      </span>
                                    </p>
                                  </div>

                                  <button
                                    type="button"
                                    role="switch"
                                    aria-checked={unlocked}
                                    aria-label={`Toggle access to ${c.title} for ${u.displayName}`}
                                    disabled={saving}
                                    onClick={() => void handleToggleCourseAccess(u, c.id)}
                                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 disabled:opacity-50 ${
                                      unlocked
                                        ? 'bg-gradient-to-r from-cyan-500 to-blue-600'
                                        : 'bg-slate-300 dark:bg-white/15'
                                    }`}
                                  >
                                    <span
                                      className={`inline-flex h-4 w-4 transform items-center justify-center rounded-full bg-white shadow transition-transform ${
                                        unlocked ? 'translate-x-6' : 'translate-x-1'
                                      }`}
                                    >
                                      {saving && (
                                        <Loader2 className="h-2.5 w-2.5 animate-spin text-blue-600" aria-hidden="true" />
                                      )}
                                    </span>
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Recent Orders for User */}
                      {userOrders.length > 0 && (
                        <div>
                          <h4 className="text-[11px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                            Recent Orders ({userOrders.length})
                          </h4>
                          <div className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50 dark:divide-white/[0.06] dark:border-white/[0.06] dark:bg-[#060B16]">
                            {userOrders.slice(0, 4).map((ord) => (
                              <div
                                key={ord.id}
                                className="flex items-center justify-between gap-3 px-3 py-2 text-[11px]"
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-slate-800 dark:text-slate-200">
                                    {ord.courseTitle}
                                  </p>
                                  <p className="font-mono text-[10px] text-slate-400 tabular-nums">
                                    {ord.orderNumber} · {formatDateLabel(ord.createdAt)} ·{' '}
                                    <span className="font-sans font-semibold capitalize">
                                      {ord.status}
                                    </span>
                                  </p>
                                </div>
                                <span className="shrink-0 font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                                  {formatMoney(ord.amountInr, ord.amountUsd, currency)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
