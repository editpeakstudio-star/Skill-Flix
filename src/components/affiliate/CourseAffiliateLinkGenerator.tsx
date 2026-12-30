import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, ExternalLink, Link2, Search, Share2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { buildCourseReferralUrl } from '../../lib/affiliateAttribution';
import { formatMoney } from '../../lib/dataService';
import { CourseArtwork } from '../CourseArtwork';
import type { Affiliate } from '../../types';

interface CourseAffiliateLinkGeneratorProps {
  affiliate: Affiliate;
  effectiveRate: number;
}

export const CourseAffiliateLinkGenerator: React.FC<CourseAffiliateLinkGeneratorProps> = ({
  affiliate,
  effectiveRate,
}) => {
  const { publishedCourses, categories, currency, settings, notify } = useApp();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [copied, setCopied] = useState(false);

  // Only allow active, published courses with a valid slug
  const activeCourses = useMemo(
    () => publishedCourses.filter((c) => c.published && Boolean(c.slug && c.slug.trim())),
    [publishedCourses]
  );

  // Clear selection immediately if a selected course is deleted or unpublished
  useEffect(() => {
    if (selectedCourseId && !activeCourses.some((c) => c.id === selectedCourseId)) {
      setSelectedCourseId('');
    }
  }, [activeCourses, selectedCourseId]);

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeCourses.filter((course) => {
      const matchCat = categoryFilter === 'all' || course.categoryId === categoryFilter;
      const matchQ =
        !q ||
        course.title.toLowerCase().includes(q) ||
        course.categoryName.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [activeCourses, search, categoryFilter]);

  const selectedCourse = useMemo(
    () => activeCourses.find((c) => c.id === selectedCourseId) || null,
    [activeCourses, selectedCourseId]
  );

  const generatedUrl = useMemo(() => {
    if (!selectedCourse || !selectedCourse.published || !selectedCourse.slug.trim()) return '';
    return buildCourseReferralUrl(affiliate.referralCode, selectedCourse.slug, settings.siteUrl);
  }, [selectedCourse, affiliate.referralCode, settings.siteUrl]);

  const handleCopy = async () => {
    if (!generatedUrl || !selectedCourse) {
      notify('Select an active course', 'Choose a published course to generate a valid link.', 'info');
      return;
    }
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopied(true);
      notify('Course link copied', `Ready to promote ${selectedCourse.title}.`, 'success');
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      notify('Copy failed', 'Please copy the generated link manually.', 'error');
    }
  };

  const handleShare = async () => {
    if (!generatedUrl || !selectedCourse) return;
    const shareText = `Check out ${selectedCourse.title} on Skill Flix:`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: selectedCourse.title,
          text: shareText,
          url: generatedUrl,
        });
        return;
      } catch {
        // User cancelled or share unavailable — fall through to copy
      }
    }
    await handleCopy();
  };

  return (
    <section
      id="generate-affiliate-link"
      className="rounded-3xl border border-white/[0.08] bg-[#12101D]/95 p-5 shadow-[0_18px_48px_rgba(0,0,0,0.45)] sm:p-7"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-300/25 bg-indigo-500/15 px-3 py-1 text-[11px] font-semibold text-indigo-200">
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            Course-Specific Link Generator
          </span>
          <h2 className="mt-2.5 font-display text-xl font-bold text-white sm:text-2xl">
            Generate Course Affiliate Link
          </h2>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Pick any active course to generate a unique direct link with your referral code{' '}
            <strong className="font-mono text-purple-300">{affiliate.referralCode}</strong>.
          </p>
        </div>
        <span className="self-start rounded-full border border-white/[0.1] bg-white/[0.05] px-3 py-1 font-mono text-xs font-semibold text-purple-200 tabular-nums sm:self-auto">
          {activeCourses.length} live courses
        </span>
      </div>

      {/* Search & Category Filter */}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search courses by title or category..."
            className="w-full rounded-2xl border border-white/[0.1] bg-[#0B0914] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-purple-400 focus:outline-none"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter courses by category"
          className="rounded-2xl border border-white/[0.1] bg-[#0B0914] px-4 py-2.5 text-sm font-medium text-white focus:border-purple-400 focus:outline-none sm:w-56"
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>

      {/* Course Cards Selector */}
      {filteredCourses.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-white/[0.14] bg-white/[0.02] p-8 text-center text-xs text-slate-400">
          {activeCourses.length === 0
            ? 'No active published courses are available in Firestore yet.'
            : 'No courses match your search or category filter.'}
        </div>
      ) : (
        <div className="mt-5 grid max-h-[360px] grid-cols-1 gap-3.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCourses.map((course) => {
            const isSelected = course.id === selectedCourseId;
            const estCommissionInr = Math.round((course.priceInr * effectiveRate) / 100);
            return (
              <button
                key={course.id}
                type="button"
                onClick={() => {
                  setSelectedCourseId(course.id);
                  setCopied(false);
                }}
                className={`group flex flex-col overflow-hidden rounded-2xl border text-left transition-all ${
                  isSelected
                    ? 'border-purple-400 bg-purple-500/[0.14] ring-2 ring-purple-400/35'
                    : 'border-white/[0.08] bg-white/[0.03] hover:border-purple-300/35 hover:bg-white/[0.06]'
                }`}
              >
                <div className="relative">
                  <CourseArtwork course={course} className="h-28 w-full" />
                  {isSelected && (
                    <span className="absolute right-2.5 top-2.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-r from-[#6D28D9] to-[#2563EB] text-white shadow-md">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-3.5">
                  <p className="text-[11px] font-semibold text-purple-300">{course.categoryName}</p>
                  <p className="mt-0.5 line-clamp-2 font-display text-sm font-bold text-white">
                    {course.title}
                  </p>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-xs">
                    <span className="font-mono font-bold text-slate-100 tabular-nums">
                      {formatMoney(course.priceInr, course.priceUsd, currency)}
                    </span>
                    <span className="font-semibold text-emerald-300 tabular-nums">
                      Earn ₹{estCommissionInr.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Generated URL Output */}
      <div className="mt-6 rounded-2xl border border-indigo-300/20 bg-[#0B0914]/90 p-4 sm:p-5">
        {selectedCourse && generatedUrl ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-purple-200">
                Tracking Link for <span className="font-bold text-white">{selectedCourse.title}</span>
              </p>
              <Link
                to={`/course/${encodeURIComponent(selectedCourse.slug)}?ref=${encodeURIComponent(affiliate.referralCode)}`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-300 hover:text-white hover:underline"
              >
                Preview Course
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <code className="block flex-1 break-all rounded-xl border border-white/[0.1] bg-[#161326] px-4 py-3 font-mono text-xs font-semibold text-purple-100 sm:text-sm">
                {generatedUrl}
              </code>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-5 py-3 text-xs font-bold text-white shadow-[0_8px_20px_rgba(99,102,241,0.3)] transition-all sm:flex-none ${
                    copied
                      ? 'bg-emerald-600'
                      : 'bg-gradient-to-r from-[#6D28D9] to-[#2563EB] hover:-translate-y-0.5'
                  }`}
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      Copy Link
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void handleShare()}
                  aria-label="Share course affiliate link"
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/[0.15] bg-white/[0.06] px-4 py-3 text-xs font-semibold text-white transition-colors hover:bg-white/[0.12]"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Share
                </button>
              </div>
            </div>
            {affiliate.status !== 'active' && (
              <p className="text-[11px] font-medium text-amber-300">
                Note: Your partner status is currently <strong className="capitalize">{affiliate.status}</strong>. Click tracking and commissions activate once approved by an admin.
              </p>
            )}
          </div>
        ) : (
          <p className="text-center text-xs text-slate-400 sm:text-sm">
            Select any active course above to generate your unique course-specific affiliate link.
          </p>
        )}
      </div>
    </section>
  );
};
