export const ENROLL_AUTH_MESSAGE =
  'Please sign in to your account before enrolling in a course.';

export const COURSE_ACCESS_AUTH_MESSAGE =
  'Please sign in to your account to access this course section.';

export type LoginRedirectReason = 'enroll' | 'course';

export interface LoginRedirectState {
  from?: string;
  authMessage?: string;
}

/**
 * Validates that a redirect target is a safe internal relative route.
 * Rejects protocol-relative URLs, external origins, backslashes, and control characters.
 */
export function getSafeInternalRedirect(raw?: string | null, fallback = '/dashboard'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return fallback;
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback;
  }
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return fallback;
  try {
    const parsed = new URL(trimmed, 'https://skillflix.local');
    if (parsed.origin !== 'https://skillflix.local') return fallback;
    if (!parsed.pathname.startsWith('/') || parsed.pathname.startsWith('//')) return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function isCourseReturnPath(path: string): boolean {
  return (
    path.startsWith('/courses/') ||
    path.startsWith('/course/') ||
    path === '/courses' ||
    path.startsWith('/courses?')
  );
}

export function buildLoginUrl(targetPath: string, reason?: LoginRedirectReason): string {
  const safePath = getSafeInternalRedirect(targetPath, '/dashboard');
  const params = new URLSearchParams();
  params.set('next', safePath);
  if (reason) {
    params.set('reason', reason);
  }
  return `/login?${params.toString()}`;
}

export function buildEnrollLoginUrl(coursePath: string): string {
  return buildLoginUrl(getSafeInternalRedirect(coursePath, '/courses'), 'enroll');
}

export function buildEnrollLoginState(coursePath: string): LoginRedirectState {
  const safePath = getSafeInternalRedirect(coursePath, '/courses');
  return {
    from: safePath,
    authMessage: ENROLL_AUTH_MESSAGE,
  };
}

export function buildCourseLoginUrl(coursePath: string): string {
  return buildLoginUrl(getSafeInternalRedirect(coursePath, '/courses'), 'course');
}

export function buildCourseLoginState(coursePath: string): LoginRedirectState {
  const safePath = getSafeInternalRedirect(coursePath, '/courses');
  return {
    from: safePath,
    authMessage: COURSE_ACCESS_AUTH_MESSAGE,
  };
}
