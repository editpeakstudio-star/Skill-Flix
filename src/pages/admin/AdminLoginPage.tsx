import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Logo } from '../../components/Logo';

export const AdminLoginPage: React.FC = () => {
  const { login, resetPassword, isFirebaseLive, notify } = useApp();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const profile = await login(email, password);
      if (profile.role !== 'admin') {
        setError('This account does not have administrator privileges.');
        return;
      }
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#070912] px-4 py-12">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-white/[0.1] bg-[#121829] shadow-2xl shadow-black/50">
        {/* Top gradient header band mirroring reference /admin login */}
        <div className="bg-brand-gradient px-7 pb-10 pt-7">
          <p className="text-xs font-semibold text-white/85">Restricted Access</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">Welcome Back!</h1>
          <p className="mt-1 text-sm text-white/85">
            Sign in to continue to the SKILL FLIX Admin Panel.
          </p>
        </div>

        {/* Overlapping emblem */}
        <div className="relative -mt-7 px-7">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-[#0D111E] shadow-lg">
            <ShieldCheck className="h-7 w-7 text-[#FF6B35]" aria-hidden="true" />
          </div>
        </div>

        <div className="px-7 pb-8 pt-4">
          {error && (
            <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter registered admin email"
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#070912] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#FF6B35] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Password</label>
              <div className="relative mt-1.5">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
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

            <div className="flex justify-end">
              <button
                type="button"
                onClick={async () => {
                  if (!email.trim()) {
                    notify('Enter email first', 'Enter your admin email to recover access.', 'info');
                    return;
                  }
                  await resetPassword(email);
                }}
                className="text-xs font-medium text-slate-400 hover:text-white"
              >
                Forgot password? Try to recover
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-brand-gradient py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-92 disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Log In'}
            </button>
          </form>

          {!isFirebaseLive && (
            <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#0D111E] p-3.5 text-xs text-slate-400">
              <p className="font-semibold text-slate-200">Preview Admin Credentials</p>
              <button
                type="button"
                onClick={() => {
                  setEmail('admin@skillflix.academy');
                  setPassword('preview-admin');
                }}
                className="mt-2 rounded-md bg-white/[0.08] px-3 py-1.5 font-medium text-white hover:bg-white/[0.15]"
              >
                Autofill admin@skillflix.academy
              </button>
            </div>
          )}

          <div className="mt-6 flex items-center justify-between border-t border-white/[0.07] pt-5">
            <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Website
            </Link>
            <Logo variant="dark" size="sm" />
          </div>
        </div>
      </div>
    </div>
  );
};
