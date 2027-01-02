import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  ChevronRight,
  Film,
  Headphones,
  Home,
  Info,
  LayoutDashboard,
  Link2,
  LogOut,
  Mail,
  Menu,
  Settings,
  ShieldCheck,
  Trophy,
  User,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  buildCourseLoginState,
  buildCourseLoginUrl,
  COURSE_ACCESS_AUTH_MESSAGE,
  isCourseReturnPath,
} from '../lib/authRedirect';
import { subscribeUserConversations } from '../lib/supportService';
import type { SupportConversation } from '../types';
import { Logo } from './Logo';
import { SupportChatModal } from './SupportChatModal';

const DESKTOP_LINKS = [
  { to: '/courses', label: 'Courses' },
  { to: '/about', label: 'About' },
  { to: '/leaderboard', label: 'Leaderboard' },
  { to: '/contact', label: 'Contact' },
];

const GUEST_DRAWER_ITEMS: ReadonlyArray<{
  to: string;
  label: string;
  icon: typeof Home;
  end?: boolean;
  highlight?: boolean;
  accent: keyof typeof ICON_ACCENTS;
}> = [
  { to: '/', label: 'HOME', icon: Home, end: true, accent: 'lavender' },
  { to: '/courses/editing-pro', label: 'EDITING', icon: Film, accent: 'blue' },
  { to: '/courses/content-creation', label: 'CONTENT CREATION', icon: Video, accent: 'violet' },
  { to: '/about', label: 'ABOUT US', icon: Info, accent: 'blue' },
  { to: '/income-sources', label: 'INCOME SOURCES', icon: Wallet, accent: 'lavender' },
  { to: '/contact', label: 'CONTACT US', icon: Mail, accent: 'violet' },
];

const AUTH_DRAWER_ITEMS = [
  { to: '/', label: 'Home', icon: Home, end: true, accent: 'lavender' as const },
  { to: '/dashboard?tab=courses', label: 'My Courses', icon: BookOpen, accent: 'blue' as const },
  { to: '/affiliate/dashboard', label: 'User Dashboard', icon: LayoutDashboard, accent: 'violet' as const },
  { to: '/affiliate/links', label: 'Refer Link', icon: Link2, accent: 'blue' as const },
  { to: '/affiliate/tracking', label: 'Tracking Dashboard', icon: BarChart3, accent: 'lavender' as const },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy, accent: 'lavender' as const },
  { to: '/profile#settings', label: 'Settings', icon: Settings, accent: 'violet' as const },
];

const ICON_ACCENTS = {
  lavender: {
    base: 'bg-[#A78BFA]/[0.08] text-[#C4B5FD] ring-[#A78BFA]/15 drop-shadow-[0_0_6px_rgba(167,139,250,0.32)]',
    hover: 'group-hover:bg-[#A78BFA]/[0.16] group-hover:text-[#DDD6FE] group-hover:ring-[#C4B5FD]/30 group-hover:drop-shadow-[0_0_10px_rgba(167,139,250,0.52)]',
    active: 'bg-[#A78BFA]/20 text-[#E9D5FF] ring-[#C4B5FD]/35 drop-shadow-[0_0_10px_rgba(167,139,250,0.55)]',
  },
  blue: {
    base: 'bg-[#60A5FA]/[0.08] text-[#93C5FD] ring-[#60A5FA]/15 drop-shadow-[0_0_6px_rgba(96,165,250,0.3)]',
    hover: 'group-hover:bg-[#60A5FA]/[0.16] group-hover:text-[#BFDBFE] group-hover:ring-[#93C5FD]/30 group-hover:drop-shadow-[0_0_10px_rgba(96,165,250,0.5)]',
    active: 'bg-[#60A5FA]/20 text-[#DBEAFE] ring-[#93C5FD]/35 drop-shadow-[0_0_10px_rgba(96,165,250,0.52)]',
  },
  violet: {
    base: 'bg-[#8B5CF6]/[0.09] text-[#C4B5FD] ring-[#8B5CF6]/15 drop-shadow-[0_0_6px_rgba(139,92,246,0.32)]',
    hover: 'group-hover:bg-[#8B5CF6]/[0.18] group-hover:text-[#EDE9FE] group-hover:ring-[#A78BFA]/30 group-hover:drop-shadow-[0_0_10px_rgba(139,92,246,0.52)]',
    active: 'bg-[#8B5CF6]/22 text-[#F3E8FF] ring-[#A78BFA]/35 drop-shadow-[0_0_10px_rgba(139,92,246,0.55)]',
  },
};

