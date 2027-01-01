import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Check,
  Clock,
  Copy,
  Eye,
  Link2,
  MousePointerClick,
  Search,
  ShoppingBag,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { CourseArtwork } from '../components/CourseArtwork';
import { useApp } from '../context/AppContext';
import { formatInr, useAffiliateData } from '../hooks/useAffiliateData';
import { buildCourseReferralUrl } from '../lib/affiliateAttribution';
import { copyToClipboard } from '../lib/clipboard';
import type { Course, ReferralClick } from '../types';

type TrackingTab = 'links' | 'clicks' | 'signups';
type LinkFilter = 'all' | 'active' | 'courses';

const MAIN_LINK_ID = '__main_personal_link__';

interface TrackedLinkRow {
  id: string;
  isMainLink: boolean;
  courseName: string;
  categoryLabel: string;
  course?: Course;
  affiliateUrl: string;
  totalClicks: number;
  uniqueVisitors: number;
  signups: number;
  conversions: number;
  pendingOrders: number;
  conversionRate: string;
  pendingCommission: number;
  approvedCommission: number;
  paidCommission: number;
  totalEarnings: number;
}

function resolveClickCourseId(click: ReferralClick, courses: Course[]): string {
  if (click.courseId) return click.courseId;
  if (click.landingPath) {
    const match = click.landingPath.match(/^\/courses?\/([^/?#]+)/i);
    if (match?.[1]) {
      const target = decodeURIComponent(match[1]);
      const found = courses.find((c) => c.slug === target || c.id === match[1]);
      if (found) return found.id;
    }
  }
  return '';
}

export const AffiliateTrackingPage: React.FC = () => {
  const { currentUser, courses, publishedCourses, settings, notify } = useApp();
  const {
    loadingAff,
    affiliate,
    clicks,
    referrals,
    affiliateOrders,
    commissions,
    metrics,
    courseWiseRows,
    referralLink,
  } = useAffiliateData();

  const [tab, setTab] = useState<TrackingTab>('links');
  const [linkFilter, setLinkFilter] = useState<LinkFilter>('all');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string>('');
  const [selectedLinkId, setSelectedLinkId] = useState<string>('');

  const trackedData = useMemo(() => {
    if (!affiliate) {
      return {
        rows: [] as TrackedLinkRow[],
        courseClicksTotal: 0,
        mainLinkRow: null as TrackedLinkRow | null,
      };
    }

    // 1. Main Personal Link stats (all tracking items not tied to a specific course)
    let mainTotalClicks = 0;
    let mainUniqueVisitors = 0;
    let courseClicksTotal = 0;

    for (const clk of clicks) {
      const resolvedCourseId = resolveClickCourseId(clk, courses);
      if (resolvedCourseId) {
        courseClicksTotal += 1;
      } else {
        mainTotalClicks += 1;
        if (clk.isUnique) mainUniqueVisitors += 1;
      }
    }

    let mainSignups = 0;
    for (const refDoc of referrals) {
      if (!refDoc.courseId) mainSignups += 1;
    }

    const mainPaidOrderIds = new Set<string>();
    const mainPendingOrderIds = new Set<string>();
    for (const ord of affiliateOrders) {
      if (ord.courseId) continue;
      const key = ord.orderId || ord.id;
      if (ord.paymentStatus === 'paid') mainPaidOrderIds.add(key);
      if (ord.paymentStatus === 'pending') mainPendingOrderIds.add(key);
    }

    let mainPendingCom = 0;
    let mainApprovedCom = 0;
    let mainPaidCom = 0;
    const seenMainComOrders = new Set<string>();
    for (const com of commissions) {
      if (com.courseId) continue;
      const key = com.orderId || com.id;
      if (seenMainComOrders.has(key)) continue;
      seenMainComOrders.add(key);
      const amt = Number(com.commissionAmountInr) || 0;
      if (com.status === 'pending') mainPendingCom += amt;
      else if (com.status === 'approved') mainApprovedCom += amt;
      else if (com.status === 'paid') mainPaidCom += amt;
    }

    const mainConvRate =
      mainUniqueVisitors > 0
        ? ((mainPaidOrderIds.size / mainUniqueVisitors) * 100).toFixed(1)
        : '0.0';

    const mainLinkRow: TrackedLinkRow = {
      id: MAIN_LINK_ID,
      isMainLink: true,
      courseName: 'Main Personal Referral Link',
      categoryLabel: 'Storefront / All Courses',
      affiliateUrl: referralLink,
      totalClicks: mainTotalClicks,
      uniqueVisitors: mainUniqueVisitors,
      signups: mainSignups,
      conversions: mainPaidOrderIds.size,
      pendingOrders: mainPendingOrderIds.size,
      conversionRate: mainConvRate,
      pendingCommission: mainPendingCom,
      approvedCommission: mainApprovedCom,
      paidCommission: mainPaidCom,
      totalEarnings: mainApprovedCom + mainPaidCom,
    };

    // 2. Course-specific rows merged across tracked courses + all active published courses
    const rowByCourseId = new Map<string, TrackedLinkRow>();

    for (const cw of courseWiseRows) {
      const courseUrl =
        cw.course?.published && cw.course?.slug
          ? buildCourseReferralUrl(affiliate.referralCode, cw.course.slug, settings.siteUrl)
          : '';
      rowByCourseId.set(cw.courseId, {
        id: cw.courseId,
        isMainLink: false,
        courseName: cw.courseTitle,
        categoryLabel: cw.categoryName,
        course: cw.course,
        affiliateUrl: courseUrl,
        totalClicks: cw.totalClicks,
        uniqueVisitors: cw.uniqueVisitors,
        signups: cw.signups,
        conversions: cw.paidOrders,
        pendingOrders: cw.pendingOrders,
        conversionRate: cw.conversionRate,
        pendingCommission: cw.pendingCommission,
        approvedCommission: cw.approvedCommission,
        paidCommission: cw.paidCommission,
        totalEarnings: cw.approvedCommission + cw.paidCommission,
      });
    }

    for (const course of publishedCourses) {
      if (!course.published || !course.slug.trim() || rowByCourseId.has(course.id)) continue;
      rowByCourseId.set(course.id, {
        id: course.id,
        isMainLink: false,
        courseName: course.title,
        categoryLabel: course.categoryName,
        course,
        affiliateUrl: buildCourseReferralUrl(
          affiliate.referralCode,
          course.slug,
          settings.siteUrl
        ),
        totalClicks: 0,
        uniqueVisitors: 0,
        signups: 0,
        conversions: 0,
        pendingOrders: 0,
        conversionRate: '0.0',
        pendingCommission: 0,
        approvedCommission: 0,
        paidCommission: 0,
        totalEarnings: 0,
      });
    }

    const sortedCourseRows = Array.from(rowByCourseId.values()).sort(
      (a, b) =>
        b.conversions - a.conversions ||
        b.totalClicks - a.totalClicks ||
        b.signups - a.signups ||
        b.totalEarnings - a.totalEarnings ||
        a.courseName.localeCompare(b.courseName)
    );

    return {
      rows: [mainLinkRow, ...sortedCourseRows],
      courseClicksTotal,
      mainLinkRow,
    };
  }, [
    affiliate,
    clicks,
    courses,
    referrals,
    affiliateOrders,
    commissions,
    courseWiseRows,
    publishedCourses,
    referralLink,
    settings.siteUrl,
  ]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trackedData.rows.filter((row) => {
      if (linkFilter === 'courses' && row.isMainLink) return false;
      if (
        linkFilter === 'active' &&
        row.totalClicks === 0 &&
        row.signups === 0 &&
        row.conversions === 0 &&
        row.pendingCommission === 0 &&
        row.totalEarnings === 0
      ) {
        return false;
      }
      if (!q) return true;
      return (
        row.courseName.toLowerCase().includes(q) ||
        row.categoryLabel.toLowerCase().includes(q) ||
        row.affiliateUrl.toLowerCase().includes(q)
      );
    });
  }, [trackedData.rows, linkFilter, search]);

  const selectedLink = useMemo(
    () => trackedData.rows.find((r) => r.id === selectedLinkId) || null,
    [trackedData.rows, selectedLinkId]
  );

  const selectedLinkClicks = useMemo(() => {
    if (!selectedLink) return [];
    return clicks.filter((clk) => {
      const resolvedId = resolveClickCourseId(clk, courses);
      if (selectedLink.isMainLink) return !resolvedId;
      return resolvedId === selectedLink.id;
    });
  }, [selectedLink, clicks, courses]);

  const selectedLinkSignups = useMemo(() => {
    if (!selectedLink) return [];
    return referrals.filter((refDoc) => {
      if (selectedLink.isMainLink) return !refDoc.courseId;
      return refDoc.courseId === selectedLink.id;
    });
  }, [selectedLink, referrals]);

  if (!currentUser) return null;

  if (loadingAff) {
    return (
      <div className="min-h-screen bg-[#06050B] px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-6xl space-y-4">
          <div className="h-20 animate-pulse rounded-2xl border border-white/[0.06] bg-white/[0.03]" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-24 animate-pulse rounded-2xl border border-white/[0.06] bg-white/[0.03]"
              />
            ))}
          </div>
          <div className="h-72 animate-pulse rounded-2xl border border-white/[0.06] bg-white/[0.03]" />
        </div>
      </div>
    );
  }

  if (!affiliate) {
    return (
      <div className="relative min-h-[75vh] overflow-hidden bg-[#06050B] px-5 py-16 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-0 h-80 w-[40rem] -translate-x-1/2 rounded-full bg-purple-700/20 blur-[120px]"
        />
        <div className="relative z-10 mx-auto max-w-xl rounded-3xl border border-purple-400/20 bg-white/[0.04] p-8 text-center shadow-[0_24px_60px_rgba(0,0,0,0.5)] backdrop-blur-xl sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7C3AED] to-[#2563EB] text-white shadow-violet-glow">
            <Wallet className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold text-white">
            Join the Skill Flix Affiliate Program
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            Activate your partner account to unlock real-time click, visitor, signup, and commission tracking.
          </p>
          <Link
            to="/affiliate#join-affiliate"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-brand-gradient px-7 py-3.5 text-sm font-bold text-white shadow-violet-glow transition-transform hover:-translate-y-0.5"
          >
            Join Affiliate Program
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  const handleCopyUrl = async (url: string, label: string, rowId: string) => {
    if (!url) return;
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopiedId(rowId);
      notify('Link copied', `${label} referral URL copied.`, 'success');
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === rowId ? '' : prev));
      }, 2000);
    } else {
      notify('Copy failed', 'Please copy the referral URL manually.', 'error');
    }
  };

  const kpiCards = [
    {
      label: 'Total Clicks',
      value: metrics.totalClicks.toLocaleString('en-IN'),
      sub: `${trackedData.courseClicksTotal.toLocaleString('en-IN')} course-wise`,
      icon: MousePointerClick,
      accent: 'text-cyan-300',
      border: 'border-cyan-500/20',
    },
    {
      label: 'Unique Visitors',
      value: metrics.uniqueVisitors.toLocaleString('en-IN'),
      sub: 'Distinct referral visitors',
      icon: Eye,
      accent: 'text-blue-300',
      border: 'border-blue-500/20',
    },
    {
      label: 'Registrations',
      value: metrics.totalSignups.toLocaleString('en-IN'),
      sub: 'Attributed signups',
      icon: Users,
      accent: 'text-purple-300',
      border: 'border-purple-500/20',
    },
    {
      label: 'Conversions',
      value: metrics.totalSuccessfulSales.toLocaleString('en-IN'),
      sub: `${metrics.conversionRate}% conversion rate`,
      icon: ShoppingBag,
      accent: 'text-emerald-300',
      border: 'border-emerald-500/20',
    },
    {
      label: 'Pending Commission',
      value: formatInr(metrics.pendingCommission),
      sub: `${metrics.pendingOrdersCount} pending order(s)`,
      icon: Clock,
      accent: 'text-amber-300',
      border: 'border-amber-500/20',
    },
    {
      label: 'Approved Commission',
      value: formatInr(metrics.approvedCommission),
      sub: `Paid: ${formatInr(metrics.paidCommission)}`,
      icon: BadgeCheck,
      accent: 'text-indigo-300',
      border: 'border-indigo-500/20',
    },
  ];

  const activeLinksCount = trackedData.rows.filter(
    (r) =>
      r.totalClicks > 0 ||
      r.signups > 0 ||
      r.conversions > 0 ||
      r.pendingCommission > 0 ||
      r.totalEarnings > 0
  ).length;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#06050B] pb-16 text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-16 h-80 w-80 rounded-full bg-[#6D28D9]/18 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-28 h-80 w-80 rounded-full bg-[#06B6D4]/10 blur-[120px]"
      />

      <div className="relative z-10 mx-auto max-w-6xl space-y-5 px-4 pt-5 sm:px-6 sm:pt-7">
        {/* Top Navigation & Header */}
        <header className="flex flex-col justify-between gap-3 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
              <Link
                to="/affiliate/links"
                className="inline-flex items-center gap-1.5 text-purple-300 transition-colors hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Affiliate Links
              </Link>
              <span className="text-slate-600" aria-hidden="true">
                /
              </span>
              <Link
                to="/affiliate/dashboard"
                className="text-slate-400 transition-colors hover:text-white"
              >
                Analytics Dashboard
              </Link>
            </div>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Affiliate Tracking Dashboard
            </h1>
            <p className="mt-0.5 text-xs text-slate-400 sm:text-sm">
              Live click, visitor, registration, conversion, and commission performance across all affiliate links.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <Link
              to="/affiliate/links"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-purple-300/30 bg-gradient-to-r from-[#6D28D9] to-[#4F46E5] px-4 py-2 text-xs font-semibold text-white shadow-[0_8px_22px_-6px_rgba(124,58,237,0.5)] transition-all hover:-translate-y-0.5"
            >
              <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Manage &amp; Generate Links
            </Link>
          </div>
        </header>

        {/* Overview KPI Strip */}
        <section
          aria-label="Affiliate tracking summary metrics"
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
        >
          {kpiCards.map((card) => (
            <div
              key={card.label}
              className={`rounded-2xl border bg-[#0E0B18]/95 p-3.5 transition-colors hover:bg-[#130F21] ${card.border}`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-[11px] font-semibold text-slate-400">{card.label}</p>
                <card.icon className={`h-3.5 w-3.5 shrink-0 ${card.accent}`} aria-hidden="true" />
              </div>
              <p className="mt-1.5 font-mono text-xl font-bold tracking-tight text-white tabular-nums">
                {card.value}
              </p>
              <p className="mt-1 truncate text-[11px] text-slate-400 tabular-nums">{card.sub}</p>
            </div>
          ))}
        </section>

        {/* Individual Link Performance Inspector (opens when a user selects a link row) */}
        {selectedLink && (
          <section
            aria-label={`Performance details for ${selectedLink.courseName}`}
            className="rounded-2xl border border-cyan-400/30 bg-[#0D1322]/95 p-4 sm:p-5"
          >
            <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] pb-3.5 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                  Individual Link Performance
                </p>
                <h2 className="mt-0.5 truncate font-display text-lg font-bold text-white">
                  {selectedLink.courseName}
                </h2>
                {selectedLink.affiliateUrl && (
                  <p className="mt-1 truncate font-mono text-xs text-slate-400">
                    {selectedLink.affiliateUrl}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {selectedLink.affiliateUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyUrl(
                        selectedLink.affiliateUrl,
                        selectedLink.courseName,
                        `inspector-${selectedLink.id}`
                      )
                    }
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.12] bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/[0.12]"
                  >
                    {copiedId === `inspector-${selectedLink.id}` ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                        Copy Link
                      </>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedLinkId('')}
                  aria-label="Close link performance details"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.04] text-slate-300 hover:bg-white/[0.1] hover:text-white"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Individual link metrics */}
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: 'Total Clicks', val: String(selectedLink.totalClicks) },
                { label: 'Unique Visitors', val: String(selectedLink.uniqueVisitors) },
                { label: 'Signups', val: String(selectedLink.signups) },
                { label: 'Conversions', val: String(selectedLink.conversions) },
                { label: 'Conversion Rate', val: `${selectedLink.conversionRate}%` },
                {
                  label: 'Approved + Paid',
                  val: formatInr(selectedLink.totalEarnings),
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-white/[0.07] bg-black/30 px-3 py-2.5"
                >
                  <p className="text-[11px] text-slate-400">{stat.label}</p>
                  <p className="mt-1 font-mono text-base font-bold text-white tabular-nums">
                    {stat.val}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-300 tabular-nums">
              <span>
                Pending Commission:{' '}
                <strong className="font-mono text-amber-300">
                  {formatInr(selectedLink.pendingCommission)}
                </strong>
              </span>
              <span>
                Approved:{' '}
                <strong className="font-mono text-indigo-300">
                  {formatInr(selectedLink.approvedCommission)}
                </strong>
              </span>
              <span>
                Paid Out:{' '}
                <strong className="font-mono text-emerald-300">
                  {formatInr(selectedLink.paidCommission)}
                </strong>
              </span>
            </div>

            {/* Recent link-specific clicks & signups */}
            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-white/[0.07] bg-[#08070F]/80 p-3.5">
                <p className="text-xs font-semibold text-white">
                  Recent Clicks ({selectedLinkClicks.length})
                </p>
                {selectedLinkClicks.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-400">No clicks recorded for this link yet.</p>
                ) : (
                  <ul className="mt-2 divide-y divide-white/[0.05]">
                    {selectedLinkClicks.slice(0, 5).map((clk) => (
                      <li
                        key={clk.id}
                        className="flex items-center justify-between gap-2 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span
                            className={`mr-2 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              clk.isUnique
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-white/[0.07] text-slate-300'
                            }`}
                          >
                            {clk.isUnique ? 'Unique' : 'Repeat'}
                          </span>
                          <span className="truncate font-mono text-slate-300">
                            {clk.landingPath}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                          {new Date(clk.createdAt).toLocaleDateString('en-IN')}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-white/[0.07] bg-[#08070F]/80 p-3.5">
                <p className="text-xs font-semibold text-white">
                  Attributed Signups ({selectedLinkSignups.length})
                </p>
                {selectedLinkSignups.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-400">
                    No registrations attributed to this link yet.
                  </p>
                ) : (
                  <ul className="mt-2 divide-y divide-white/[0.05]">
                    {selectedLinkSignups.slice(0, 5).map((r) => (
                      <li
                        key={r.id}
                        className="flex items-center justify-between gap-2 py-2 text-xs"
                      >
                        <span className="truncate font-medium text-white">
                          {r.referredUserName}
                        </span>
                        <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                          {new Date(r.createdAt).toLocaleDateString('en-IN')}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Section Tabs */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div
            role="tablist"
            aria-label="Affiliate tracking sections"
            className="flex items-center gap-1.5 overflow-x-auto rounded-xl border border-white/[0.08] bg-[#0E0B18] p-1"
          >
            {[
              {
                id: 'links' as TrackingTab,
                label: `Link Performance (${trackedData.rows.length})`,
                icon: BarChart3,
              },
              {
                id: 'clicks' as TrackingTab,
                label: `Clicks Log (${clicks.length})`,
                icon: MousePointerClick,
              },
              {
                id: 'signups' as TrackingTab,
                label: `Registrations (${referrals.length})`,
                icon: UserCheck,
              },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  tab === item.id
                    ? 'bg-gradient-to-r from-[#6D28D9] to-[#4F46E5] text-white'
                    : 'text-slate-400 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <item.icon className="h-3.5 w-3.5" aria-hidden="true" />
                {item.label}
              </button>
            ))}
          </div>

          {tab === 'links' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1 sm:w-56">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter courses or links..."
                  aria-label="Filter tracking links"
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0E0B18] py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-purple-400/60 focus:outline-none"
                />
              </div>

              <div className="flex items-center rounded-xl border border-white/[0.08] bg-[#0E0B18] p-1">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'active', label: `Active (${activeLinksCount})` },
                    { id: 'courses', label: 'Courses' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setLinkFilter(f.id)}
                    className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      linkFilter === f.id
                        ? 'bg-purple-600/35 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* TAB 1: Link Performance Table */}
        {tab === 'links' && (
          <section
            aria-label="Affiliate link performance table"
            className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E0B18]/95"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] bg-white/[0.025] text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Course Name</th>
                    <th className="px-4 py-3 font-semibold">Affiliate Link</th>
                    <th className="px-4 py-3 text-right font-semibold">Total Clicks</th>
                    <th className="px-4 py-3 text-right font-semibold">Unique Visitors</th>
                    <th className="px-4 py-3 text-right font-semibold">Signups</th>
                    <th className="px-4 py-3 text-right font-semibold">Conversions</th>
                    <th className="px-4 py-3 text-right font-semibold">Earnings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-12 text-center text-xs text-slate-400">
                        <TrendingUp
                          className="mx-auto mb-2.5 h-6 w-6 text-purple-400/75"
                          aria-hidden="true"
                        />
                        <p className="font-semibold text-slate-200">No matching link records</p>
                        <p className="mt-1">
                          {linkFilter === 'active'
                            ? 'Switch to All to inspect every course link or share a link to start recording clicks.'
                            : 'Try clearing your search filter.'}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row) => {
                      const isSelected = row.id === selectedLinkId;
                      return (
                        <tr
                          key={row.id}
                          onClick={() =>
                            setSelectedLinkId((prev) => (prev === row.id ? '' : row.id))
                          }
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-cyan-500/[0.08]' : 'hover:bg-white/[0.03]'
                          }`}
                        >
                          <td className="px-4 py-3">
                            <div className="flex min-w-[200px] items-center gap-3">
                              {row.isMainLink ? (
                                <div className="flex h-9 w-12 shrink-0 items-center justify-center rounded-lg border border-purple-400/30 bg-purple-500/15 text-purple-200">
                                  <Link2 className="h-4 w-4" aria-hidden="true" />
                                </div>
                              ) : row.course ? (
                                <CourseArtwork
                                  course={row.course}
                                  className="h-9 w-12 shrink-0 rounded-lg"
                                />
                              ) : (
                                <div className="flex h-9 w-12 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300">
                                  <Link2 className="h-4 w-4" aria-hidden="true" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="truncate font-display text-xs font-bold text-white sm:text-sm">
                                  {row.courseName}
                                </p>
                                <p className="truncate text-[11px] text-slate-400">
                                  {row.categoryLabel}
                                  {row.totalClicks > 0 && ' · Click row to inspect'}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td
                            className="px-4 py-3"
                            onClick={(e) => {
                              e.stopPropagation();
                            }}
                          >
                            {row.affiliateUrl ? (
                              <div className="flex items-center gap-2">
                                <code className="max-w-[175px] truncate font-mono text-[11px] text-purple-200">
                                  {row.affiliateUrl}
                                </code>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopyUrl(row.affiliateUrl, row.courseName, row.id)
                                  }
                                  aria-label={`Copy link for ${row.courseName}`}
                                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-white/[0.12]"
                                >
                                  {copiedId === row.id ? (
                                    <>
                                      <Check className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                                      Copied
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3 w-3" aria-hidden="true" />
                                      Copy
                                    </>
                                  )}
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-500">Inactive course</span>
                            )}
                          </td>

                          <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-white tabular-nums">
                            {row.totalClicks.toLocaleString('en-IN')}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-slate-200 tabular-nums">
                            {row.uniqueVisitors.toLocaleString('en-IN')}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-slate-200 tabular-nums">
                            {row.signups.toLocaleString('en-IN')}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                            <span className="font-bold text-emerald-300">
                              {row.conversions.toLocaleString('en-IN')}
                            </span>
                            <span className="ml-1.5 text-[11px] text-cyan-300">
                              ({row.conversionRate}%)
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                            <p className="font-bold text-white">{formatInr(row.totalEarnings)}</p>
                            {row.pendingCommission > 0 && (
                              <p className="text-[10px] text-amber-300">
                                +{formatInr(row.pendingCommission)} pend
                              </p>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 2: Clicks Log */}
        {tab === 'clicks' && (
          <section
            aria-label="Referral click activity log"
            className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E0B18]/95"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] bg-white/[0.025] text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Click ID</th>
                    <th className="px-4 py-3 font-semibold">Visitor</th>
                    <th className="px-4 py-3 font-semibold">Course / Landing Page</th>
                    <th className="px-4 py-3 text-right font-semibold">Date &amp; Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {clicks.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-12 text-center text-xs text-slate-400">
                        No clicks recorded yet. Share your affiliate link to see live visitor clicks here.
                      </td>
                    </tr>
                  ) : (
                    clicks.map((clk) => (
                      <tr key={clk.id} className="hover:bg-white/[0.025]">
                        <td className="px-4 py-3 font-mono text-xs text-slate-300">{clk.id}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                              clk.isUnique
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-white/[0.07] text-slate-300'
                            }`}
                          >
                            {clk.isUnique ? 'First-time' : 'Repeat'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-xs font-semibold text-white">
                            {clk.courseTitle || 'Main Personal Link'}
                          </p>
                          <p className="font-mono text-[11px] text-slate-400">{clk.landingPath}</p>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                          {new Date(clk.createdAt).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 3: Registrations (Signups) Log */}
        {tab === 'signups' && (
          <section
            aria-label="Attributed registrations log"
            className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E0B18]/95"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] bg-white/[0.025] text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Learner</th>
                    <th className="px-4 py-3 font-semibold">Attributed Link</th>
                    <th className="px-4 py-3 font-semibold">Click ID</th>
                    <th className="px-4 py-3 text-right font-semibold">Registered</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {referrals.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-12 text-center text-xs text-slate-400">
                        No referred registrations yet.
                      </td>
                    </tr>
                  ) : (
                    referrals.map((r) => (
                      <tr key={r.id} className="hover:bg-white/[0.025]">
                        <td className="px-4 py-3 font-semibold text-white">
                          {r.referredUserName}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-300">
                          {r.courseTitle || 'Main Personal Link'}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-400">
                          {r.clickId || '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                          {new Date(r.createdAt).toLocaleDateString('en-IN')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
