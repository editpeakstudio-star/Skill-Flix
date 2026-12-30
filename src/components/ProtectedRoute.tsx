import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, requireAdmin = false }) => {
  const { currentUser, isVerifiedAdmin, loading, logout } = useApp();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-[#F6F2FF]">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-purple-200 border-t-[#7B1FFE]" />
      </div>
    );
  }

  if (!currentUser) {
    return (
      <Navigate
        to={requireAdmin ? '/admin/login' : '/login'}
        state={{ from: location.pathname }}
        replace
      />
    );
  }

  if (requireAdmin && !isVerifiedAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F2FF] px-6 text-center">
        <div className="max-w-md space-y-5 rounded-3xl border border-rose-200 bg-white p-8 shadow-card-soft">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0E0A1F]">Access Denied</h1>
          <p className="text-sm leading-relaxed text-slate-600">
            Your account ({currentUser.email}) does not have permission to access this area. If you believe this is an error, please return to the homepage or sign in with an authorized account.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              to="/"
              className="rounded-full border border-purple-200 px-5 py-2.5 text-sm font-medium text-[#2A0A6D] hover:bg-purple-50"
            >
              Back to Home
            </Link>
            <button
              type="button"
              onClick={() => logout()}
              className="rounded-full bg-brand-gradient px-5 py-2.5 text-sm font-semibold text-white shadow-violet-glow"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
