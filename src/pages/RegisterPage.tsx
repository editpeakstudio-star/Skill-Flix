import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { Logo } from '../components/Logo';
import { getActiveAttribution } from '../lib/affiliateAttribution';

export const RegisterPage: React.FC = () => {
  const { register, loginWithGoogle, isFirebaseLive } = useApp();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const activeRef = getActiveAttribution();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await register(name, email, password, phone);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-68px)] items-center justify-center bg-hero-royal px-5 py-14">
      <div className="w-full max-w-md rounded-3xl border border-white/20 bg-white/95 p-7 shadow-[0_24px_70px_-15px_rgba(16,4,46,0.55)] backdrop-blur-xl sm:p-8">
        <div className="text-center">
          <div className="inline-block">
            <Logo variant="light" size="md" showTagline />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold text-[#0E0A1F]">Create Your Account</h1>
          <p className="mt-1 text-sm text-slate-600">Start learning digital skills with lifetime access.</p>
        </div>

        {activeRef && (
          <div className="mt-4 rounded-2xl border border-purple-200 bg-[#F6F2FF] px-4 py-2.5 text-center text-xs text-[#4C1D95]">
            Referred by partner code <strong className="font-mono">{activeRef.referralCode}</strong> — attribution will be linked automatically.
          </div>
        )}

        {error && (
          <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Priya Sharma"
              className="mt-1.5 w-full rounded-2xl border border-purple-200 bg-[#FBF9FF] px-4 py-2.5 text-sm text-[#0E0A1F] placeholder:text-slate-400 focus:border-[#7B1FFE] focus:outline-none"
            />
          </div>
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
            <label className="block text-xs font-semibold text-slate-700">Phone Number (optional)</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98XXXXXXXX"
              className="mt-1.5 w-full rounded-2xl border border-purple-200 bg-[#FBF9FF] px-4 py-2.5 text-sm text-[#0E0A1F] placeholder:text-slate-400 focus:border-[#7B1FFE] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="mt-1.5 w-full rounded-2xl border border-purple-200 bg-[#FBF9FF] px-4 py-2.5 text-sm text-[#0E0A1F] placeholder:text-slate-400 focus:border-[#7B1FFE] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full bg-brand-gradient py-3 text-sm font-bold text-white shadow-violet-glow transition-transform hover:-translate-y-0.5 disabled:opacity-60"
          >
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        {isFirebaseLive && (
          <button
            type="button"
            onClick={async () => {
              try {
                await loginWithGoogle();
                navigate('/dashboard', { replace: true });
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
              }
            }}
            className="mt-3 w-full rounded-full border border-purple-200 bg-white py-2.5 text-sm font-semibold text-[#2A0A6D] hover:bg-purple-50"
          >
            Sign up with Google
          </button>
        )}

        <p className="mt-6 text-center text-xs text-slate-600">
          Already registered?{' '}
          <Link to="/login" className="font-bold text-[#7B1FFE] hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
};
