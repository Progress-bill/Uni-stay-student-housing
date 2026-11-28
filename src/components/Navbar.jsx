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
      className={`sticky top-0 z-30 w-full max-w-full overflow-x-clip pt-[env(safe-area-inset-top)] border-b backdrop-blur-xl transition-colors duration-500 shadow-xs ${
        isAgent
          ? 'bg-sky-50/85 border-sky-200/80'
          : 'bg-white/85 border-slate-200/70'
      }`}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 w-full">
        {/* Main 3-Zone Header Row (Fits cleanly inside mobile viewports with zero overflow) */}
        <div className="h-16 sm:h-20 flex items-center justify-between gap-2 sm:gap-4 w-full min-w-0">
          
          {/* LEFT ZONE — Brand Lockup */}
          <div className="group flex items-center gap-2 sm:gap-3 min-w-0 flex-1 md:flex-none">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl shadow-md shadow-blue-500/20 bg-white border border-slate-200/90 flex items-center justify-center overflow-hidden shrink-0 transition-transform duration-200 group-hover:scale-105">
              <img 
                src="/off-campus-logo.jpg" 
                alt="Off-Campus Logo" 
                className="h-full w-full object-cover scale-110"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <span className="text-base sm:text-2xl font-black tracking-tight bg-gradient-to-r from-slate-900 via-blue-900 to-indigo-900 bg-clip-text text-transparent truncate">
                  Off-Campus
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 text-[10px] uppercase font-bold tracking-wider rounded-full bg-emerald-50/90 text-emerald-700 border border-emerald-200/90 shrink-0">
                  <ShieldCheck className="w-3 h-3 text-emerald-600 shrink-0" />
                  <span>Verified Portal</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium hidden sm:block truncate">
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

          {/* RIGHT ZONE — Clean Action Buttons (Mobile guest: 1 Register Agent + 1 Sign In + Search toggle) */}
          <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">
            
            {/* Mobile Collapsible Search Toggle (< md) */}
            <button
              type="button"
              onClick={() => setIsMobileSearchOpen((prev) => !prev)}
              aria-label={isMobileSearchOpen ? 'Close search' : 'Open search'}
              aria-expanded={isMobileSearchOpen}
              title="Search rooms"
              className={`md:hidden relative p-2 rounded-xl border transition-all cursor-pointer inline-flex items-center justify-center ${
                isMobileSearchOpen || searchQuery
                  ? 'bg-blue-50 text-blue-700 border-blue-200 shadow-xs'
                  : 'bg-white/75 hover:bg-white text-slate-600 border-slate-200/90 backdrop-blur-md'
              }`}
            >
              {isMobileSearchOpen ? (
                <X className="w-4 h-4 shrink-0" />
              ) : (
                <Search className="w-4 h-4 shrink-0" />
              )}
              {!isMobileSearchOpen && searchQuery && (
                <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-blue-600" />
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

            {/* Tier 1 (Accent Pill): "Register Agent" / "Become an Agent" (or "Admin Dashboard" for Admin) */}
            {isAdmin ? (
              <button
                type="button"
                onClick={onOpenAdminPanel}
                title="Admin Dashboard"
                aria-label="Admin Dashboard"
                className="relative px-2.5 py-2 sm:px-3 text-[11px] sm:text-sm font-semibold rounded-xl border bg-amber-100/90 hover:bg-amber-200/90 text-amber-950 border-amber-300/90 inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
              >
                <Crown className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-amber-600 text-amber-700 shrink-0" />
                <span className="sm:hidden">Admin</span>
                <span className="hidden sm:inline">Admin Dashboard</span>
                {pendingApplicationsCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 h-4 w-4 sm:h-5 sm:w-5 rounded-full bg-red-600 text-white text-[9px] sm:text-[10px] font-black flex items-center justify-center border-2 border-white animate-bounce">
                    {pendingApplicationsCount}
                  </span>
                )}
              </button>
            ) : !isAuthenticated ? (
              <button
                type="button"
                onClick={onOpenBecomeAgent}
                title="Register to be an Agent"
                aria-label="Register to be an Agent"
                className="px-2.5 py-2 sm:px-3 text-[11px] sm:text-sm font-semibold rounded-xl border bg-indigo-50/90 hover:bg-indigo-100 text-indigo-700 border-indigo-200/80 inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-all cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-600 shrink-0" />
                <span className="sm:hidden">Be Agent</span>
                <span className="hidden sm:inline">Become an Agent</span>
              </button>
            ) : null}

            {/* Tier 2 (Secondary Glass Button): Single "Sign In" (or "Sign Out" when authenticated) */}
            {isAuthenticated ? (
              <button
                type="button"
                onClick={logout}
                title={`Sign Out (${user?.name || 'User'})`}
                aria-label="Sign Out"
                className="p-2 sm:px-3 sm:py-2 text-xs sm:text-sm font-medium rounded-xl border bg-white/70 hover:bg-red-50 text-slate-700 hover:text-red-600 border-slate-200/90 hover:border-red-200 backdrop-blur-md shadow-2xs inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuthModal}
                title="Sign In"
                aria-label="Sign In"
                className="px-2.5 py-2 sm:px-3 text-[11px] sm:text-sm font-medium rounded-xl border bg-white/80 hover:bg-white text-slate-700 border-slate-200/90 backdrop-blur-md shadow-2xs inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-all cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-500 shrink-0" />
                <span>Sign In</span>
              </button>
            )}

            {/* Tier 3 (Primary Solid CTA): "Add Room Tour"
                - Shown on mobile ONLY when signed in (so unauthenticated mobile never has 2 Sign In buttons!)
                - Always visible on desktop (md+) */}
            <button
              type="button"
              onClick={handleAddRoomClick}
              title="Add Room Tour"
              aria-label="Add Room Tour"
              className={`${
                isAuthenticated ? 'inline-flex' : 'hidden md:inline-flex'
              } px-2.5 py-2 sm:px-4 sm:py-2.5 rounded-xl font-bold text-[11px] sm:text-sm bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/30 active:scale-95 transition-all items-center justify-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap`}
            >
              <PlusCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="sm:hidden">Add</span>
              <span className="hidden sm:inline">Add Room Tour</span>
            </button>

          </div>

        </div>

        {/* Collapsible Mobile Search Drawer (< md) */}
        {isMobileSearchOpen && (
          <div className="md:hidden pb-3.5 pt-1">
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
