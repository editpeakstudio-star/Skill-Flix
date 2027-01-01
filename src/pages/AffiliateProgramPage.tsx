import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Link2,
  ShieldCheck,
  Share2,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  buildReferralUrl,
  isValidReferralCode,
  normalizeReferralCode,
} from '../lib/affiliateAttribution';
import {
  fetchOwnAffiliate,
  generateCandidateReferralCode,
  isReferralCodeAvailable,
  joinAffiliateProgram,
} from '../lib/affiliateService';
import type { Affiliate } from '../types';

const FAQS = [
  {
    q: 'How does the 30-day referral tracking window work?',
    a: 'When someone opens your unique referral URL, Skill Flix saves a secure attribution cookie for the configured window (30 days by default). If they explore the site and register or purchase within that window, the referral is attributed to you.',
  },
  {
    q: 'What if a visitor clicks another affiliate link after mine?',
    a: 'We preserve existing valid first-touch attribution during the active window so another link cannot accidentally overwrite your valid referral.',
  },
  {
    q: 'When are affiliate commissions generated and paid?',
    a: 'Commissions are generated once per order strictly after the student’s payment is verified — never from a frontend redirect. Once verified, commissions enter Pending review, then move to Approved, and are Paid via UPI or Bank Transfer with a recorded reference ID.',
  },
  {
    q: 'Can I earn commission on my own course purchases?',
    a: 'No. Self-referrals are automatically blocked both in the application and inside Firestore Security Rules.',
  },
  {
    q: 'What happens if an order is refunded or payment fails?',
    a: 'Refunded orders automatically reverse their linked commission, and failed payments reject it. Your Affiliate Dashboard reflects every status change in real time.',
  },
  {
    q: 'Do new affiliate accounts need approval?',
    a: 'No. As soon as you register your unique referral code, your affiliate account is activated automatically and your referral link works immediately for sharing, click tracking, and commissions.',
  },
];

