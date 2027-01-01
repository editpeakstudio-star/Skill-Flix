import React, { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Layers } from 'lucide-react';
import type { Course } from '../types';

interface CourseShowcaseCarouselProps {
  courses: Course[];
}

interface SlideIdentity {
  accentText: string;
  accentIcon: string;
  fallbackBg: string;
  glowRing: string;
}

function getCourseIdentity(course: Pick<Course, 'slug' | 'title' | 'artworkVariant' | 'categoryId'>): SlideIdentity {
  const key = `${course.slug} ${course.title} ${course.artworkVariant} ${course.categoryId}`.toLowerCase();

  if (key.includes('editing') || key.includes('ai')) {
    return {
      accentText: 'text-cyan-300',
      accentIcon: 'text-sky-400',
      fallbackBg: 'from-[#06214D] via-[#07142E] to-[#08080D]',
      glowRing: 'shadow-[0_28px_72px_-26px_rgba(0,122,255,0.42)]',
    };
  }

  if (key.includes('content') || key.includes('marketing')) {
    return {
      accentText: 'text-amber-300',
      accentIcon: 'text-amber-400',
      fallbackBg: 'from-[#3D2406] via-[#1E1308] to-[#08080D]',
      glowRing: 'shadow-[0_28px_72px_-26px_rgba(245,158,11,0.36)]',
    };
  }

  return {
    accentText: 'text-purple-300',
    accentIcon: 'text-fuchsia-400',
    fallbackBg: 'from-[#2A0E52] via-[#15082A] to-[#08080D]',
    glowRing: 'shadow-[0_28px_72px_-26px_rgba(168,85,247,0.4)]',
  };
}

