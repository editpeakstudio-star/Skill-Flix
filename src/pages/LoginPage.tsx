import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Logo } from '../components/Logo';

export const LoginPage: React.FC = () => {
  const { login, loginWithGoogle, resetPassword, isFirebaseLive, notify } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const profile = await login(email, password);
      navigate(profile.role === 'admin' && from === '/dashboard' ? '/admin' : from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    try {
      const profile = await loginWithGoogle();
      navigate(profile.role === 'admin' ? '/admin' : from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    }
  };

  const handleReset = async () => {
    if (!email.trim()) {
      notify('Enter email first', 'Type your registered email to receive a reset link.', 'info');
      return;
    }
    try {
      await resetPassword(email);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset email.');
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-64px)] items-center justify-center bg-[#070912] px-5 py-14">
      <div className="w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#121829] p-7 sm:p-8">
        <div className="text-center">
          <Logo variant="dark" size="md" />
          <h1 className="mt-5 font-display text-2xl font-bold text-white">Welcome Back</h1>
          <p className="mt-1 text-sm text-slate-400">Sign in to continue your SKILL FLIX learning journey.</p>
        </div>

        {error && (
          <div className="mt-5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#070912] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#FF6B35] focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-medium text-slate-300">Password</label>
              <button
                type="button"
                onClick={handleReset}
                className="text-xs font-medium text-[#FF6B35] hover:underline"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative mt-1.5">
              <input
                type={showPass ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-lg border border-white/10 bg-[#070912] px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-slate-500 focus:border-[#FF6B35] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPass((p) => !p)}
                aria-label={showPass ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-brand-gradient py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        {isFirebaseLive && (
          <button
            type="button"
            onClick={handleGoogle}
            className="mt-3 w-full rounded-lg border border-white/15 bg-white/[0.04] py-2.5 text-sm font-medium text-white hover:bg-white/[0.08] transition-colors"
          >
            Continue with Google
          </button>
        )}

        {!isFirebaseLive && (
          <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#0D111E] p-3.5 text-xs text-slate-400 space-y-1.5">
            <p className="font-semibold text-slate-200">Quick Preview Accounts</p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setEmail('riya.verma@example.com');
                  setPassword('preview-pass');
                }}
                className="rounded-md bg-white/[0.07] px-2.5 py-1 text-slate-200 hover:bg-white/[0.14]"
              >
                Student Demo
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail('admin@skillflix.academy');
                  setPassword('preview-admin');
                }}
                className="rounded-md bg-[#FF2E54]/15 px-2.5 py-1 text-[#FF6B35] hover:bg-[#FF2E54]/25"
              >
                Admin Demo
              </button>
            </div>
          </div>
        )}

        <p className="mt-6 text-center text-xs text-slate-400">
          Don’t have an account?{' '}
          <Link to="/register" className="font-semibold text-white hover:text-[#FF6B35]">
            Register Now
          </Link>
        </p>
      </div>
    </div>
  );
};
