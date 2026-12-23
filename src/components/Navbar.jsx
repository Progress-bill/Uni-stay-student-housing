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
  Moon,
  Compass,
  Info,
  Headphones
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

function Navbar({
  onOpenAddModal,
  onOpenAuthModal,
  onOpenBecomeAgent,
  onOpenAdminPanel,
  onOpenAgentDashboard,
  onOpenContactSupport,
  pendingApplicationsCount = 0,
  searchQuery,
  setSearchQuery,
  isHomePage = false,
  isAboutPage = false,
  isRoomsPage = false,
  onNavigateHome,
  onNavigateAbout,
  onNavigateRooms
}) {
  const isCleanBrandHeader = isHomePage || isAboutPage;
  const { user, logout, isAdmin, isAgent, isAuthenticated } = useAuth();
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const mobileSearchInputRef = useRef(null);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark');
    }
    return false;
  });

  const handleToggleTheme = () => {
    const nextDark = !isDarkMode;
    setIsDarkMode(nextDark);
    document.documentElement.classList.toggle('dark', nextDark);
    const meta = document.getElementById('theme-color-meta');
    if (meta) meta.setAttribute('content', nextDark ? '#0B1120' : '#FFFFFF');
    try {
      localStorage.setItem('offcampus-theme', nextDark ? 'dark' : 'light');
    } catch {
      // ignore storage access errors
    }
  };

  useEffect(() => {
    if (isCleanBrandHeader) {
      setIsMobileSearchOpen(false);
    }
  }, [isCleanBrandHeader]);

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
    <header className="sticky top-0 z-50 w-full pt-[env(safe-area-inset-top)] bg-[#FFFFFF] dark:bg-[#0B1120] border-b border-[#EBEBEB] dark:border-[#1E293B] transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-2.5 sm:px-4 md:px-6 lg:px-8 w-full">
        {/* Single-Row Solid Sticky Navbar (Tuned for 360px-390px Portrait Phone Fit) */}
        <div className="h-14 sm:h-16 md:h-[74px] flex items-center justify-between gap-1.5 sm:gap-2 md:gap-4 w-full">
          {/* LEFT SIDE — Off-Campus Logo + VERIFIED PORTAL Badge */}
          <button
            type="button"
            onClick={() => onNavigateHome && onNavigateHome()}
            aria-label="Off-Campus Home"
            className="group flex items-center gap-2 sm:gap-3 shrink-0 text-left cursor-pointer min-w-0"
          >
            <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-full shrink-0 overflow-hidden border border-[#EBEBEB] dark:border-[#1E293B] bg-[#FFFFFF] dark:bg-[#141D2F] transition-transform duration-200 group-hover:scale-105">
              <img
                src="/off-campus-logo.png"
                alt="Off-Campus Logo"
                width={44}
                height={44}
                decoding="async"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[15px] sm:text-[21px] font-bold tracking-[-0.02em] text-[#1F2937] dark:text-[#F8FAFC] whitespace-nowrap leading-none">
                  Off-Campus
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 text-[12px] leading-tight uppercase font-bold tracking-[0.04em] rounded-full bg-[#ECFDF5] dark:bg-[#064E3B] text-[#00B67A] dark:text-[#34D399] border border-[#00B67A]/30 dark:border-[#00B67A]/40 shrink-0 whitespace-nowrap">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#00B67A] dark:text-[#34D399] shrink-0" />
                  <span>Verified Portal</span>
                </span>
              </div>
              <p className="text-[11px] text-[#6B7280] dark:text-[#94A3B8] font-medium hidden md:block whitespace-nowrap mt-0.5">
                Student Housing &amp; Video Tours
              </p>
            </div>
          </button>

          {/* CENTER ZONE — Solid Pill Search Bar (Shown on /rooms; HomePage has Hero Search) */}
          {!isCleanBrandHeader && (
            <div className="hidden md:flex flex-1 max-w-md mx-3 relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#6B7280] dark:text-[#94A3B8]">
                <Search className="h-4 w-4" />
              </div>
              <input
                type="text"
                placeholder="Search by college, metro, room type..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-full text-sm pl-10 pr-9 py-2 bg-[#F9FAFB] dark:bg-[#141D2F] focus:bg-[#FFFFFF] dark:focus:bg-[#182235] border border-[#EBEBEB] dark:border-[#1E293B] focus:border-[#1F2937] dark:focus:border-[#00B67A] outline-none text-[#1F2937] dark:text-[#F8FAFC] placeholder-[#6B7280] dark:placeholder-[#94A3B8] transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  title="Clear search"
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#6B7280] dark:text-[#94A3B8] hover:text-[#1F2937] dark:hover:text-[#F8FAFC] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          )}

          {/* RIGHT SIDE — Route-Aware Controls */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* About Us — Shown on HomePage and Rooms Explorer */}
            {!isAboutPage && (
              <a
                href="/about"
                onClick={(e) => {
                  if (onNavigateAbout) {
                    e.preventDefault();
                    onNavigateAbout();
                  }
                }}
                title="About Off-Campus"
                aria-label="About Us"
                className="inline-flex items-center justify-center gap-1 sm:gap-1.5 h-9 px-2 sm:px-3.5 rounded-full border border-[#EBEBEB] dark:border-[#1E293B] bg-[#FFFFFF] dark:bg-[#141D2F] hover:bg-[#F9FAFB] dark:hover:bg-[#1E293B] text-[#1F2937] dark:text-[#F8FAFC] text-[11px] sm:text-xs lg:text-sm font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Info className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#00B67A] dark:text-[#34D399] shrink-0" />
                {isHomePage ? (
                  <>
                    <span className="sm:hidden">About</span>
                    <span className="hidden sm:inline">About Us</span>
                  </>
                ) : (
                  <span className="hidden lg:inline">About Us</span>
                )}
              </a>
            )}

            {/* Explore Rooms — Shown ONLY on non-homepage, non-rooms pages (e.g. /about) */}
            {!isHomePage && !isRoomsPage && (
              <a
                href="/rooms"
                onClick={(e) => {
                  if (onNavigateRooms) {
                    e.preventDefault();
                    onNavigateRooms({});
                  }
                }}
                title="Explore Rooms"
                aria-label="Explore Rooms"
                className="inline-flex items-center justify-center gap-1 sm:gap-1.5 h-9 px-2.5 sm:px-3.5 md:px-4 rounded-full border border-[#EBEBEB] dark:border-[#1E293B] bg-[#FFFFFF] dark:bg-[#141D2F] hover:bg-[#F9FAFB] dark:hover:bg-[#1E293B] text-[#1F2937] dark:text-[#F8FAFC] text-[11px] sm:text-xs lg:text-sm font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#00B67A] dark:text-[#34D399] shrink-0" />
                <span className="sm:hidden">Rooms</span>
                <span className="hidden sm:inline">Explore Rooms</span>
              </a>
            )}

            {/* Mobile Search Toggle (/rooms only) */}
            {!isCleanBrandHeader && (
              <button
                type="button"
                onClick={() => setIsMobileSearchOpen((prev) => !prev)}
                aria-label={isMobileSearchOpen ? 'Close search' : 'Search rooms'}
                aria-expanded={isMobileSearchOpen}
                title="Search rooms"
                className="md:hidden relative w-9 h-9 rounded-full border border-[#EBEBEB] dark:border-[#1E293B] bg-[#FFFFFF] dark:bg-[#141D2F] hover:bg-[#F9FAFB] dark:hover:bg-[#1E293B] text-[#1F2937] dark:text-[#F8FAFC] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                {isMobileSearchOpen ? (
                  <X className="w-4 h-4 shrink-0" />
                ) : (
                  <Search className="w-4 h-4 shrink-0" />
                )}
                {!isMobileSearchOpen && searchQuery && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#ED3A56]" />
                )}
              </button>
            )}

            {/* Authenticated Agent Dashboard (/rooms only) */}
            {!isCleanBrandHeader && isAuthenticated && isAgent && (
              <button
                type="button"
                onClick={onOpenAgentDashboard}
                title={`Agent Dashboard (${user?.name || 'Agent'})`}
                aria-label="Agent Dashboard"
                className="inline-flex items-center justify-center gap-1.5 h-9 w-9 md:w-auto md:px-3.5 rounded-full border border-[#EBEBEB] dark:border-[#1E293B] bg-[#F9FAFB] dark:bg-[#141D2F] hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B] text-[#1F2937] dark:text-[#F8FAFC] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Briefcase className="w-4 h-4 text-[#00B67A] dark:text-[#34D399] shrink-0" />
                <span className="sr-only md:not-sr-only md:inline text-xs lg:text-sm font-semibold max-w-[116px] truncate">
                  Agent Dashboard
                </span>
              </button>
            )}

            {/* Contact Support — Directly beside the Dark/Light Theme Toggle on Homepage & About */}
            {isCleanBrandHeader && onOpenContactSupport && (
              <button
                type="button"
                onClick={() => onOpenContactSupport('dispute')}
                title="Contact Support & Dispute Desk"
                aria-label="Contact Support"
                className="inline-flex items-center justify-center gap-1 sm:gap-1.5 h-9 px-2 sm:px-3.5 rounded-full border border-[#00B67A]/35 dark:border-[#34D399]/35 bg-[#ECFDF5] dark:bg-[#064E3B]/70 hover:bg-[#D1FAE5] dark:hover:bg-[#065F46] text-[#047857] dark:text-[#34D399] text-[11px] sm:text-xs lg:text-sm font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Headphones className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="sm:hidden">Support</span>
                <span className="hidden sm:inline">Contact Support</span>
              </button>
            )}

            {/* Theme Toggle — Always visible on every route */}
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={isDarkMode}
              title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="w-9 h-9 rounded-full border border-[#EBEBEB] dark:border-[#1E293B] bg-[#FFFFFF] dark:bg-[#141D2F] hover:bg-[#F9FAFB] dark:hover:bg-[#1E293B] text-[#1F2937] dark:text-[#FBBF24] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <span className="sr-only">{isDarkMode ? 'Light mode' : 'Dark mode'}</span>
              {isDarkMode ? (
                <Sun className="w-4 h-4 text-[#FBBF24] shrink-0" />
              ) : (
                <Moon className="w-4 h-4 text-[#1F2937] shrink-0" />
              )}
            </button>

            {/* Admin Dashboard OR Become an Agent (/rooms only) */}
            {!isCleanBrandHeader && (isAdmin ? (
              <button
                type="button"
                onClick={onOpenAdminPanel}
                title="Admin Dashboard"
                aria-label="Admin Dashboard"
                className="relative inline-flex items-center justify-center gap-1.5 h-9 w-9 md:w-auto md:px-3.5 rounded-full border border-[#EBEBEB] dark:border-[#78350F] bg-[#FFFBEB] dark:bg-[#451A03] hover:bg-[#FEF3C7] dark:hover:bg-[#78350F] text-[#92400E] dark:text-[#FDE68A] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Crown className="w-4 h-4 fill-[#F59E0B] text-[#B45309] dark:text-[#FBBF24] shrink-0" />
                <span className="sr-only md:not-sr-only md:inline text-xs lg:text-sm font-semibold">
                  Admin Dashboard
                </span>
                {pendingApplicationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 w-4 md:h-5 md:w-5 rounded-full bg-[#ED3A56] text-white text-[10px] font-bold flex items-center justify-center border-2 border-[#FFFFFF] dark:border-[#0B1120]">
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
                className="inline-flex items-center justify-center gap-1.5 h-9 w-9 md:w-auto md:px-3.5 rounded-full border border-[#EBEBEB] dark:border-[#1E293B] bg-[#FFFFFF] dark:bg-[#141D2F] hover:bg-[#F9FAFB] dark:hover:bg-[#1E293B] text-[#1F2937] dark:text-[#F8FAFC] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4 text-[#1F2937] dark:text-[#34D399] shrink-0" />
                <span className="sr-only md:not-sr-only md:inline text-xs lg:text-sm font-semibold">
                  Become an Agent
                </span>
              </button>
            ) : null)}

            {/* Sign In / Sign Out (/rooms only) */}
            {!isCleanBrandHeader && (isAuthenticated ? (
              <button
                type="button"
                onClick={logout}
                title={`Sign Out (${user?.name || 'User'})`}
                aria-label="Sign Out"
                className="inline-flex items-center justify-center gap-1.5 h-9 w-9 md:w-auto md:px-3.5 rounded-full border border-[#EBEBEB] dark:border-[#1E293B] bg-[#FFFFFF] dark:bg-[#141D2F] hover:bg-[#FEF2F2] dark:hover:bg-[#4C0519] text-[#1F2937] dark:text-[#F8FAFC] hover:text-[#ED3A56] dark:hover:text-[#FDA4AF] hover:border-[#FECACA] dark:hover:border-[#9F1239] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="sr-only md:not-sr-only md:inline text-xs lg:text-sm font-semibold">
                  Sign Out
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuthModal}
                title="Sign In"
                aria-label="Sign In"
                className="inline-flex items-center justify-center gap-1.5 h-9 w-9 md:w-auto md:px-4 rounded-full border border-[#EBEBEB] dark:border-[#1E293B] bg-[#FFFFFF] dark:bg-[#141D2F] hover:bg-[#F9FAFB] dark:hover:bg-[#1E293B] text-[#1F2937] dark:text-[#F8FAFC] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <LogIn className="w-4 h-4 text-[#1F2937] dark:text-[#F8FAFC] shrink-0" />
                <span className="sr-only md:not-sr-only md:inline text-xs lg:text-sm font-semibold">
                  Sign In
                </span>
              </button>
            ))}

            {/* Add Room Tour Solid Primary Button (/rooms only) */}
            {!isCleanBrandHeader && (
              <button
                type="button"
                onClick={handleAddRoomClick}
                title="Add Room Tour"
                aria-label="Add Room Tour"
                className={`${
                  isAuthenticated ? 'inline-flex' : 'hidden md:inline-flex'
                } items-center justify-center gap-1.5 h-9 w-9 md:w-auto md:px-4 rounded-full font-bold text-xs lg:text-sm bg-[#ED3A56] hover:bg-[#D62844] text-[#FFFFFF] transition-colors cursor-pointer shrink-0 whitespace-nowrap`}
              >
                <PlusCircle className="w-4 h-4 shrink-0" />
                <span className="sr-only md:not-sr-only md:inline">Add Room Tour</span>
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Mobile Search Drawer (< md on /rooms only) */}
        {!isCleanBrandHeader && isMobileSearchOpen && (
          <div className="md:hidden pb-3 pt-1">
            <div className="relative w-full">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#6B7280] dark:text-[#94A3B8]">
                <Search className="h-4 w-4" />
              </div>
              <input
                ref={mobileSearchInputRef}
                type="text"
                placeholder="Search by college, metro, room type..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-full text-sm pl-10 pr-9 py-2 bg-[#F9FAFB] dark:bg-[#141D2F] focus:bg-[#FFFFFF] dark:focus:bg-[#182235] border border-[#EBEBEB] dark:border-[#1E293B] focus:border-[#1F2937] dark:focus:border-[#00B67A] outline-none text-[#1F2937] dark:text-[#F8FAFC] placeholder-[#6B7280] dark:placeholder-[#94A3B8]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#6B7280] dark:text-[#94A3B8] hover:text-[#1F2937] dark:hover:text-[#F8FAFC] cursor-pointer"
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
