import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Copy,
  Link2,
  MousePointerClick,
  Share2,
  Users,
  Wallet,
} from 'lucide-react';
import { CourseArtwork } from '../components/CourseArtwork';
import { CourseAffiliateLinkGenerator } from '../components/affiliate/CourseAffiliateLinkGenerator';
import { useApp } from '../context/AppContext';
import { formatInr, useAffiliateData } from '../hooks/useAffiliateData';
import { buildCourseReferralUrl } from '../lib/affiliateAttribution';

type LinksTab = 'courses' | 'clicks' | 'signups';

export const AffiliateLinksPage: React.FC = () => {
  const { currentUser, settings, notify } = useApp();
  const {
    loadingAff,
    affiliate,
    clicks,
    referrals,
    metrics,
    courseWiseRows,
    effectiveRate,
    referralLink,
  } = useAffiliateData();

  const [tab, setTab] = useState<LinksTab>('courses');

  if (!currentUser) return null;

  if (loadingAff) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#090711] px-6 text-sm text-slate-300">
        Loading your affiliate links and tracking data...
      </div>
    );
  }

  if (!affiliate) {
    return (
      <div className="min-h-[75vh] bg-gradient-to-b from-[#0E091A] via-[#0A0812] to-[#090711] px-5 py-16 text-white">
        <div className="mx-auto max-w-xl rounded-3xl border border-white/[0.09] bg-white/[0.04] p-8 text-center shadow-[0_20px_60px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7C3AED] to-[#2563EB] text-white shadow-violet-glow">
            <Wallet className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold text-white">
            Join the Skill Flix Affiliate Program
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            Create your partner account first to generate unique course referral links and track clicks, signups, and commissions.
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

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(`${label} copied`, text, 'success');
    } catch {
      notify('Copy failed', 'Please copy the link manually.', 'error');
    }
  };

  const shareText = async (url: string, title: string) => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title,
          text: `Check out ${title} on Skill Flix:`,
          url,
        });
        return;
      } catch {
        // Cancelled or unavailable — fall back to copy
      }
    }
    await copyText(url, 'Referral link');
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#090711] pb-20 text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-0 h-80 w-80 rounded-full bg-[#6D28D9]/[0.15] blur-[100px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-40 h-80 w-80 rounded-full bg-[#2563EB]/[0.1] blur-[110px]"
      />

      <div className="relative z-10 mx-auto max-w-6xl space-y-6 px-4 pt-6 sm:px-6 sm:pt-8">
        {/* Header Bar */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Link
              to="/affiliate/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-300 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Affiliate Dashboard
            </Link>
            <h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
              Affiliate Links &amp; Tracking
            </h1>
            <p className="mt-1 text-xs text-slate-400 sm:text-sm">
              Generate course-specific links, copy &amp; share promotions, and monitor clicks, signups, and verified sales.
            </p>
          </div>

          <span className="inline-flex items-center gap-2 self-start rounded-full border border-white/[0.1] bg-white/[0.05] px-4 py-1.5 font-mono text-xs font-semibold text-purple-200 sm:self-auto">
            <Link2 className="h-3.5 w-3.5 text-indigo-300" aria-hidden="true" />
            Code: {affiliate.referralCode} · {effectiveRate}% Rate
          </span>
        </div>

        {/* General Referral Link Card */}
        <section className="rounded-3xl border border-white/[0.08] bg-gradient-to-br from-[#171226] via-[#12101D] to-[#101624] p-5 shadow-[0_14px_40px_rgba(0,0,0,0.42)] sm:p-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-purple-300">
            Your General Referral Link
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Works for the homepage and preserves first-touch attribution for {settings.attributionWindowDays ?? 30} days.
          </p>
          <div className="mt-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <code className="block flex-1 break-all rounded-2xl border border-white/[0.1] bg-[#0B0914] px-4 py-3 font-mono text-xs font-semibold text-purple-100 sm:text-sm">
              {referralLink}
            </code>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void copyText(referralLink, 'Referral link')}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#6D28D9] to-[#2563EB] px-5 py-3 text-xs font-bold text-white shadow-[0_8px_20px_rgba(99,102,241,0.3)] sm:flex-none"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Link
              </button>
              <button
                type="button"
                onClick={() => void shareText(referralLink, 'Skill Flix')}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/[0.14] bg-white/[0.06] px-4 py-3 text-xs font-semibold text-white hover:bg-white/[0.12]"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                Share
              </button>
              <button
                type="button"
                onClick={() => void copyText(affiliate.referralCode, 'Referral code')}
                className="inline-flex items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.04] px-4 py-3 font-mono text-xs font-bold text-purple-200 hover:bg-white/[0.1]"
              >
                {affiliate.referralCode}
              </button>
            </div>
          </div>
        </section>

        {/* Course-Specific Affiliate Link Generator */}
        <CourseAffiliateLinkGenerator affiliate={affiliate} effectiveRate={effectiveRate} />

        {/* Live Tracking KPI Strip */}
        <section aria-label="Link tracking metrics" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Total Clicks', value: String(metrics.totalClicks), accent: 'text-white' },
            { label: 'Unique Visitors', value: String(metrics.uniqueVisitors), accent: 'text-blue-300' },
            { label: 'Registrations', value: String(metrics.totalSignups), accent: 'text-purple-300' },
            { label: 'Paid Purchases', value: String(metrics.totalSuccessfulSales), accent: 'text-emerald-300' },
            { label: 'Conversion Rate', value: `${metrics.conversionRate}%`, accent: 'text-cyan-300' },
            {
              label: 'Verified Earned',
              value: formatInr(metrics.lifetimeEarnings),
              accent: 'text-amber-300',
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-white/[0.08] bg-[#12101D]/90 p-4 backdrop-blur-md"
            >
              <p className="text-[11px] font-medium text-slate-400">{stat.label}</p>
              <p className={`mt-1.5 font-display text-xl font-bold tabular-nums ${stat.accent}`}>
                {stat.value}
              </p>
            </div>
          ))}
        </section>

        {/* Tracking Tabs: Course-Wise Performance, Clicks, Signups */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            {
              id: 'courses' as LinksTab,
              label: `Course Performance (${courseWiseRows.length})`,
              icon: BookOpen,
            },
            { id: 'clicks' as LinksTab, label: `Clicks (${clicks.length})`, icon: MousePointerClick },
            { id: 'signups' as LinksTab, label: `Signups (${referrals.length})`, icon: Users },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                tab === item.id
                  ? 'border-indigo-300/35 bg-gradient-to-r from-[#6D28D9] to-[#2563EB] text-white shadow-[0_6px_18px_rgba(99,102,241,0.35)]'
                  : 'border-white/[0.09] bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white'
              }`}
            >
              <item.icon className="h-3.5 w-3.5" aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </div>

        {/* TAB: Course-Wise Performance */}
        {tab === 'courses' && (
          <div className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[#12101D]/90 shadow-[0_14px_40px_rgba(0,0,0,0.4)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] bg-white/[0.03] text-xs text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Course</th>
                    <th className="px-4 py-3.5 text-right font-semibold">Clicks / Uniq</th>
                    <th className="px-4 py-3.5 text-right font-semibold">Signups</th>
                    <th className="px-4 py-3.5 text-right font-semibold">Pend / Paid</th>
                    <th className="px-4 py-3.5 text-right font-semibold">Conv %</th>
                    <th className="px-4 py-3.5 text-right font-semibold">Pend / Appr / Paid</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Link</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {courseWiseRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-12 text-center text-xs text-slate-400">
                        <BookOpen className="mx-auto mb-2.5 h-6 w-6 text-purple-400/70" aria-hidden="true" />
                        No course-specific tracking data yet. Generate a course link above and share it to see live stats here.
                      </td>
                    </tr>
                  ) : (
                    courseWiseRows.map((row) => {
                      const canCopy = Boolean(row.course?.published && row.course?.slug);
                      return (
                        <tr key={row.courseId} className="hover:bg-white/[0.03]">
                          <td className="px-5 py-3.5">
                            <div className="flex min-w-[200px] items-center gap-3">
                              {row.course && (
                                <CourseArtwork
                                  course={row.course}
                                  className="h-10 w-14 shrink-0 rounded-lg"
                                />
                              )}
                              <div>
                                <p className="font-display text-sm font-bold text-white">
                                  {row.courseTitle}
                                </p>
                                <p className="text-[11px] font-medium text-purple-300">
                                  {row.categoryName}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-200 tabular-nums whitespace-nowrap">
                            {row.totalClicks} / {row.uniqueVisitors}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-200 tabular-nums">
                            {row.signups}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                            <span className="text-amber-300">{row.pendingOrders}</span> /{' '}
                            <span className="font-bold text-emerald-300">{row.paidOrders}</span>
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs text-cyan-300 tabular-nums">
                            {row.conversionRate}%
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                            <span className="text-amber-300">{formatInr(row.pendingCommission)}</span>{' '}
                            /{' '}
                            <span className="text-indigo-300">{formatInr(row.approvedCommission)}</span>{' '}
                            /{' '}
                            <strong className="text-emerald-300">{formatInr(row.paidCommission)}</strong>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            {canCopy && row.course ? (
                              <button
                                type="button"
                                onClick={() => {
                                  const url = buildCourseReferralUrl(
                                    affiliate.referralCode,
                                    row.course!.slug,
                                    settings.siteUrl
                                  );
                                  void copyText(url, row.courseTitle);
                                }}
                                className="inline-flex items-center gap-1 rounded-full border border-white/[0.12] bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/[0.14]"
                              >
                                <Copy className="h-3 w-3" aria-hidden="true" />
                                Copy
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-500">Inactive</span>
                            )}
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

        {/* TAB: Clicks */}
        {tab === 'clicks' && (
          <div className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[#12101D]/90 shadow-[0_14px_40px_rgba(0,0,0,0.4)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] bg-white/[0.03] text-xs text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Click ID</th>
                    <th className="px-5 py-3.5 font-semibold">Type</th>
                    <th className="px-5 py-3.5 font-semibold">Course / Landing Page</th>
                    <th className="px-5 py-3.5 font-semibold">Date &amp; Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {clicks.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-12 text-center text-xs text-slate-400">
                        No clicks recorded yet.
                      </td>
                    </tr>
                  ) : (
                    clicks.map((clk) => (
                      <tr key={clk.id} className="hover:bg-white/[0.03]">
                        <td className="px-5 py-3 font-mono text-xs text-slate-300">{clk.id}</td>
                        <td className="px-5 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              clk.isUnique
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-white/[0.08] text-slate-300'
                            }`}
                          >
                            {clk.isUnique ? 'First-time' : 'Repeat'}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          {clk.courseTitle && (
                            <p className="text-xs font-semibold text-white">{clk.courseTitle}</p>
                          )}
                          <p className="font-mono text-xs text-slate-400">{clk.landingPath}</p>
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-400 tabular-nums">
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
          <div className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[#12101D]/90 shadow-[0_14px_40px_rgba(0,0,0,0.4)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] bg-white/[0.03] text-xs text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Learner</th>
                    <th className="px-5 py-3.5 font-semibold">Attributed Course</th>
                    <th className="px-5 py-3.5 font-semibold">Click ID</th>
                    <th className="px-5 py-3.5 font-semibold">Attributed</th>
                    <th className="px-5 py-3.5 font-semibold">Registered</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {referrals.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-12 text-center text-xs text-slate-400">
                        No referred signups yet.
                      </td>
                    </tr>
                  ) : (
                    referrals.map((r) => (
                      <tr key={r.id} className="hover:bg-white/[0.03]">
                        <td className="px-5 py-3.5 font-semibold text-white">
                          {r.referredUserName}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-300">
                          {r.courseTitle || 'General Link'}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-400">
                          {r.clickId || '—'}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-400 tabular-nums">
                          {new Date(r.attributedAt || r.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-400 tabular-nums">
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
      </div>
    </div>
  );
};
