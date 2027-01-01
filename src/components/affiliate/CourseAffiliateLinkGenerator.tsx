import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Link2,
  MessageCircle,
  Search,
  Send,
  X,
} from 'lucide-react';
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
  const { publishedCourses, categories, currency, settings, loading, notify } = useApp();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [copiedCourseId, setCopiedCourseId] = useState<string>('');

  const activeCourses = useMemo(
    () => publishedCourses.filter((c) => c.published && Boolean(c.slug && c.slug.trim())),
    [publishedCourses]
  );

  const availableCategoryOptions = useMemo(() => {
    const presentIds = new Set(activeCourses.map((c) => c.categoryId));
    return categories.filter((cat) => presentIds.has(cat.id));
  }, [activeCourses, categories]);

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeCourses.filter((course) => {
      const matchCat = categoryFilter === 'all' || course.categoryId === categoryFilter;
      const matchQ =
        !q ||
        course.title.toLowerCase().includes(q) ||
        course.categoryName.toLowerCase().includes(q) ||
        course.subtitle.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [activeCourses, search, categoryFilter]);

  const copyCourseUrl = async (courseId: string, courseUrl: string) => {
    if (!courseUrl) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(courseUrl);
      } else {
        const el = document.createElement('textarea');
        el.value = courseUrl;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopiedCourseId(courseId);
      notify('Affiliate link copied successfully!', courseUrl, 'success');
      window.setTimeout(() => {
        setCopiedCourseId((prev) => (prev === courseId ? '' : prev));
      }, 2500);
    } catch {
      notify('Copy failed', 'Please copy the course link manually.', 'error');
    }
  };

  const resetFilters = () => {
    setSearch('');
    setCategoryFilter('all');
  };

  return (
    <section
      id="generate-affiliate-link"
      className="relative overflow-hidden rounded-2xl border border-purple-400/20 bg-gradient-to-br from-[#141024]/95 via-[#0F0C1B]/95 to-[#0B1221]/95 p-4 shadow-[0_18px_44px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-5"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[2px] w-full bg-gradient-to-r from-[#A855F7] via-[#6366F1] to-cyan-400"
      />

      {/* Compact Section Header */}
      <div className="flex flex-col justify-between gap-2 border-b border-white/[0.08] pb-3.5 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
            Course Affiliate Links
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Every course link below is automatically generated with your referral code. Tap Copy Link to share and earn {effectiveRate}% per verified sale.
          </p>
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="mt-4 space-y-2.5">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-purple-300/80"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search courses by name or topic..."
              aria-label="Search active courses"
              className="w-full rounded-xl border border-white/[0.12] bg-[#080611]/90 py-2.5 pl-10 pr-9 text-xs text-white placeholder:text-slate-500 transition-colors focus:border-cyan-400/60 focus:outline-none sm:text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear course search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter courses by category"
            className="rounded-xl border border-white/[0.12] bg-[#080611]/90 px-3.5 py-2.5 text-xs font-medium text-white transition-colors focus:border-purple-400/60 focus:outline-none sm:w-52 sm:text-sm"
          >
            <option value="all">All Categories</option>
            {availableCategoryOptions.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        {availableCategoryOptions.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`shrink-0 whitespace-nowrap rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
                categoryFilter === 'all'
                  ? 'border-purple-400/45 bg-purple-600/35 text-white'
                  : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.08] hover:text-white'
              }`}
            >
              All ({activeCourses.length})
            </button>
            {availableCategoryOptions.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`shrink-0 whitespace-nowrap rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
                  categoryFilter === cat.id
                    ? 'border-cyan-400/45 bg-cyan-600/30 text-white'
                    : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Compact Course Cards Grid */}
      <div className="mt-4">
        {loading && activeCourses.length === 0 ? (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.03]"
              >
                <div className="aspect-[16/9] w-full animate-pulse bg-white/[0.06]" />
                <div className="space-y-2.5 p-3.5">
                  <div className="h-4 w-4/5 animate-pulse rounded bg-white/[0.1]" />
                  <div className="h-8 w-full animate-pulse rounded-lg bg-white/[0.06]" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredCourses.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.14] bg-[#090712]/70 p-6 text-center">
            <BookOpen className="mx-auto h-7 w-7 text-purple-300/80" aria-hidden="true" />
            <p className="mt-2 font-display text-sm font-bold text-white">
              {activeCourses.length === 0
                ? 'No published courses available yet'
                : 'No matching courses found'}
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
              {activeCourses.length === 0
                ? 'Published courses will appear here automatically once added to the catalog.'
                : 'Try adjusting your search keywords or switching back to all categories.'}
            </p>
            {(search || categoryFilter !== 'all') && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-purple-400/35 bg-purple-500/20 px-3.5 py-1.5 text-xs font-semibold text-purple-100 hover:bg-purple-500/30"
              >
                Reset Search &amp; Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCourses.map((course) => {
              const isCopied = copiedCourseId === course.id;
              const isFree = course.priceInr <= 0 && course.priceUsd <= 0;
              const estCommissionInr = Math.round((course.priceInr * effectiveRate) / 100);
              const estCommissionUsd = Math.round((course.priceUsd * effectiveRate) / 100);
              const courseUrl = buildCourseReferralUrl(
                affiliate.referralCode,
                course.slug,
                settings.siteUrl
              );

              return (
                <article
                  key={course.id}
                  className={`group flex flex-col overflow-hidden rounded-xl border transition-all duration-150 ${
                    isCopied
                      ? 'border-emerald-400/55 bg-[#0F1B1D]'
                      : 'border-white/[0.09] bg-[#120F20]/95 hover:border-purple-400/45'
                  }`}
                >
                  <div className="relative overflow-hidden">
                    <CourseArtwork course={course} className="aspect-[16/9] w-full" />
                    <span className="absolute left-2.5 top-2.5 inline-flex items-center rounded-md border border-white/15 bg-[#07060D]/80 px-2 py-0.5 text-[10px] font-semibold text-purple-100 backdrop-blur-md">
                      {course.categoryName}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-3.5">
                    <h3 className="line-clamp-2 font-display text-sm font-bold leading-snug text-white transition-colors group-hover:text-cyan-200">
                      {course.title}
                    </h3>

                    <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-lg border border-white/[0.07] bg-white/[0.025] p-2">
                      <div>
                        <p className="text-[10px] text-slate-400">Course Price</p>
                        <p className="mt-0.5 font-mono text-xs font-bold text-white tabular-nums sm:text-sm">
                          {isFree ? 'Free' : formatMoney(course.priceInr, course.priceUsd, currency)}
                        </p>
                      </div>
                      <div className="border-l border-white/[0.08] pl-2">
                        <p className="text-[10px] text-emerald-300/90">
                          {effectiveRate}% Commission
                        </p>
                        <p className="mt-0.5 font-mono text-xs font-bold text-emerald-300 tabular-nums sm:text-sm">
                          {isFree
                            ? 'Free Access'
                            : formatMoney(estCommissionInr, estCommissionUsd, currency)}
                        </p>
                      </div>
                    </div>

                    {/* Auto-Generated Course Affiliate URL */}
                    {courseUrl && (
                      <div className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#07060D]/90 px-2.5 py-1.5">
                        <Link2 className="h-3.5 w-3.5 shrink-0 text-cyan-400" aria-hidden="true" />
                        <code className="block w-full truncate font-mono text-[11px] text-purple-100">
                          {courseUrl}
                        </code>
                      </div>
                    )}

                    {/* Copy Link + Direct Share Actions */}
                    <div className="mt-auto pt-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={!courseUrl}
                          onClick={() => void copyCourseUrl(course.id, courseUrl)}
                          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold text-white transition-all active:scale-[0.98] disabled:opacity-50 ${
                            isCopied
                              ? 'bg-emerald-600'
                              : 'bg-gradient-to-r from-[#7C3AED] via-[#4F46E5] to-[#06B6D4] hover:brightness-110'
                          }`}
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              Copied!
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              Copy Link
                            </>
                          )}
                        </button>

                        {courseUrl && (
                          <>
                            <a
                              href={`https://wa.me/?text=${encodeURIComponent(`Learn ${course.title} on Skill Flix using my referral link: ${courseUrl}`)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Share ${course.title} on WhatsApp`}
                              aria-label={`Share ${course.title} on WhatsApp`}
                              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-400/30 bg-emerald-500/15 text-emerald-200 transition-colors hover:bg-emerald-500/25 hover:text-white"
                            >
                              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                            <a
                              href={`https://t.me/share/url?url=${encodeURIComponent(courseUrl)}&text=${encodeURIComponent(`Learn ${course.title} on Skill Flix:`)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Share ${course.title} on Telegram`}
                              aria-label={`Share ${course.title} on Telegram`}
                              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-400/30 bg-sky-500/15 text-sky-200 transition-colors hover:bg-sky-500/25 hover:text-white"
                            >
                              <Send className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                          </>
                        )}
                      </div>

                      {isCopied && (
                        <p
                          role="status"
                          className="text-center text-[11px] font-semibold text-emerald-300"
                        >
                          Affiliate link copied successfully!
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
