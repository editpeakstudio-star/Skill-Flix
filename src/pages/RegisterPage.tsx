import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { Logo } from '../components/Logo';

export const RegisterPage: React.FC = () => {
  const { register, loginWithGoogle, isFirebaseLive } = useApp();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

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
    <div className="flex min-h-[calc(100vh-64px)] items-center justify-center bg-[#070912] px-5 py-14">
      <div className="w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#121829] p-7 sm:p-8">
        <div className="text-center">
          <Logo variant="dark" size="md" />
          <h1 className="mt-5 font-display text-2xl font-bold text-white">Create Your Account</h1>
          <p className="mt-1 text-sm text-slate-400">Start learning digital skills with lifetime access.</p>
        </div>

        {error && (
          <div className="mt-5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Priya Sharma"
              className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#070912] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#FF6B35] focus:outline-none"
            />
          </div>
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
            <label className="block text-xs font-medium text-slate-300">Phone Number (optional)</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98XXXXXXXX"
              className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#070912] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#FF6B35] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#070912] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#FF6B35] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-brand-gradient py-2.5 text-sm font-semibold text-white disabled:opacity-60"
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
            className="mt-3 w-full rounded-lg border border-white/15 bg-white/[0.04] py-2.5 text-sm font-medium text-white hover:bg-white/[0.08]"
          >
            Sign up with Google
          </button>
        )}

        <p className="mt-6 text-center text-xs text-slate-400">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-white hover:text-[#FF6B35]">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
};
