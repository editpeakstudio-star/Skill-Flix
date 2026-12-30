import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, requireAdmin = false }) => {
  const { currentUser, isVerifiedAdmin, loading } = useApp();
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
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};
