import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  History,
  RefreshCw,
  Search,
  Settings,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CourseArtwork } from '../../components/CourseArtwork';
import { buildReferralUrl } from '../../lib/affiliateAttribution';
import {
  adminLoadAffiliateSystemData,
  adminRecordPayout,
  adminUpdateAffiliateCommissionRate,
  adminUpdateAffiliateStatus,
  adminUpdateCommissionStatus,
} from '../../lib/affiliateService';
import type {
  Affiliate,
  AffiliateOrder,
  AffiliateStatus,
  Commission,
  CommissionStatus,
  Course,
  Payout,
  PayoutMethod,
  Referral,
  ReferralClick,
} from '../../types';

type SubTab = 'partners' | 'courses' | 'commissions' | 'history' | 'payouts' | 'settings';

function formatInr(val: number): string {
  return `₹${Math.round(val).toLocaleString('en-IN')}`;
}

function downloadCsv(filename: string, rows: Record<string, string | number>[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(','),
    ...rows.map((row) =>
      headers.map((h) => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(',')
    ),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const AdminAffiliateManager: React.FC = () => {
  const { courses, settings, updateSettings, notify, isFirebaseLive } = useApp();

  const [subTab, setSubTab] = useState<SubTab>('partners');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [affiliates, setAffiliates] = useState<Affiliate[]>([]);
  const [clicks, setClicks] = useState<ReferralClick[]>([]);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [affiliateOrders, setAffiliateOrders] = useState<AffiliateOrder[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);

  // Filters
  const [partnerSearch, setPartnerSearch] = useState('');
  const [partnerStatusFilter, setPartnerStatusFilter] = useState<'all' | AffiliateStatus>('all');
  const [courseReportSearch, setCourseReportSearch] = useState('');
  const [commissionStatusFilter, setCommissionStatusFilter] = useState<'all' | CommissionStatus>('all');

  // Rate editor state
  const [rateModalAff, setRateModalAff] = useState<Affiliate | null>(null);
  const [rateValue, setRateValue] = useState('50');
  const [rateCustom, setRateCustom] = useState(false);

  // Payout drawer state
  const [payoutAff, setPayoutAff] = useState<Affiliate | null>(null);
  const [payoutMethod, setPayoutMethod] = useState<PayoutMethod>('UPI');
  const [payoutRef, setPayoutRef] = useState('');
  const [payoutNote, setPayoutNote] = useState('');
  const [recordingPayout, setRecordingPayout] = useState(false);

  // Affiliate history modal
  const [historyAff, setHistoryAff] = useState<Affiliate | null>(null);

  // Global affiliate settings draft
  const [globalRate, setGlobalRate] = useState(String(settings.defaultCommissionRate ?? 50));
  const [windowDays, setWindowDays] = useState(String(settings.attributionWindowDays ?? 30));
  const [siteUrl, setSiteUrl] = useState(settings.siteUrl || '');
  const [programEnabled, setProgramEnabled] = useState(settings.affiliateProgramEnabled !== false);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setGlobalRate(String(settings.defaultCommissionRate ?? 50));
    setWindowDays(String(settings.attributionWindowDays ?? 30));
    setSiteUrl(settings.siteUrl || '');
    setProgramEnabled(settings.affiliateProgramEnabled !== false);
  }, [settings]);

  const loadData = useCallback(async (isRefresh = false) => {
    if (!isFirebaseLive) {
      setLoading(false);
      return;
    }
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await adminLoadAffiliateSystemData();
      setAffiliates(data.affiliates);
      setClicks(data.clicks);
      setReferrals(data.referrals);
      setAffiliateOrders(data.affiliateOrders);
      setCommissions(data.commissions);
      setPayouts(data.payouts);
    } catch (err) {
      notify(
        'Failed to load affiliate data',
        err instanceof Error ? err.message : 'Check Firestore permissions.',
        'error'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isFirebaseLive, notify]);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  // Compute live per-affiliate stats strictly from Firestore records
  const partnerRows = useMemo(() => {
    return affiliates.map((aff) => {
      const affClicks = clicks.filter((c) => c.affiliateId === aff.id);
      const uniqueClicks = affClicks.filter((c) => c.isUnique).length;
      const affRefs = referrals.filter((r) => r.affiliateId === aff.id);
      const affOrders = affiliateOrders.filter((o) => o.affiliateId === aff.id);
      const paidOrders = affOrders.filter((o) => o.paymentStatus === 'paid').length;
      const affComs = commissions.filter((c) => c.affiliateId === aff.id);

      const pendingCommission = affComs
        .filter((c) => c.status === 'pending')
        .reduce((s, c) => s + c.commissionAmountInr, 0);
      const approvedCommission = affComs
        .filter((c) => c.status === 'approved')
        .reduce((s, c) => s + c.commissionAmountInr, 0);
      const paidCommission = affComs
        .filter((c) => c.status === 'paid')
        .reduce((s, c) => s + c.commissionAmountInr, 0);
      const totalCommission = pendingCommission + approvedCommission + paidCommission;
      const conversionRate =
        uniqueClicks > 0 ? ((paidOrders / uniqueClicks) * 100).toFixed(1) : '0.0';
      const effectiveRate = aff.customRateEnabled
        ? aff.commissionRate
        : settings.defaultCommissionRate ?? aff.commissionRate ?? 50;

      return {
        affiliate: aff,
        referralUrl: buildReferralUrl(aff.referralCode, settings.siteUrl) || aff.referralUrl,
        totalClicks: affClicks.length,
        uniqueClicks,
        signups: affRefs.length,
        paidOrders,
        totalCommission,
        pendingCommission,
        approvedCommission,
        paidCommission,
        conversionRate,
        effectiveRate,
        approvedCommissionsList: affComs.filter((c) => c.status === 'approved'),
      };
    });
  }, [affiliates, clicks, referrals, affiliateOrders, commissions, settings.defaultCommissionRate, settings.siteUrl]);

  const filteredPartners = useMemo(() => {
    const q = partnerSearch.trim().toLowerCase();
    return partnerRows.filter((row) => {
      const matchStatus = partnerStatusFilter === 'all' || row.affiliate.status === partnerStatusFilter;
      const matchQ =
        !q ||
        row.affiliate.userName.toLowerCase().includes(q) ||
        row.affiliate.userEmail.toLowerCase().includes(q) ||
        row.affiliate.referralCode.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [partnerRows, partnerSearch, partnerStatusFilter]);

  const filteredCommissions = useMemo(() => {
    return commissions
      .filter((c) => commissionStatusFilter === 'all' || c.status === commissionStatusFilter)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [commissions, commissionStatusFilter]);

  const courseReportRows = useMemo(() => {
    const courseById = new Map(courses.map((c) => [c.id, c]));
    const courseBySlug = new Map(courses.map((c) => [c.slug.toLowerCase(), c]));
    const affiliateById = new Map(affiliates.map((a) => [a.id, a]));

    type CourseBucket = {
      courseId: string;
      courseTitle: string;
      courseSlug: string;
      categoryName: string;
      priceInr: number;
      status: 'published' | 'draft' | 'archived';
      thumbnailUrl: string;
      artworkVariant: Course['artworkVariant'];
      affiliatesMap: Map<string, { id: string; code: string; name: string }>;
      totalClicks: number;
      uniqueClicks: number;
      signups: number;
      pendingOrders: number;
      paidOrders: number;
      pendingCommission: number;
      approvedCommission: number;
      paidCommission: number;
    };

    const buckets = new Map<string, CourseBucket>();

    const getOrCreate = (
      courseId: string,
      fallback?: { title?: string; slug?: string }
    ): CourseBucket => {
      const existing = buckets.get(courseId);
      if (existing) return existing;
      const matched = courseById.get(courseId);
      const bucket: CourseBucket = {
        courseId,
        courseTitle: matched?.title || fallback?.title || courseId,
        courseSlug: matched?.slug || fallback?.slug || '',
        categoryName: matched?.categoryName || 'Uncategorized',
        priceInr: matched?.priceInr ?? 0,
        status: matched ? (matched.published ? 'published' : 'draft') : 'archived',
        thumbnailUrl: matched?.thumbnailUrl || '',
        artworkVariant: matched?.artworkVariant || 'editing',
        affiliatesMap: new Map(),
        totalClicks: 0,
        uniqueClicks: 0,
        signups: 0,
        pendingOrders: 0,
        paidOrders: 0,
        pendingCommission: 0,
        approvedCommission: 0,
        paidCommission: 0,
      };
      buckets.set(courseId, bucket);
      return bucket;
    };

    const addAffiliate = (bucket: CourseBucket, affiliateId: string, referralCode?: string) => {
      if (!affiliateId) return;
      if (bucket.affiliatesMap.has(affiliateId)) return;
      const aff = affiliateById.get(affiliateId);
      bucket.affiliatesMap.set(affiliateId, {
        id: affiliateId,
        code: aff?.referralCode || referralCode || affiliateId.slice(0, 6).toUpperCase(),
        name: aff?.userName || 'Affiliate',
      });
    };

    const extractCourseSlug = (path?: string): string | null => {
      if (!path) return null;
      const match = path.match(/^\/courses?\/([^/?#]+)/i);
      return match ? decodeURIComponent(match[1]).toLowerCase() : null;
    };

    // Seed with all existing courses so admins see catalog coverage too
    for (const c of courses) {
      getOrCreate(c.id, { title: c.title, slug: c.slug });
    }

    for (const clk of clicks) {
      let resolvedId = clk.courseId || '';
      let fallbackSlug = clk.courseSlug || '';
      if (!resolvedId) {
        const slugFromPath = extractCourseSlug(clk.landingPath);
        if (slugFromPath) {
          fallbackSlug = slugFromPath;
          const bySlug = courseBySlug.get(slugFromPath);
          if (bySlug) resolvedId = bySlug.id;
        }
      }
      if (!resolvedId) continue;
      const bucket = getOrCreate(resolvedId, { title: clk.courseTitle, slug: fallbackSlug });
      bucket.totalClicks += 1;
      if (clk.isUniqueForCourse ?? clk.isUnique) bucket.uniqueClicks += 1;
      addAffiliate(bucket, clk.affiliateId, clk.referralCode);
    }

    for (const ref of referrals) {
      if (!ref.courseId) continue;
      const bucket = getOrCreate(ref.courseId, { title: ref.courseTitle, slug: ref.courseSlug });
      bucket.signups += 1;
      addAffiliate(bucket, ref.affiliateId, ref.referralCode);
    }

    for (const ord of affiliateOrders) {
      if (!ord.courseId) continue;
      const bucket = getOrCreate(ord.courseId, { title: ord.courseTitle });
      if (ord.paymentStatus === 'paid') bucket.paidOrders += 1;
      else if (ord.paymentStatus === 'pending') bucket.pendingOrders += 1;
      addAffiliate(bucket, ord.affiliateId, ord.referralCode);
    }

    for (const com of commissions) {
      if (!com.courseId) continue;
      const bucket = getOrCreate(com.courseId, { title: com.courseTitle });
      if (com.status === 'pending') bucket.pendingCommission += com.commissionAmountInr;
      else if (com.status === 'approved') bucket.approvedCommission += com.commissionAmountInr;
      else if (com.status === 'paid') bucket.paidCommission += com.commissionAmountInr;
      addAffiliate(bucket, com.affiliateId, com.referralCode);
    }

    return Array.from(buckets.values())
      .map((b) => {
        const promotingAffiliates = Array.from(b.affiliatesMap.values());
        const conversionRate =
          b.uniqueClicks > 0 ? ((b.paidOrders / b.uniqueClicks) * 100).toFixed(1) : '0.0';
        const totalCommission = b.pendingCommission + b.approvedCommission + b.paidCommission;
        return {
          ...b,
          promotingAffiliates,
          conversionRate,
          totalCommission,
        };
      })
      .sort(
        (a, b) =>
          b.paidOrders - a.paidOrders ||
          b.totalClicks - a.totalClicks ||
          b.pendingOrders - a.pendingOrders ||
          a.courseTitle.localeCompare(b.courseTitle)
      );
  }, [courses, affiliates, clicks, referrals, affiliateOrders, commissions]);

  const filteredCourseReportRows = useMemo(() => {
    const q = courseReportSearch.trim().toLowerCase();
    if (!q) return courseReportRows;
    return courseReportRows.filter(
      (r) =>
        r.courseTitle.toLowerCase().includes(q) ||
        r.categoryName.toLowerCase().includes(q) ||
        r.courseSlug.toLowerCase().includes(q) ||
        r.promotingAffiliates.some(
          (a) => a.code.toLowerCase().includes(q) || a.name.toLowerCase().includes(q)
        )
    );
  }, [courseReportRows, courseReportSearch]);

  const summary = useMemo(() => {
    const activeCount = affiliates.filter((a) => a.status === 'active').length;
    const pendingCount = affiliates.filter((a) => a.status === 'pending').length;
    const totalPendingInr = commissions
      .filter((c) => c.status === 'pending')
      .reduce((s, c) => s + c.commissionAmountInr, 0);
    const totalApprovedInr = commissions
      .filter((c) => c.status === 'approved')
      .reduce((s, c) => s + c.commissionAmountInr, 0);
    const totalPaidInr = commissions
      .filter((c) => c.status === 'paid')
      .reduce((s, c) => s + c.commissionAmountInr, 0);
    return { activeCount, pendingCount, totalPendingInr, totalApprovedInr, totalPaidInr };
  }, [affiliates, commissions]);

  const handleStatusChange = async (aff: Affiliate, status: AffiliateStatus) => {
    try {
      await adminUpdateAffiliateStatus(aff, status);
      setAffiliates((prev) => prev.map((a) => (a.id === aff.id ? { ...a, status } : a)));
      notify('Affiliate updated', `${aff.userName} is now ${status}.`);
    } catch (err) {
      notify('Update failed', err instanceof Error ? err.message : 'Unable to update status.', 'error');
    }
  };

  const handleSaveRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rateModalAff) return;
    const parsed = Math.min(100, Math.max(0, Number(rateValue) || 0));
    try {
      await adminUpdateAffiliateCommissionRate(rateModalAff.id, parsed, rateCustom);
      setAffiliates((prev) =>
        prev.map((a) =>
          a.id === rateModalAff.id
            ? { ...a, commissionRate: parsed, customRateEnabled: rateCustom }
            : a
        )
      );
      setRateModalAff(null);
      notify(
        'Commission rate updated',
        rateCustom ? `Custom rate set to ${parsed}%.` : 'Using global default commission rate.'
      );
    } catch (err) {
      notify('Rate update failed', err instanceof Error ? err.message : 'Unable to save rate.', 'error');
    }
  };

  const handleCommissionAction = async (com: Commission, status: CommissionStatus) => {
    try {
      await adminUpdateCommissionStatus(com.id, status);
      setCommissions((prev) => prev.map((c) => (c.id === com.id ? { ...c, status } : c)));
      notify('Commission updated', `Order ${com.orderNumber} marked ${status}.`);
    } catch (err) {
      notify('Action failed', err instanceof Error ? err.message : 'Unable to update commission.', 'error');
    }
  };

  const handleRecordPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payoutAff) return;
    const row = partnerRows.find((r) => r.affiliate.id === payoutAff.id);
    if (!row || row.approvedCommissionsList.length === 0) {
      notify('No approved commissions', 'Approve at least one commission before recording a payout.', 'info');
      return;
    }
    setRecordingPayout(true);
    try {
      const created = await adminRecordPayout({
        affiliate: payoutAff,
        commissions: row.approvedCommissionsList,
        method: payoutMethod,
        reference: payoutRef,
        note: payoutNote,
      });
      setPayouts((prev) => [created, ...prev]);
      const paidIds = new Set(created.commissionIds);
      setCommissions((prev) =>
        prev.map((c) => (paidIds.has(c.id) ? { ...c, status: 'paid', payoutId: created.id } : c))
      );
      setPayoutAff(null);
      setPayoutRef('');
      setPayoutNote('');
      notify('Payout recorded', `Settled ${formatInr(created.amountInr)} for ${payoutAff.userName}.`);
    } catch (err) {
      notify('Payout failed', err instanceof Error ? err.message : 'Unable to record payout.', 'error');
    } finally {
      setRecordingPayout(false);
    }
  };

  const handleExportPartners = () => {
    downloadCsv(
      'skillflix-affiliates-report.csv',
      filteredPartners.map((r) => ({
        Name: r.affiliate.userName,
        Email: r.affiliate.userEmail,
        Code: r.affiliate.referralCode,
        ReferralURL: r.referralUrl,
        Status: r.affiliate.status,
        CommissionRatePct: r.effectiveRate,
        TotalClicks: r.totalClicks,
        UniqueClicks: r.uniqueClicks,
        Signups: r.signups,
        PaidOrders: r.paidOrders,
        ConversionPct: r.conversionRate,
        TotalCommissionINR: r.totalCommission,
        PendingINR: r.pendingCommission,
        ApprovedINR: r.approvedCommission,
        PaidINR: r.paidCommission,
      }))
    );
    notify('CSV exported', `${filteredPartners.length} affiliate partners exported.`);
  };

  const handleExportCommissions = () => {
    downloadCsv(
      'skillflix-commissions-ledger.csv',
      filteredCommissions.map((c) => ({
        OrderNumber: c.orderNumber,
        Course: c.courseTitle,
        ReferralCode: c.referralCode,
        Learner: c.referredUserName,
        OrderAmountINR: c.orderAmountInr,
        RatePct: c.commissionRate,
        CommissionINR: c.commissionAmountInr,
        Status: c.status,
        PayoutId: c.payoutId,
        Date: c.createdAt,
      }))
    );
    notify('CSV exported', `${filteredCommissions.length} commissions exported.`);
  };

  const handleExportCourses = () => {
    downloadCsv(
      'skillflix-course-affiliate-report.csv',
      filteredCourseReportRows.map((r) => ({
        CourseTitle: r.courseTitle,
        Category: r.categoryName,
        Status: r.status,
        PriceINR: r.priceInr,
        PromotingAffiliates: r.promotingAffiliates.map((a) => a.code).join(' | '),
        AffiliateCount: r.promotingAffiliates.length,
        TotalClicks: r.totalClicks,
        UniqueVisitors: r.uniqueClicks,
        Signups: r.signups,
        PendingOrders: r.pendingOrders,
        PaidOrders: r.paidOrders,
        ConversionPct: r.conversionRate,
        PendingCommissionINR: r.pendingCommission,
        ApprovedCommissionINR: r.approvedCommission,
        PaidCommissionINR: r.paidCommission,
      }))
    );
    notify('CSV exported', `${filteredCourseReportRows.length} course rows exported.`);
  };

  const handleSaveGlobalSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const safeRate = Math.min(100, Math.max(0, Number(globalRate) || 50));
      const safeWindow = Math.min(365, Math.max(1, Math.round(Number(windowDays) || 30)));
      await updateSettings({
        defaultCommissionRate: safeRate,
        attributionWindowDays: safeWindow,
        siteUrl: siteUrl.trim().replace(/\/+$/, ''),
        affiliateProgramEnabled: programEnabled,
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const cardSurface =
    'rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#121829]';

  if (loading) {
    return (
      <div className={`${cardSurface} p-12 text-center text-sm text-slate-500`}>
        Loading affiliate referral records from Firestore...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Summary Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[
          { label: 'Active Partners', value: String(summary.activeCount), sub: `${summary.pendingCount} pending approval` },
          { label: 'Total Clicks', value: String(clicks.length), sub: `${clicks.filter((c) => c.isUnique).length} unique visitors` },
          { label: 'Pending Commission', value: formatInr(summary.totalPendingInr), sub: 'Awaiting review' },
          { label: 'Approved Ready', value: formatInr(summary.totalApprovedInr), sub: 'Ready for payout' },
          { label: 'Paid Commission', value: formatInr(summary.totalPaidInr), sub: `${payouts.length} payouts recorded` },
        ].map((kpi) => (
          <div key={kpi.label} className={`${cardSurface} p-4`}>
            <p className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums">{kpi.value}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Sub-navigation + Refresh / Export */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { id: 'partners' as SubTab, label: `Partners (${affiliates.length})` },
            { id: 'courses' as SubTab, label: `By Course (${courseReportRows.length})` },
            { id: 'commissions' as SubTab, label: `Commissions (${commissions.length})` },
            { id: 'history' as SubTab, label: `Orders & Referrals (${affiliateOrders.length}/${referrals.length})` },
            { id: 'payouts' as SubTab, label: `Payouts (${payouts.length})` },
            { id: 'settings' as SubTab, label: 'Program Settings' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                subTab === t.id
                  ? 'bg-brand-gradient text-white'
                  : 'border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121829] text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void loadData(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 px-3 py-2 text-xs font-semibold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={
              subTab === 'commissions'
                ? handleExportCommissions
                : subTab === 'courses'
                  ? handleExportCourses
                  : handleExportPartners
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 px-3 py-2 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5" />
            {subTab === 'courses' ? 'Export Course CSV' : 'Export CSV'}
          </button>
        </div>
      </div>

      {/* ---- SUB-TAB: PARTNERS ---- */}
      {subTab === 'partners' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={partnerSearch}
                onChange={(e) => setPartnerSearch(e.target.value)}
                placeholder="Search partner, email, or code..."
                className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121829] py-2 pl-9 pr-3 text-sm"
              />
            </div>
            <select
              value={partnerStatusFilter}
              onChange={(e) => setPartnerStatusFilter(e.target.value as typeof partnerStatusFilter)}
              className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121829] px-3 py-2 text-sm"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          <div className={`${cardSurface} overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-white/[0.08] text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Partner</th>
                    <th className="px-4 py-3 font-medium">Code &amp; Link</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Rate</th>
                    <th className="px-4 py-3 font-medium text-right">Clicks / Uniq</th>
                    <th className="px-4 py-3 font-medium text-right">Signups / Paid</th>
                    <th className="px-4 py-3 font-medium text-right">Conv %</th>
                    <th className="px-4 py-3 font-medium text-right">Total / Pend / Paid</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {filteredPartners.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-5 py-10 text-center text-slate-500">
                        No affiliate partners found.
                      </td>
                    </tr>
                  ) : (
                    filteredPartners.map((row) => {
                      const a = row.affiliate;
                      return (
                        <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.02]">
                          <td className="px-4 py-3.5 align-top">
                            <p className="font-semibold text-sm">{a.userName}</p>
                            <p className="text-slate-500">{a.userEmail}</p>
                          </td>
                          <td className="px-4 py-3.5 align-top">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-[#7B1FFE] dark:text-purple-300">
                                {a.referralCode}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(row.referralUrl);
                                  notify('Referral link copied', row.referralUrl, 'info');
                                }}
                                aria-label={`Copy link for ${a.referralCode}`}
                                className="rounded p-0.5 text-slate-400 hover:text-[#7B1FFE]"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 align-top">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 font-semibold capitalize ${
                                a.status === 'active'
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                  : a.status === 'pending'
                                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                    : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {a.status}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 align-top font-mono tabular-nums">
                            {row.effectiveRate}%
                            {a.customRateEnabled && (
                              <span className="ml-1 text-[10px] text-[#7B1FFE]">custom</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 align-top text-right font-mono tabular-nums">
                            {row.totalClicks} / {row.uniqueClicks}
                          </td>
                          <td className="px-4 py-3.5 align-top text-right font-mono tabular-nums">
                            {row.signups} / {row.paidOrders}
                          </td>
                          <td className="px-4 py-3.5 align-top text-right font-mono tabular-nums">
                            {row.conversionRate}%
                          </td>
                          <td className="px-4 py-3.5 align-top text-right font-mono tabular-nums whitespace-nowrap">
                            {formatInr(row.totalCommission)} / {formatInr(row.pendingCommission)} /{' '}
                            {formatInr(row.paidCommission)}
                          </td>
                          <td className="px-4 py-3.5 align-top text-right">
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              {a.status === 'pending' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleStatusChange(a, 'active')}
                                    className="rounded bg-emerald-600 px-2 py-1 font-semibold text-white hover:bg-emerald-700"
                                  >
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleStatusChange(a, 'rejected')}
                                    className="rounded bg-rose-600 px-2 py-1 font-semibold text-white hover:bg-rose-700"
                                  >
                                    Reject
                                  </button>
                                </>
                              )}
                              {a.status === 'active' && (
                                <button
                                  type="button"
                                  onClick={() => handleStatusChange(a, 'suspended')}
                                  className="rounded bg-amber-600 px-2 py-1 font-semibold text-white hover:bg-amber-700"
                                >
                                  Suspend
                                </button>
                              )}
                              {(a.status === 'suspended' || a.status === 'rejected') && (
                                <button
                                  type="button"
                                  onClick={() => handleStatusChange(a, 'active')}
                                  className="rounded bg-emerald-600 px-2 py-1 font-semibold text-white hover:bg-emerald-700"
                                >
                                  Reactivate
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setRateModalAff(a);
                                  setRateValue(String(row.effectiveRate));
                                  setRateCustom(a.customRateEnabled);
                                }}
                                className="rounded border border-slate-300 dark:border-white/15 px-2 py-1 font-semibold"
                              >
                                Rate
                              </button>
                              <button
                                type="button"
                                onClick={() => setHistoryAff(a)}
                                className="rounded border border-slate-300 dark:border-white/15 px-2 py-1 font-semibold"
                                title="View referral history"
                              >
                                <History className="h-3.5 w-3.5" />
                              </button>
                              {row.approvedCommissionsList.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setPayoutAff(a)}
                                  className="rounded bg-brand-gradient px-2 py-1 font-semibold text-white"
                                >
                                  Pay ({formatInr(row.approvedCommission)})
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ---- SUB-TAB: BY COURSE ---- */}
      {subTab === 'courses' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={courseReportSearch}
                onChange={(e) => setCourseReportSearch(e.target.value)}
                placeholder="Search course, category, or affiliate code..."
                className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121829] py-2 pl-9 pr-3 text-sm"
              />
            </div>
            <p className="text-xs text-slate-500">
              Live breakdown combining course-specific clicks, signups, orders, and commissions.
            </p>
          </div>

          <div className={`${cardSurface} overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-white/[0.08] text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Course</th>
                    <th className="px-4 py-3 font-medium">Promoting Affiliates</th>
                    <th className="px-4 py-3 font-medium text-right">Clicks / Uniq</th>
                    <th className="px-4 py-3 font-medium text-right">Signups</th>
                    <th className="px-4 py-3 font-medium text-right">Pend / Paid</th>
                    <th className="px-4 py-3 font-medium text-right">Conv %</th>
                    <th className="px-4 py-3 font-medium text-right">Pend / Appr / Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {filteredCourseReportRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                        No courses match your search filter.
                      </td>
                    </tr>
                  ) : (
                    filteredCourseReportRows.map((row) => (
                      <tr key={row.courseId} className="hover:bg-slate-50 dark:hover:bg-white/[0.02]">
                        <td className="px-4 py-3.5 align-top">
                          <div className="flex items-center gap-3 min-w-[210px]">
                            <CourseArtwork
                              course={{
                                title: row.courseTitle,
                                thumbnailUrl: row.thumbnailUrl,
                                artworkVariant: row.artworkVariant,
                                categoryName: row.categoryName,
                              }}
                              className="h-10 w-14 shrink-0 rounded-md"
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 dark:text-white line-clamp-1">
                                {row.courseTitle}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {row.categoryName} · {row.priceInr > 0 ? formatInr(row.priceInr) : '—'}
                                {row.status !== 'published' && (
                                  <span className="ml-1.5 capitalize text-amber-600">
                                    ({row.status})
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          {row.promotingAffiliates.length === 0 ? (
                            <span className="text-slate-400">No activity yet</span>
                          ) : (
                            <div className="flex max-w-[240px] flex-wrap gap-1.5">
                              {row.promotingAffiliates.map((aff) => (
                                <span
                                  key={aff.id}
                                  title={aff.name}
                                  className="inline-flex items-center rounded bg-purple-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#7B1FFE] dark:text-purple-300"
                                >
                                  {aff.code}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 align-top text-right font-mono tabular-nums">
                          {row.totalClicks} / {row.uniqueClicks}
                        </td>
                        <td className="px-4 py-3.5 align-top text-right font-mono tabular-nums">
                          {row.signups}
                        </td>
                        <td className="px-4 py-3.5 align-top text-right font-mono tabular-nums">
                          <span className="text-amber-600 dark:text-amber-400">
                            {row.pendingOrders}
                          </span>{' '}
                          /{' '}
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                            {row.paidOrders}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 align-top text-right font-mono tabular-nums">
                          {row.conversionRate}%
                        </td>
                        <td className="px-4 py-3.5 align-top text-right font-mono tabular-nums whitespace-nowrap">
                          {formatInr(row.pendingCommission)} / {formatInr(row.approvedCommission)} /{' '}
                          <strong className="text-emerald-600 dark:text-emerald-400">
                            {formatInr(row.paidCommission)}
                          </strong>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ---- SUB-TAB: COMMISSIONS ---- */}
      {subTab === 'commissions' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <select
              value={commissionStatusFilter}
              onChange={(e) => setCommissionStatusFilter(e.target.value as typeof commissionStatusFilter)}
              className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121829] px-3 py-2 text-sm"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="paid">Paid</option>
              <option value="rejected">Rejected</option>
              <option value="reversed">Reversed</option>
            </select>
          </div>

          <div className={`${cardSurface} overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-white/[0.08] text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Order</th>
                    <th className="px-4 py-3 font-medium">Code</th>
                    <th className="px-4 py-3 font-medium">Course</th>
                    <th className="px-4 py-3 font-medium">Learner</th>
                    <th className="px-4 py-3 font-medium text-right">Order / Rate / Comm</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {filteredCommissions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                        No commission records yet. Verify a referred pending order in the Orders tab to generate a commission.
                      </td>
                    </tr>
                  ) : (
                    filteredCommissions.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-3 font-mono tabular-nums">{c.orderNumber}</td>
                        <td className="px-4 py-3 font-mono font-bold text-[#7B1FFE] dark:text-purple-300">
                          {c.referralCode}
                        </td>
                        <td className="px-4 py-3 font-medium">{c.courseTitle}</td>
                        <td className="px-4 py-3 text-slate-500">{c.referredUserName}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {formatInr(c.orderAmountInr)} · {c.commissionRate}% ·{' '}
                          <strong className="text-slate-900 dark:text-white">
                            {formatInr(c.commissionAmountInr)}
                          </strong>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 font-semibold capitalize ${
                              c.status === 'paid'
                                ? 'bg-emerald-500/15 text-emerald-600'
                                : c.status === 'approved'
                                  ? 'bg-purple-500/15 text-[#7B1FFE] dark:text-purple-300'
                                  : c.status === 'pending'
                                    ? 'bg-amber-500/15 text-amber-600'
                                    : 'bg-rose-500/15 text-rose-600'
                            }`}
                          >
                            {c.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-1.5">
                            {c.status === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleCommissionAction(c, 'approved')}
                                  className="rounded bg-emerald-600 px-2 py-1 font-semibold text-white"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCommissionAction(c, 'rejected')}
                                  className="rounded bg-rose-600 px-2 py-1 font-semibold text-white"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            {c.status === 'approved' && (
                              <button
                                type="button"
                                onClick={() => handleCommissionAction(c, 'reversed')}
                                className="rounded bg-amber-600 px-2 py-1 font-semibold text-white"
                              >
                                Reverse
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ---- SUB-TAB: ORDERS & REFERRALS ---- */}
      {subTab === 'history' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <div className={`${cardSurface} overflow-hidden`}>
            <div className="border-b border-slate-200 dark:border-white/[0.08] px-5 py-3.5">
              <h3 className="font-display text-sm font-bold">Affiliate Orders ({affiliateOrders.length})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-white/[0.08] text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Order</th>
                    <th className="px-4 py-2.5 font-medium">Code</th>
                    <th className="px-4 py-2.5 font-medium">Course</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 text-right font-medium">Comm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {affiliateOrders.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        No referred orders yet.
                      </td>
                    </tr>
                  ) : (
                    affiliateOrders.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-2.5 font-mono">{o.orderNumber}</td>
                        <td className="px-4 py-2.5 font-mono font-bold text-[#7B1FFE] dark:text-purple-300">
                          {o.referralCode}
                        </td>
                        <td className="px-4 py-2.5">{o.courseTitle}</td>
                        <td className="px-4 py-2.5 capitalize">{o.paymentStatus}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                          {formatInr(o.commissionAmountInr)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className={`${cardSurface} overflow-hidden`}>
            <div className="border-b border-slate-200 dark:border-white/[0.08] px-5 py-3.5">
              <h3 className="font-display text-sm font-bold">Signup Referrals ({referrals.length})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-white/[0.08] text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Learner</th>
                    <th className="px-4 py-2.5 font-medium">Code</th>
                    <th className="px-4 py-2.5 font-medium">Click ID</th>
                    <th className="px-4 py-2.5 font-medium">Signed Up</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {referrals.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                        No referred signups yet.
                      </td>
                    </tr>
                  ) : (
                    referrals.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-2.5 font-medium">{r.referredUserName}</td>
                        <td className="px-4 py-2.5 font-mono font-bold text-[#7B1FFE] dark:text-purple-300">
                          {r.referralCode}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-slate-500">{r.clickId || '—'}</td>
                        <td className="px-4 py-2.5 text-slate-500 tabular-nums">
                          {new Date(r.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ---- SUB-TAB: PAYOUTS ---- */}
      {subTab === 'payouts' && (
        <div className={`${cardSurface} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-white/[0.08] text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Partner</th>
                  <th className="px-5 py-3 font-medium">Method</th>
                  <th className="px-5 py-3 font-medium">Reference / UTR</th>
                  <th className="px-5 py-3 font-medium">Commissions</th>
                  <th className="px-5 py-3 font-medium">Recorded By</th>
                  <th className="px-5 py-3 font-medium">Paid Date</th>
                  <th className="px-5 py-3 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                {payouts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                      No payouts recorded yet. Approve a partner’s commissions and click Pay on the Partners tab.
                    </td>
                  </tr>
                ) : (
                  payouts.map((p) => (
                    <tr key={p.id}>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold">{p.affiliateName}</p>
                        <p className="text-slate-500">{p.affiliateEmail}</p>
                      </td>
                      <td className="px-5 py-3.5">{p.method}</td>
                      <td className="px-5 py-3.5 font-mono">{p.reference}</td>
                      <td className="px-5 py-3.5 font-mono tabular-nums">{p.commissionIds.length}</td>
                      <td className="px-5 py-3.5 text-slate-500">{p.recordedBy}</td>
                      <td className="px-5 py-3.5 text-slate-500 tabular-nums">
                        {new Date(p.paidAt || p.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-bold text-emerald-600 tabular-nums">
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

      {/* ---- SUB-TAB: PROGRAM SETTINGS ---- */}
      {subTab === 'settings' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <form onSubmit={handleSaveGlobalSettings} className={`${cardSurface} space-y-4 p-6 xl:col-span-7`}>
            <h3 className="font-display text-base font-bold flex items-center gap-2">
              <Settings className="h-4 w-4 text-[#7B1FFE]" />
              Global Affiliate Configuration
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-500">
                  Default Commission Rate (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={globalRate}
                  onChange={(e) => setGlobalRate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-2 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500">
                  Attribution Window (Days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={windowDays}
                  onChange={(e) => setWindowDays(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-2 text-sm font-mono tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">
                Website Domain URL for Referral Links (blank = current origin)
              </label>
              <input
                type="url"
                value={siteUrl}
                onChange={(e) => setSiteUrl(e.target.value)}
                placeholder="https://www.yourdomain.com"
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-2 text-sm"
              />
            </div>
            <label className="flex items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={programEnabled}
                onChange={(e) => setProgramEnabled(e.target.checked)}
                className="h-4 w-4 rounded accent-[#7B1FFE]"
              />
              Allow new users to join the Affiliate Program
            </label>
            <button
              type="submit"
              disabled={savingSettings}
              className="rounded-lg bg-brand-gradient px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingSettings ? 'Saving...' : 'Save Affiliate Settings'}
            </button>
          </form>

          <div className={`${cardSurface} p-6 space-y-3 xl:col-span-5 self-start text-xs leading-relaxed text-slate-600 dark:text-slate-300`}>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Payment Verification Safeguard
            </h3>
            <p>
              Because no live payment gateway (Razorpay or Stripe) is attached yet, student checkouts strictly create <strong>pending</strong> orders — commissions are never created from frontend redirects or client claims.
            </p>
            <p>
              Verify incoming payments in <strong>Orders</strong> and switch the order status to <strong>Paid</strong> to unlock course access and generate exactly one pending commission per order. To automate this with webhooks later, add a server-side Razorpay/Stripe webhook endpoint backed by Firebase Admin SDK.
            </p>
          </div>
        </div>
      )}

      {/* ---- MODAL: Edit Commission Rate ---- */}
      {rateModalAff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveRate}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121829] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Commission Rate: {rateModalAff.userName}</h3>
              <button type="button" onClick={() => setRateModalAff(null)} className="text-slate-400">
                <X className="h-4 w-4" />
              </button>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={rateCustom}
                onChange={(e) => setRateCustom(e.target.checked)}
                className="h-4 w-4 accent-[#7B1FFE]"
              />
              Use custom rate instead of global default ({settings.defaultCommissionRate ?? 50}%)
            </label>
            <div>
              <label className="block text-xs text-slate-500">Rate (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={!rateCustom}
                value={rateValue}
                onChange={(e) => setRateValue(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-2 text-sm font-mono disabled:opacity-50"
              />
            </div>
            <button type="submit" className="w-full rounded-lg bg-brand-gradient py-2.5 text-xs font-bold text-white">
              Save Rate
            </button>
          </form>
        </div>
      )}

      {/* ---- MODAL: Record Real Payout ---- */}
      {payoutAff && (() => {
        const row = partnerRows.find((r) => r.affiliate.id === payoutAff.id);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <form
              onSubmit={handleRecordPayout}
              className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121829] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-[#7B1FFE]" />
                  Record Payout: {payoutAff.userName}
                </h3>
                <button type="button" onClick={() => setPayoutAff(null)} className="text-slate-400">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="rounded-lg bg-slate-100 dark:bg-white/5 p-3 text-xs space-y-1">
                <p>
                  Approved commissions: <strong>{row?.approvedCommissionsList.length || 0}</strong>
                </p>
                <p>
                  Total payout amount: <strong className="font-mono">{formatInr(row?.approvedCommission || 0)}</strong>
                </p>
                {payoutAff.payoutDetails && (
                  <p className="text-slate-500">Partner payout note: {payoutAff.payoutDetails}</p>
                )}
              </div>
              <div>
                <label className="block text-xs text-slate-500">Payout Method</label>
                <select
                  value={payoutMethod}
                  onChange={(e) => setPayoutMethod(e.target.value as PayoutMethod)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-2 text-sm"
                >
                  <option value="UPI">UPI</option>
                  <option value="BankTransfer">Bank Transfer</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500">UTR / Transaction Reference (required)</label>
                <input
                  type="text"
                  required
                  value={payoutRef}
                  onChange={(e) => setPayoutRef(e.target.value)}
                  placeholder="Enter bank/UPI transfer reference"
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500">Note (optional)</label>
                <input
                  type="text"
                  value={payoutNote}
                  onChange={(e) => setPayoutNote(e.target.value)}
                  placeholder="Monthly partner payout"
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070912] px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={recordingPayout}
                className="w-full rounded-lg bg-brand-gradient py-2.5 text-xs font-bold text-white disabled:opacity-60"
              >
                {recordingPayout ? 'Recording Payout...' : 'Confirm & Mark Commissions Paid'}
              </button>
            </form>
          </div>
        );
      })()}

      {/* ---- MODAL: Partner Referral History ---- */}
      {historyAff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto space-y-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121829] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold">
                  History: {historyAff.userName} ({historyAff.referralCode})
                </h3>
                <p className="text-xs text-slate-500">{historyAff.userEmail}</p>
              </div>
              <button type="button" onClick={() => setHistoryAff(null)} className="text-slate-400">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <p className="font-semibold">
                Recent Signups ({referrals.filter((r) => r.affiliateId === historyAff.id).length})
              </p>
              {referrals
                .filter((r) => r.affiliateId === historyAff.id)
                .map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-lg bg-slate-50 dark:bg-white/5 px-3 py-2"
                  >
                    <span>{r.referredUserName}</span>
                    <span className="font-mono text-slate-500">
                      {new Date(r.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              {referrals.filter((r) => r.affiliateId === historyAff.id).length === 0 && (
                <p className="text-slate-500">No signups attributed yet.</p>
              )}
            </div>
            <div className="space-y-2 text-xs">
              <p className="font-semibold">
                Referred Orders ({affiliateOrders.filter((o) => o.affiliateId === historyAff.id).length})
              </p>
              {affiliateOrders
                .filter((o) => o.affiliateId === historyAff.id)
                .map((o) => (
                  <div
                    key={o.id}
                    className="flex items-center justify-between rounded-lg bg-slate-50 dark:bg-white/5 px-3 py-2"
                  >
                    <span>
                      <strong className="font-mono">{o.orderNumber}</strong> · {o.courseTitle}
                    </span>
                    <span className="font-mono">
                      {formatInr(o.commissionAmountInr)} ({o.paymentStatus})
                    </span>
                  </div>
                ))}
              {affiliateOrders.filter((o) => o.affiliateId === historyAff.id).length === 0 && (
                <p className="text-slate-500">No referred orders yet.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
