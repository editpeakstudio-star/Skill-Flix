import React, { useEffect, useState } from 'react';
import type { Course } from '../types';

interface CourseArtworkProps {
  course: Pick<Course, 'title' | 'thumbnailUrl' | 'artworkVariant' | 'categoryName'>;
  className?: string;
}

export const CourseArtwork: React.FC<CourseArtworkProps> = ({ course, className = '' }) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [course.thumbnailUrl]);

  if (course.thumbnailUrl && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-[#19053D] ${className}`}>
        <img
          src={course.thumbnailUrl}
          alt={course.title}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#160434]/65 via-[#4C1D95]/10 to-transparent" />
      </div>
    );
  }

  const isBusiness = course.artworkVariant === 'business';
  const isContent = course.artworkVariant === 'content';

  const bgGradient = isBusiness
    ? 'from-[#2A0B6E] via-[#1B0747] to-[#0E0424]'
    : isContent
      ? 'from-[#4C1D95] via-[#2C0B6E] to-[#130530]'
      : 'from-[#3B0F8C] via-[#230956] to-[#11042B]';

  const strokePrimary = isBusiness ? '#C084FC' : isContent ? '#F0ABFC' : '#A78BFA';
  const strokeSecondary = isBusiness ? '#818CF8' : isContent ? '#C084FC' : '#DDD6FE';

  return (
    <div className={`relative flex items-end overflow-hidden bg-gradient-to-br ${bgGradient} ${className}`}>
      <svg
        className="absolute inset-0 h-full w-full opacity-95"
        viewBox="0 0 400 300"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`glow-${course.artworkVariant}`} cx="76%" cy="24%" r="58%">
            <stop offset="0%" stopColor={strokePrimary} stopOpacity="0.4" />
            <stop offset="100%" stopColor={strokePrimary} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="400" height="300" fill={`url(#glow-${course.artworkVariant})`} />
        {isBusiness ? (
          <g stroke={strokePrimary} strokeOpacity="0.55" fill="none" strokeWidth="1.5">
            <rect x="210" y="135" width="38" height="125" rx="6" fill="#7B1FFE" fillOpacity="0.2" />
            <rect x="260" y="95" width="38" height="165" rx="6" stroke={strokeSecondary} strokeOpacity="0.65" fill="#9333EA" fillOpacity="0.28" />
            <rect x="310" y="55" width="38" height="205" rx="6" fill="#A855F7" fillOpacity="0.35" />
            <path d="M50 220 C120 185, 195 145, 345 45" stroke="#FFFFFF" strokeWidth="2.2" strokeOpacity="0.78" />
            <circle cx="345" cy="45" r="6" fill="#E9D5FF" />
          </g>
        ) : isContent ? (
          <g fill="none" strokeWidth="1.5">
            <rect x="195" y="45" width="160" height="210" rx="16" stroke={strokePrimary} strokeOpacity="0.5" fill="#FFFFFF" fillOpacity="0.06" />
            <rect x="215" y="65" width="120" height="125" rx="10" stroke={strokeSecondary} strokeOpacity="0.45" />
            <path d="M262 108L294 127.5L262 147V108Z" fill="#E9D5FF" fillOpacity="0.9" />
            <line x1="215" y1="212" x2="310" y2="212" stroke="#FFFFFF" strokeOpacity="0.38" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="215" y1="228" x2="275" y2="228" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="95" cy="115" r="46" stroke={strokeSecondary} strokeOpacity="0.28" />
            <circle cx="95" cy="115" r="78" stroke={strokePrimary} strokeOpacity="0.16" />
          </g>
        ) : (
          <g fill="none" stroke={strokePrimary} strokeOpacity="0.42" strokeWidth="1.5">
            <circle cx="290" cy="110" r="95" />
            <circle cx="290" cy="110" r="62" stroke={strokeSecondary} strokeOpacity="0.55" />
            <circle cx="290" cy="110" r="28" fill={strokePrimary} fillOpacity="0.32" />
          </g>
        )}
      </svg>
      <div className="relative z-10 w-full bg-gradient-to-t from-[#12042C]/92 via-[#12042C]/45 to-transparent p-5">
        <p className="text-xs font-medium text-purple-200/85">{course.categoryName}</p>
        <p className="font-display text-xl font-bold tracking-tight text-white">{course.title}</p>
      </div>
    </div>
  );
};
