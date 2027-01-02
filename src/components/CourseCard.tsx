import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, PlayCircle, Star } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  buildCourseLoginState,
  buildCourseLoginUrl,
  buildEnrollLoginState,
  buildEnrollLoginUrl,
  COURSE_ACCESS_AUTH_MESSAGE,
  ENROLL_AUTH_MESSAGE,
} from '../lib/authRedirect';
import { formatMoney } from '../lib/dataService';
import type { Course } from '../types';
import { CourseArtwork } from './CourseArtwork';

interface CourseCardProps {
  course: Course;
  variant?: 'light' | 'featured';
}

export const CourseCard: React.FC<CourseCardProps> = ({ course, variant = 'light' }) => {
  const { currency, currentUser, loading, notify } = useApp();
  const navigate = useNavigate();
  const displayPrice = formatMoney(course.priceInr, course.priceUsd, currency);
  const displayOriginal = formatMoney(course.originalPriceInr, course.originalPriceUsd, currency);
  const hasDiscount =
    currency === 'INR'
      ? course.originalPriceInr > course.priceInr
      : course.originalPriceUsd > course.priceUsd;

  const isFeatured = variant === 'featured';
  const coursePath = `/courses/${course.slug}`;

  const handleEnrollClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      if (!loading && !currentUser) {
        e.preventDefault();
        notify('Sign in required', ENROLL_AUTH_MESSAGE, 'info');
        navigate(buildEnrollLoginUrl(coursePath), {
          state: buildEnrollLoginState(coursePath),
        });
      }
      return;
    }
    if (!loading && !currentUser) {
      e.preventDefault();
      notify('Sign in required', ENROLL_AUTH_MESSAGE, 'info');
      navigate(buildEnrollLoginUrl(coursePath), {
        state: buildEnrollLoginState(coursePath),
      });
    }
  };

  const handleCourseClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!loading && !currentUser) {
      e.preventDefault();
      notify('Sign in required', COURSE_ACCESS_AUTH_MESSAGE, 'info');
      navigate(buildCourseLoginUrl(coursePath), {
        state: buildCourseLoginState(coursePath),
      });
    }
  };

  return (
    <article
      className={`group flex h-full flex-col overflow-hidden rounded-3xl border transition-all duration-200 hover:-translate-y-1.5 ${
        isFeatured
          ? 'border-purple-400/25 bg-gradient-to-br from-[#1F084D] via-[#17063A] to-[#0E0421] text-white shadow-[0_20px_50px_-20px_rgba(123,31,254,0.45)]'
          : 'border-purple-900/[0.08] bg-white text-[#0E0A1F] shadow-card-soft hover:border-purple-400/40'
      }`}
    >
      <Link to={coursePath} onClick={handleCourseClick} className="block aspect-[4/3] w-full overflow-hidden">
        <CourseArtwork course={course} className="h-full w-full" />
      </Link>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div
          className={`flex items-center gap-2 text-xs font-medium ${
            isFeatured ? 'text-purple-200/80' : 'text-purple-700'
          }`}
        >
          <span className="truncate">{course.categoryName}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0">{course.level}</span>
        </div>

        <Link to={coursePath} onClick={handleCourseClick} className="mt-2 block">
          <h3
            className={`font-display text-xl font-bold tracking-tight transition-colors ${
              isFeatured
                ? 'text-white group-hover:text-purple-300'
                : 'text-[#0E0A1F] group-hover:text-[#7B1FFE]'
            }`}
          >
            {course.title}
          </h3>
        </Link>

        <p
          className={`mt-2 line-clamp-2 text-sm leading-relaxed ${
            isFeatured ? 'text-purple-100/70' : 'text-slate-600'
          }`}
        >
          {course.subtitle}
        </p>

        <div
          className={`mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums ${
            isFeatured ? 'text-purple-200/75' : 'text-slate-500'
          }`}
        >
          <span className="inline-flex items-center gap-1 font-semibold text-amber-500">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
            {course.rating.toFixed(1)}
          </span>
          <span className="inline-flex items-center gap-1">
            <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
            {course.videoCount} Videos
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {course.durationHours}h
          </span>
        </div>

        <div
          className={`mt-auto flex items-center justify-between gap-3 border-t pt-5 mt-6 ${
            isFeatured ? 'border-white/10' : 'border-purple-900/[0.08]'
          }`}
        >
          <div className="tabular-nums">
            <span
              className={`font-display text-xl font-bold ${
                isFeatured ? 'text-white' : 'text-[#0E0A1F]'
              }`}
            >
              {displayPrice}
            </span>
            {hasDiscount && (
              <span
                className={`ml-2 text-xs line-through ${
                  isFeatured ? 'text-purple-300/50' : 'text-slate-400'
                }`}
              >
                {displayOriginal}
              </span>
            )}
          </div>
          <Link
            to={coursePath}
            onClick={handleEnrollClick}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-150 ${
              isFeatured
                ? 'bg-white text-[#2A0A6D] hover:bg-purple-100'
                : 'bg-brand-gradient text-white shadow-violet-glow hover:opacity-92'
            }`}
          >
            Enroll Now
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
};
