import React from 'react';

interface LogoProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({ variant = 'dark', size = 'md', className = '' }) => {
  const iconSize = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';
  const primaryText = variant === 'dark' ? 'text-white' : 'text-slate-900';

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none ${className}`}>
      <svg className={`${iconSize} shrink-0`} viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="sf-logo-grad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF2E54" />
            <stop offset="100%" stopColor="#FF6B35" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="10" fill={variant === 'dark' ? '#121829' : '#0B0F1A'} />
        <rect x="1" y="1" width="38" height="38" rx="9" stroke="url(#sf-logo-grad)" strokeOpacity="0.55" strokeWidth="1.5" />
        <path d="M13 10.5L30.5 20L13 29.5V10.5Z" fill="url(#sf-logo-grad)" />
        <path d="M13 10.5L21.75 15.25L13 20V10.5Z" fill="#FFFFFF" fillOpacity="0.22" />
      </svg>
      <span className={`font-display font-bold tracking-tight ${textSize} ${primaryText}`}>
        SKILL <span className="text-brand-gradient">FLIX</span>
      </span>
    </span>
  );
};
