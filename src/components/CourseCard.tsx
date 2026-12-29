import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Star } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatMoney } from '../lib/dataService';
import type { Course } from '../types';
import { CourseArtwork } from './CourseArtwork';

interface CourseCardProps {
  course: Course;
}

export const CourseCard: React.FC<CourseCardProps> = ({ course }) => {
  const { currency } = useApp();
  const displayPrice = formatMoney(course.priceInr, course.priceUsd, currency);
  const displayOriginal = formatMoney(course.originalPriceInr, course.originalPriceUsd, currency);
  const hasDiscount =
    currency === 'INR'
      ? course.originalPriceInr > course.priceInr
      : course.originalPriceUsd > course.priceUsd;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121829] transition-transform duration-200 hover:-translate-y-1 hover:border-white/[0.18]">
      <Link to={`/courses/${course.slug}`} className="block aspect-[4/3] w-full overflow-hidden">
        <CourseArtwork course={course} className="h-full w-full" />
      </Link>

      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="truncate">{course.categoryName}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0">{course.level}</span>
        </div>

        <Link to={`/courses/${course.slug}`} className="mt-2 block">
          <h3 className="font-display text-xl font-bold tracking-tight text-white transition-colors group-hover:text-[#FF6B35]">
            {course.title}
          </h3>
        </Link>

        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-400">
          {course.subtitle}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400 tabular-nums">
          <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
            <Star className="h-3.5 w-3.5 fill-amber-400" aria-hidden="true" />
            {course.rating.toFixed(1)}
          </span>
          <span aria-hidden="true">·</span>
          <span>{course.videoCount} Videos</span>
          <span aria-hidden="true">·</span>
          <span>{course.durationHours}h Total</span>
        </div>

        <div className="mt-auto flex items-end justify-between gap-4 border-t border-white/[0.07] pt-5 mt-6">
          <div className="tabular-nums">
            <span className="font-display text-xl font-bold text-white">{displayPrice}</span>
            {hasDiscount && (
              <span className="ml-2 text-xs text-slate-500 line-through">{displayOriginal}</span>
            )}
          </div>
          <Link
            to={`/courses/${course.slug}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.07] px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-brand-gradient"
          >
            Enroll Now
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
};
