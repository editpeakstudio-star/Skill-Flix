import React from 'react';

interface FloatingIconProps {
  variant: 'pr' | 'ae' | 'youtube' | 'clapper';
  className?: string;
}

export const FloatingIcon: React.FC<FloatingIconProps> = ({ variant, className = '' }) => {
  if (variant === 'pr') {
    return (
      <div
        className={`flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl border border-purple-300/35 bg-gradient-to-br from-[#3B1E8C] via-[#231059] to-[#120733] shadow-[0_14px_30px_-6px_rgba(124,58,237,0.7),inset_0_1px_1px_rgba(255,255,255,0.38)] ${className}`}
        aria-hidden="true"
      >
        <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-purple-100 drop-shadow">
          Pr
        </span>
      </div>
    );
  }

  if (variant === 'ae') {
    return (
      <div
        className={`flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl border border-fuchsia-300/40 bg-gradient-to-br from-[#6D28D9] via-[#4C1D95] to-[#240754] shadow-[0_14px_30px_-6px_rgba(168,85,247,0.75),inset_0_1px_1px_rgba(255,255,255,0.4)] ${className}`}
        aria-hidden="true"
      >
        <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-white drop-shadow">
          Ae
        </span>
      </div>
    );
  }

  if (variant === 'youtube') {
    return (
      <div
        className={`flex h-11 w-11 sm:h-13 sm:w-13 items-center justify-center rounded-2xl border border-rose-200/45 bg-gradient-to-br from-[#FF3B3B] via-[#E11D48] to-[#9F1239] shadow-[0_14px_28px_-6px_rgba(225,29,72,0.68),inset_0_1px_1px_rgba(255,255,255,0.45)] ${className}`}
        aria-hidden="true"
      >
        <svg className="h-6 w-6 text-white drop-shadow" viewBox="0 0 24 24" fill="currentColor">
          <rect x="2.5" y="5.5" width="19" height="13" rx="4" fill="white" />
          <path d="M10.2 9.2L15.4 12L10.2 14.8V9.2Z" fill="#E11D48" />
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl border border-indigo-300/35 bg-gradient-to-br from-[#311B73] via-[#1C0E49] to-[#0D0528] shadow-[0_14px_30px_-6px_rgba(79,70,229,0.65),inset_0_1px_1px_rgba(255,255,255,0.35)] ${className}`}
      aria-hidden="true"
    >
      <svg className="h-6 w-6 text-purple-100 drop-shadow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 11h16v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8Z" fill="rgba(255,255,255,0.92)" stroke="none" />
        <path d="M4 11L3.3 7.5a1.5 1.5 0 0 1 1.2-1.8l13.2-2.6a1.5 1.5 0 0 1 1.8 1.2l.7 3.5L4 11Z" fill="rgba(233,213,255,0.95)" stroke="none" />
        <path d="M8.5 5.2L10.5 9.6M13.5 4.2L15.5 8.6" stroke="#231059" strokeWidth="1.8" />
        <path d="M10.5 13.8L14.5 16L10.5 18.2V13.8Z" fill="#4C1D95" stroke="none" />
      </svg>
    </div>
  );
};