export const Navbar: React.FC = () => {
  const { currentUser, isVerifiedAdmin, loading, logout, notify } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [supportConversations, setSupportConversations] = useState<SupportConversation[]>([]);
  const [supportLoading, setSupportLoading] = useState(false);
  const prevSupportUnreadRef = useRef<Map<string, number> | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  const isAuthenticated = !loading && Boolean(currentUser?.uid);
  const unreadSupportCount = supportConversations.reduce(
    (sum, conv) => sum + (conv.userUnreadCount || 0),
    0
  );
  const displayName = currentUser?.displayName?.trim() || 'Skill Flix Learner';
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'SF';

  // Reset avatar fallback state whenever user photo changes
  useEffect(() => {
    setAvatarError(false);
  }, [currentUser?.avatarUrl, currentUser?.uid]);

  // Real-time Firestore listener for logged-in user's support conversations
  useEffect(() => {
    if (!isAuthenticated || !currentUser?.uid) {
      setSupportConversations([]);
      setSupportLoading(false);
      setSupportOpen(false);
      prevSupportUnreadRef.current = null;
      return;
    }
    setSupportLoading(true);
    prevSupportUnreadRef.current = null;
    const unsub = subscribeUserConversations(
      currentUser.uid,
      (list) => {
        const prevMap = prevSupportUnreadRef.current;
        if (prevMap) {
          for (const conv of list) {
            const prevCount = prevMap.get(conv.id) ?? 0;
            if (conv.userUnreadCount > prevCount && conv.lastMessageSender === 'admin') {
              notify(
                'Support replied to your message',
                conv.subject,
                'info'
              );
              break;
            }
          }
        }
        const nextMap = new Map<string, number>();
        list.forEach((c) => nextMap.set(c.id, c.userUnreadCount || 0));
        prevSupportUnreadRef.current = nextMap;
        setSupportConversations(list);
        setSupportLoading(false);
      },
      () => {
        setSupportLoading(false);
      }
    );
    return () => unsub();
  }, [isAuthenticated, currentUser?.uid, notify]);

  // Close drawer automatically on route changes
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.search, location.hash]);

  // Lock body scroll and support Escape key while drawer is open
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    navigate('/');
  };

  const isDrawerItemActive = (to: string, end?: boolean) => {
    const [path, rest] = to.split('?');
    const [queryPart, hashPart] = (rest || '').split('#');
    const [pathOnly, directHash] = path.split('#');
    if (end) return location.pathname === pathOnly;
    if (location.pathname !== pathOnly) return false;
    if (directHash) return location.hash === `#${directHash}`;
    if (hashPart) return location.hash === `#${hashPart}` && location.search === `?${queryPart}`;
    if (queryPart) return location.search === `?${queryPart}` && !location.hash;
    return !location.hash;
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-gradient-to-r from-[#020817]/95 via-[#06132F]/95 to-[#020817]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-2 sm:gap-4 px-3 sm:px-8">
          {/* Left group: Mobile Hamburger (far left) + Brand mark */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              aria-controls="skillflix-nav-drawer"
              className="inline-flex h-9 w-9 min-[375px]:h-10 min-[375px]:w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md transition-colors hover:bg-white/20 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 lg:hidden"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>

            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className="min-w-0 shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
            >
              <Logo variant="dark" size="md" showTagline hideIconOnMobile />
            </Link>
          </div>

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
            {currentUser && (
              <NavLink
                to="/affiliate/dashboard"
                className={({ isActive }) =>
                  `text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
                    isActive
                      ? 'text-white underline decoration-purple-400 decoration-2 underline-offset-8'
                      : 'text-purple-100/80 hover:text-white'
                  }`
                }
              >
                Affiliate
              </NavLink>
            )}
          </nav>

          {/* Right actions: Guest Login/Register CTAs OR Authenticated Admin/Profile */}
          <div className="flex items-center gap-1.5 min-[390px]:gap-2 sm:gap-2.5 shrink-0">
            {/* Guest Auth Buttons (visible on mobile and desktop, matching reference) */}
            {!isAuthenticated ? (
              <div className="flex items-center gap-1.5 min-[390px]:gap-2 sm:gap-2.5">
                <Link
                  to="/login"
                  className="inline-flex h-[34px] min-[375px]:h-[38px] items-center justify-center rounded-full border border-white/80 bg-transparent px-3.5 min-[390px]:px-5 text-[12px] min-[375px]:text-[13.5px] font-semibold text-white whitespace-nowrap shrink-0 transition-all duration-150 hover:border-white hover:bg-white/10 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-300"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="inline-flex h-[34px] min-[375px]:h-[38px] items-center justify-center rounded-full bg-gradient-to-r from-[#A832FF] via-[#9333EA] to-[#7C3AED] px-3.5 min-[390px]:px-5 text-[12px] min-[375px]:text-[13.5px] font-semibold text-white shadow-[0_4px_18px_-4px_rgba(168,50,255,0.65)] whitespace-nowrap shrink-0 transition-all duration-150 hover:brightness-110 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-300"
                >
                  Register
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

            {/* Conditional Admin button — visible only to the two authorized admin emails */}
            {isVerifiedAdmin && (
              <Link
                to="/admin"
                aria-label="Open Admin Dashboard"
                title="Admin Dashboard"
                className="inline-flex h-9 min-[375px]:h-10 items-center justify-center gap-1.5 rounded-full border border-purple-300/40 bg-brand-gradient px-2.5 min-[400px]:px-3.5 text-xs sm:text-sm font-semibold text-white shadow-violet-glow whitespace-nowrap shrink-0 transition-transform duration-150 hover:-translate-y-0.5 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-300"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden min-[400px]:inline">Admin</span>
              </Link>
            )}

            {/* Contact Support button — replaces removed Cart option */}
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setSupportOpen(true);
                }}
                aria-label={
                  unreadSupportCount > 0
                    ? `Contact Support (${unreadSupportCount} unread)`
                    : 'Contact Support'
                }
                title="Contact Support"
                className="relative inline-flex h-9 w-9 min-[375px]:h-10 min-[375px]:w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#2A0A6D] shadow-md transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-300"
              >
                <Headphones className="h-4 w-4 min-[375px]:h-[18px] min-[375px]:w-[18px]" aria-hidden="true" />
                {unreadSupportCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-[#160434] bg-gradient-to-r from-fuchsia-500 to-purple-600 px-1 text-[10px] font-bold leading-none text-white shadow-sm">
                    {unreadSupportCount > 9 ? '9+' : unreadSupportCount}
                  </span>
                )}
              </button>
            )}

            {/* Authenticated-only Profile button */}
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  navigate('/profile');
                }}
                aria-label="Open my profile"
                title="My Profile"
                className="inline-flex h-9 w-9 min-[375px]:h-10 min-[375px]:w-10 shrink-0 items-center justify-center rounded-full border border-purple-300/45 bg-purple-500/25 text-white backdrop-blur-md transition-colors hover:bg-purple-500/35 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-300"
              >
                <User className="h-4 w-4 min-[375px]:h-[18px] min-[375px]:w-[18px]" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Slide-over Navigation Drawer (Dynamic Guest vs Authenticated Mode) */}
      <div
        className={`fixed inset-0 z-50 lg:hidden transition-opacity duration-300 ${
          mobileOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
        aria-hidden={!mobileOpen}
      >
        {/* Dimmed backdrop */}
        <div
          onClick={() => setMobileOpen(false)}
          className="absolute inset-0 bg-[#05060A]/75 backdrop-blur-sm"
        />

        {/* Animated drawer panel — Deep charcoal & dark plum gradient with soft ambient depth */}
        <aside
          id="skillflix-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation drawer"
          className={`relative flex h-full w-[86vw] max-w-[324px] flex-col overflow-hidden border-r border-white/[0.08] bg-gradient-to-b from-[#171222] via-[#101118] to-[#0B0C11] text-slate-100 shadow-[16px_0_48px_rgba(3,4,8,0.78)] transition-transform duration-300 ease-out ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Very soft ambient lighting washes */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-20 -top-20 h-60 w-60 rounded-full bg-[#6D28D9]/[0.12] blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -right-20 h-64 w-64 rounded-full bg-[#3B82F6]/[0.07] blur-3xl"
          />

          {/* Drawer Header */}
          <div className="relative z-10 flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
            <Link to="/" onClick={() => setMobileOpen(false)} className="focus-visible:outline-none">
              <Logo variant="dark" size="sm" showTagline />
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation drawer"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.04] text-slate-300 transition-all duration-200 hover:border-white/20 hover:bg-white/[0.09] hover:text-white active:scale-95"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Drawer Content (switches instantaneously with Firebase onAuthStateChanged) */}
          <div className="relative z-10 flex-1 overflow-y-auto px-4 py-5">
            {currentUser ? (
              <>
                {/* Authenticated User Profile Card (Real Firebase Data) */}
                <Link
                  to="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="group mb-5 flex items-center gap-3.5 rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.06] to-white/[0.02] p-3.5 backdrop-blur-md transition-all duration-200 hover:border-indigo-300/25 hover:from-white/[0.09] hover:to-white/[0.03]"
                >
                  {currentUser.avatarUrl && !avatarError ? (
                    <img
                      src={currentUser.avatarUrl}
                      alt={displayName}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarError(true)}
                      className="h-11 w-11 shrink-0 rounded-full border border-indigo-200/35 object-cover shadow-[0_0_16px_rgba(139,92,246,0.22)]"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-indigo-200/30 bg-gradient-to-br from-[#4C1D95] via-[#312E81] to-[#1E3A5F] font-display text-sm font-semibold text-white shadow-[0_0_16px_rgba(124,58,237,0.28)]">
                      {initials}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-[14px] font-semibold text-slate-50">
                      {displayName}
                    </p>
                    <p className="truncate text-[11.5px] text-slate-400">
                      {currentUser.email || 'Authenticated Member'}
                    </p>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-slate-200"
                    aria-hidden="true"
                  />
                </Link>

                {/* Authenticated Navigation Links */}
                <nav className="flex flex-col gap-1.5" aria-label="Member navigation">
                  {AUTH_DRAWER_ITEMS.map((item) => {
                    const active = isDrawerItemActive(item.to, item.end);
                    const tone = ICON_ACCENTS[item.accent];
                    return (
                      <Link
                        key={item.label}
                        to={item.to}
                        onClick={() => setMobileOpen(false)}
                        className={`group relative flex items-center justify-between rounded-xl border px-3 py-2.5 text-[13.5px] font-medium transition-all duration-200 ${
                          active
                            ? 'border-indigo-300/25 bg-gradient-to-r from-[#7C3AED]/[0.2] via-[#4F46E5]/[0.1] to-transparent text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                            : 'border-transparent text-slate-300 hover:border-white/[0.06] hover:bg-white/[0.045] hover:text-slate-50'
                        }`}
                      >
                        {active && (
                          <span
                            aria-hidden="true"
                            className="absolute bottom-2.5 left-0 top-2.5 w-[3px] rounded-r-full bg-gradient-to-b from-[#A78BFA] to-[#60A5FA] shadow-[0_0_8px_rgba(139,92,246,0.75)]"
                          />
                        )}
                        <span className="flex items-center gap-3">
                          <span
                            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1 transition-all duration-200 ${
                              active ? tone.active : `${tone.base} ${tone.hover}`
                            }`}
                          >
                            <item.icon className="h-[15px] w-[15px]" strokeWidth={1.9} aria-hidden="true" />
                          </span>
                          {item.label}
                        </span>
                        <ChevronRight
                          className={`h-3.5 w-3.5 transition-all duration-200 ${
                            active
                              ? 'text-indigo-200/80'
                              : 'text-slate-600 group-hover:translate-x-0.5 group-hover:text-slate-300'
                          }`}
                          aria-hidden="true"
                        />
                      </Link>
                    );
                  })}

                  {isVerifiedAdmin && (
                    <Link
                      to="/admin"
                      onClick={() => setMobileOpen(false)}
                      className="group mt-2.5 flex items-center justify-between rounded-xl border border-indigo-300/25 bg-gradient-to-r from-[#5B21B6]/20 via-[#3730A3]/12 to-transparent px-3 py-2.5 text-[13.5px] font-medium text-indigo-100 transition-all duration-200 hover:border-indigo-300/40 hover:from-[#5B21B6]/30 hover:text-white"
                    >
                      <span className="flex items-center gap-3">
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#818CF8]/15 text-[#C7D2FE] ring-1 ring-[#818CF8]/25 drop-shadow-[0_0_8px_rgba(129,140,248,0.4)]">
                          <ShieldCheck className="h-[15px] w-[15px]" strokeWidth={1.9} aria-hidden="true" />
                        </span>
                        Admin Dashboard
                      </span>
                      <ChevronRight
                        className="h-3.5 w-3.5 text-indigo-300/60 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-white"
                        aria-hidden="true"
                      />
                    </Link>
                  )}
                </nav>
              </>
            ) : (
              <>
                {/* Guest Mode Prompt Card */}
                <div className="mb-5 rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.05] to-white/[0.015] p-4 backdrop-blur-md">
                  <p className="font-display text-sm font-semibold text-slate-50">Welcome to Skill Flix</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    Sign in to access your enrolled courses and dashboards.
                  </p>
                </div>

                {/* Guest Navigation Links */}
                <nav className="flex flex-col gap-1.5" aria-label="Guest navigation">
                  {GUEST_DRAWER_ITEMS.map((item) => {
                    const active = isDrawerItemActive(item.to, item.end);
                    const tone = ICON_ACCENTS[item.accent];
                    return (
                      <Link
                        key={item.label}
                        to={item.to}
                        onClick={(e) => {
                          setMobileOpen(false);
                          if (!isAuthenticated && isCourseReturnPath(item.to)) {
                            e.preventDefault();
                            notify('Sign in required', COURSE_ACCESS_AUTH_MESSAGE, 'info');
                            navigate(buildCourseLoginUrl(item.to), {
                              state: buildCourseLoginState(item.to),
                            });
                          }
                        }}
                        className={`group relative flex items-center justify-between rounded-xl border px-3 py-2.5 text-[13.5px] font-medium transition-all duration-200 ${
                          item.highlight
                            ? 'border-indigo-300/30 bg-gradient-to-r from-[#5B21B6]/70 via-[#4338CA]/55 to-[#1D4ED8]/45 font-semibold text-white shadow-[0_6px_20px_rgba(79,70,229,0.28)] hover:brightness-110'
                            : active
                              ? 'border-indigo-300/25 bg-gradient-to-r from-[#7C3AED]/[0.2] via-[#4F46E5]/[0.1] to-transparent text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                              : 'border-transparent text-slate-300 hover:border-white/[0.06] hover:bg-white/[0.045] hover:text-slate-50'
                        }`}
                      >
                        {active && !item.highlight && (
                          <span
                            aria-hidden="true"
                            className="absolute bottom-2.5 left-0 top-2.5 w-[3px] rounded-r-full bg-gradient-to-b from-[#A78BFA] to-[#60A5FA] shadow-[0_0_8px_rgba(139,92,246,0.75)]"
                          />
                        )}
                        <span className="flex items-center gap-3">
                          <span
                            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1 transition-all duration-200 ${
                              item.highlight
                                ? 'bg-white/15 text-white ring-white/25 drop-shadow-[0_0_8px_rgba(224,231,255,0.4)]'
                                : active
                                  ? tone.active
                                  : `${tone.base} ${tone.hover}`
                            }`}
                          >
                            <item.icon className="h-[15px] w-[15px]" strokeWidth={1.9} aria-hidden="true" />
                          </span>
                          {item.label}
                        </span>
                        <ChevronRight
                          className={`h-3.5 w-3.5 transition-all duration-200 ${
                            item.highlight
                              ? 'text-indigo-100/80 group-hover:translate-x-0.5'
                              : active
                                ? 'text-indigo-200/80'
                                : 'text-slate-600 group-hover:translate-x-0.5 group-hover:text-slate-300'
                          }`}
                          aria-hidden="true"
                        />
                      </Link>
                    );
                  })}
                </nav>
              </>
            )}
          </div>

          {/* Drawer Footer */}
          {currentUser && (
            <div className="relative z-10 border-t border-white/[0.07] p-4">
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="group flex w-full items-center justify-center gap-2 rounded-xl border border-rose-300/[0.16] bg-rose-500/[0.07] px-4 py-2.5 text-[13.5px] font-medium text-rose-200/90 transition-all duration-200 hover:border-rose-300/30 hover:bg-rose-500/[0.14] hover:text-rose-100 active:scale-[0.98]"
              >
                <LogOut className="h-4 w-4 drop-shadow-[0_0_6px_rgba(251,113,133,0.3)]" aria-hidden="true" />
                Logout
              </button>
            </div>
          )}
        </aside>
      </div>

      {/* Real-time Two-Way Support Chat Modal */}
      {isAuthenticated && (
        <SupportChatModal
          open={supportOpen}
          onClose={() => setSupportOpen(false)}
          conversations={supportConversations}
          loadingConversations={supportLoading}
        />
      )}
    </>
  );
};
