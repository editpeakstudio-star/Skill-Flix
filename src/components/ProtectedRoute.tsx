import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, requireAdmin = false }) => {
  const { currentUser, loading } = useApp();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-[#070912]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/15 border-t-[#FF2E54]" />
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to={requireAdmin ? '/admin/login' : '/login'} state={{ from: location.pathname }} replace />;
  }

  if (requireAdmin && currentUser.role !== 'admin') {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#070912] px-6 text-center">
        <div className="max-w-md space-y-4 rounded-2xl border border-white/10 bg-[#121829] p-8">
          <h1 className="font-display text-2xl font-bold text-white">Admin Access Required</h1>
          <p className="text-sm leading-relaxed text-slate-400">
            Your account ({currentUser.email}) does not have administrator permissions. Sign in with an admin account or grant this UID in your Firestore <code className="font-mono text-slate-200">admins</code> collection.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <a
              href="/dashboard"
              className="rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-white/5"
            >
              Student Dashboard
            </a>
            <a
              href="/admin/login"
              className="rounded-lg bg-brand-gradient px-4 py-2 text-sm font-semibold text-white"
            >
              Admin Sign In
            </a>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
