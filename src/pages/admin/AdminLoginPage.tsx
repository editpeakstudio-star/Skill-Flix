import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Logo } from '../../components/Logo';

export const AdminLoginPage: React.FC = () => {
  const { currentUser, isVerifiedAdmin, loginAdminWithGoogle, logout } = useApp();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isVerifiedAdmin) {
      navigate('/admin', { replace: true });
    }
  }, [isVerifiedAdmin, navigate]);

  const handleGoogleAdminLogin = async () => {
    setError('');
    setLoading(true);
    try {
      await loginAdminWithGoogle();
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Access Denied: Unable to verify authorized administrator account.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-hero-royal px-4 py-12">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-white/20 bg-white shadow-[0_28px_80px_-15px_rgba(16,4,46,0.6)]">
        <div className="bg-brand-gradient px-7 pb-10 pt-7">
          <p className="text-xs font-semibold text-purple-100">Restricted Access</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">Admin Console</h1>
          <p className="mt-1 text-sm text-purple-100/90">
            Authorized Skill Flix Pro administrators must verify with Google Sign-In.
          </p>
        </div>

        <div className="relative -mt-7 px-7">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border-4 border-white bg-[#2A0A6D] shadow-lg">
            <ShieldCheck className="h-6 w-6 text-purple-200" aria-hidden="true" />
          </div>
        </div>

        <div className="px-7 pb-8 pt-5 space-y-5">
          {error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium leading-relaxed text-rose-700">
              {error}
            </div>
          )}

          {currentUser && !isVerifiedAdmin && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800">
              Currently signed in as <strong>{currentUser.email}</strong>, which does not have admin access.
              <button
                type="button"
                onClick={() => logout()}
                className="mt-2 block font-semibold text-[#6D28D9] hover:underline"
              >
                Sign out and switch Google account
              </button>
            </div>
          )}

          <p className="text-sm leading-relaxed text-slate-600">
            Only pre-authorized Google accounts verified by Firebase Security Rules can access course, user, affiliate, and website controls.
          </p>

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleAdminLogin}
            className="flex w-full items-center justify-center gap-3 rounded-full bg-brand-gradient py-3.5 text-sm font-bold text-white shadow-violet-glow transition-transform hover:-translate-y-0.5 disabled:opacity-60"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#FFFFFF"
                d="M21.35 11.1h-9.18v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            {loading ? 'Verifying Google account...' : 'Continue with Google'}
          </button>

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
