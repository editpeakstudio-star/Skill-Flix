import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, ShieldCheck, ShoppingCart, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Logo } from './Logo';

const DESKTOP_LINKS = [
  { to: '/courses', label: 'Courses' },
  { to: '/about', label: 'About' },
  { to: '/income-sources', label: 'Affiliate' },
  { to: '/contact', label: 'Contact' },
];

export const Navbar: React.FC = () => {
  const { currentUser, isVerifiedAdmin } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const enrolledCount = currentUser?.enrolledCourseIds.length ?? 0;

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.1] bg-[#160434]/90 backdrop-blur-xl">
      <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-2 sm:gap-4 px-3.5 sm:px-8">
        {/* Brand mark with tagline matching reference */}
        <Link
          to="/"
          className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
        >
          <Logo variant="dark" size="md" showTagline />
        </Link>

        {/* Desktop navigation links */}
        <nav className="hidden lg:flex items-center gap-7" aria-label="Primary navigation">
          {DESKTOP_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
                  isActive
                    ? 'text-white underline decoration-purple-400 decoration-2 underline-offset-8'
                    : 'text-purple-100/80 hover:text-white'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Right actions: Conditional Admin + Cart/Enrolled button + Auth CTAs + Mobile Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Desktop Auth Links */}
          {!currentUser ? (
            <div className="hidden lg:flex items-center gap-2.5">
              <Link
                to="/login"
                className="rounded-full px-4 py-2 text-sm font-medium text-purple-100 hover:bg-white/10 hover:text-white whitespace-nowrap shrink-0 transition-colors"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="rounded-full bg-brand-gradient px-5 py-2 text-sm font-semibold text-white shadow-violet-glow whitespace-nowrap shrink-0 transition-transform duration-150 hover:-translate-y-0.5"
              >
                Sign Up
              </Link>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="hidden lg:inline-flex items-center rounded-full bg-brand-gradient px-5 py-2 text-sm font-semibold text-white shadow-violet-glow whitespace-nowrap shrink-0 transition-transform duration-150 hover:-translate-y-0.5"
            >
              Dashboard
            </button>
          )}

          {/* Conditional Admin button — strictly visible to verified Google admin sessions */}
          {isVerifiedAdmin && (
            <Link
              to="/admin"
              aria-label="Open Admin Dashboard"
              title="Admin Dashboard"
              className="inline-flex items-center gap-1.5 rounded-full border border-purple-300/40 bg-brand-gradient px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-violet-glow whitespace-nowrap shrink-0 transition-transform duration-150 hover:-translate-y-0.5 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-300"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden min-[350px]:inline">Admin</span>
            </Link>
          )}

          {/* Cart / Enrolled count button (inspired by reference header) */}
          <button
            type="button"
            onClick={() => navigate(currentUser ? '/dashboard' : '/courses')}
            aria-label={currentUser ? `My enrolled courses (${enrolledCount})` : 'Browse courses'}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#2A0A6D] shadow-md transition-transform duration-150 hover:scale-105 active:scale-95"
          >
            <ShoppingCart className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
            <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#7B1FFE] px-1 font-mono text-[10px] font-bold text-white tabular-nums ring-2 ring-[#160434]">
              {enrolledCount}
            </span>
          </button>

          {/* Mobile Hamburger Menu button */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md transition-colors hover:bg-white/20 lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#1B0642]/98 px-5 pb-6 pt-4 backdrop-blur-xl lg:hidden animate-fade-slide">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            <NavLink
              to="/"
              end
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `rounded-xl px-4 py-3 text-sm font-medium transition-colors ${
                  isActive ? 'bg-white/15 text-white' : 'text-purple-100/85 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              Home
            </NavLink>
            {DESKTOP_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-xl px-4 py-3 text-sm font-medium transition-colors ${
                    isActive ? 'bg-white/15 text-white' : 'text-purple-100/85 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="mt-4 flex flex-col gap-2.5 border-t border-white/10 pt-4">
            {isVerifiedAdmin && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  navigate('/admin');
                }}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-purple-300/40 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/15"
              >
                <ShieldCheck className="h-4 w-4 text-purple-300" aria-hidden="true" />
                Admin Dashboard
              </button>
            )}
            {currentUser ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  navigate('/dashboard');
                }}
                className="w-full rounded-full bg-brand-gradient px-5 py-3 text-sm font-semibold text-white shadow-violet-glow"
              >
                Go to Dashboard
              </button>
            ) : (
              <>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="w-full rounded-full bg-brand-gradient px-5 py-3 text-center text-sm font-semibold text-white shadow-violet-glow"
                >
                  Sign Up Free
                </Link>
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="w-full rounded-full border border-white/20 bg-white/5 px-5 py-3 text-center text-sm font-medium text-white hover:bg-white/10"
                >
                  Login to Account
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
