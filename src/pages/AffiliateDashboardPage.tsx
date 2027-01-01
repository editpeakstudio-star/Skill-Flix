import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Award,
  BadgeCheck,
  BarChart3,
  Calendar,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Clock,
  CreditCard,
  Link2,
  Receipt,
  Settings,
  ShoppingBag,
  Trophy,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatInr, useAffiliateData } from '../hooks/useAffiliateData';
import { updateAffiliatePayoutDetails } from '../lib/affiliateService';
import type { CommissionStatus, OrderStatus } from '../types';

type DashTab = 'activity' | 'commissions' | 'payouts' | 'settings';
type ActivityFilter = 'all' | 'paid' | 'pending' | 'approved' | 'paid_out';

interface RecentActivityItem {
  id: string;
  orderNumber: string;
  courseTitle: string;
  learnerName: string;
  purchaseStatus: OrderStatus;
  commissionStatus: CommissionStatus | null;
  commissionAmountInr: number | null;
  commissionRate: number | null;
  timestampMs: number;
  dateLabel: string;
  timeLabel: string;
}

function parseMs(raw?: string): number {
  if (!raw) return 0;
  const ms = new Date(raw).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

function formatDateTime(ms: number): { dateLabel: string; timeLabel: string } {
  if (!ms) return { dateLabel: '—', timeLabel: '' };
  const d = new Date(ms);
  const dateLabel = d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeLabel = d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return { dateLabel, timeLabel };
}

function getPurchaseStatusText(status: OrderStatus): { label: string; className: string } {
  switch (status) {
    case 'paid':
      return { label: 'Verified Sale', className: 'text-emerald-300' };
    case 'pending':
      return { label: 'Pending Verification', className: 'text-amber-300' };
    case 'refunded':
      return { label: 'Refunded', className: 'text-rose-300' };
    case 'failed':
      return { label: 'Payment Failed', className: 'text-rose-300' };
    default:
      return { label: status, className: 'text-slate-300' };
  }
}

function getCommissionStatusText(status: CommissionStatus | null): { label: string; className: string } {
  switch (status) {
    case 'paid':
      return { label: 'Commission Paid', className: 'text-emerald-300' };
    case 'approved':
      return { label: 'Commission Approved', className: 'text-sky-300' };
    case 'pending':
      return { label: 'Commission Pending', className: 'text-amber-300' };
    case 'reversed':
      return { label: 'Commission Reversed', className: 'text-rose-300' };
    case 'rejected':
      return { label: 'Commission Rejected', className: 'text-rose-300' };
    default:
      return { label: 'Awaiting Payment', className: 'text-slate-400' };
  }
}

export const AffiliateDashboardPage: React.FC = () => {
  const { currentUser, settings, notify } = useApp();
  const {
    loadingAff,
    affiliate,
    affiliateOrders,
    commissions,
    payouts,
    metrics,
    effectiveRate,
  } = useAffiliateData();

  const [tab, setTab] = useState<DashTab>('activity');
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all');
  const [payoutDraft, setPayoutDraft] = useState('');
  const [savingPayout, setSavingPayout] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setPayoutDraft(affiliate?.payoutDetails || '');
  }, [affiliate?.payoutDetails]);

  useEffect(() => {
    setAvatarError(false);
  }, [currentUser?.avatarUrl, currentUser?.uid]);

  // Unified, deduplicated recent affiliate purchase & commission activity (no clicks/signups counted as sales)
  const recentActivity = useMemo<RecentActivityItem[]>(() => {
    const byOrderId = new Map<string, RecentActivityItem>();

    // Index commissions deduplicated by orderId first
    const comByOrderId = new Map<string, (typeof commissions)[number]>();
    for (const c of commissions) {
      const key = c.orderId || c.id;
      if (!comByOrderId.has(key)) {
        comByOrderId.set(key, c);
      }
    }

    for (const ord of affiliateOrders) {
      const key = ord.orderId || ord.id;
      if (byOrderId.has(key)) continue;
      const matchedCom = comByOrderId.get(key);
      const rawDate =
        matchedCom?.paidAt ||
        matchedCom?.approvedAt ||
        matchedCom?.createdAt ||
        ord.purchasedAt ||
        ord.updatedAt ||
        ord.createdAt;
      const ts = parseMs(rawDate);
      const { dateLabel, timeLabel } = formatDateTime(ts);

      byOrderId.set(key, {
        id: key,
        orderNumber: ord.orderNumber || matchedCom?.orderNumber || key,
        courseTitle: matchedCom?.courseTitle || ord.courseTitle || 'Course',
        learnerName: matchedCom?.referredUserName || ord.referredUserName || 'Learner',
        purchaseStatus: ord.paymentStatus,
        commissionStatus: matchedCom?.status ?? null,
        commissionAmountInr: matchedCom ? Number(matchedCom.commissionAmountInr) || 0 : null,
        commissionRate: matchedCom ? Number(matchedCom.commissionRate) || 0 : null,
        timestampMs: ts,
        dateLabel,
        timeLabel,
      });
    }

    // Include any commission whose order record isn't present in affiliateOrders yet
    for (const [key, com] of comByOrderId.entries()) {
      if (byOrderId.has(key)) continue;
      const ts = parseMs(com.paidAt || com.approvedAt || com.createdAt);
      const { dateLabel, timeLabel } = formatDateTime(ts);
      const inferredPurchaseStatus: OrderStatus =
        com.status === 'reversed' ? 'refunded' : com.status === 'rejected' ? 'failed' : 'paid';

      byOrderId.set(key, {
        id: key,
        orderNumber: com.orderNumber || key,
        courseTitle: com.courseTitle || 'Course',
        learnerName: com.referredUserName || 'Learner',
        purchaseStatus: inferredPurchaseStatus,
        commissionStatus: com.status,
        commissionAmountInr: Number(com.commissionAmountInr) || 0,
        commissionRate: Number(com.commissionRate) || 0,
        timestampMs: ts,
        dateLabel,
        timeLabel,
      });
    }

    return Array.from(byOrderId.values()).sort((a, b) => b.timestampMs - a.timestampMs);
  }, [affiliateOrders, commissions]);

  const filteredActivity = useMemo(() => {
    const base =
      activityFilter === 'all'
        ? recentActivity
        : activityFilter === 'paid'
          ? recentActivity.filter((item) => item.purchaseStatus === 'paid')
          : activityFilter === 'pending'
            ? recentActivity.filter(
                (item) => item.purchaseStatus === 'pending' || item.commissionStatus === 'pending'
              )
            : activityFilter === 'approved'
              ? recentActivity.filter((item) => item.commissionStatus === 'approved')
              : recentActivity.filter((item) => item.commissionStatus === 'paid');
    return base.slice(0, 15);
  }, [recentActivity, activityFilter]);

  if (!currentUser) return null;

  if (loadingAff) {
    return (
      <div className="min-h-screen bg-[#06050B] px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-6xl space-y-5">
          <div className="h-32 animate-pulse rounded-3xl border border-white/[0.06] bg-white/[0.03]" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="h-32 animate-pulse rounded-2xl border border-white/[0.06] bg-white/[0.03]"
              />
            ))}
          </div>
          <div className="h-64 animate-pulse rounded-3xl border border-white/[0.06] bg-white/[0.03]" />
        </div>
      </div>
    );
  }

  if (!affiliate) {
    return (
      <div className="relative min-h-[78vh] overflow-hidden bg-[#06050B] px-5 py-16 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-0 h-80 w-[42rem] -translate-x-1/2 rounded-full bg-purple-700/20 blur-[120px]"
        />
        <div className="relative z-10 mx-auto max-w-xl rounded-3xl border border-purple-400/20 bg-[#100C1C]/90 p-8 text-center shadow-[0_24px_60px_rgba(0,0,0,0.6)] backdrop-blur-xl sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 text-white shadow-[0_0_28px_rgba(147,51,234,0.45)]">
            <Wallet className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold text-white">
            Join the Skill Flix Affiliate Program
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            Activate your partner account to unlock real-time earnings analytics and earn{' '}
            <strong className="text-white">{settings.defaultCommissionRate ?? 50}%</strong> commission
            on verified course enrollments.
          </p>
          <Link
            to="/affiliate#join-affiliate"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-brand-gradient px-7 py-3.5 text-sm font-bold text-white shadow-violet-glow transition-transform duration-200 hover:-translate-y-0.5"
          >
            Join Affiliate Program
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  const displayName = currentUser.displayName?.trim() || affiliate.userName || 'Skill Flix Partner';
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'SF';

  const statusLabel =
    affiliate.status === 'pending'
      ? 'Pending Approval'
      : affiliate.status.charAt(0).toUpperCase() + affiliate.status.slice(1);

  const statusColor =
    affiliate.status === 'active'
      ? 'text-emerald-300'
      : affiliate.status === 'pending'
        ? 'text-amber-300'
        : 'text-rose-300';

  const handleSavePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPayout(true);
    try {
      await updateAffiliatePayoutDetails(affiliate.id, payoutDraft);
      notify('Payout details saved', 'Admins will use this when settling approved commissions.');
    } catch (err) {
      notify('Save failed', err instanceof Error ? err.message : 'Unable to save details.', 'error');
    } finally {
      setSavingPayout(false);
    }
  };

  // All 8 requested KPI cards arranged cleanly in a 2-column desktop grid (responsive 1-column mobile)
  const metricCards = [
    {
      label: "Today's Earnings",
      value: formatInr(metrics.todayEarnings),
      sub: 'Verified commissions dated today',
      icon: Calendar,
      border: 'border-emerald-500/25 hover:border-emerald-400/45',
      surface: 'from-[#071D17] via-[#0B1519] to-[#0D0A18]',
      glow: 'bg-emerald-500/20',
      shadow: 'shadow-[0_12px_36px_-18px_rgba(16,185,129,0.55)]',
      iconBox: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30 shadow-[0_0_20px_rgba(16,185,129,0.28)]',
      valueColor: 'text-emerald-50',
      labelColor: 'text-emerald-300/90',
    },
    {
      label: 'Last 7 Days Earnings',
      value: formatInr(metrics.last7DaysEarnings),
      sub: 'Verified earnings over the past 7 days',
      icon: CalendarDays,
      border: 'border-blue-500/25 hover:border-blue-400/45',
      surface: 'from-[#0A1730] via-[#0B1120] to-[#0D0A18]',
      glow: 'bg-blue-500/22',
      shadow: 'shadow-[0_12px_36px_-18px_rgba(59,130,246,0.55)]',
      iconBox: 'bg-blue-500/15 text-blue-300 ring-blue-400/30 shadow-[0_0_20px_rgba(59,130,246,0.28)]',
      valueColor: 'text-blue-50',
      labelColor: 'text-blue-300/90',
    },
    {
      label: 'Last 30 Days Earnings',
      value: formatInr(metrics.last30DaysEarnings),
      sub: 'Verified earnings over the past 30 days',
      icon: CalendarRange,
      border: 'border-purple-500/30 hover:border-purple-400/50',
      surface: 'from-[#1C0F34] via-[#130C24] to-[#0D0A18]',
      glow: 'bg-purple-500/24',
      shadow: 'shadow-[0_12px_36px_-18px_rgba(168,85,247,0.58)]',
      iconBox: 'bg-purple-500/18 text-purple-300 ring-purple-400/30 shadow-[0_0_20px_rgba(168,85,247,0.3)]',
      valueColor: 'text-purple-50',
      labelColor: 'text-purple-300/90',
    },
    {
      label: 'Total Lifetime Earnings',
      value: formatInr(metrics.lifetimeEarnings),
      sub: 'Combined approved & paid commissions',
      icon: Trophy,
      border: 'border-amber-500/30 hover:border-amber-400/50',
      surface: 'from-[#241608] via-[#171011] to-[#0D0A18]',
      glow: 'bg-amber-500/20',
      shadow: 'shadow-[0_12px_36px_-18px_rgba(245,158,11,0.55)]',
      iconBox: 'bg-amber-500/15 text-amber-300 ring-amber-400/30 shadow-[0_0_20px_rgba(245,158,11,0.3)]',
      valueColor: 'text-amber-50',
      labelColor: 'text-amber-300/90',
    },
    {
      label: 'Total Successful Sales',
      value: String(metrics.totalSuccessfulSales),
      sub: `Verified paid purchases · ${metrics.conversionRate}% conversion`,
      icon: ShoppingBag,
      border: 'border-cyan-500/25 hover:border-cyan-400/45',
      surface: 'from-[#071D26] via-[#0A131C] to-[#0D0A18]',
      glow: 'bg-cyan-500/20',
      shadow: 'shadow-[0_12px_36px_-18px_rgba(6,182,212,0.55)]',
      iconBox: 'bg-cyan-500/15 text-cyan-300 ring-cyan-400/30 shadow-[0_0_20px_rgba(6,182,212,0.28)]',
      valueColor: 'text-cyan-50',
      labelColor: 'text-cyan-300/90',
    },
    {
      label: 'Pending Commission',
      value: formatInr(metrics.pendingCommission),
      sub:
        metrics.pendingOrdersCount > 0
          ? `${metrics.pendingOrdersCount} pending order(s) awaiting verification`
          : 'Awaiting admin verification',
      icon: Clock,
      border: 'border-orange-500/25 hover:border-orange-400/45',
      surface: 'from-[#1F120A] via-[#140E17] to-[#0D0A18]',
      glow: 'bg-orange-500/18',
      shadow: 'shadow-[0_12px_36px_-18px_rgba(249,115,22,0.45)]',
      iconBox: 'bg-orange-500/15 text-orange-300 ring-orange-400/30 shadow-[0_0_18px_rgba(249,115,22,0.25)]',
      valueColor: 'text-orange-50',
      labelColor: 'text-orange-300/90',
    },
    {
      label: 'Approved Commission',
      value: formatInr(metrics.approvedCommission),
      sub: 'Verified and ready for payout',
      icon: BadgeCheck,
      border: 'border-indigo-400/25 hover:border-indigo-300/45',
      surface: 'from-[#121330] via-[#0F1020] to-[#0D0A18]',
      glow: 'bg-indigo-500/22',
      shadow: 'shadow-[0_12px_36px_-18px_rgba(99,102,241,0.52)]',
      iconBox: 'bg-indigo-500/18 text-indigo-300 ring-indigo-400/30 shadow-[0_0_18px_rgba(99,102,241,0.28)]',
      valueColor: 'text-indigo-50',
      labelColor: 'text-indigo-300/90',
    },
    {
      label: 'Paid Commission',
      value: formatInr(metrics.paidCommission),
      sub:
        payouts.length > 0
          ? `Settled across ${payouts.length} recorded payout(s)`
          : 'Total commissions paid out',
      icon: CreditCard,
      border: 'border-teal-400/25 hover:border-teal-300/45',
      surface: 'from-[#071D1C] via-[#0A131A] to-[#0D0A18]',
      glow: 'bg-teal-400/18',
      shadow: 'shadow-[0_12px_36px_-18px_rgba(20,184,166,0.5)]',
      iconBox: 'bg-teal-500/15 text-teal-300 ring-teal-400/30 shadow-[0_0_18px_rgba(20,184,166,0.26)]',
      valueColor: 'text-teal-50',
      labelColor: 'text-teal-300/90',
    },
  ];

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#06050B] pb-20 text-slate-100">
      {/* Subtle obsidian & deep-purple ambient lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 -top-20 h-96 w-96 rounded-full bg-[#4C1D95]/22 blur-[130px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-28 top-32 h-[28rem] w-[28rem] rounded-full bg-[#581C87]/18 blur-[140px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-10 left-1/2 h-72 w-[36rem] -translate-x-1/2 rounded-full bg-[#312E81]/14 blur-[130px]"
      />

      <div className="relative z-10 mx-auto max-w-6xl space-y-6 px-4 pt-6 sm:px-6 sm:pt-8">
        {/* Partner Header */}
        <section className="relative overflow-hidden rounded-3xl border border-purple-400/15 bg-gradient-to-br from-[#140E24]/95 via-[#0E0A19]/95 to-[#090710]/95 p-5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.75)] sm:p-7">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-purple-600/18 blur-3xl"
          />

          <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="shrink-0 rounded-full bg-gradient-to-tr from-purple-600 via-fuchsia-500 to-blue-500 p-[2.5px] shadow-[0_0_24px_rgba(168,85,247,0.38)]">
                {currentUser.avatarUrl && !avatarError ? (
                  <img
                    src={currentUser.avatarUrl}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="h-16 w-16 rounded-full border-2 border-[#0E0A19] object-cover sm:h-[72px] sm:w-[72px]"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#0E0A19] bg-gradient-to-br from-[#4C1D95] via-[#2E1065] to-[#172554] font-display text-xl font-bold text-white sm:h-[72px] sm:w-[72px]">
                    {initials}
                  </div>
                )}
              </div>

              <div className="min-w-0">
                <p className="text-xs font-medium text-purple-300/90">Affiliate Analytics</p>
                <h1 className="mt-0.5 truncate font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  {displayName}
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                  <span className={`font-semibold ${statusColor}`}>{statusLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-slate-300">
                    <Award className="h-3.5 w-3.5 text-purple-400" aria-hidden="true" />
                    <span className="tabular-nums">{effectiveRate}% Commission Rate</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/affiliate/tracking"
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-semibold text-slate-100 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/40 hover:bg-white/[0.1] sm:text-sm"
              >
                <BarChart3 className="h-4 w-4 shrink-0 text-cyan-300" aria-hidden="true" />
                Tracking Dashboard
              </Link>
              <Link
                to="/affiliate/links"
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-purple-300/30 bg-gradient-to-r from-[#6D28D9] to-[#4F46E5] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_8px_24px_-6px_rgba(124,58,237,0.55)] transition-all duration-200 hover:-translate-y-0.5 hover:border-purple-200/45 sm:text-sm"
              >
                <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                Affiliate Links
                <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {affiliate.status !== 'active' && (
            <div className="relative z-10 mt-5 rounded-2xl border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-100">
              {affiliate.status === 'pending' &&
                'Your affiliate account is awaiting admin approval. Earnings and commissions activate once approved.'}
              {affiliate.status === 'suspended' &&
                'Your affiliate account is temporarily suspended. Contact support for assistance.'}
              {affiliate.status === 'rejected' &&
                'Your affiliate application was not approved. Contact support if you have questions.'}
            </div>
          )}
        </section>

        {/* 8 Core Metric Cards: 2 Columns on Desktop, Responsive on Mobile */}
        <section aria-label="Affiliate earnings and commission metrics">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {metricCards.map((card) => (
              <article
                key={card.label}
                className={`group relative overflow-hidden rounded-2xl border bg-gradient-to-br p-5 transition-all duration-200 hover:-translate-y-0.5 sm:p-6 ${card.border} ${card.surface} ${card.shadow}`}
              >
                {/* Soft localized glow */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full opacity-60 blur-3xl transition-opacity duration-200 group-hover:opacity-90 ${card.glow}`}
                />

                <div className="relative z-10 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className={`text-xs font-semibold tracking-wide ${card.labelColor}`}>
                      {card.label}
                    </p>
                    <p
                      className={`mt-2.5 font-display text-3xl font-bold leading-none tracking-tight tabular-nums sm:text-[2.2rem] ${card.valueColor}`}
                    >
                      {card.value}
                    </p>
                    <p className="mt-2.5 text-xs text-slate-400">{card.sub}</p>
                  </div>

                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ring-1 transition-transform duration-200 group-hover:scale-105 ${card.iconBox}`}
                  >
                    <card.icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Secondary Tracking Summary (clearly separated from sales!) */}
        <section
          aria-label="Referral traffic summary"
          className="grid grid-cols-3 divide-x divide-white/[0.08] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E0B18]/85"
        >
          {[
            { label: 'Referral Clicks', value: metrics.totalClicks },
            { label: 'Unique Visitors', value: metrics.uniqueVisitors },
            { label: 'User Registrations', value: metrics.totalSignups },
          ].map((stat) => (
            <div key={stat.label} className="px-3 py-4 text-center sm:px-5">
              <p className="text-[11px] font-medium text-slate-400 sm:text-xs">{stat.label}</p>
              <p className="mt-1 font-display text-lg font-bold text-white tabular-nums sm:text-2xl">
                {stat.value.toLocaleString('en-IN')}
              </p>
            </div>
          ))}
        </section>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Affiliate dashboard sections"
          className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#0E0B18]/90 p-1.5"
        >
          {[
            {
              id: 'activity' as DashTab,
              label: `Recent Activity (${recentActivity.length})`,
              icon: Activity,
            },
            {
              id: 'commissions' as DashTab,
              label: `Commissions (${commissions.length})`,
              icon: Receipt,
            },
            {
              id: 'payouts' as DashTab,
              label: `Payouts (${payouts.length})`,
              icon: CheckCircle2,
            },
            {
              id: 'settings' as DashTab,
              label: 'Payout Settings',
              icon: Settings,
            },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold transition-all duration-150 ${
                tab === item.id
                  ? 'bg-gradient-to-r from-[#6D28D9] to-[#4F46E5] text-white shadow-[0_6px_18px_-6px_rgba(124,58,237,0.6)]'
                  : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
              }`}
            >
              <item.icon className="h-3.5 w-3.5" aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </div>

        {/* SECTION 9: Recent Affiliate Activity */}
        {tab === 'activity' && (
          <section
            aria-label="Recent Affiliate Activity"
            className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0E0B18]/90 shadow-[0_18px_50px_-20px_rgba(0,0,0,0.75)]"
          >
            <div className="flex flex-col gap-3 border-b border-white/[0.07] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Recent Affiliate Activity
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Latest tracked course purchases, verification statuses, and commission amounts.
                </p>
              </div>

              <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-black/35 p-1">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'paid', label: 'Sales' },
                    { id: 'pending', label: 'Pending' },
                    { id: 'approved', label: 'Approved' },
                    { id: 'paid_out', label: 'Paid' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setActivityFilter(f.id)}
                    className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      activityFilter === f.id
                        ? 'bg-purple-600/35 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredActivity.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <BarChart3
                  className="mx-auto mb-3 h-7 w-7 text-purple-400/75"
                  aria-hidden="true"
                />
                <p className="text-sm font-semibold text-slate-200">
                  {activityFilter === 'all'
                    ? 'No affiliate purchase activity yet'
                    : 'No matching activity in this filter'}
                </p>
                <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-400">
                  Only tracked course purchases appear here—clicks and registrations are never
                  counted as sales.
                </p>
                {activityFilter === 'all' ? (
                  <Link
                    to="/affiliate/links"
                    className="mt-5 inline-flex items-center gap-1.5 rounded-xl border border-purple-400/30 bg-purple-600/15 px-4 py-2 text-xs font-semibold text-purple-200 transition-colors hover:bg-purple-600/25 hover:text-white"
                  >
                    Go to Affiliate Links
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActivityFilter('all')}
                    className="mt-4 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08]"
                  >
                    Show All Activity
                  </button>
                )}
              </div>
            ) : (
              <ul className="divide-y divide-white/[0.06]">
                {filteredActivity.map((item) => {
                  const purchaseMeta = getPurchaseStatusText(item.purchaseStatus);
                  const commissionMeta = getCommissionStatusText(item.commissionStatus);
                  const amountTone =
                    item.commissionStatus === 'paid' || item.commissionStatus === 'approved'
                      ? 'text-emerald-300'
                      : item.commissionStatus === 'pending'
                        ? 'text-amber-200'
                        : item.commissionStatus === 'reversed' ||
                            item.commissionStatus === 'rejected'
                          ? 'text-rose-300 line-through'
                          : 'text-slate-400';

                  return (
                    <li
                      key={item.id}
                      className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-white/[0.025] sm:flex-row sm:items-center sm:justify-between sm:px-6"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white">
                          {item.courseTitle}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                          <span className="tabular-nums">
                            {item.dateLabel}
                            {item.timeLabel ? ` · ${item.timeLabel}` : ''}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                            {item.orderNumber}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{item.learnerName}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-4 sm:justify-end sm:text-right">
                        <div className="text-left sm:text-right">
                          <p className={`text-xs font-semibold ${purchaseMeta.className}`}>
                            {purchaseMeta.label}
                          </p>
                          <p className={`mt-0.5 text-[11px] ${commissionMeta.className}`}>
                            {commissionMeta.label}
                            {item.commissionRate !== null && item.commissionRate > 0
                              ? ` · ${item.commissionRate}%`
                              : ''}
                          </p>
                        </div>

                        <div className="min-w-[88px] text-right">
                          <p className={`font-mono text-sm font-bold tabular-nums sm:text-base ${amountTone}`}>
                            {item.commissionAmountInr !== null
                              ? formatInr(item.commissionAmountInr)
                              : '—'}
                          </p>
                          <p className="text-[10.5px] text-slate-500">Commission</p>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {/* TAB: Detailed Commissions Ledger */}
        {tab === 'commissions' && (
          <div className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0E0B18]/90 shadow-[0_18px_50px_-20px_rgba(0,0,0,0.75)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] bg-white/[0.025] text-xs text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Order</th>
                    <th className="px-5 py-3.5 font-semibold">Course</th>
                    <th className="px-5 py-3.5 font-semibold">Learner</th>
                    <th className="px-5 py-3.5 font-semibold">Rate</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Commission</th>
                    <th className="px-5 py-3.5 font-semibold">Status</th>
                    <th className="px-5 py-3.5 font-semibold">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {commissions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-12 text-center text-xs text-slate-400">
                        <BarChart3
                          className="mx-auto mb-2.5 h-6 w-6 text-purple-400/70"
                          aria-hidden="true"
                        />
                        No verified commissions yet. Generate course links in{' '}
                        <Link
                          to="/affiliate/links"
                          className="font-semibold text-purple-300 underline hover:text-white"
                        >
                          Affiliate Links
                        </Link>{' '}
                        to start tracking sales.
                      </td>
                    </tr>
                  ) : (
                    commissions.map((c) => {
                      const statusStyle =
                        c.status === 'paid'
                          ? 'text-emerald-300'
                          : c.status === 'approved'
                            ? 'text-sky-300'
                            : c.status === 'pending'
                              ? 'text-amber-300'
                              : 'text-rose-300';
                      return (
                        <tr key={c.id} className="transition-colors hover:bg-white/[0.025]">
                          <td className="px-5 py-3.5 font-mono text-xs text-slate-300 tabular-nums">
                            {c.orderNumber}
                          </td>
                          <td className="px-5 py-3.5 font-medium text-white">{c.courseTitle}</td>
                          <td className="px-5 py-3.5 text-slate-300">{c.referredUserName}</td>
                          <td className="px-5 py-3.5 font-mono text-xs text-slate-300 tabular-nums">
                            {c.commissionRate}%
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono font-bold text-white tabular-nums">
                            {formatInr(c.commissionAmountInr)}
                          </td>
                          <td className={`px-5 py-3.5 text-xs font-semibold capitalize ${statusStyle}`}>
                            {c.status}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-400 tabular-nums">
                            {formatDateTime(parseMs(c.approvedAt || c.paidAt || c.createdAt)).dateLabel}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: Payouts */}
        {tab === 'payouts' && (
          <div className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0E0B18]/90 shadow-[0_18px_50px_-20px_rgba(0,0,0,0.75)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] bg-white/[0.025] text-xs text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Reference</th>
                    <th className="px-5 py-3.5 font-semibold">Method</th>
                    <th className="px-5 py-3.5 font-semibold">Commissions</th>
                    <th className="px-5 py-3.5 font-semibold">Date</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {payouts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-12 text-center text-xs text-slate-400">
                        No payouts recorded yet.
                      </td>
                    </tr>
                  ) : (
                    payouts.map((p) => (
                      <tr key={p.id} className="transition-colors hover:bg-white/[0.025]">
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-200">{p.reference}</td>
                        <td className="px-5 py-3.5 text-slate-300">{p.method}</td>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-300 tabular-nums">
                          {p.commissionIds.length}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-400 tabular-nums">
                          {formatDateTime(parseMs(p.paidAt || p.createdAt)).dateLabel}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-bold text-emerald-300 tabular-nums">
                          {formatInr(p.amountInr)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: Payout Settings */}
        {tab === 'settings' && (
          <form
            onSubmit={handleSavePayout}
            className="max-w-xl space-y-4 rounded-3xl border border-white/[0.08] bg-[#0E0B18]/90 p-6 shadow-[0_18px_50px_-20px_rgba(0,0,0,0.75)] sm:p-7"
          >
            <h2 className="font-display text-lg font-bold text-white">Payout Details</h2>
            <p className="text-xs leading-relaxed text-slate-400">
              Private to you and authorized Skill Flix administrators. Used when recording verified
              commission payouts.
            </p>
            <div>
              <label
                htmlFor="affiliate-payout-details"
                className="block text-xs font-semibold text-slate-200"
              >
                UPI ID or Bank Transfer Note
              </label>
              <input
                id="affiliate-payout-details"
                type="text"
                maxLength={240}
                value={payoutDraft}
                onChange={(e) => setPayoutDraft(e.target.value)}
                placeholder="name@upi or Bank Account / IFSC"
                className="mt-1.5 w-full rounded-xl border border-white/[0.12] bg-[#07050D] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-purple-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={savingPayout}
              className="rounded-xl bg-gradient-to-r from-[#6D28D9] to-[#4F46E5] px-6 py-2.5 text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(124,58,237,0.55)] transition-opacity disabled:opacity-60"
            >
              {savingPayout ? 'Saving...' : 'Save Payout Details'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
