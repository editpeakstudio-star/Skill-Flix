import React, { useState } from 'react';
import type { Course } from '../types';

interface CourseArtworkProps {
  course: Pick<Course, 'title' | 'thumbnailUrl' | 'artworkVariant' | 'categoryName'>;
  className?: string;
}

export const CourseArtwork: React.FC<CourseArtworkProps> = ({ course, className = '' }) => {
  const [imgError, setImgError] = useState(false);

  if (course.thumbnailUrl && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-[#0D111E] ${className}`}>
        <img
          src={course.thumbnailUrl}
          alt={course.title}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070912]/70 via-transparent to-transparent" />
      </div>
    );
  }

  // Bespoke architectural SVG covers for Content Pro, Business Pro, and fallback slots
  const isBusiness = course.artworkVariant === 'business';
  const isContent = course.artworkVariant === 'content';

  const bgGradient = isBusiness
    ? 'from-[#161B2E] via-[#101424] to-[#0A0D18]'
    : isContent
      ? 'from-[#1E1226] via-[#141022] to-[#0B0D18]'
      : 'from-[#171929] via-[#0F1322] to-[#090C16]';

  const strokePrimary = isBusiness ? '#FF6B35' : isContent ? '#FF2E54' : '#6366F1';
  const strokeSecondary = isBusiness ? '#F59E0B' : isContent ? '#FF6B35' : '#FF2E54';

  return (
    <div className={`relative flex items-end overflow-hidden bg-gradient-to-br ${bgGradient} ${className}`}>
      <svg
        className="absolute inset-0 h-full w-full opacity-90"
        viewBox="0 0 400 300"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`glow-${course.artworkVariant}`} cx="78%" cy="28%" r="55%">
            <stop offset="0%" stopColor={strokePrimary} stopOpacity="0.28" />
            <stop offset="100%" stopColor={strokePrimary} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="400" height="300" fill={`url(#glow-${course.artworkVariant})`} />
        {isBusiness ? (
          <g stroke={strokePrimary} strokeOpacity="0.45" fill="none" strokeWidth="1.25">
            <rect x="210" y="135" width="38" height="125" rx="4" />
            <rect x="260" y="95" width="38" height="165" rx="4" stroke={strokeSecondary} strokeOpacity="0.55" />
            <rect x="310" y="55" width="38" height="205" rx="4" />
            <path d="M50 220 C120 185, 195 145, 345 45" stroke={strokeSecondary} strokeWidth="2" strokeOpacity="0.7" />
            <circle cx="345" cy="45" r="5" fill={strokeSecondary} fillOpacity="0.9" />
          </g>
        ) : isContent ? (
          <g fill="none" strokeWidth="1.25">
            <rect x="195" y="45" width="160" height="210" rx="14" stroke={strokePrimary} strokeOpacity="0.45" />
            <rect x="215" y="65" width="120" height="125" rx="8" stroke={strokeSecondary} strokeOpacity="0.35" />
            <path d="M262 110L292 127.5L262 145V110Z" fill={strokePrimary} fillOpacity="0.65" />
            <line x1="215" y1="212" x2="310" y2="212" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="3" strokeLinecap="round" />
            <line x1="215" y1="228" x2="275" y2="228" stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="3" strokeLinecap="round" />
            <circle cx="95" cy="115" r="46" stroke={strokeSecondary} strokeOpacity="0.22" />
            <circle cx="95" cy="115" r="76" stroke={strokePrimary} strokeOpacity="0.12" />
          </g>
        ) : (
          <g fill="none" stroke={strokePrimary} strokeOpacity="0.32" strokeWidth="1.25">
            <circle cx="290" cy="110" r="95" />
            <circle cx="290" cy="110" r="62" stroke={strokeSecondary} strokeOpacity="0.45" />
            <circle cx="290" cy="110" r="28" fill={strokePrimary} fillOpacity="0.22" />
          </g>
        )}
      </svg>
      <div className="relative z-10 w-full p-5 bg-gradient-to-t from-[#070912]/90 via-[#070912]/40 to-transparent">
        <p className="text-xs font-medium text-slate-300/90">{course.categoryName}</p>
        <p className="font-display text-xl font-bold tracking-tight text-white">{course.title}</p>
      </div>
    </div>
  );
};
