import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Logo } from './Logo';

const NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/courses', label: 'Courses' },
  { to: '/about', label: 'About' },
  { to: '/income-sources', label: 'Income' },
  { to: '/contact', label: 'Contact' },
];

export const Navbar: React.FC = () => {
  const { currentUser } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const primaryActionLabel = currentUser
    ? currentUser.role === 'admin'
      ? 'Admin Panel'
      : 'Dashboard'
    : 'Sign In';

  const primaryActionTarget = currentUser
    ? currentUser.role === 'admin'
      ? '/admin'
      : '/dashboard'
    : '/login';

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#070912]/88 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-5 sm:px-8">
        {/* Zone 1: Brand mark */}
        <Link to="/" className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2E54] rounded-lg">
          <Logo variant="dark" size="md" />
        </Link>

        {/* Zone 2: 5 clean single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
                  isActive
                    ? 'text-white underline decoration-[#FF2E54] decoration-2 underline-offset-8'
                    : 'text-slate-300 hover:text-white'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Zone 3: 1 primary action + mobile menu trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => navigate(primaryActionTarget)}
            className="hidden sm:inline-flex items-center justify-center rounded-lg bg-brand-gradient px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-opacity duration-150 hover:opacity-92 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B35]"
          >
            {primaryActionLabel}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-slate-200 hover:bg-white/5 md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-white/[0.08] bg-[#0D111E] px-5 pb-6 pt-4 md:hidden animate-fade-slide">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive ? 'bg-white/[0.06] text-white' : 'text-slate-300 hover:bg-white/[0.04] hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="mt-4 flex flex-col gap-2 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                navigate(primaryActionTarget);
              }}
              className="w-full rounded-lg bg-brand-gradient px-4 py-2.5 text-sm font-semibold text-white"
            >
              {primaryActionLabel}
            </button>
            {!currentUser && (
              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="w-full rounded-lg border border-white/15 px-4 py-2.5 text-center text-sm font-medium text-slate-200 hover:bg-white/5"
              >
                Create Account
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