export const CourseShowcaseCarousel: React.FC<CourseShowcaseCarouselProps> = ({ courses }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number; locked: 'none' | 'h' | 'v' }>({
    x: 0,
    y: 0,
    locked: 'none',
  });

  const count = courses.length;
  const safeIndex = count > 0 ? ((activeIndex % count) + count) % count : 0;

  const goPrev = useCallback(() => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev - 1 + count) % count);
  }, [count]);

  const goNext = useCallback(() => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev + 1) % count);
  }, [count]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY, locked: 'none' };
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!isDragging || count <= 1) return;
    const t = e.touches[0];
    if (!t) return;
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;

    if (touchStartRef.current.locked === 'none') {
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
        touchStartRef.current.locked = Math.abs(dx) >= Math.abs(dy) ? 'h' : 'v';
      }
    }

    if (touchStartRef.current.locked === 'h') {
      setDragOffsetPx(Math.max(-140, Math.min(140, dx)));
    }
  };

  const handleTouchEnd = () => {
    if (!isDragging) return;
    const delta = dragOffsetPx;
    setIsDragging(false);
    setDragOffsetPx(0);
    touchStartRef.current.locked = 'none';

    if (delta <= -45) {
      goNext();
    } else if (delta >= 45) {
      goPrev();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNext();
    }
  };

  if (count === 0) return null;

  const activeCourse = courses[safeIndex];
  const activeIdentity = getCourseIdentity(activeCourse);

  return (
    <div
      className="mx-auto w-full max-w-[460px] focus:outline-none sm:max-w-[540px] lg:max-w-[620px]"
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured SkillFlix courses"
      tabIndex={0}
      onKeyDown={handleKeyDown}
    >
      {/* Screen-reader live region */}
      <p className="sr-only" aria-live="polite">
        Showing course {safeIndex + 1} of {count}: {activeCourse.title}
      </p>

      {/* Carousel viewport */}
      <div
        className={`relative overflow-hidden rounded-[28px] border border-white/[0.1] bg-[#0B0B10] transition-shadow duration-500 ${activeIdentity.glowRing}`}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
      >
        <div
          className={`flex will-change-transform ${
            isDragging ? '' : 'transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]'
          }`}
          style={{
            transform: `translate3d(calc(-${safeIndex * 100}% + ${dragOffsetPx}px), 0, 0)`,
          }}
        >
          {courses.map((course, idx) => {
            const identity = getCourseIdentity(course);
            const topicCount =
              course.highlights && course.highlights.length > 0
                ? course.highlights.length
                : course.videoCount;
            const imgFailed = Boolean(failedImages[course.id]);

            return (
              <article
                key={course.id}
                aria-hidden={idx !== safeIndex}
                className="w-full shrink-0 bg-[#0B0B10]"
              >
                {/* Cinematic Course Cover Image */}
                <Link
                  to={`/courses/${course.slug}`}
                  tabIndex={idx === safeIndex ? 0 : -1}
                  className="group relative block aspect-[4/3] w-full overflow-hidden bg-[#06060A]"
                >
                  {course.thumbnailUrl && !imgFailed ? (
                    <img
                      src={course.thumbnailUrl}
                      alt={course.title}
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      draggable={false}
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [course.id]: true }))
                      }
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div
                      className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${identity.fallbackBg} p-8 text-center`}
                    >
                      <span className="font-display text-3xl font-extrabold tracking-tight text-white">
                        {course.title}
                      </span>
                    </div>
                  )}

                  {/* Bottom scrim so card blends smoothly into charcoal body */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0B10] via-transparent to-black/15"
                  />

                  {/* Subtle topics count label matching reference placement */}
                  <div className="absolute bottom-3.5 left-4 z-10 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/75 px-3.5 py-1.5 backdrop-blur-md">
                    <Layers className={`h-3.5 w-3.5 ${identity.accentIcon}`} aria-hidden="true" />
                    <span className="text-[11px] font-semibold tracking-[0.12em] text-white tabular-nums">
                      {topicCount} TOPICS
                    </span>
                  </div>
                </Link>

                {/* Card Body */}
                <div className="px-6 pb-6 pt-5 sm:px-8 sm:pb-7 sm:pt-6">
                  <p className={`text-xs font-medium tracking-wide ${identity.accentText}`}>
                    {course.categoryName} · {course.level}
                  </p>

                  <Link
                    to={`/courses/${course.slug}`}
                    tabIndex={idx === safeIndex ? 0 : -1}
                    className="mt-2 block"
                  >
                    <h3 className="font-display text-[clamp(1.65rem,6.5vw,2.25rem)] font-extrabold leading-[1.12] tracking-tight text-white uppercase">
                      {course.title}
                    </h3>
                  </Link>

                  <div className="my-5 border-t border-white/[0.09]" />

                  <Link
                    to={`/courses/${course.slug}`}
                    tabIndex={idx === safeIndex ? 0 : -1}
                    className="group/link inline-flex min-h-[44px] items-center gap-2.5 text-sm font-medium text-zinc-200 transition-colors hover:text-white sm:text-[15px]"
                  >
                    <span>View Course Details</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 group-hover/link:translate-x-1"
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Circular Previous / Next Navigation Arrows */}
      {count > 1 && (
        <div className="mt-7 flex flex-col items-center gap-4">
          <div className="flex items-center justify-center gap-5">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous course"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-white/[0.15] bg-white/[0.06] text-white backdrop-blur-md transition-all duration-150 hover:border-white/35 hover:bg-white/[0.14] active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-500"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next course"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-white/[0.15] bg-white/[0.06] text-white backdrop-blur-md transition-all duration-150 hover:border-white/35 hover:bg-white/[0.14] active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-500"
            >
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Subtle clickable progress dots */}
          <div className="flex items-center gap-2" role="tablist" aria-label="Choose course slide">
            {courses.map((course, idx) => {
              const active = idx === safeIndex;
              return (
                <button
                  key={course.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Show ${course.title}`}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    active
                      ? 'w-7 bg-gradient-to-r from-[#FF0F6E] to-[#B026FF]'
                      : 'w-2 bg-white/25 hover:bg-white/45'
                  }`}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
