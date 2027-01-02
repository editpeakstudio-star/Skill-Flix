import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Lock, BadgeCheck, UserCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getSafeInternalRedirect, type LoginRedirectState } from '../lib/authRedirect';
import { Logo } from '../components/Logo';
import {
  getActiveAttribution,
  isValidReferralCode,
  normalizeReferralCode,
} from '../lib/affiliateAttribution';
import { fetchReferralCodeRecord } from '../lib/affiliateService';

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Other',
];

interface VerifiedReferralInfo {
  code: string;
  referralName: string;
}

export const RegisterPage: React.FC = () => {
  const { register } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const routeState = (location.state as LoginRedirectState | null) || null;
  const from = getSafeInternalRedirect(routeState?.from || searchParams.get('next'), '/dashboard');
  const loginQuery = new URLSearchParams();
  const nextParam = searchParams.get('next');
  const reasonParam = searchParams.get('reason');
  if (nextParam) loginQuery.set('next', nextParam);
  if (reasonParam) loginQuery.set('reason', reasonParam);
  const loginSearch = loginQuery.toString() ? `?${loginQuery.toString()}` : '';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [state, setState] = useState('');
  const [customState, setCustomState] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [referralInfo, setReferralInfo] = useState<VerifiedReferralInfo | null>(null);
  const [referralLoading, setReferralLoading] = useState(false);

  const urlRefParam = searchParams.get('ref') || '';

  useEffect(() => {
    let active = true;

    const storedAttr = getActiveAttribution();
    const rawCandidate = storedAttr?.referralCode || urlRefParam;
    const candidateCode = normalizeReferralCode(rawCandidate);

    if (!candidateCode || !isValidReferralCode(candidateCode)) {
      setReferralInfo(null);
      setReferralLoading(false);
      return;
    }

    setReferralLoading(true);
    fetchReferralCodeRecord(candidateCode)
      .then((record) => {
        if (!active) return;
        if (record && (record.status === 'active' || record.status === 'pending')) {
          setReferralInfo({
            code: record.code,
            referralName: record.affiliateName?.trim() || 'Verified Partner',
          });
        } else {
          setReferralInfo(null);
        }
      })
      .catch(() => {
        if (!active) return;
        setReferralInfo(null);
      })
      .finally(() => {
        if (active) setReferralLoading(false);
      });

    return () => {
      active = false;
    };
  }, [urlRefParam]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    const cleanState = state.trim();
    const cleanCustomState = customState.trim();
    const resolvedState = cleanState === 'Other' ? cleanCustomState : cleanState;

    if (!cleanName) {
      setError('Please enter your full name.');
      return;
    }
    if (!cleanEmail) {
      setError('Please enter your email address.');
      return;
    }
    if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 7) {
      setError('Please enter a valid phone number.');
      return;
    }
    if (!cleanState) {
      setError('Please select your state.');
      return;
    }
    if (cleanState === 'Other' && !cleanCustomState) {
      setError('Please enter your state or region name.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await register(cleanName, cleanEmail, password, cleanPhone, resolvedState);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-68px)] items-center justify-center bg-hero-royal px-5 py-12 sm:py-14">
      <div className="w-full max-w-lg rounded-3xl border border-white/20 bg-white/95 p-7 shadow-[0_24px_70px_-15px_rgba(16,4,46,0.55)] backdrop-blur-xl sm:p-8">
        <div className="text-center">
          <div className="inline-block">
            <Logo variant="light" size="md" showTagline />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold text-[#0E0A1F]">
            Create Your Account
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Start learning digital skills with lifetime access.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {!referralLoading && referralInfo && (
            <div className="rounded-2xl border border-purple-200/90 bg-gradient-to-br from-[#F7F3FF] via-[#F2ECFF] to-[#EEF4FF] p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4C1D95]">
                  <BadgeCheck className="h-4 w-4 text-[#7B1FFE]" />
                  Affiliate Referral Detected
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600 border border-purple-100">
                  <Lock className="h-2.5 w-2.5 text-[#7B1FFE]" />
                  Locked
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-affiliate-code"
                    className="block text-[11px] font-semibold uppercase tracking-wide text-[#4C1D95]"
                  >
                    Affiliate Code
                  </label>
                  <div className="relative mt-1">
                    <input
                      id="reg-affiliate-code"
                      type="text"
                      readOnly
                      tabIndex={-1}
                      aria-readonly="true"
                      value={referralInfo.code}
                      className="w-full cursor-not-allowed rounded-xl border border-purple-200 bg-white/90 px-3.5 py-2 pr-8 font-mono text-sm font-bold text-[#2A0A6D] select-all focus:outline-none"
                    />
                    <Lock className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-purple-400" />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-referral-name"
                    className="block text-[11px] font-semibold uppercase tracking-wide text-[#4C1D95]"
                  >
                    Referral Name
                  </label>
                  <div className="relative mt-1">
                    <input
                      id="reg-referral-name"
                      type="text"
                      readOnly
                      tabIndex={-1}
                      aria-readonly="true"
                      value={referralInfo.referralName}
                      className="w-full cursor-not-allowed rounded-xl border border-purple-200 bg-white/90 px-3.5 py-2 pr-8 text-sm font-semibold text-[#2A0A6D] focus:outline-none"
                    />
                    <UserCheck className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-purple-400" />
                  </div>
                </div>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700">
              Full Name
            </label>
            <input
              id="reg-name"
              type="text"
              required
              autoComplete="name"
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Priya Sharma"
              className="mt-1.5 w-full rounded-2xl border border-purple-200 bg-[#FBF9FF] px-4 py-2.5 text-sm text-[#0E0A1F] placeholder:text-slate-400 focus:border-[#7B1FFE] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700">
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              maxLength={160}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 w-full rounded-2xl border border-purple-200 bg-[#FBF9FF] px-4 py-2.5 text-sm text-[#0E0A1F] placeholder:text-slate-400 focus:border-[#7B1FFE] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-700">
                Phone Number
              </label>
              <input
                id="reg-phone"
                type="tel"
                required
                autoComplete="tel"
                maxLength={30}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="mt-1.5 w-full rounded-2xl border border-purple-200 bg-[#FBF9FF] px-4 py-2.5 text-sm text-[#0E0A1F] placeholder:text-slate-400 focus:border-[#7B1FFE] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-state" className="block text-xs font-semibold text-slate-700">
                State
              </label>
              <select
                id="reg-state"
                required
                value={state}
                onChange={(e) => {
                  const nextState = e.target.value;
                  setState(nextState);
                  if (nextState !== 'Other') {
                    setCustomState('');
                  }
                }}
                className={`mt-1.5 w-full rounded-2xl border border-purple-200 bg-[#FBF9FF] px-4 py-2.5 text-sm focus:border-[#7B1FFE] focus:outline-none ${
                  state ? 'text-[#0E0A1F]' : 'text-slate-400'
                }`}
              >
                <option value="" disabled>
                  Select State
                </option>
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st} className="text-[#0E0A1F]">
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {state === 'Other' && (
            <div>
              <label htmlFor="reg-custom-state" className="block text-xs font-semibold text-slate-700">
                Enter Your State / Region
              </label>
              <input
                id="reg-custom-state"
                type="text"
                required
                maxLength={80}
                value={customState}
                onChange={(e) => setCustomState(e.target.value)}
                placeholder="Please enter your state or region name"
                className="mt-1.5 w-full rounded-2xl border border-purple-200 bg-[#FBF9FF] px-4 py-2.5 text-sm text-[#0E0A1F] placeholder:text-slate-400 focus:border-[#7B1FFE] focus:outline-none"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700">
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full rounded-2xl border border-purple-200 bg-[#FBF9FF] px-4 py-2.5 pr-10 text-sm text-[#0E0A1F] placeholder:text-slate-400 focus:border-[#7B1FFE] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-[#7B1FFE]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-confirm-password"
                className="block text-xs font-semibold text-slate-700"
              >
                Confirm Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="reg-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className={`w-full rounded-2xl border bg-[#FBF9FF] px-4 py-2.5 pr-10 text-sm text-[#0E0A1F] placeholder:text-slate-400 focus:outline-none ${
                    confirmPassword && confirmPassword !== password
                      ? 'border-rose-300 focus:border-rose-500'
                      : 'border-purple-200 focus:border-[#7B1FFE]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-[#7B1FFE]"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full bg-brand-gradient py-3 text-sm font-bold text-white shadow-violet-glow transition-transform hover:-translate-y-0.5 disabled:opacity-60"
          >
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-600">
          Already registered?{' '}
          <Link
            to={`/login${loginSearch}`}
            state={routeState || undefined}
            className="font-bold text-[#7B1FFE] hover:underline"
          >
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
};
