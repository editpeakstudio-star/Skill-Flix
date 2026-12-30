import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, ExternalLink, Link2, Search } from 'lucide-react';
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

  return (
    <section
      id="generate-affiliate-link"
      className="rounded-3xl border border-purple-200 bg-white p-5 shadow-card-soft sm:p-7"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1 text-[11px] font-semibold text-[#6D28D9]">
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            Course-Specific Link Generator
          </span>
          <h2 className="mt-2.5 font-display text-xl font-bold text-[#0E0A1F] sm:text-2xl">
            Generate Affiliate Link
          </h2>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm">
            Pick any active course to create a direct tracking link using your code{' '}
            <strong className="font-mono text-[#4C1D95]">{affiliate.referralCode}</strong>.
          </p>
        </div>
        <span className="self-start rounded-full border border-purple-100 bg-[#FBF9FF] px-3 py-1 font-mono text-xs font-semibold text-[#4C1D95] tabular-nums sm:self-auto">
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
            className="w-full rounded-2xl border border-purple-200 bg-[#FBF9FF] py-2.5 pl-10 pr-4 text-sm text-[#0E0A1F] placeholder:text-slate-400 focus:border-[#7B1FFE] focus:outline-none"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter courses by category"
          className="rounded-2xl border border-purple-200 bg-[#FBF9FF] px-4 py-2.5 text-sm font-medium text-[#0E0A1F] focus:border-[#7B1FFE] focus:outline-none sm:w-56"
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
        <div className="mt-5 rounded-2xl border border-dashed border-purple-200 bg-[#FBF9FF] p-8 text-center text-xs text-slate-500">
          {activeCourses.length === 0
            ? 'No active published courses are available in Firestore yet.'
            : 'No courses match your search or category filter.'}
        </div>
      ) : (
        <div className="mt-5 grid max-h-[340px] grid-cols-1 gap-3.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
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
                    ? 'border-[#7B1FFE] bg-[#F6F2FF] ring-2 ring-[#7B1FFE]/25'
                    : 'border-purple-900/[0.08] bg-white hover:border-purple-300'
                }`}
              >
                <div className="relative">
                  <CourseArtwork course={course} className="h-28 w-full" />
                  {isSelected && (
                    <span className="absolute right-2.5 top-2.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand-gradient text-white shadow-md">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-3.5">
                  <p className="text-[11px] font-semibold text-[#7B1FFE]">{course.categoryName}</p>
                  <p className="mt-0.5 line-clamp-2 font-display text-sm font-bold text-[#0E0A1F]">
                    {course.title}
                  </p>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-xs">
                    <span className="font-mono font-bold text-[#0E0A1F] tabular-nums">
                      {formatMoney(course.priceInr, course.priceUsd, currency)}
                    </span>
                    <span className="font-semibold text-emerald-600 tabular-nums">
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
      <div className="mt-6 rounded-2xl border border-purple-200 bg-[#F6F2FF] p-4 sm:p-5">
        {selectedCourse && generatedUrl ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#4C1D95]">
                Tracking Link for <span className="font-bold">{selectedCourse.title}</span>
              </p>
              <Link
                to={`/course/${encodeURIComponent(selectedCourse.slug)}?ref=${encodeURIComponent(affiliate.referralCode)}`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#7B1FFE] hover:underline"
              >
                Preview Course
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <code className="block flex-1 break-all rounded-xl border border-purple-200/80 bg-white px-4 py-3 font-mono text-xs font-semibold text-[#2A0A6D] sm:text-sm">
                {generatedUrl}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full px-6 py-3 text-xs font-bold text-white shadow-violet-glow transition-all ${
                  copied ? 'bg-emerald-600' : 'bg-brand-gradient hover:-translate-y-0.5'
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
            </div>
            {affiliate.status !== 'active' && (
              <p className="text-[11px] font-medium text-amber-800">
                Note: Your partner status is currently <strong className="capitalize">{affiliate.status}</strong>. Click tracking and commissions activate once approved by an admin.
              </p>
            )}
          </div>
        ) : (
          <p className="text-center text-xs text-slate-600 sm:text-sm">
            Select any active course above to generate your unique course-specific affiliate link.
          </p>
        )}
      </div>
    </section>
  );
};
