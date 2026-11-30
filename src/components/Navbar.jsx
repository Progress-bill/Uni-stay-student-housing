import React, { useState, useRef, useEffect, memo } from 'react';
import { 
  PlusCircle, 
  Search, 
  ShieldCheck, 
  UserPlus, 
  LogIn, 
  LogOut, 
  Crown,
  Briefcase,
  X,
  Sun,
  Moon
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

function Navbar({ 
  onOpenAddModal, 
  onOpenAuthModal, 
  onOpenBecomeAgent, 
  onOpenAdminPanel,
  onOpenAgentDashboard,
  pendingApplicationsCount = 0,
  searchQuery, 
  setSearchQuery
}) {
  const { user, logout, isAdmin, isAgent, isAuthenticated } = useAuth();
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const mobileSearchInputRef = useRef(null);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark');
    }
    return false;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemChange = (e) => {
      try {
        const saved = localStorage.getItem('offcampus-theme');
        if (!saved) {
          document.documentElement.classList.toggle('dark', e.matches);
          const meta = document.getElementById('theme-color-meta');
          if (meta) meta.setAttribute('content', e.matches ? '#0B1120' : '#2563eb');
          setIsDarkMode(e.matches);
        }
      } catch {
        // ignore storage access errors
      }
    };
    mq.addEventListener('change', handleSystemChange);
    return () => mq.removeEventListener('change', handleSystemChange);
  }, []);

  const handleToggleTheme = () => {
    const nextDark = !isDarkMode;
    setIsDarkMode(nextDark);
    document.documentElement.classList.toggle('dark', nextDark);
    const meta = document.getElementById('theme-color-meta');
    if (meta) meta.setAttribute('content', nextDark ? '#0B1120' : '#2563eb');
    try {
      localStorage.setItem('offcampus-theme', nextDark ? 'dark' : 'light');
    } catch {
      // ignore storage access errors
    }
  };

  useEffect(() => {
    if (isMobileSearchOpen && mobileSearchInputRef.current) {
      mobileSearchInputRef.current.focus();
    }
  }, [isMobileSearchOpen]);

  const handleAddRoomClick = () => {
    if (!isAuthenticated) {
      onOpenAuthModal();
    } else {
      onOpenAddModal();
    }
  };

  return (
    <header
      className={`sticky top-0 z-30 w-full pt-[env(safe-area-inset-top)] border-b shadow-[0_1px_12px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.45)] transition-colors duration-150 offcampus-sticky-header ${
        isAgent
          ? 'offcampus-sticky-header--agent border-sky-200/80 dark:border-sky-400/20'
          : 'border-slate-200/85 dark:border-white/[0.08]'
      }`}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2.5 md:py-0 md:px-6 lg:px-8 w-full">
        {/* Single-Row Flex Header (Slim on mobile < 768px, 3-zone desktop bar md+) */}
        <div className="md:h-20 flex items-center justify-between gap-2 md:gap-4 w-full">
          
          {/* LEFT SIDE — Optimized High-Visibility Circular Logo + Full "Off-Campus" Title */}
          <div className="group flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="w-10 h-10 sm:w-12 sm:h-12 md:w-14 md:h-14 rounded-full shrink-0 overflow-hidden shadow-md shadow-blue-900/15 dark:shadow-black/40 ring-1 ring-slate-200/80 dark:ring-white/15 transition-transform duration-200 group-hover:scale-105 bg-white dark:bg-[#141D2F]">
              <img
                src="/off-campus-logo.png"
                alt="Off-Campus Logo"
                width={56}
                height={56}
                decoding="async"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[16px] min-[380px]:text-[17px] sm:text-2xl font-bold sm:font-black tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap leading-none">
                  Off-Campus
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 text-[10px] uppercase font-bold tracking-wider rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/90 dark:bg-[#10B981]/15 dark:text-[#10B981] dark:border-[#10B981]/30 shrink-0 whitespace-nowrap">
                  <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-[#10B981] shrink-0" />
                  <span>Verified Portal</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium hidden sm:block whitespace-nowrap mt-0.5">
                Student Housing & Video Tours
              </p>
            </div>
          </div>

          {/* CENTER ZONE — Desktop Pill Search Bar (md+) */}
          <div className="hidden md:flex flex-1 max-w-lg mx-4 relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 dark:text-slate-400">
              <Search className="h-4 w-4" />
            </div>
            <input
              type="text"
              placeholder="Search by college, metro, room type..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-full text-sm pl-11 pr-10 py-2.5 bg-slate-100/80 hover:bg-slate-100 focus:bg-white border border-slate-200/90 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:bg-[#141D2F] dark:hover:bg-[#19243A] dark:focus:bg-[#19243A] dark:border-white/[0.08] dark:focus:border-[#10B981] dark:focus:ring-[#10B981]/25 shadow-inner transition-all outline-none text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                title="Clear search"
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* RIGHT SIDE — Uniform Compact Icon Squares on Mobile, Expanded Controls on Desktop */}
          <div className="flex items-center gap-1.5 sm:gap-2 md:gap-2.5 shrink-0">
            
            {/* 1. Search Button (Mobile < md — Neutral Rounded Square) */}
            <button
              type="button"
              onClick={() => setIsMobileSearchOpen((prev) => !prev)}
              aria-label={isMobileSearchOpen ? 'Close search' : 'Search rooms'}
              aria-expanded={isMobileSearchOpen}
              title="Search rooms"
              className={`md:hidden relative w-[34px] h-[34px] min-[380px]:w-[38px] min-[380px]:h-[38px] rounded-[10px] border flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0 ${
                isMobileSearchOpen || searchQuery
                  ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-[#10B981]/20 dark:text-[#10B981] dark:border-[#10B981]/35'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200 dark:bg-[#141D2F] dark:hover:bg-[#1b273e] dark:text-slate-200 dark:border-white/[0.08]'
              }`}
            >
              {isMobileSearchOpen ? (
                <X className="w-[17px] h-[17px] shrink-0" />
              ) : (
                <Search className="w-[17px] h-[17px] shrink-0" />
              )}
              {!isMobileSearchOpen && searchQuery && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-blue-600 dark:bg-[#10B981]" />
              )}
            </button>

            {/* Authenticated Agent Dashboard Button (Compact square on mobile, glowing pill on desktop) */}
            {isAuthenticated && isAgent && (
              <button
                type="button"
                onClick={onOpenAgentDashboard}
                title={`Agent Dashboard (${user?.name || 'Agent'}) — Change Number & Password`}
                aria-label="Agent Dashboard"
                className="relative w-[34px] h-[34px] min-[380px]:w-[38px] min-[380px]:h-[38px] md:w-auto md:h-auto md:px-3 md:py-2 rounded-[10px] md:rounded-xl border border-sky-300/90 bg-sky-50 hover:bg-sky-100 text-sky-900 dark:border-[#10B981]/35 dark:bg-[#10B981]/15 dark:hover:bg-[#10B981]/25 dark:text-emerald-300 flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Briefcase className="w-[17px] h-[17px] md:w-4 md:h-4 text-sky-600 dark:text-[#10B981] shrink-0" />
                <span className="sr-only md:not-sr-only md:inline text-xs lg:text-sm font-semibold max-w-[116px] truncate">
                  Agent Dashboard
                </span>
              </button>
            )}

            {/* 2. Stylish Compact Dark / Light Mode Toggle (Beside Become Agent & Sign In) */}
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={isDarkMode}
              title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="group relative w-[34px] h-[34px] min-[380px]:w-[38px] min-[380px]:h-[38px] md:w-9 md:h-9 rounded-[10px] md:rounded-xl border border-slate-200/90 bg-gradient-to-b from-white to-slate-50 hover:from-indigo-50 hover:to-blue-50 hover:border-indigo-200/90 text-slate-700 hover:text-indigo-700 dark:border-white/[0.1] dark:from-[#182338] dark:to-[#141D2F] dark:hover:from-[#1f2d47] dark:hover:to-[#182338] dark:hover:border-[#10B981]/40 dark:text-amber-300 shadow-2xs flex items-center justify-center transition-all duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 dark:focus-visible:ring-[#10B981]/50 cursor-pointer shrink-0 overflow-hidden"
            >
              <span className="sr-only">{isDarkMode ? 'Light mode' : 'Dark mode'}</span>
              {isDarkMode ? (
                <Sun className="w-[17px] h-[17px] text-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.45)] transition-transform duration-300 group-hover:rotate-45 shrink-0" />
              ) : (
                <Moon className="w-[17px] h-[17px] text-indigo-600 transition-transform duration-300 group-hover:-rotate-12 shrink-0" />
              )}
            </button>

            {/* 3. Be Agent / Partner Button (or Admin Dashboard when Admin) — Soft-Tinted Rounded Square */}
            {isAdmin ? (
              <button
                type="button"
                onClick={onOpenAdminPanel}
                title="Admin Dashboard"
                aria-label="Admin Dashboard"
                className="relative w-[34px] h-[34px] min-[380px]:w-[38px] min-[380px]:h-[38px] md:w-auto md:h-auto md:px-3.5 md:py-2 rounded-[10px] md:rounded-xl border border-amber-300/90 bg-amber-50 hover:bg-amber-100 text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:text-amber-300 flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Crown className="w-[17px] h-[17px] md:w-4 md:h-4 fill-amber-500 text-amber-700 dark:fill-amber-400 dark:text-amber-300 shrink-0" />
                <span className="sr-only md:not-sr-only md:inline text-xs lg:text-sm font-semibold">
                  Admin Dashboard
                </span>
                {pendingApplicationsCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 h-4 w-4 md:h-5 md:w-5 rounded-full bg-red-600 text-white text-[9px] md:text-[10px] font-black flex items-center justify-center border-2 border-white dark:border-[#0B1120] animate-bounce">
                    {pendingApplicationsCount}
                  </span>
                )}
              </button>
            ) : !isAuthenticated ? (
              <button
                type="button"
                onClick={onOpenBecomeAgent}
                title="Become an Agent"
                aria-label="Become an Agent"
                className="w-[34px] h-[34px] min-[380px]:w-[38px] min-[380px]:h-[38px] md:w-auto md:h-auto md:px-3.5 md:py-2 rounded-[10px] md:rounded-xl border border-indigo-200/90 bg-indigo-50/90 hover:bg-indigo-100 text-indigo-700 dark:border-[#10B981]/30 dark:bg-[#10B981]/15 dark:hover:bg-[#10B981]/25 dark:text-emerald-300 flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <UserPlus className="w-[17px] h-[17px] md:w-4 md:h-4 text-indigo-600 dark:text-[#10B981] shrink-0" />
                <span className="sr-only md:not-sr-only md:inline text-xs lg:text-sm font-semibold">
                  Become an Agent
                </span>
              </button>
            ) : null}

            {/* 4. Sign In / Account Button (Highlighted Primary Rounded Square on Mobile for Guest) */}
            {isAuthenticated ? (
              <button
                type="button"
                onClick={logout}
                title={`Sign Out (${user?.name || 'User'})`}
                aria-label="Sign Out"
                className="w-[34px] h-[34px] min-[380px]:w-[38px] min-[380px]:h-[38px] md:w-auto md:h-auto md:px-3 md:py-2 rounded-[10px] md:rounded-xl border border-slate-200 bg-slate-50 hover:bg-red-50 text-slate-700 hover:text-red-600 hover:border-red-200 dark:border-white/[0.08] dark:bg-[#141D2F] dark:text-slate-200 dark:hover:bg-rose-500/15 dark:hover:text-rose-300 dark:hover:border-rose-400/30 flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <LogOut className="w-[17px] h-[17px] md:w-4 md:h-4 shrink-0" />
                <span className="sr-only md:not-sr-only md:inline text-xs lg:text-sm font-medium">
                  Sign Out
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuthModal}
                title="Sign In"
                aria-label="Sign In"
                className="w-[34px] h-[34px] min-[380px]:w-[38px] min-[380px]:h-[38px] md:w-auto md:h-auto md:px-3.5 md:py-2 rounded-[10px] md:rounded-xl border border-blue-600 md:border-slate-200/90 bg-blue-600 hover:bg-blue-700 md:bg-white/80 md:hover:bg-white text-white md:text-slate-700 dark:border-[#10B981] dark:md:border-white/[0.08] dark:bg-[#10B981] dark:hover:bg-emerald-400 dark:md:bg-[#141D2F] dark:md:hover:bg-[#1b273e] dark:text-[#052E16] dark:md:text-slate-200 shadow-sm shadow-blue-600/25 dark:shadow-emerald-950/40 md:shadow-2xs flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <LogIn className="w-[17px] h-[17px] md:w-4 md:h-4 md:text-slate-500 dark:text-[#052E16] dark:md:text-slate-300 shrink-0" />
                <span className="sr-only md:not-sr-only md:inline text-xs lg:text-sm font-medium">
                  Sign In
                </span>
              </button>
            )}

            {/* Add Room Tour Primary CTA (Visible on mobile ONLY when authenticated; always on md+) */}
            <button
              type="button"
              onClick={handleAddRoomClick}
              title="Add Room Tour"
              aria-label="Add Room Tour"
              className={`${
                isAuthenticated ? 'flex' : 'hidden md:flex'
              } w-[34px] h-[34px] min-[380px]:w-[38px] min-[380px]:h-[38px] md:w-auto md:h-auto md:px-4 md:py-2.5 rounded-[10px] md:rounded-xl font-bold text-sm bg-blue-600 hover:bg-blue-700 text-white dark:bg-[#10B981] dark:hover:bg-emerald-400 dark:text-[#052E16] shadow-md shadow-blue-600/25 dark:shadow-emerald-950/50 active:scale-95 transition-all items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap`}
            >
              <PlusCircle className="w-[17px] h-[17px] md:w-4 md:h-4 shrink-0" />
              <span className="sr-only md:not-sr-only md:inline">Add Room Tour</span>
            </button>

          </div>

        </div>

        {/* Collapsible Mobile Search Drawer (< md) */}
        {isMobileSearchOpen && (
          <div className="md:hidden pt-3 pb-1">
            <div className="relative w-full">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
                <Search className="h-4 w-4" />
              </div>
              <input
                ref={mobileSearchInputRef}
                type="text"
                placeholder="Search by college, metro, room type..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-full text-sm pl-11 pr-10 py-2 bg-slate-100/90 focus:bg-white border border-slate-200/90 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:bg-[#141D2F] dark:focus:bg-[#19243A] dark:border-white/[0.08] dark:focus:border-[#10B981] dark:focus:ring-[#10B981]/25 shadow-inner transition-all outline-none text-slate-800 dark:text-slate-100 placeholder-slate-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        )}

      </div>
    </header>
  );
}

export default memo(Navbar);
