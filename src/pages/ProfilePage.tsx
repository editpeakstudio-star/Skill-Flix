import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  Check,
  Copy,
  Globe,
  KeyRound,
  LogOut,
  Mail,
  Phone,
  Settings,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { copyToClipboard } from '../lib/clipboard';
import type { Currency } from '../types';

export const ProfilePage: React.FC = () => {
  const {
    currentUser,
    currency,
    setCurrency,
    updateOwnProfile,
    resetPassword,
    logout,
    notify,
  } = useApp();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(currentUser?.displayName || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [stateRegion, setStateRegion] = useState(currentUser?.state || '');
  const [bio, setBio] = useState(currentUser?.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setDisplayName(currentUser.displayName || '');
      setPhone(currentUser.phone || '');
      setStateRegion(currentUser.state || '');
      setBio(currentUser.bio || '');
      setAvatarError(false);
    }
  }, [currentUser]);

  if (!currentUser) return null;

  const trimmedName = displayName.trim() || currentUser.displayName || 'Skill Flix Learner';
  const initials =
    trimmedName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'SF';

  const joinedDate = currentUser.createdAt
    ? new Date(currentUser.createdAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Member';

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      notify('Display name required', 'Please enter your name before saving.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await updateOwnProfile({
        displayName: displayName.trim(),
        phone: phone.trim(),
        state: stateRegion.trim(),
        bio: bio.trim(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save profile right now.';
      notify('Update failed', msg, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!currentUser.email) return;
    setSendingReset(true);
    try {
      await resetPassword(currentUser.email);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not send password reset email.';
      notify('Reset failed', msg, 'error');
    } finally {
      setSendingReset(false);
    }
  };

  const handleCopyReferral = async () => {
    if (!currentUser.referralCode) return;
    const ok = await copyToClipboard(currentUser.referralCode);
    if (ok) {
      setCopiedCode(true);
      notify('Referral code copied', currentUser.referralCode, 'info');
      window.setTimeout(() => setCopiedCode(false), 1800);
    } else {
      notify('Copy failed', 'Please copy your referral code manually.', 'error');
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      navigate('/');
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#060911] pb-20 text-slate-100">
      {/* Ambient background glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-0 h-80 w-80 rounded-full bg-cyan-500/[0.12] blur-[110px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-48 h-80 w-80 rounded-full bg-purple-600/[0.12] blur-[120px]"
      />

      <div className="relative z-10 mx-auto max-w-5xl px-4 pt-6 sm:px-6 sm:pt-9">
        {/* Back navigation */}
        <div className="mb-4">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 transition-colors hover:text-white sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Home
          </Link>
        </div>

        {/* Profile Hero Header */}
        <section className="relative overflow-hidden rounded-3xl border border-cyan-400/15 bg-gradient-to-br from-[#0D1729]/95 via-[#0A111F]/95 to-[#150F2B]/95 p-5 shadow-[0_20px_54px_rgba(0,0,0,0.48)] sm:p-7">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[2px] w-full bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-500"
          />
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              {currentUser.avatarUrl && !avatarError ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.displayName}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarError(true)}
                  className="h-16 w-16 shrink-0 rounded-2xl border border-cyan-300/35 object-cover shadow-[0_0_24px_rgba(6,182,212,0.25)] sm:h-20 sm:w-20"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-purple-300/30 bg-gradient-to-br from-cyan-500/25 via-blue-600/30 to-purple-600/35 font-display text-xl font-bold text-white shadow-[0_0_24px_rgba(124,58,237,0.25)] sm:h-20 sm:w-20 sm:text-2xl">
                  {initials}
                </div>
              )}

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/25 bg-cyan-500/12 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-cyan-200">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    {currentUser.role}
                  </span>
                  <span className="inline-flex items-center rounded-full border border-emerald-400/25 bg-emerald-500/12 px-2.5 py-0.5 text-[10px] font-semibold capitalize text-emerald-200">
                    {currentUser.status}
                  </span>
                </div>
                <h1 className="mt-1.5 truncate font-display text-xl font-bold tracking-tight text-white sm:text-3xl">
                  {currentUser.displayName}
                </h1>
                <p className="mt-0.5 truncate text-xs text-slate-400 sm:text-sm">
                  {currentUser.email}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
              <div className="rounded-2xl border border-cyan-400/20 bg-white/[0.04] px-4 py-2.5 text-center backdrop-blur-md">
                <p className="font-mono text-lg font-bold text-cyan-300 tabular-nums sm:text-xl">
                  {currentUser.enrolledCourseIds.length}
                </p>
                <p className="text-[11px] font-medium text-slate-300">Packages</p>
              </div>
              <div className="rounded-2xl border border-purple-400/20 bg-white/[0.04] px-4 py-2.5 text-center backdrop-blur-md">
                <p className="font-mono text-lg font-bold text-purple-300 tabular-nums sm:text-xl">
                  {currentUser.completedLessonIds.length}
                </p>
                <p className="text-[11px] font-medium text-slate-300">Episodes Done</p>
              </div>
            </div>
          </div>
        </section>

        {/* Main Profile Grid */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Editable Profile Information */}
          <form
            onSubmit={handleSaveProfile}
            className="space-y-5 rounded-3xl border border-white/[0.08] bg-[#0C1220]/90 p-5 shadow-[0_14px_40px_rgba(0,0,0,0.4)] sm:p-7 lg:col-span-7"
          >
            <div className="flex items-center gap-2.5 border-b border-white/[0.07] pb-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-500/12 text-cyan-300">
                <UserIcon className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-white">Profile Information</h2>
                <p className="text-xs text-slate-400">
                  Update your personal details synced with your SkillFlix account.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="profile-name" className="block text-xs font-semibold text-slate-300">
                  Full Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  maxLength={100}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-1.5 w-full rounded-2xl border border-white/[0.12] bg-[#070B14] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="profile-email" className="block text-xs font-semibold text-slate-300">
                  Email Address
                </label>
                <div className="relative mt-1.5">
                  <Mail
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                    aria-hidden="true"
                  />
                  <input
                    id="profile-email"
                    type="email"
                    disabled
                    value={currentUser.email}
                    className="w-full rounded-2xl border border-white/[0.08] bg-white/[0.04] py-2.5 pl-10 pr-4 text-sm text-slate-400"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="profile-phone" className="block text-xs font-semibold text-slate-300">
                  Phone Number
                </label>
                <div className="relative mt-1.5">
                  <Phone
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                    aria-hidden="true"
                  />
                  <input
                    id="profile-phone"
                    type="tel"
                    maxLength={30}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-2xl border border-white/[0.12] bg-[#070B14] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="profile-state" className="block text-xs font-semibold text-slate-300">
                  State / Region
                </label>
                <input
                  id="profile-state"
                  type="text"
                  maxLength={80}
                  value={stateRegion}
                  onChange={(e) => setStateRegion(e.target.value)}
                  placeholder="e.g. Maharashtra"
                  className="mt-1.5 w-full rounded-2xl border border-white/[0.12] bg-[#070B14] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="profile-bio" className="block text-xs font-semibold text-slate-300">
                  Short Bio
                </label>
                <textarea
                  id="profile-bio"
                  rows={4}
                  maxLength={500}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Share what skills or creator goals you are focusing on..."
                  className="mt-1.5 w-full rounded-2xl border border-white/[0.12] bg-[#070B14] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end pt-2">
              <button
                type="submit"
                disabled={savingProfile}
                className="w-full rounded-full bg-gradient-to-r from-cyan-500 via-blue-600 to-purple-600 px-7 py-3 text-sm font-bold text-white shadow-[0_8px_22px_rgba(6,182,212,0.34)] transition-all hover:brightness-110 disabled:opacity-60 sm:w-auto"
              >
                {savingProfile ? 'Saving Changes...' : 'Save Profile'}
              </button>
            </div>
          </form>

          {/* Right: Account Details, Settings & Sign Out */}
          <div className="space-y-5 lg:col-span-5">
            {/* Account Details Card */}
            <section className="rounded-3xl border border-white/[0.08] bg-[#0C1220]/90 p-5 shadow-[0_14px_40px_rgba(0,0,0,0.4)] sm:p-6">
              <div className="flex items-center gap-2.5 border-b border-white/[0.07] pb-3.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-purple-400/25 bg-purple-500/12 text-purple-300">
                  <Award className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-white">Account Details</h2>
                  <p className="text-[11px] text-slate-400">Membership &amp; account status</p>
                </div>
              </div>

              <dl className="mt-4 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-400">Member Since</dt>
                  <dd className="font-medium text-slate-100">{joinedDate}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-400">Account Status</dt>
                  <dd className="font-semibold capitalize text-emerald-300">{currentUser.status}</dd>
                </div>
                {currentUser.referralCode && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-400">Referral Code</dt>
                    <dd>
                      <button
                        type="button"
                        onClick={handleCopyReferral}
                        className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/25 bg-cyan-500/12 px-3 py-1 font-mono text-[11px] font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/20"
                      >
                        {copiedCode ? (
                          <Check className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3 w-3" aria-hidden="true" />
                        )}
                        {currentUser.referralCode}
                      </button>
                    </dd>
                  </div>
                )}
              </dl>
            </section>

            {/* Account Settings Card */}
            <section
              id="settings"
              className="scroll-mt-24 rounded-3xl border border-white/[0.08] bg-[#0C1220]/90 p-5 shadow-[0_14px_40px_rgba(0,0,0,0.4)] sm:p-6"
            >
              <div className="flex items-center gap-2.5 border-b border-white/[0.07] pb-3.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-400/25 bg-blue-500/12 text-blue-300">
                  <Settings className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-white">Account Settings</h2>
                  <p className="text-[11px] text-slate-400">Display currency &amp; password security</p>
                </div>
              </div>

              <div className="mt-4 space-y-4">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                    <Globe className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                    Preferred Currency
                  </label>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {(['INR', 'USD'] as Currency[]).map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setCurrency(option)}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                          currency === option
                            ? 'border-cyan-400/45 bg-cyan-500/20 text-cyan-100 shadow-[0_0_14px_rgba(6,182,212,0.18)]'
                            : 'border-white/[0.09] bg-white/[0.03] text-slate-400 hover:bg-white/[0.07] hover:text-white'
                        }`}
                      >
                        {option === 'INR' ? 'INR (₹)' : 'USD ($)'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-white/[0.07] pt-4">
                  <p className="text-xs font-semibold text-slate-300">Password &amp; Security</p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Receive a secure Firebase password reset link at {currentUser.email}.
                  </p>
                  <button
                    type="button"
                    disabled={sendingReset}
                    onClick={handleSendResetEmail}
                    className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.05] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/[0.1] disabled:opacity-60"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                    {sendingReset ? 'Sending Reset Email...' : 'Send Password Reset Email'}
                  </button>
                </div>
              </div>
            </section>

            {/* Sign Out Card */}
            <section className="rounded-3xl border border-rose-500/20 bg-[#140B14]/70 p-5 shadow-[0_14px_40px_rgba(0,0,0,0.35)] sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-display text-sm font-bold text-white">Sign Out</h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Sign out of your SkillFlix account on this device.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={handleSignOut}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-rose-500/35 bg-rose-500/15 px-5 py-2.5 text-xs font-bold text-rose-200 transition-colors hover:bg-rose-500/25 hover:text-white disabled:opacity-60"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  {signingOut ? 'Signing Out...' : 'Sign Out'}
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
