import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Copy,
  ExternalLink,
  MousePointerClick,
  Receipt,
  Settings,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { buildReferralUrl } from '../lib/affiliateAttribution';
import { updateAffiliatePayoutDetails } from '../lib/affiliateService';
import { db, isFirebaseConfigured } from '../lib/firebase';
import { CourseArtwork } from '../components/CourseArtwork';
import { CourseAffiliateLinkGenerator } from '../components/affiliate/CourseAffiliateLinkGenerator';
import type {
  Affiliate,
  AffiliateOrder,
  Commission,
  Payout,
  Referral,
  ReferralClick,
} from '../types';

type AffDashTab = 'courseAnalytics' | 'transactions' | 'clicks' | 'signups' | 'payouts' | 'settings';

function formatInr(val: number): string {
  return `₹${Math.round(val).toLocaleString('en-IN')}`;
}

export const AffiliateDashboardPage: React.FC = () => {
  const { currentUser, courses, settings, notify } = useApp();

  const [loadingAff, setLoadingAff] = useState(true);
  const [affiliate, setAffiliate] = useState<Affiliate | null>(null);
  const [clicks, setClicks] = useState<ReferralClick[]>([]);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [affiliateOrders, setAffiliateOrders] = useState<AffiliateOrder[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);

  const [tab, setTab] = useState<AffDashTab>('transactions');
  const [payoutDraft, setPayoutDraft] = useState('');
  const [savingPayout, setSavingPayout] = useState(false);

  const uid = currentUser?.uid || '';

  // Real-time Firestore listeners scoped strictly to the owning affiliate UID
  useEffect(() => {
    if (!uid || !isFirebaseConfigured || !db) {
      setLoadingAff(false);
      return;
    }

    const unsubAff = onSnapshot(
      doc(db, 'affiliates', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Affiliate;
          setAffiliate(data);
          setPayoutDraft(data.payoutDetails || '');
        } else {
          setAffiliate(null);
        }
        setLoadingAff(false);
      },
      () => {
        setLoadingAff(false);
      }
    );

    const unsubClicks = onSnapshot(
      query(collection(db, 'referralClicks'), where('affiliateId', '==', uid), limit(500)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as ReferralClick), id: d.id }))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setClicks(list);
      },
      (err) => console.warn('Clicks listener error:', err)
    );

    const unsubRefs = onSnapshot(
      query(collection(db, 'referrals'), where('affiliateId', '==', uid), limit(300)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as Referral), id: d.id }))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setReferrals(list);
      },
      (err) => console.warn('Referrals listener error:', err)
    );

    const unsubOrders = onSnapshot(
      query(collection(db, 'affiliateOrders'), where('affiliateId', '==', uid), limit(300)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as AffiliateOrder), id: d.id }))
          .sort((a, b) => new Date(b.purchasedAt || b.createdAt).getTime() - new Date(a.purchasedAt || a.createdAt).getTime());
        setAffiliateOrders(list);
      },
      (err) => console.warn('Affiliate orders listener error:', err)
    );

    const unsubComs = onSnapshot(
      query(collection(db, 'commissions'), where('affiliateId', '==', uid), limit(300)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as Commission), id: d.id }))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setCommissions(list);
      },
      (err) => console.warn('Commissions listener error:', err)
    );

    const unsubPayouts = onSnapshot(
      query(collection(db, 'payouts'), where('affiliateId', '==', uid), limit(200)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as Payout), id: d.id }))
          .sort((a, b) => new Date(b.paidAt || b.createdAt).getTime() - new Date(a.paidAt || a.createdAt).getTime());
        setPayouts(list);
      },
      (err) => console.warn('Payouts listener error:', err)
    );

    return () => {
      unsubAff();
      unsubClicks();
      unsubRefs();
      unsubOrders();
      unsubComs();
      unsubPayouts();
    };
  }, [uid]);

  const metrics = useMemo(() => {
    const totalClicks = clicks.length;
    const uniqueVisitors = clicks.filter((c) => c.isUnique).length;
    const totalSignups = referrals.length;
    const paidOrders = affiliateOrders.filter((o) => o.paymentStatus === 'paid').length;
    const conversionRate =
      uniqueVisitors > 0 ? ((paidOrders / uniqueVisitors) * 100).toFixed(1) : '0.0';

    const pendingCommission = commissions
      .filter((c) => c.status === 'pending')
      .reduce((sum, c) => sum + c.commissionAmountInr, 0);
    const approvedCommission = commissions
      .filter((c) => c.status === 'approved')
      .reduce((sum, c) => sum + c.commissionAmountInr, 0);
    const paidCommission = commissions
      .filter((c) => c.status === 'paid')
      .reduce((sum, c) => sum + c.commissionAmountInr, 0);
    const totalEarnings = approvedCommission + paidCommission;

    return {
      totalClicks,
      uniqueVisitors,
      totalSignups,
      paidOrders,
      conversionRate,
      totalEarnings,
      pendingCommission,
      approvedCommission,
      paidCommission,
    };
  }, [clicks, referrals, affiliateOrders, commissions]);

  // Real-time course-wise analytics computed directly from Firestore collections
  const courseWiseRows = useMemo(() => {
    const courseMap = new Map<
      string,
      {
        courseId: string;
        courseTitle: string;
        categoryName: string;
        course?: (typeof courses)[number];
        totalClicks: number;
        uniqueVisitors: number;
        signups: number;
        pendingOrders: number;
        paidOrders: number;
        pendingCommission: number;
        approvedCommission: number;
        paidCommission: number;
      }
    >();

    const ensureRow = (courseId: string, fallbackTitle?: string) => {
      const existing = courseMap.get(courseId);
      if (existing) return existing;
      const found = courses.find((c) => c.id === courseId);
      const next = {
        courseId,
        courseTitle: found?.title || fallbackTitle || 'Course',
        categoryName: found?.categoryName || 'General',
        course: found,
        totalClicks: 0,
        uniqueVisitors: 0,
        signups: 0,
        pendingOrders: 0,
        paidOrders: 0,
        pendingCommission: 0,
        approvedCommission: 0,
        paidCommission: 0,
      };
      courseMap.set(courseId, next);
      return next;
    };

    // Match clicks (by courseId, or fallback slug parsed from /course/:slug or /courses/:slug)
    for (const clk of clicks) {
      let cId = clk.courseId || '';
      if (!cId && clk.landingPath) {
        const m = clk.landingPath.match(/^\/courses?\/([^/?#]+)/i);
        if (m?.[1]) {
          const matched = courses.find((c) => c.slug === decodeURIComponent(m[1]) || c.id === m[1]);
          if (matched) cId = matched.id;
        }
      }
      if (!cId) continue;
      const row = ensureRow(cId, clk.courseTitle);
      row.totalClicks += 1;
      if (clk.isUniqueForCourse ?? clk.isUnique) {
        row.uniqueVisitors += 1;
      }
    }

    for (const refDoc of referrals) {
      if (!refDoc.courseId) continue;
      const row = ensureRow(refDoc.courseId, refDoc.courseTitle);
      row.signups += 1;
    }

    for (const ord of affiliateOrders) {
      const row = ensureRow(ord.courseId, ord.courseTitle);
      if (ord.paymentStatus === 'pending') row.pendingOrders += 1;
      if (ord.paymentStatus === 'paid') row.paidOrders += 1;
    }

    for (const com of commissions) {
      const row = ensureRow(com.courseId, com.courseTitle);
      if (com.status === 'pending') row.pendingCommission += com.commissionAmountInr;
      if (com.status === 'approved') row.approvedCommission += com.commissionAmountInr;
      if (com.status === 'paid') row.paidCommission += com.commissionAmountInr;
    }

    return Array.from(courseMap.values())
      .map((r) => ({
        ...r,
        conversionRate:
          r.uniqueVisitors > 0 ? ((r.paidOrders / r.uniqueVisitors) * 100).toFixed(1) : '0.0',
      }))
      .sort(
        (a, b) =>
          b.paidOrders - a.paidOrders ||
          b.totalClicks - a.totalClicks ||
          b.paidCommission + b.approvedCommission - (a.paidCommission + a.approvedCommission)
      );
  }, [courses, clicks, referrals, affiliateOrders, commissions]);

  if (!currentUser) return null;

  if (loadingAff) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-[#F6F2FF] px-6 text-sm text-slate-600">
        Loading your real-time affiliate dashboard...
      </div>
    );
  }

  if (!affiliate) {
    return (
      <div className="min-h-[70vh] bg-[#F6F2FF] px-5 py-16">
        <div className="mx-auto max-w-xl rounded-3xl border border-purple-200 bg-white p-8 text-center shadow-card-soft sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-violet-glow">
            <Wallet className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold text-[#0E0A1F]">
            Join the Skill Flix Affiliate Program
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            You haven’t registered a referral code yet. Create your unique partner link in under a minute to start earning{' '}
            <strong>{settings.defaultCommissionRate ?? 50}%</strong> commission on verified course enrollments.
          </p>
          <Link
            to="/affiliate#join-affiliate"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-brand-gradient px-7 py-3.5 text-sm font-bold text-white shadow-violet-glow"
          >
            Join Affiliate Program
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  const effectiveRate = affiliate.customRateEnabled
    ? affiliate.commissionRate
    : settings.defaultCommissionRate ?? affiliate.commissionRate ?? 50;

  const referralLink = buildReferralUrl(affiliate.referralCode, settings.siteUrl) || affiliate.referralUrl;

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    notify(`${label} copied`, text, 'info');
  };

  const statusBadgeClass =
    affiliate.status === 'active'
      ? 'bg-emerald-500/20 text-emerald-100 border-emerald-300/40'
      : affiliate.status === 'pending'
        ? 'bg-amber-500/20 text-amber-100 border-amber-300/40'
        : 'bg-rose-500/20 text-rose-100 border-rose-300/40';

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

  return (
    <div className="min-h-screen bg-[#F6F2FF] pb-20">
      {/* Header Band */}
      <section className="bg-hero-royal pb-10 pt-8 text-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-200 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Learner Dashboard
          </Link>

          <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-2xl font-bold sm:text-3xl">
                  Affiliate Partner Dashboard
                </h1>
                <span
                  className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-semibold capitalize ${statusBadgeClass}`}
                >
                  {affiliate.status === 'pending' ? 'Pending Approval' : affiliate.status}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-purple-100/80 sm:text-sm">
                Commission rate: <strong className="text-white">{effectiveRate}%</strong> · Attribution window:{' '}
                <strong className="text-white">{settings.attributionWindowDays ?? 30} days</strong>
              </p>
            </div>
            <Link
              to="/affiliate"
              className="inline-flex items-center gap-1.5 self-start rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20 sm:self-auto"
            >
              Program Details
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto -mt-5 max-w-7xl space-y-6 px-5 sm:px-8">
        {/* Status notice if not active */}
        {affiliate.status !== 'active' && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-xs leading-relaxed text-amber-900 shadow-sm sm:text-sm">
            {affiliate.status === 'pending' &&
              'Your affiliate account is currently awaiting admin approval. Once approved, your referral link will track clicks, signups, and verified purchases automatically.'}
            {affiliate.status === 'suspended' &&
              'Your affiliate account is temporarily suspended. Please contact support for details.'}
            {affiliate.status === 'rejected' &&
              'Your affiliate application was not approved. Please contact support if you have questions.'}
          </div>
        )}

        {/* Unique Referral Link Card */}
        <div className="rounded-3xl border border-purple-200 bg-white p-5 shadow-card-soft sm:p-7">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#7B1FFE]">Your Unique Referral Link</p>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                <code className="block flex-1 truncate rounded-2xl border border-purple-100 bg-[#F6F2FF] px-4 py-3 font-mono text-xs font-bold text-[#2A0A6D] sm:text-sm">
                  {referralLink}
                </code>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => copyText(referralLink, 'Referral link')}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-brand-gradient px-5 py-3 text-xs font-bold text-white shadow-violet-glow sm:flex-none"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy Link
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText(affiliate.referralCode, 'Referral code')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-purple-200 bg-white px-4 py-3 font-mono text-xs font-bold text-[#2A0A6D] hover:bg-purple-50"
                  >
                    {affiliate.referralCode}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Live Metrics Grid */}
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5 sm:gap-4">
          {[
            { label: 'Total Clicks', value: String(metrics.totalClicks), accent: false },
            { label: 'Unique Visitors', value: String(metrics.uniqueVisitors), accent: false },
            { label: 'Total Signups', value: String(metrics.totalSignups), accent: false },
            { label: 'Total Paid Orders', value: String(metrics.paidOrders), accent: false },
            { label: 'Conversion Rate', value: `${metrics.conversionRate}%`, accent: false },
            { label: 'Total Earnings', value: formatInr(metrics.totalEarnings), accent: true },
            { label: 'Pending Commission', value: formatInr(metrics.pendingCommission), accent: false },
            { label: 'Approved Commission', value: formatInr(metrics.approvedCommission), accent: false },
            { label: 'Paid Commission', value: formatInr(metrics.paidCommission), accent: false },
          ].map((stat) => (
            <div
              key={stat.label}
              className={`rounded-3xl p-4 sm:p-5 shadow-card-soft ${
                stat.accent
                  ? 'bg-affiliate-royal text-white col-span-2 sm:col-span-1'
                  : 'border border-purple-900/[0.08] bg-white text-[#0E0A1F]'
              }`}
            >
              <p
                className={`text-[11px] font-medium sm:text-xs ${
                  stat.accent ? 'text-purple-200' : 'text-slate-500'
                }`}
              >
                {stat.label}
              </p>
              <p className="mt-2 font-display text-xl font-bold tabular-nums sm:text-2xl">
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* Course-Specific Affiliate Link Generator */}
        <CourseAffiliateLinkGenerator affiliate={affiliate} effectiveRate={effectiveRate} />

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { id: 'transactions' as AffDashTab, label: 'Transactions & Commissions', icon: Receipt },
            { id: 'courseAnalytics' as AffDashTab, label: `Course Analytics (${courseWiseRows.length})`, icon: BookOpen },
            { id: 'clicks' as AffDashTab, label: `Clicks (${clicks.length})`, icon: MousePointerClick },
            { id: 'signups' as AffDashTab, label: `Signups (${referrals.length})`, icon: Users },
            { id: 'payouts' as AffDashTab, label: `Payouts (${payouts.length})`, icon: CheckCircle2 },
            { id: 'settings' as AffDashTab, label: 'Payout Settings', icon: Settings },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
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

        {/* TAB: Transactions & Commissions */}
        {tab === 'transactions' && (
          <div className="overflow-hidden rounded-3xl border border-purple-900/[0.08] bg-white shadow-card-soft">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-purple-900/[0.08] bg-[#FBF9FF] text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Order</th>
                    <th className="px-5 py-3.5 font-semibold">Course</th>
                    <th className="px-5 py-3.5 font-semibold">Learner</th>
                    <th className="px-5 py-3.5 font-semibold">Rate</th>
                    <th className="px-5 py-3.5 font-semibold">Commission</th>
                    <th className="px-5 py-3.5 font-semibold">Status</th>
                    <th className="px-5 py-3.5 font-semibold">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-900/[0.06]">
                  {commissions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-10 text-center text-xs text-slate-500">
                        <BarChart3 className="mx-auto mb-2 h-6 w-6 text-purple-300" aria-hidden="true" />
                        No verified commissions yet. Share your link to start tracking real sales.
                      </td>
                    </tr>
                  ) : (
                    commissions.map((c) => (
                      <tr key={c.id} className="hover:bg-purple-50/40">
                        <td className="px-5 py-3.5 font-mono text-xs tabular-nums">{c.orderNumber}</td>
                        <td className="px-5 py-3.5 font-medium text-[#0E0A1F]">{c.courseTitle}</td>
                        <td className="px-5 py-3.5 text-slate-600">{c.referredUserName}</td>
                        <td className="px-5 py-3.5 font-mono text-xs tabular-nums">{c.commissionRate}%</td>
                        <td className="px-5 py-3.5 font-mono font-bold text-[#0E0A1F] tabular-nums">
                          {formatInr(c.commissionAmountInr)}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                              c.status === 'paid'
                                ? 'bg-emerald-100 text-emerald-700'
                                : c.status === 'approved'
                                  ? 'bg-purple-100 text-[#6D28D9]'
                                  : c.status === 'pending'
                                    ? 'bg-amber-100 text-amber-700'
                                    : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {c.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums">
                          {new Date(c.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: Course-Wise Analytics */}
        {tab === 'courseAnalytics' && (
          <div className="overflow-hidden rounded-3xl border border-purple-900/[0.08] bg-white shadow-card-soft">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-purple-900/[0.08] bg-[#FBF9FF] text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Course</th>
                    <th className="px-4 py-3.5 text-right font-semibold">Clicks / Uniq</th>
                    <th className="px-4 py-3.5 text-right font-semibold">Signups</th>
                    <th className="px-4 py-3.5 text-right font-semibold">Pend / Paid Orders</th>
                    <th className="px-4 py-3.5 text-right font-semibold">Conv %</th>
                    <th className="px-4 py-3.5 text-right font-semibold">Pending Comm</th>
                    <th className="px-4 py-3.5 text-right font-semibold">Approved Comm</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Paid Comm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-900/[0.06]">
                  {courseWiseRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-5 py-10 text-center text-xs text-slate-500">
                        <BookOpen className="mx-auto mb-2 h-6 w-6 text-purple-300" aria-hidden="true" />
                        No course-specific activity recorded yet. Generate a course link above and share it to track performance per course.
                      </td>
                    </tr>
                  ) : (
                    courseWiseRows.map((row) => (
                      <tr key={row.courseId} className="hover:bg-purple-50/40">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3 min-w-[200px]">
                            {row.course && (
                              <CourseArtwork
                                course={row.course}
                                className="h-11 w-16 shrink-0 rounded-xl"
                              />
                            )}
                            <div>
                              <p className="font-display text-sm font-bold text-[#0E0A1F]">
                                {row.courseTitle}
                              </p>
                              <p className="text-[11px] font-medium text-[#7B1FFE]">
                                {row.categoryName}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                          {row.totalClicks} / {row.uniqueVisitors}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">
                          {row.signups}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                          <span className="text-amber-600">{row.pendingOrders}</span> /{' '}
                          <span className="font-bold text-emerald-600">{row.paidOrders}</span>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">
                          {row.conversionRate}%
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs text-amber-700 tabular-nums whitespace-nowrap">
                          {formatInr(row.pendingCommission)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs text-[#6D28D9] tabular-nums whitespace-nowrap">
                          {formatInr(row.approvedCommission)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-xs font-bold text-emerald-600 tabular-nums whitespace-nowrap">
                          {formatInr(row.paidCommission)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: Clicks */}
        {tab === 'clicks' && (
          <div className="overflow-hidden rounded-3xl border border-purple-900/[0.08] bg-white shadow-card-soft">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-purple-900/[0.08] bg-[#FBF9FF] text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Click ID</th>
                    <th className="px-5 py-3.5 font-semibold">Type</th>
                    <th className="px-5 py-3.5 font-semibold">Course / Landing Page</th>
                    <th className="px-5 py-3.5 font-semibold">Date &amp; Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-900/[0.06]">
                  {clicks.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-10 text-center text-xs text-slate-500">
                        No clicks recorded yet.
                      </td>
                    </tr>
                  ) : (
                    clicks.map((clk) => (
                      <tr key={clk.id}>
                        <td className="px-5 py-3 font-mono text-xs text-slate-600">{clk.id}</td>
                        <td className="px-5 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              clk.isUnique
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {clk.isUnique ? 'First-time' : 'Repeat'}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          {clk.courseTitle && (
                            <p className="text-xs font-semibold text-[#0E0A1F]">{clk.courseTitle}</p>
                          )}
                          <p className="font-mono text-xs text-slate-500">{clk.landingPath}</p>
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-500 tabular-nums">
                          {new Date(clk.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: Signups */}
        {tab === 'signups' && (
          <div className="overflow-hidden rounded-3xl border border-purple-900/[0.08] bg-white shadow-card-soft">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-purple-900/[0.08] bg-[#FBF9FF] text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Learner</th>
                    <th className="px-5 py-3.5 font-semibold">Attributed Course</th>
                    <th className="px-5 py-3.5 font-semibold">Click ID</th>
                    <th className="px-5 py-3.5 font-semibold">Attributed</th>
                    <th className="px-5 py-3.5 font-semibold">Registered</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-900/[0.06]">
                  {referrals.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-xs text-slate-500">
                        No referred signups yet.
                      </td>
                    </tr>
                  ) : (
                    referrals.map((r) => (
                      <tr key={r.id}>
                        <td className="px-5 py-3.5 font-semibold text-[#0E0A1F]">
                          {r.referredUserName}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">
                          {r.courseTitle || 'General Link'}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-500">
                          {r.clickId || '—'}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums">
                          {new Date(r.attributedAt || r.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums">
                          {new Date(r.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: Payouts */}
        {tab === 'payouts' && (
          <div className="overflow-hidden rounded-3xl border border-purple-900/[0.08] bg-white shadow-card-soft">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-purple-900/[0.08] bg-[#FBF9FF] text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Reference</th>
                    <th className="px-5 py-3.5 font-semibold">Method</th>
                    <th className="px-5 py-3.5 font-semibold">Commissions</th>
                    <th className="px-5 py-3.5 font-semibold">Date</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-900/[0.06]">
                  {payouts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-xs text-slate-500">
                        No payouts recorded yet.
                      </td>
                    </tr>
                  ) : (
                    payouts.map((p) => (
                      <tr key={p.id}>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-700">{p.reference}</td>
                        <td className="px-5 py-3.5 text-slate-600">{p.method}</td>
                        <td className="px-5 py-3.5 font-mono text-xs tabular-nums">
                          {p.commissionIds.length}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums">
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

        {/* TAB: Payout Settings */}
        {tab === 'settings' && (
          <form
            onSubmit={handleSavePayout}
            className="max-w-xl space-y-4 rounded-3xl border border-purple-900/[0.08] bg-white p-6 shadow-card-soft sm:p-7"
          >
            <h2 className="font-display text-lg font-bold text-[#0E0A1F]">Payout Details</h2>
            <p className="text-xs leading-relaxed text-slate-500">
              Private to you and authorized Skill Flix administrators. Used when recording verified commission payouts.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                UPI ID or Bank Transfer Note
              </label>
              <input
                type="text"
                maxLength={240}
                value={payoutDraft}
                onChange={(e) => setPayoutDraft(e.target.value)}
                placeholder="name@upi or Bank Account / IFSC"
                className="mt-1.5 w-full rounded-2xl border border-purple-200 bg-[#FBF9FF] px-4 py-3 text-sm text-[#0E0A1F] focus:border-[#7B1FFE] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={savingPayout}
              className="rounded-full bg-brand-gradient px-6 py-2.5 text-sm font-bold text-white shadow-violet-glow disabled:opacity-60"
            >
              {savingPayout ? 'Saving...' : 'Save Payout Details'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
