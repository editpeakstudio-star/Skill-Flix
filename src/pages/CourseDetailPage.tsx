import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Lock,
  Play,
  PlayCircle,
  ShieldCheck,
  Star,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatMoney } from '../lib/dataService';
import { isAuthorizedAdminEmail } from '../lib/firebase';
import {
  type FlattenedEpisode,
  flattenCourseEpisodes,
  formatEpisodeNumber,
  getEpisodeThumbnail,
} from '../lib/videoUtils';
import type { Course, PaymentMethod } from '../types';
import { CourseArtwork } from '../components/CourseArtwork';
import { EpisodeVideoPlayerModal } from '../components/EpisodeVideoPlayerModal';

function writeLastLesson(uid: string, courseId: string, lessonId: string): void {
  if (!uid || typeof window === 'undefined') return;
  try {
    const key = `skillflix_last_lesson_v1_${uid}`;
    const raw = window.localStorage.getItem(key);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[courseId] = lessonId;
    window.localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

interface EpisodeCardProps {
  course: Course;
  episode: FlattenedEpisode;
  unlocked: boolean;
  isCompleted: boolean;
  isEnrolled: boolean;
  onPlay: (ep: FlattenedEpisode) => void;
  onLockedClick: () => void;
}

const EpisodeCard: React.FC<EpisodeCardProps> = ({
  course,
  episode,
  unlocked,
  isCompleted,
  isEnrolled,
  onPlay,
  onLockedClick,
}) => {
  const [imgError, setImgError] = useState(false);
  const thumb = useMemo(() => getEpisodeThumbnail(episode, course), [episode, course]);
  const hasThumb = Boolean(thumb) && !imgError;

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border bg-[#0C1220]/95 shadow-[0_12px_32px_rgba(0,0,0,0.42)] transition-all duration-200 ${
        unlocked
          ? 'border-white/[0.08] hover:border-cyan-400/40 hover:shadow-[0_16px_38px_-8px_rgba(6,182,212,0.28)]'
          : 'border-white/[0.06] opacity-90 hover:border-white/20'
      }`}
    >
      {/* Thumbnail */}
      <button
        type="button"
        onClick={() => (unlocked ? onPlay(episode) : onLockedClick())}
        className="relative block aspect-video w-full overflow-hidden bg-[#070B14] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        aria-label={unlocked ? `Play ${episode.episodeLabel}: ${episode.title}` : `Locked ${episode.episodeLabel}`}
      >
        {hasThumb ? (
          <img
            src={thumb}
            alt={`${episode.episodeLabel} — ${episode.title}`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className={`h-full w-full object-cover transition-transform duration-500 ${
              unlocked ? 'group-hover:scale-105' : 'brightness-[0.55] saturate-50'
            }`}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#0D2137] via-[#0B1528] to-[#060911]">
            <span className="font-mono text-lg font-bold tracking-wider text-cyan-300/70 sm:text-2xl">
              EP {formatEpisodeNumber(episode.episodeNumber)}
            </span>
          </div>
        )}

        {/* Dark subtle scrim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060911]/85 via-transparent to-[#060911]/35"
        />

        {/* Top-left episode number */}
        <span className="absolute left-2 top-2 rounded-md border border-cyan-400/35 bg-[#060B14]/85 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-300 backdrop-blur-sm tabular-nums sm:left-2.5 sm:top-2.5 sm:text-[11px]">
          EP {formatEpisodeNumber(episode.episodeNumber)}
        </span>

        {/* Top-right status */}
        {isCompleted ? (
          <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-500/25 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200 backdrop-blur-sm sm:right-2.5 sm:top-2.5">
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            <span className="hidden sm:inline">Done</span>
          </span>
        ) : !unlocked ? (
          <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#060B14]/85 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300 backdrop-blur-sm sm:right-2.5 sm:top-2.5">
            <Lock className="h-3 w-3" aria-hidden="true" />
          </span>
        ) : episode.isPreview && !isEnrolled ? (
          <span className="absolute right-2 top-2 rounded-md border border-emerald-400/40 bg-emerald-500/25 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200 backdrop-blur-sm sm:right-2.5 sm:top-2.5">
            Free
          </span>
        ) : null}

        {/* Center play/lock circle */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span
            className={`flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-sm transition-transform duration-200 sm:h-11 sm:w-11 ${
              unlocked
                ? 'border-cyan-300/60 bg-cyan-500/25 text-white shadow-[0_0_24px_rgba(6,182,212,0.5)] group-hover:scale-110 group-hover:bg-cyan-500/40'
                : 'border-white/20 bg-black/60 text-slate-300'
            }`}
          >
            {unlocked ? (
              <Play className="ml-0.5 h-4 w-4 fill-current sm:h-5 sm:w-5" aria-hidden="true" />
            ) : (
              <Lock className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
        </div>

        {/* Bottom-right duration pill */}
        {episode.duration && (
          <span className="absolute bottom-2 right-2 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200 tabular-nums backdrop-blur-sm">
            {episode.duration}
          </span>
        )}
      </button>

      {/* Card Content */}
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wide text-cyan-300/90 sm:text-[11px]">
          <span>{episode.episodeLabel}</span>
          {episode.duration && (
            <span className="inline-flex items-center gap-1 font-mono font-medium normal-case text-slate-400 tabular-nums">
              <Clock className="h-3 w-3 hidden sm:inline" aria-hidden="true" />
              {episode.duration}
            </span>
          )}
        </div>

        <h3 className="mt-1.5 line-clamp-2 min-h-[2.4rem] font-display text-xs font-bold leading-snug text-white sm:min-h-[2.75rem] sm:text-sm">
          {episode.title}
        </h3>

        <button
          type="button"
          onClick={() => (unlocked ? onPlay(episode) : onLockedClick())}
          className={`mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-bold transition-all sm:mt-4 sm:py-2.5 sm:text-xs ${
            unlocked
              ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-[0_6px_18px_rgba(6,182,212,0.28)] hover:brightness-110 active:scale-[0.98]'
              : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:border-cyan-400/35 hover:text-cyan-200'
          }`}
        >
          {unlocked ? (
            <>
              <Play className="h-3 w-3 fill-current" aria-hidden="true" />
              Play Lesson
            </>
          ) : (
            <>
              <Lock className="h-3 w-3" aria-hidden="true" />
              Enroll to Unlock
            </>
          )}
        </button>
      </div>
    </article>
  );
};

export const CourseDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { courses, currency, currentUser, createOrder, toggleLessonComplete, notify } = useApp();

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [paymentNote, setPaymentNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [activeEpisode, setActiveEpisode] = useState<FlattenedEpisode | null>(null);

  const course = useMemo(
    () => courses.find((c) => c.slug === slug || c.id === slug),
    [courses, slug]
  );

  const episodes = useMemo(() => (course ? flattenCourseEpisodes(course) : []), [course]);

  const isEnrolled = Boolean(course && currentUser?.enrolledCourseIds.includes(course.id));
  const isAdmin = Boolean(
    currentUser && (currentUser.role === 'admin' || isAuthorizedAdminEmail(currentUser.email))
  );
  const canAccessAll = isEnrolled || isAdmin;

  const completedSet = useMemo(
    () => new Set(currentUser?.completedLessonIds || []),
    [currentUser?.completedLessonIds]
  );
  const completedCount = useMemo(
    () => episodes.filter((ep) => completedSet.has(ep.id)).length,
    [episodes, completedSet]
  );
  const progressPct = episodes.length > 0 ? Math.round((completedCount / episodes.length) * 100) : 0;

  // Auto-open episode from ?episode=<id> if unlocked
  const requestedEpisodeId = searchParams.get('episode');
  useEffect(() => {
    if (!course || !requestedEpisodeId || episodes.length === 0) return;
    const target = episodes.find((ep) => ep.id === requestedEpisodeId);
    if (target && (canAccessAll || target.isPreview)) {
      setActiveEpisode(target);
    }
  }, [course, requestedEpisodeId, episodes, canAccessAll]);

  if (!course) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center bg-[#060911] px-6 text-center text-white">
        <h1 className="font-display text-3xl font-bold">Package Not Found</h1>
        <p className="mt-2 text-sm text-slate-400">
          This course package may have been unpublished or removed.
        </p>
        <Link
          to="/courses"
          className="mt-6 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(6,182,212,0.3)]"
        >
          Browse All Packages
        </Link>
      </div>
    );
  }

  const displayPrice = formatMoney(course.priceInr, course.priceUsd, currency);
  const displayOriginal = formatMoney(course.originalPriceInr, course.originalPriceUsd, currency);
  const totalEpisodesLabel = episodes.length > 0 ? episodes.length : course.videoCount;

  const handleOpenEpisode = (ep: FlattenedEpisode) => {
    setActiveEpisode(ep);
    if (currentUser?.uid) {
      writeLastLesson(currentUser.uid, course.id, ep.id);
    }
  };

  const handleClosePlayer = () => {
    setActiveEpisode(null);
    if (requestedEpisodeId) {
      const next = new URLSearchParams(searchParams);
      next.delete('episode');
      setSearchParams(next, { replace: true });
    }
  };

  const handleEnrollClick = () => {
    if (canAccessAll) {
      const firstIncomplete = episodes.find((ep) => !completedSet.has(ep.id)) || episodes[0];
      if (firstIncomplete) {
        handleOpenEpisode(firstIncomplete);
      } else {
        document.getElementById('episodes')?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }
    if (!currentUser) {
      notify('Sign in required', 'Please sign in or create an account to enroll.', 'info');
      navigate('/login', { state: { from: `/courses/${course.slug}` } });
      return;
    }
    setCheckoutOpen(true);
  };

  const handleConfirmPayment = async () => {
    setSubmitting(true);
    try {
      await createOrder(course, paymentMethod, currency, paymentNote);
      setPaymentNote('');
      setCheckoutOpen(false);
      navigate('/dashboard');
    } catch (err) {
      notify(
        'Order submission failed',
        err instanceof Error ? err.message : 'Unable to submit order.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#060911] pb-20 text-slate-100">
      {/* Ambient cyan-blue glow washes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 top-0 h-96 w-96 rounded-full bg-cyan-500/[0.11] blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-32 h-96 w-96 rounded-full bg-blue-600/[0.1] blur-[130px]"
      />

      {/* Package Hero Info */}
      <section className="relative z-10 border-b border-white/[0.06] bg-gradient-to-b from-[#0A1324] via-[#070D19] to-[#060911] pb-10 pt-6 sm:pb-12 sm:pt-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <div className="flex flex-wrap items-center gap-4">
            <Link
              to={isEnrolled ? '/dashboard' : '/courses'}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 transition-colors hover:text-white sm:text-sm"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {isEnrolled ? 'Back to My Courses' : 'Back to Packages'}
            </Link>
            {isEnrolled && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-0.5 text-[11px] font-bold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Purchased · Full Access
              </span>
            )}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            {/* Left Package Info */}
            <div className="lg:col-span-8">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-cyan-200/80">
                <span className="font-semibold text-cyan-300">{course.categoryName}</span>
                <span aria-hidden="true">·</span>
                <span>{course.level}</span>
                <span aria-hidden="true">·</span>
                <span>{course.incomeTrack}</span>
              </div>

              <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">
                {course.title}
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
                {course.description}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300 tabular-nums sm:text-sm">
                <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
                  <Star className="h-4 w-4 fill-amber-300" aria-hidden="true" />
                  {course.rating.toFixed(1)} rating
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                  {course.studentsCount.toLocaleString()} learners
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <PlayCircle className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                  {totalEpisodesLabel} {totalEpisodesLabel === 1 ? 'episode' : 'episodes'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                  {course.durationHours} hours
                </span>
              </div>

              {/* Compact What You Will Learn */}
              {course.highlights.length > 0 && (
                <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {course.highlights.slice(0, 6).map((item) => (
                    <div key={item} className="flex items-start gap-2.5 text-xs text-slate-300 sm:text-sm">
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 text-cyan-300">
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </span>
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Lead Instructor strip */}
              <div className="mt-6 inline-flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 font-display text-xs font-bold text-white">
                  {course.instructorName
                    .split(' ')
                    .map((w) => w[0])
                    .join('')
                    .slice(0, 2)}
                </div>
                <div>
                  <p className="text-[11px] font-medium text-cyan-300">Lead Instructor</p>
                  <p className="text-xs font-bold text-white sm:text-sm">
                    {course.instructorName}
                    <span className="font-normal text-slate-400"> · {course.instructorRole}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Right Package Action Card */}
            <aside className="lg:col-span-4">
              <div className="overflow-hidden rounded-3xl border border-cyan-400/25 bg-[#0C1220] shadow-[0_24px_60px_-20px_rgba(6,182,212,0.3)]">
                <CourseArtwork course={course} className="aspect-video w-full" />
                <div className="p-5 sm:p-6">
                  {canAccessAll ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-cyan-300">Your Progress</span>
                        <span className="font-mono font-bold text-white tabular-nums">
                          {progressPct}%
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            progressPct === 100
                              ? 'bg-gradient-to-r from-emerald-500 to-teal-300'
                              : 'bg-gradient-to-r from-cyan-400 to-blue-500'
                          }`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <p className="text-xs text-slate-400 tabular-nums">
                        {completedCount} of {episodes.length} episodes completed
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-baseline gap-3 tabular-nums">
                        <span className="font-display text-3xl font-bold text-white">
                          {displayPrice}
                        </span>
                        <span className="text-sm text-slate-500 line-through">
                          {displayOriginal}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-emerald-400">
                        One-time payment · Lifetime package access
                      </p>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={handleEnrollClick}
                    className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-3.5 text-sm font-bold text-white shadow-[0_10px_28px_rgba(6,182,212,0.34)] transition-all hover:brightness-110 active:scale-[0.98]"
                  >
                    {canAccessAll ? (
                      <>
                        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                        {completedCount > 0 && completedCount < episodes.length
                          ? 'Continue Watching'
                          : 'Start Watching Episodes'}
                      </>
                    ) : (
                      `Enroll Now · ${displayPrice}`
                    )}
                  </button>

                  {!canAccessAll && (
                    <ul className="mt-5 space-y-2 border-t border-white/[0.08] pt-4 text-xs text-slate-400">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-400" aria-hidden="true" />
                        All {totalEpisodesLabel} package video episodes
                      </li>
                      <li className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-400" aria-hidden="true" />
                        Access unlocks after payment verification
                      </li>
                    </ul>
                  )}
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* Package Episodes Section */}
      <section id="episodes" className="relative z-10 mx-auto max-w-7xl scroll-mt-24 px-4 pt-10 sm:px-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-400">
              {course.title}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
              Course Episodes
            </h2>
          </div>
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-3.5 py-1.5 font-mono text-xs font-semibold text-cyan-200 tabular-nums">
            <PlayCircle className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
            {episodes.length} {episodes.length === 1 ? 'Episode' : 'Episodes'}
          </span>
        </div>

        {episodes.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-white/[0.08] bg-[#0C1220]/90 p-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-400/25 bg-cyan-500/10 text-cyan-300">
              <PlayCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="mt-4 font-display text-lg font-bold text-white">
              Episodes coming soon
            </p>
            <p className="mt-1 text-xs text-slate-400 sm:text-sm">
              Episodes for {course.title} have not been uploaded yet. Check back soon!
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
            {episodes.map((ep) => {
              const unlocked = canAccessAll || ep.isPreview;
              return (
                <EpisodeCard
                  key={ep.id}
                  course={course}
                  episode={ep}
                  unlocked={unlocked}
                  isCompleted={completedSet.has(ep.id)}
                  isEnrolled={isEnrolled}
                  onPlay={handleOpenEpisode}
                  onLockedClick={() => {
                    if (!currentUser) {
                      notify('Sign in required', 'Sign in and enroll to watch this episode.', 'info');
                      navigate('/login', { state: { from: `/courses/${course.slug}` } });
                    } else {
                      notify('Package locked', 'Enroll in this package to unlock all premium episodes.', 'info');
                      setCheckoutOpen(true);
                    }
                  }}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* Episode Video Player Modal */}
      <EpisodeVideoPlayerModal
        course={course}
        episode={activeEpisode}
        allEpisodes={episodes}
        userId={currentUser?.uid || ''}
        completedIds={completedSet}
        canAccessAll={canAccessAll}
        isEnrolled={isEnrolled}
        isCompleted={activeEpisode ? completedSet.has(activeEpisode.id) : false}
        onClose={handleClosePlayer}
        onSelectEpisode={handleOpenEpisode}
        onToggleComplete={isEnrolled ? toggleLessonComplete : undefined}
        onRequestEnroll={handleEnrollClick}
      />

      {/* Checkout Modal */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03050B]/82 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-cyan-400/25 bg-[#0C1220] p-6 text-slate-100 shadow-2xl animate-fade-slide">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h2 className="font-display text-lg font-bold text-white">Complete Enrollment</h2>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                aria-label="Close checkout"
                className="rounded-full p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 rounded-2xl border border-white/[0.08] bg-[#070B14] p-4">
              <p className="text-xs font-medium text-cyan-300">Selected Package</p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <p className="font-display text-base font-bold text-white">{course.title}</p>
                <p className="font-mono text-base font-bold text-white tabular-nums">
                  {displayPrice}
                </p>
              </div>
              <p className="mt-1 text-xs text-slate-400">Enrolling as {currentUser?.email}</p>
            </div>

            <div className="mt-5">
              <p className="text-xs font-semibold text-slate-300">Payment Method</p>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                {(['UPI', 'Card', 'NetBanking', 'Wallet'] as PaymentMethod[]).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                      paymentMethod === method
                        ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                        : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                    }`}
                  >
                    <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                    {method}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold text-slate-300">
                Payment Reference / UTR (optional)
              </label>
              <input
                type="text"
                maxLength={120}
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                placeholder="Enter transaction ID after paying"
                className="mt-1.5 w-full rounded-2xl border border-white/12 bg-[#070B14] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div className="mt-4 rounded-2xl border border-amber-400/25 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-200">
              No live payment gateway (Razorpay/Stripe) is connected yet. Your order is saved as{' '}
              <strong>Pending Verification</strong> — package episodes and any eligible affiliate
              commission are activated only after payment is verified.
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={handleConfirmPayment}
              className="mt-5 w-full rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-3.5 text-sm font-bold text-white shadow-[0_8px_24px_rgba(6,182,212,0.34)] disabled:opacity-60"
            >
              {submitting ? 'Submitting Order...' : `Submit Order for Verification · ${displayPrice}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
