import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import {
  buildLoginUrl,
  COURSE_ACCESS_AUTH_MESSAGE,
  ENROLL_AUTH_MESSAGE,
  getSafeInternalRedirect,
  isCourseReturnPath,
} from '../lib/authRedirect';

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
    const targetPath = getSafeInternalRedirect(
      `${location.pathname}${location.search}${location.hash}`,
      '/dashboard'
    );

    if (requireAdmin) {
      return (
        <Navigate
          to="/admin/login"
          state={{ from: targetPath }}
          replace
        />
      );
    }

    const isCoursePath = isCourseReturnPath(targetPath);
    const hasEnrollIntent =
      location.search.includes('enroll=') || location.search.includes('checkout=');
    const reason = isCoursePath ? (hasEnrollIntent ? 'enroll' : 'course') : undefined;
    const authMessage = isCoursePath
      ? hasEnrollIntent
        ? ENROLL_AUTH_MESSAGE
        : COURSE_ACCESS_AUTH_MESSAGE
      : undefined;

    return (
      <Navigate
        to={buildLoginUrl(targetPath, reason)}
        state={{ from: targetPath, ...(authMessage ? { authMessage } : {}) }}
        replace
      />
    );
  }

  if (requireAdmin && !isVerifiedAdmin) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};
