import React, { useState, useRef, useEffect } from 'react';
import { 
  PlusCircle, 
  Search, 
  ShieldCheck, 
  UserPlus, 
  LogIn, 
  LogOut, 
  Crown,
  Briefcase,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar({ 
  onOpenAddModal, 
  onOpenAuthModal, 
  onOpenBecomeAgent, 
  onOpenAdminPanel,
  pendingApplicationsCount = 0,
  searchQuery, 
  setSearchQuery
}) {
  const { user, logout, isAdmin, isAgent, isAuthenticated } = useAuth();
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const mobileSearchInputRef = useRef(null);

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
      className={`sticky top-0 z-50 w-full pt-[env(safe-area-inset-top)] border-b border-[#e5e7eb] backdrop-blur-xl transition-colors duration-300 ${
        isAgent
          ? 'bg-sky-50/95 border-sky-200/80'
          : 'bg-white/95'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 py-3 md:py-0 md:px-6 lg:px-8 w-full">
        {/* Single-Row Flex Header (Fits 360px-390px cleanly with zero text truncation) */}
        <div className="md:h-20 flex items-center justify-between gap-2 md:gap-4 w-full">
          
          {/* LEFT SIDE — Optimized High-Visibility Circular Logo + Full "Off-Campus" Title */}
          <div className="group flex items-center gap-[10px] sm:gap-3 shrink-0">
            <div className="w-11 h-11 sm:w-12 sm:h-12 md:w-14 md:h-14 rounded-full shrink-0 overflow-hidden shadow-md shadow-blue-900/15 ring-1 ring-slate-200/80 transition-transform duration-200 group-hover:scale-105 bg-white">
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
                <span className="text-[17px] sm:text-2xl font-bold sm:font-black tracking-tight text-slate-900 whitespace-nowrap leading-none">
                  Off-Campus
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 text-[10px] uppercase font-bold tracking-wider rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/90 shrink-0 whitespace-nowrap">
                  <ShieldCheck className="w-3 h-3 text-emerald-600 shrink-0" />
                  <span>Verified Portal</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium hidden sm:block whitespace-nowrap mt-0.5">
                Student Housing & Video Tours
              </p>
            </div>
          </div>

          {/* CENTER ZONE — Desktop Pill Search Bar (md+) */}
          <div className="hidden md:flex flex-1 max-w-lg mx-4 relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
              <Search className="h-4 w-4" />
            </div>
            <input
              type="text"
              placeholder="Search by college, metro, room type..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-full text-sm pl-11 pr-10 py-2.5 bg-slate-100/80 hover:bg-slate-100 focus:bg-white border border-slate-200/90 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 shadow-inner transition-all outline-none text-slate-800 placeholder-slate-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                title="Clear search"
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* RIGHT SIDE — Uniform 38x38px Compact Icon Squares on Mobile, Expanded Controls on Desktop */}
          <div className="flex items-center gap-2 md:gap-3 shrink-0">
            
            {/* 1. Search Button (Mobile < md — Neutral Rounded Square) */}
            <button
              type="button"
              onClick={() => setIsMobileSearchOpen((prev) => !prev)}
              aria-label={isMobileSearchOpen ? 'Close search' : 'Search rooms'}
              aria-expanded={isMobileSearchOpen}
              title="Search rooms"
              className={`md:hidden relative w-[38px] h-[38px] rounded-[10px] border flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0 ${
                isMobileSearchOpen || searchQuery
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              {isMobileSearchOpen ? (
                <X className="w-[18px] h-[18px] shrink-0" />
              ) : (
                <Search className="w-[18px] h-[18px] shrink-0" />
              )}
              {!isMobileSearchOpen && searchQuery && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-blue-600" />
              )}
            </button>

            {/* Authenticated Agent Badge (Desktop lg+) */}
            {isAuthenticated && isAgent && (
              <div className="hidden lg:flex relative group">
                <div className="absolute -inset-0.5 rounded-xl bg-gradient-to-r from-sky-400 via-blue-500 to-indigo-500 opacity-75 blur-xs animate-pulse" />
                <div className="relative px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 via-sky-600 to-indigo-600 text-white border border-sky-200/90 flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-sky-200 shrink-0" />
                  <span className="font-bold text-xs max-w-[96px] truncate">{user.name}</span>
                </div>
              </div>
            )}

            {/* 2. Be Agent / Partner Button (or Admin Dashboard when Admin) — Soft-Tinted Rounded Square */}
            {isAdmin ? (
              <button
                type="button"
                onClick={onOpenAdminPanel}
                title="Admin Dashboard"
                aria-label="Admin Dashboard"
                className="relative w-[38px] h-[38px] md:w-auto md:h-auto md:px-3.5 md:py-2 rounded-[10px] md:rounded-xl border border-amber-300/90 bg-amber-50 hover:bg-amber-100 text-amber-900 flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Crown className="w-[18px] h-[18px] md:w-4 md:h-4 fill-amber-500 text-amber-700 shrink-0" />
                <span className="sr-only md:not-sr-only md:inline text-xs lg:text-sm font-semibold">
                  Admin Dashboard
                </span>
                {pendingApplicationsCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 h-4 w-4 md:h-5 md:w-5 rounded-full bg-red-600 text-white text-[9px] md:text-[10px] font-black flex items-center justify-center border-2 border-white animate-bounce">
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
                className="w-[38px] h-[38px] md:w-auto md:h-auto md:px-3.5 md:py-2 rounded-[10px] md:rounded-xl border border-indigo-200/90 bg-indigo-50/90 hover:bg-indigo-100 text-indigo-700 flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <UserPlus className="w-[18px] h-[18px] md:w-4 md:h-4 text-indigo-600 shrink-0" />
                <span className="sr-only md:not-sr-only md:inline text-xs lg:text-sm font-semibold">
                  Become an Agent
                </span>
              </button>
            ) : null}

            {/* 3. Sign In / Account Button (Highlighted Primary Rounded Square on Mobile for Guest) */}
            {isAuthenticated ? (
              <button
                type="button"
                onClick={logout}
                title={`Sign Out (${user?.name || 'User'})`}
                aria-label="Sign Out"
                className="w-[38px] h-[38px] md:w-auto md:h-auto md:px-3 md:py-2 rounded-[10px] md:rounded-xl border border-slate-200 bg-slate-50 hover:bg-red-50 text-slate-700 hover:text-red-600 hover:border-red-200 flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <LogOut className="w-[18px] h-[18px] md:w-4 md:h-4 shrink-0" />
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
                className="w-[38px] h-[38px] md:w-auto md:h-auto md:px-3.5 md:py-2 rounded-[10px] md:rounded-xl border border-blue-600 md:border-slate-200/90 bg-blue-600 hover:bg-blue-700 md:bg-white/80 md:hover:bg-white text-white md:text-slate-700 shadow-sm shadow-blue-600/25 md:shadow-2xs flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <LogIn className="w-[18px] h-[18px] md:w-4 md:h-4 md:text-slate-500 shrink-0" />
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
              } w-[38px] h-[38px] md:w-auto md:h-auto md:px-4 md:py-2.5 rounded-[10px] md:rounded-xl font-bold text-sm bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/25 active:scale-95 transition-all items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap`}
            >
              <PlusCircle className="w-[18px] h-[18px] md:w-4 md:h-4 shrink-0" />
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
                className="w-full rounded-full text-sm pl-11 pr-10 py-2 bg-slate-100/90 focus:bg-white border border-slate-200/90 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 shadow-inner transition-all outline-none text-slate-800 placeholder-slate-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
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
