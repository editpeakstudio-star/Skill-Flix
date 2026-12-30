import React, { useEffect } from 'react';
import { matchPath, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { trackReferralVisit } from '../lib/affiliateService';
import { normalizeReferralCode } from '../lib/affiliateAttribution';

/**
 * Listens for ?ref=CODE on every route load (including /course/:slug and /courses/:slug),
 * validates the affiliate code against Firestore (non-PII referralCodes lookup),
 * records first-time vs repeat clicks with optional course context, and stores
 * persistent first-touch attribution within the configurable window (default 30 days).
 */
export const ReferralTracker: React.FC = () => {
  const location = useLocation();
  const { settings, publishedCourses, loading } = useApp();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const rawRef = params.get('ref');
    if (!rawRef) return;

    const code = normalizeReferralCode(rawRef);
    if (!code) return;

    const courseMatch =
      matchPath('/course/:slug', location.pathname) ||
      matchPath('/courses/:slug', location.pathname);

    // Wait for published courses to load on course routes so we attach accurate courseId/title
    if (courseMatch && loading) return;

    let courseContext: { courseId: string; courseSlug: string; courseTitle: string } | undefined;
    if (courseMatch?.params.slug) {
      const targetSlug = courseMatch.params.slug;
      const found = publishedCourses.find(
        (c) => c.slug === targetSlug || c.id === targetSlug
      );
      if (found) {
        courseContext = {
          courseId: found.id,
          courseSlug: found.slug,
          courseTitle: found.title,
        };
      }
    }

    const windowDays =
      typeof settings.attributionWindowDays === 'number' && settings.attributionWindowDays >= 1
        ? settings.attributionWindowDays
        : 30;

    void trackReferralVisit(code, location.pathname, windowDays, courseContext);
  }, [location.pathname, location.search, settings.attributionWindowDays, publishedCourses, loading]);

  return null;
};