export const AffiliateProgramPage: React.FC = () => {
  const { currentUser, settings, notify, isFirebaseLive } = useApp();
  const navigate = useNavigate();

  const [existingAffiliate, setExistingAffiliate] = useState<Affiliate | null>(null);
  const [checkingExisting, setCheckingExisting] = useState(false);

  const [preferredCode, setPreferredCode] = useState('');
  const [payoutDetails, setPayoutDetails] = useState('');
  const [codeStatus, setCodeStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid'>('idle');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const defaultRate =
    typeof settings.defaultCommissionRate === 'number' ? settings.defaultCommissionRate : 50;
  const windowDays =
    typeof settings.attributionWindowDays === 'number' ? settings.attributionWindowDays : 30;
  const programEnabled = settings.affiliateProgramEnabled !== false;

  useEffect(() => {
    let active = true;
    async function load() {
      if (!currentUser || !isFirebaseLive) {
        setExistingAffiliate(null);
        return;
      }
      setCheckingExisting(true);
      const found = await fetchOwnAffiliate(currentUser.uid);
      if (!active) return;
      setExistingAffiliate(found);
      if (!found && !preferredCode) {
        setPreferredCode(generateCandidateReferralCode(currentUser.displayName));
      }
      setCheckingExisting(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, [currentUser, isFirebaseLive]);

  const cleanedCode = normalizeReferralCode(preferredCode);
  const previewUrl = buildReferralUrl(cleanedCode || 'RAHUL123', settings.siteUrl);

  const handleCheckCode = async () => {
    setError('');
    if (!isValidReferralCode(cleanedCode)) {
      setCodeStatus('invalid');
      return;
    }
    setCodeStatus('checking');
    const available = await isReferralCodeAvailable(cleanedCode);
    setCodeStatus(available ? 'available' : 'taken');
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      navigate('/login', { state: { from: '/affiliate' } });
      return;
    }
    setError('');
    if (!isValidReferralCode(cleanedCode)) {
      setCodeStatus('invalid');
      setError('Referral code must be 4–20 uppercase letters or numbers (e.g. RAHUL123).');
      return;
    }
    setSubmitting(true);
    try {
      const aff = await joinAffiliateProgram({
        user: currentUser,
        preferredCode: cleanedCode,
        payoutDetails,
        configuredSiteUrl: settings.siteUrl,
        defaultCommissionRate: defaultRate,
      });
      setExistingAffiliate(aff);
      notify(
        'Affiliate account activated',
        `Your referral code ${aff.referralCode} is active and ready to share immediately.`
      );
      navigate('/affiliate/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to join the Affiliate Program.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F2FF]">
      {/* Hero */}
      <section className="bg-affiliate-royal pb-16 pt-14 text-white sm:pb-20 sm:pt-18">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-purple-300/25 bg-white/10 px-4 py-1.5 text-xs font-semibold text-purple-100">
            <Sparkles className="h-3.5 w-3.5 text-purple-300" aria-hidden="true" />
            Official Partner Program
          </div>

          <h1 className="mt-4 max-w-3xl font-display text-3xl font-bold tracking-tight sm:text-5xl text-balance">
            Earn <span className="text-brand-light-gradient">{defaultRate}% Commission</span> Sharing Skill Flix Courses
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-purple-100/85 sm:text-base">
            Join the Skill Flix Affiliate Program to get your unique referral link, real-time click &amp; signup tracking, verified order attribution, and transparent commission payouts.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            {existingAffiliate ? (
              <Link
                to="/affiliate/dashboard"
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-[#2A0A6D] shadow-lg transition-transform hover:-translate-y-0.5"
              >
                Open Affiliate Dashboard
                <ArrowRight className="h-4 w-4 text-[#7B1FFE]" aria-hidden="true" />
              </Link>
            ) : (
              <a
                href="#join-affiliate"
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-[#2A0A6D] shadow-lg transition-transform hover:-translate-y-0.5"
              >
                Join Affiliate Program
                <ArrowRight className="h-4 w-4 text-[#7B1FFE]" aria-hidden="true" />
              </a>
            )}
            <Link
              to="/income-sources"
              className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3 text-sm font-semibold text-white hover:bg-white/15"
            >
              Explore Income Tracks
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {[
              { label: 'Default Commission', value: `${defaultRate}%` },
              { label: 'Attribution Window', value: `${windowDays} Days` },
              { label: 'Tracking Accuracy', value: 'First-Touch' },
              { label: 'Dashboard Sync', value: 'Real-Time' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md"
              >
                <p className="font-display text-2xl font-bold text-white tabular-nums">{stat.value}</p>
                <p className="mt-1 text-xs text-purple-200">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-16 px-5 py-14 sm:px-8 sm:py-18">
        {/* How It Works */}
        <section>
          <div className="text-center">
            <span className="inline-block rounded-full bg-purple-100 px-3.5 py-1 text-xs font-semibold text-[#6D28D9]">
              Simple 4-Step Flow
            </span>
            <h2 className="mt-3 font-display text-2xl font-bold text-[#0E0A1F] sm:text-3xl">
              How the Affiliate Program Works
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Link2,
                step: '01',
                title: 'Join & Get Your Link',
                desc: 'Claim a unique referral code like RAHUL123 and receive your personal Skill Flix URL.',
              },
              {
                icon: Share2,
                step: '02',
                title: 'Share With Creators',
                desc: 'Post your link on YouTube, Instagram, WhatsApp, or blogs. Every click is recorded live.',
              },
              {
                icon: CheckCircle2,
                step: '03',
                title: 'Attribution & Signup',
                desc: `Visitors stay attributed for ${windowDays} days and link directly to you upon registration.`,
              },
              {
                icon: Wallet,
                step: '04',
                title: 'Verified Commission',
                desc: `Earn ${defaultRate}% on every verified paid order — tracked from Pending to Paid.`,
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-3xl border border-purple-900/[0.08] bg-white p-6 shadow-card-soft"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-violet-glow">
                    <item.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-xs font-bold text-purple-400">{item.step}</span>
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-[#0E0A1F]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Commission Structure & Benefits */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-3xl bg-hero-royal p-7 text-white shadow-card-soft lg:col-span-5 sm:p-8">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15">
              <Award className="h-5 w-5 text-purple-200" aria-hidden="true" />
            </div>
            <h2 className="mt-5 font-display text-2xl font-bold sm:text-3xl">
              Commission Structure
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-purple-100/80">
              Global default rate is <strong>{defaultRate}%</strong> on every verified course purchase. Top-performing partners can also receive custom rates configured by Skill Flix admins.
            </p>
            <div className="mt-6 space-y-3 text-sm">
              {[
                { status: 'Pending', desc: 'Created once payment is verified' },
                { status: 'Approved', desc: 'Cleared by admin for payout' },
                { status: 'Paid', desc: 'Settled with transaction reference' },
                { status: 'Rejected / Reversed', desc: 'Failed payment or refunded order' },
              ].map((row) => (
                <div
                  key={row.status}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-xs"
                >
                  <span className="font-semibold text-white">{row.status}</span>
                  <span className="text-right text-purple-200">{row.desc}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-purple-900/[0.08] bg-white p-7 shadow-card-soft lg:col-span-7 sm:p-8">
            <h2 className="font-display text-2xl font-bold text-[#0E0A1F]">
              Why Partner With Skill Flix?
            </h2>
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[
                {
                  icon: BarChart3,
                  title: 'Live Real-Time Analytics',
                  desc: 'Track total clicks, unique visitors, signups, conversion rate, and every rupee earned live from Firestore.',
                },
                {
                  icon: Clock,
                  title: `${windowDays}-Day Attribution Cookie`,
                  desc: 'Secure cookie persistence keeps your referral intact while learners explore courses before enrolling.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Fraud & Duplicate Protection',
                  desc: 'Firestore rules block self-referrals, duplicate signups, and duplicate commission entries per order.',
                },
                {
                  icon: Wallet,
                  title: 'Transparent Payout Ledger',
                  desc: 'View every payout reference ID, method (UPI / Bank Transfer), date, and settled commissions in one place.',
                },
              ].map((benefit) => (
                <div
                  key={benefit.title}
                  className="rounded-2xl border border-purple-100 bg-[#FBF9FF] p-5"
                >
                  <benefit.icon className="h-5 w-5 text-[#7B1FFE]" aria-hidden="true" />
                  <h3 className="mt-3 font-display text-base font-bold text-[#0E0A1F]">
                    {benefit.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{benefit.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Join Affiliate Form */}
        <section
          id="join-affiliate"
          className="rounded-3xl border border-purple-200 bg-white p-7 shadow-[0_24px_60px_-22px_rgba(76,29,149,0.22)] sm:p-10"
        >
          <div className="mx-auto max-w-2xl">
            <div className="text-center">
              <span className="inline-block rounded-full bg-purple-100 px-3.5 py-1 text-xs font-semibold text-[#6D28D9]">
                Affiliate Registration
              </span>
              <h2 className="mt-3 font-display text-2xl font-bold text-[#0E0A1F] sm:text-3xl">
                {existingAffiliate ? 'You Are Registered!' : 'Join the Affiliate Program'}
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                {existingAffiliate
                  ? 'Manage your unique referral link, track live clicks, and review earnings inside your Affiliate Dashboard.'
                  : 'Choose your unique referral code to generate your personal Skill Flix referral link.'}
              </p>
            </div>

            {!programEnabled && !existingAffiliate ? (
              <div className="mt-7 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-center text-sm text-amber-800">
                New affiliate registrations are currently paused by the administrator. Please check back later.
              </div>
            ) : !currentUser ? (
              <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
                <Link
                  to="/register"
                  className="w-full rounded-full bg-brand-gradient px-7 py-3.5 text-center text-sm font-bold text-white shadow-violet-glow sm:w-auto"
                >
                  Create Free Account to Join
                </Link>
                <Link
                  to="/login"
                  state={{ from: '/affiliate' }}
                  className="w-full rounded-full border border-purple-200 bg-[#FBF9FF] px-7 py-3.5 text-center text-sm font-semibold text-[#2A0A6D] hover:bg-purple-50 sm:w-auto"
                >
                  Sign In to Existing Account
                </Link>
              </div>
            ) : checkingExisting ? (
              <p className="mt-8 text-center text-sm text-slate-500">Checking affiliate status...</p>
            ) : existingAffiliate ? (
              <div className="mt-7 space-y-4 rounded-2xl border border-purple-100 bg-[#F6F2FF] p-5 text-center">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#7B1FFE]">
                  Status: {existingAffiliate.status === 'pending' ? 'active' : existingAffiliate.status}
                </p>
                <code className="block break-all rounded-xl bg-white px-4 py-3 font-mono text-sm font-bold text-[#2A0A6D]">
                  {existingAffiliate.referralUrl}
                </code>
                <Link
                  to="/affiliate/dashboard"
                  className="inline-flex items-center gap-2 rounded-full bg-brand-gradient px-7 py-3 text-sm font-bold text-white shadow-violet-glow"
                >
                  Open Affiliate Dashboard
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <form onSubmit={handleJoin} className="mt-8 space-y-5">
                {error && (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                    {error}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Choose Your Referral Code (4–20 letters or numbers)
                  </label>
                  <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      required
                      maxLength={20}
                      value={preferredCode}
                      onChange={(e) => {
                        setPreferredCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                        setCodeStatus('idle');
                      }}
                      placeholder="RAHUL123"
                      className="flex-1 rounded-2xl border border-purple-200 bg-[#FBF9FF] px-4 py-3 font-mono text-sm font-bold text-[#0E0A1F] uppercase focus:border-[#7B1FFE] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleCheckCode}
                      className="rounded-2xl border border-purple-200 bg-purple-50 px-5 py-3 text-xs font-semibold text-[#4C1D95] hover:bg-purple-100 whitespace-nowrap"
                    >
                      {codeStatus === 'checking' ? 'Checking...' : 'Check Availability'}
                    </button>
                  </div>
                  {codeStatus === 'available' && (
                    <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" /> Code is available!
                    </p>
                  )}
                  {codeStatus === 'taken' && (
                    <p className="mt-1.5 text-xs font-semibold text-rose-600">
                      That code is already taken. Try adding numbers.
                    </p>
                  )}
                  {codeStatus === 'invalid' && (
                    <p className="mt-1.5 text-xs font-semibold text-rose-600">
                      Use 4–20 uppercase letters or numbers only (no spaces or symbols).
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-purple-100 bg-[#F6F2FF] p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7B1FFE]">
                    Preview Referral Link
                  </p>
                  <p className="mt-1 break-all font-mono text-xs font-semibold text-[#2A0A6D] sm:text-sm">
                    {previewUrl}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Payout UPI ID / Bank Note (optional, private to you &amp; admins)
                  </label>
                  <input
                    type="text"
                    maxLength={240}
                    value={payoutDetails}
                    onChange={(e) => setPayoutDetails(e.target.value)}
                    placeholder="yourname@upi or bank details"
                    className="mt-1.5 w-full rounded-2xl border border-purple-200 bg-[#FBF9FF] px-4 py-3 text-sm text-[#0E0A1F] placeholder:text-slate-400 focus:border-[#7B1FFE] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-full bg-brand-gradient py-3.5 text-sm font-bold text-white shadow-violet-glow transition-transform hover:-translate-y-0.5 disabled:opacity-60"
                >
                  {submitting ? 'Creating Partner Account...' : 'Join Affiliate Program'}
                </button>
              </form>
            )}
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto max-w-3xl">
          <div className="text-center">
            <h2 className="font-display text-2xl font-bold text-[#0E0A1F] sm:text-3xl">
              Frequently Asked Questions
            </h2>
          </div>
          <div className="mt-7 space-y-3">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className="overflow-hidden rounded-2xl border border-purple-900/[0.08] bg-white shadow-card-soft"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-[#0E0A1F]"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#7B1FFE] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-purple-50 px-5 pb-4 pt-3 text-sm leading-relaxed text-slate-600">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
