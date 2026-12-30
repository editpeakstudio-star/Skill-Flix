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
      await login(email, password);
      navigate(from === '/admin' ? '/dashboard' : from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    try {
      await loginWithGoogle();
      navigate(from === '/admin' ? '/dashboard' : from, { replace: true });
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
    <div className="flex min-h-[calc(100vh-68px)] items-center justify-center bg-hero-royal px-5 py-14">
      <div className="w-full max-w-md rounded-3xl border border-white/20 bg-white/95 p-7 shadow-[0_24px_70px_-15px_rgba(16,4,46,0.55)] backdrop-blur-xl sm:p-8">
        <div className="text-center">
          <div className="inline-block">
            <Logo variant="light" size="md" showTagline />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold text-[#0E0A1F]">Welcome Back</h1>
          <p className="mt-1 text-sm text-slate-600">Sign in to continue your Skill Flix journey.</p>
        </div>

        {error && (
          <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 w-full rounded-2xl border border-purple-200 bg-[#FBF9FF] px-4 py-2.5 text-sm text-[#0E0A1F] placeholder:text-slate-400 focus:border-[#7B1FFE] focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">Password</label>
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
                type={showPass ? 'text' : 'password'}
                required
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
            disabled={submitting}
            className="w-full rounded-full bg-brand-gradient py-3 text-sm font-bold text-white shadow-violet-glow transition-transform hover:-translate-y-0.5 disabled:opacity-60"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        {isFirebaseLive && (
          <button
            type="button"
            onClick={handleGoogle}
            className="mt-3 w-full rounded-full border border-purple-200 bg-white py-2.5 text-sm font-semibold text-[#2A0A6D] transition-colors hover:bg-purple-50"
          >
            Continue with Google
          </button>
        )}

        <p className="mt-6 text-center text-xs text-slate-600">
          Don’t have an account?{' '}
          <Link to="/register" className="font-bold text-[#7B1FFE] hover:underline">
            Sign Up Free
          </Link>
        </p>
      </div>
    </div>
  );
};
