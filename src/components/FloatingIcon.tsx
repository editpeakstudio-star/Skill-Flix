import React from 'react';

interface FloatingIconProps {
  variant: 'pr' | 'ae' | 'youtube' | 'clapper';
  className?: string;
}

export const FloatingIcon: React.FC<FloatingIconProps> = ({ variant, className = '' }) => {
  if (variant === 'pr') {
    return (
      <div
        className={`flex h-12 w-12 items-center justify-center rounded-[18px] border border-[#3B82F6]/45 bg-gradient-to-br from-[#0F246E] via-[#071342] to-[#030821] shadow-[0_14px_30px_-6px_rgba(29,78,216,0.72),0_0_18px_rgba(37,99,235,0.28),inset_0_1px_1px_rgba(147,197,253,0.42)] sm:h-14 sm:w-14 ${className}`}
        aria-hidden="true"
      >
        <span className="font-display text-lg font-bold tracking-tight text-[#EFF6FF] drop-shadow sm:text-xl">
          Pr
        </span>
      </div>
    );
  }

  if (variant === 'ae') {
    return (
      <div
        className={`flex h-12 w-12 items-center justify-center rounded-[18px] border border-[#60A5FA]/45 bg-gradient-to-br from-[#1B2C8A] via-[#0E1754] to-[#060B2E] shadow-[0_14px_30px_-6px_rgba(37,99,235,0.72),0_0_18px_rgba(59,130,246,0.28),inset_0_1px_1px_rgba(191,219,254,0.42)] sm:h-14 sm:w-14 ${className}`}
        aria-hidden="true"
      >
        <span className="font-display text-lg font-bold tracking-tight text-[#EFF6FF] drop-shadow sm:text-xl">
          Ae
        </span>
      </div>
    );
  }

  if (variant === 'youtube') {
    return (
      <div
        className={`flex h-11 w-11 items-center justify-center rounded-[18px] border border-red-200/40 bg-gradient-to-br from-[#FF3B30] via-[#E11D1D] to-[#990F0F] shadow-[0_14px_28px_-6px_rgba(239,68,68,0.68),0_0_16px_rgba(220,38,38,0.32),inset_0_1px_1px_rgba(255,255,255,0.45)] sm:h-13 sm:w-13 ${className}`}
        aria-hidden="true"
      >
        <svg className="h-6 w-6 text-white drop-shadow" viewBox="0 0 24 24" fill="currentColor">
          <rect x="2.5" y="5.5" width="19" height="13" rx="4" fill="white" />
          <path d="M10.2 9.2L15.4 12L10.2 14.8V9.2Z" fill="#DC2626" />
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`flex h-12 w-12 items-center justify-center rounded-[18px] border border-[#3B82F6]/45 bg-gradient-to-br from-[#0A184A] via-[#050C2B] to-[#020517] shadow-[0_14px_30px_-6px_rgba(29,78,216,0.68),0_0_18px_rgba(37,99,235,0.24),inset_0_1px_1px_rgba(147,197,253,0.36)] sm:h-14 sm:w-14 ${className}`}
      aria-hidden="true"
    >
      <svg className="h-6 w-6 text-[#EFF6FF] drop-shadow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 11h16v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8Z" fill="rgba(255,255,255,0.95)" stroke="none" />
        <path d="M4 11L3.3 7.5a1.5 1.5 0 0 1 1.2-1.8l13.2-2.6a1.5 1.5 0 0 1 1.8 1.2l.7 3.5L4 11Z" fill="rgba(219,234,254,0.96)" stroke="none" />
        <path d="M8.5 5.2L10.5 9.6M13.5 4.2L15.5 8.6" stroke="#071342" strokeWidth="1.8" />
        <path d="M10.5 13.8L14.5 16L10.5 18.2V13.8Z" fill="#0B226B" stroke="none" />
      </svg>
    </div>
  );
};
