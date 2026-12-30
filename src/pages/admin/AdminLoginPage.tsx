import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Logo } from '../../components/Logo';

export const AdminLoginPage: React.FC = () => {
  const { currentUser, isVerifiedAdmin, login, resetPassword, logout } = useApp();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isVerifiedAdmin) {
      navigate('/admin', { replace: true });
    }
  }, [isVerifiedAdmin, navigate]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const profile = await login(email, password);
      if (profile.role === 'admin') {
        navigate('/admin', { replace: true });
      } else {
        setError('Access Denied: This email account does not have administrator permissions.');
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to sign in. Please check your email and password.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    setError('');
    if (!email.trim()) {
      setError('Enter your admin email address first to reset your password.');
      return;
    }
    try {
      await resetPassword(email);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset email.');
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-hero-royal px-4 py-12">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-white/20 bg-white shadow-[0_28px_80px_-15px_rgba(16,4,46,0.6)]">
        <div className="bg-brand-gradient px-7 pb-10 pt-7">
          <p className="text-xs font-semibold text-purple-100">Admin Access</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">Admin Console</h1>
          <p className="mt-1 text-sm text-purple-100/90">
            Sign in with your authorized Skill Flix admin email and password.
          </p>
        </div>

        <div className="relative -mt-7 px-7">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border-4 border-white bg-[#2A0A6D] shadow-lg">
            <ShieldCheck className="h-6 w-6 text-purple-200" aria-hidden="true" />
          </div>
        </div>

        <div className="space-y-5 px-7 pb-8 pt-5">
          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium leading-relaxed text-rose-700"
            >
              {error}
            </div>
          )}

          {currentUser && !isVerifiedAdmin && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800">
              Currently signed in as <strong>{currentUser.email}</strong>, which does not have
              admin access.
              <button
                type="button"
                onClick={() => logout()}
                className="mt-2 block font-semibold text-[#6D28D9] hover:underline"
              >
                Sign out and switch account
              </button>
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-semibold text-slate-700">
                Admin Email Address
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                className="mt-1.5 w-full rounded-2xl border border-purple-200 bg-[#FBF9FF] px-4 py-2.5 text-sm text-[#0E0A1F] placeholder:text-slate-400 focus:border-[#7B1FFE] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-xs font-semibold text-[#7B1FFE] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative mt-1.5">
                <input
                  id="admin-password"
                  type={showPass ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-2xl border border-purple-200 bg-[#FBF9FF] px-4 py-2.5 pr-10 text-sm text-[#0E0A1F] placeholder:text-slate-400 focus:border-[#7B1FFE] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((p) => !p)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#2A0A6D]"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-brand-gradient py-3 text-sm font-bold text-white shadow-violet-glow transition-transform hover:-translate-y-0.5 disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Sign In as Admin'}
            </button>
          </form>

          <div className="flex items-center justify-between border-t border-purple-100 pt-5">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#2A0A6D]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Website
            </Link>
            <Logo variant="light" size="sm" />
          </div>
        </div>
      </div>
    </div>
  );
};
