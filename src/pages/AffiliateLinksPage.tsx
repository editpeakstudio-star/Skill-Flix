import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Link2,
  Share2,
  Wallet,
} from 'lucide-react';
import { CourseAffiliateLinkGenerator } from '../components/affiliate/CourseAffiliateLinkGenerator';
import { useApp } from '../context/AppContext';
import { useAffiliateData } from '../hooks/useAffiliateData';

export const AffiliateLinksPage: React.FC = () => {
  const { currentUser, settings, notify } = useApp();
  const { loadingAff, affiliate, effectiveRate, referralLink } = useAffiliateData();

  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  if (!currentUser) return null;

  if (loadingAff) {
    return (
      <div className="min-h-screen bg-[#06050B] px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-6xl space-y-4">
          <div className="h-28 animate-pulse rounded-2xl border border-white/[0.06] bg-white/[0.03]" />
          <div className="h-24 animate-pulse rounded-2xl border border-white/[0.06] bg-white/[0.03]" />
          <div className="h-64 animate-pulse rounded-2xl border border-white/[0.06] bg-white/[0.03]" />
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
            Create your partner account first to generate unique referral links and earn on every verified course sale.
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

  const attributionDays = settings.attributionWindowDays ?? 30;
  const statusLabel =
    affiliate.status === 'active'
      ? 'Active Partner'
      : affiliate.status === 'pending'
        ? 'Pending Approval'
        : 'Suspended';

  const statusTextClass =
    affiliate.status === 'active'
      ? 'text-emerald-300'
      : affiliate.status === 'pending'
        ? 'text-amber-300'
        : 'text-rose-300';

  const copyText = async (text: string, label: string, target: 'link' | 'code') => {
    try {
      await navigator.clipboard.writeText(text);
      if (target === 'link') {
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 2000);
      } else {
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 2000);
      }
      notify(`${label} copied`, text, 'success');
    } catch {
      notify('Copy failed', 'Please copy manually.', 'error');
    }
  };



  const howItWorksSteps = [
    {
      step: '01',
      title: 'Copy Your Link',
      desc: 'Use your personal link or pick a course below.',
      icon: Link2,
    },
    {
      step: '02',
      title: 'Share Anywhere',
      desc: 'Send via WhatsApp, Telegram, or social bios.',
      icon: Share2,
    },
    {
      step: '03',
      title: 'Automatic Tracking',
      desc: `${attributionDays}-day first-touch attribution on every visit.`,
      icon: CheckCircle2,
    },
    {
      step: '04',
      title: 'Earn Commission',
      desc: 'Credited automatically after verified enrollments.',
      icon: Award,
    },
  ];

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#06050B] pb-14 text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-12 h-80 w-80 rounded-full bg-[#6D28D9]/18 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-32 h-80 w-80 rounded-full bg-[#2563EB]/12 blur-[120px]"
      />

      <div className="relative z-10 mx-auto max-w-6xl space-y-4 px-4 pt-5 sm:space-y-5 sm:px-6 sm:pt-7">
        {/* Compact Top Header */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <Link
              to="/affiliate/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-300 transition-colors hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Affiliate Dashboard
            </Link>
            <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Affiliate Links
            </h1>
            <p className="mt-0.5 text-xs text-slate-400 sm:text-sm">
              Copy your personal link or generate trackable links for individual Skill Flix courses.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className={`text-xs font-semibold ${statusTextClass}`}>{statusLabel}</span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={() => void copyText(affiliate.referralCode, 'Referral code', 'code')}
              title="Copy referral code"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1.5 font-mono text-xs font-bold text-purple-200 transition-colors hover:border-purple-400/40 hover:bg-white/[0.1]"
            >
              {copiedCode ? (
                <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-purple-300" aria-hidden="true" />
              )}
              {affiliate.referralCode}
            </button>
            <Link
              to="/affiliate/tracking"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-cyan-400/30 bg-cyan-500/12 px-3.5 py-1.5 text-xs font-semibold text-cyan-100 transition-colors hover:bg-cyan-500/20 hover:text-white"
            >
              <BarChart3 className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              Tracking Dashboard
            </Link>
          </div>
        </div>

        {/* Compact Main Personal Affiliate Link Card (Single Link, Single Copy Button, WhatsApp & Telegram) */}
        <section className="relative overflow-hidden rounded-2xl border border-purple-400/20 bg-gradient-to-br from-[#150F28]/95 via-[#0E0B1B]/95 to-[#0B1220]/95 p-4 shadow-[0_18px_44px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-5">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[2px] w-full bg-gradient-to-r from-[#A855F7] via-[#6366F1] to-cyan-400"
          />

          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-base font-bold text-white sm:text-lg">
                Your Personal Affiliate Link
              </h2>
              <p className="mt-0.5 text-xs text-slate-300">
                Earn <strong className="text-emerald-300">{effectiveRate}% commission</strong> with{' '}
                <strong className="text-white">{attributionDays}-day</strong> first-touch attribution across all courses.
              </p>
            </div>
          </div>

          {/* Single Main URL Box + Single Copy Link Button */}
          <div className="mt-3.5 flex flex-col gap-2.5 rounded-xl border border-white/[0.1] bg-[#07060D]/90 p-2.5 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-2 px-1.5">
              <Link2 className="h-4 w-4 shrink-0 text-cyan-400" aria-hidden="true" />
              <code className="block w-full truncate font-mono text-xs font-semibold text-purple-100 sm:text-sm">
                {referralLink}
              </code>
            </div>

            <button
              type="button"
              onClick={() => void copyText(referralLink, 'Personal referral link', 'link')}
              className={`inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-bold text-white transition-all ${
                copiedLink
                  ? 'bg-emerald-600'
                  : 'bg-gradient-to-r from-[#7C3AED] via-[#4F46E5] to-[#06B6D4] hover:brightness-110 active:scale-[0.98]'
              }`}
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy Link
                </>
              )}
            </button>
          </div>



          {affiliate.status !== 'active' && (
            <p className="mt-3 rounded-lg border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              Your partner account is currently <strong className="capitalize">{affiliate.status}</strong>. Links activate once approved by an admin.
            </p>
          )}
        </section>

        {/* Compact 4-Step Guide */}
        <section
          aria-label="How the affiliate program works"
          className="rounded-2xl border border-white/[0.08] bg-[#0E0B1A]/90 p-3.5 sm:p-4"
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {howItWorksSteps.map((item) => (
              <div
                key={item.step}
                className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5"
              >
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-purple-500/15 text-purple-300 ring-1 ring-purple-400/25">
                  <item.icon className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white">
                    <span className="mr-1 font-mono text-[10px] text-cyan-300">{item.step}.</span>
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-400">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Course-Specific Affiliate Link Generator */}
        <CourseAffiliateLinkGenerator affiliate={affiliate} effectiveRate={effectiveRate} />

        {/* Compact Link to Detailed Tracking Dashboard */}
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#0E0B1A]/90 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
          <div>
            <p className="text-sm font-bold text-white">Looking for click &amp; conversion analytics?</p>
            <p className="text-xs text-slate-400">
              View clicks, unique visitors, signups, conversion rates, and per-course earnings in your Tracking Dashboard.
            </p>
          </div>
          <Link
            to="/affiliate/tracking"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-purple-400/35 bg-purple-500/15 px-4 py-2 text-xs font-semibold text-purple-100 transition-colors hover:bg-purple-500/25 hover:text-white"
          >
            <BarChart3 className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
            Open Tracking Dashboard
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
};
