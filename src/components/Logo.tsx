import React from 'react';

interface LogoProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  hideIconOnMobile?: boolean;
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({
  variant = 'dark',
  size = 'md',
  showTagline = false,
  hideIconOnMobile = false,
  className = '',
}) => {
  const iconSize = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : hideIconOnMobile ? 'text-[1.08rem] min-[375px]:text-[1.22rem]' : 'text-[1.22rem]';
  const primaryText = variant === 'dark' ? 'text-white' : 'text-[#0E0A1F]';
  const flixClass = variant === 'dark' ? 'text-brand-light-gradient' : 'text-brand-gradient';
  const taglineColor = variant === 'dark' ? 'text-purple-200/80' : 'text-slate-500';

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none ${className}`}>
      <svg className={`${iconSize} ${hideIconOnMobile ? 'hidden lg:block' : ''} shrink-0 drop-shadow-[0_4px_12px_rgba(168,85,247,0.5)]`} viewBox="0 0 44 44" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="sf-play-outer" x1="6" y1="5" x2="38" y2="39" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#D8B4FE" />
            <stop offset="45%" stopColor="#9333EA" />
            <stop offset="100%" stopColor="#6D28D9" />
          </linearGradient>
          <linearGradient id="sf-play-inner" x1="12" y1="12" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#E9D5FF" stopOpacity="0.5" />
          </linearGradient>
        </defs>
        <path
          d="M11 8.5L36.5 22L11 35.5V8.5Z"
          fill="url(#sf-play-outer)"
          stroke="url(#sf-play-outer)"
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <path
          d="M15.5 16.5L26.5 22L15.5 27.5V16.5Z"
          fill="url(#sf-play-inner)"
        />
      </svg>
      <span className="flex flex-col leading-none">
        <span className={`font-display font-bold tracking-tight ${textSize} ${primaryText}`}>
          Skill <span className={flixClass}>Flix</span>
        </span>
        {showTagline && (
          <span className={`mt-1 text-[10px] font-medium tracking-[0.04em] ${taglineColor}`}>
            Learn • Practice • Grow
          </span>
        )}
      </span>
    </span>
  );
};
