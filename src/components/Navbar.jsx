import React from 'react';
import { 
  Home, 
  PlusCircle, 
  Search, 
  ShieldCheck, 
  Sparkles, 
  UserPlus, 
  LogIn, 
  LogOut, 
  Settings, 
  User, 
  Crown,
  Briefcase
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar({ 
  onOpenAddModal, 
  onOpenAuthModal, 
  onOpenBecomeAgent, 
  onOpenAdminPanel,
  pendingApplicationsCount = 0,
  searchQuery, 
  setSearchQuery, 
  totalListings 
}) {
  const { user, logout, isAdmin, isAgent, isAuthenticated } = useAuth();

  const handleAddRoomClick = () => {
    if (!isAuthenticated) {
      onOpenAuthModal();
    } else {
      onOpenAddModal();
    }
  };

  return (
    <header className={`sticky top-0 z-40 pt-[env(safe-area-inset-top)] backdrop-blur-md border-b transition-colors duration-500 shadow-xs ${
      isAgent 
        ? 'bg-sky-50/95 border-sky-200/90' 
        : 'bg-white/95 border-slate-200/80'
    }`}>
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-2 h-16 sm:h-20">
          
          {/* Logo & Agent Branding */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <div className="h-11 w-11 sm:h-14 sm:w-14 rounded-xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-md shadow-blue-500/15 flex items-center justify-center overflow-hidden shrink-0">
              <img 
                src="/off-campus-logo.jpg" 
                alt="Off-Campus Logo" 
                className="h-full w-full object-cover scale-110"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="text-lg sm:text-2xl font-black tracking-tight bg-gradient-to-r from-slate-900 via-blue-900 to-indigo-900 bg-clip-text text-transparent truncate">
                  Off-Campus
                </span>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                  <ShieldCheck className="w-3 h-3 mr-1 text-emerald-600" />
                  Verified Portal
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 font-medium truncate">Student Housing & Video Tours</p>
            </div>
          </div>

          {/* Quick Search Bar */}
          <div className="hidden md:flex items-center flex-1 max-w-md mx-6">
            <div className="relative w-full">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Search className="h-4 w-4" />
              </div>
              <input
                type="text"
                placeholder="Search by college, metro, room type..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 text-sm bg-slate-100/80 hover:bg-slate-100 focus:bg-white border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 rounded-full transition-all outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Actions & Role Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            
            {/* 1. Main Admin Controls */}
            {isAdmin && (
              <button
                onClick={onOpenAdminPanel}
                className="relative min-h-[44px] inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold shadow-sm shadow-amber-500/30 transition-all cursor-pointer"
              >
                <Crown className="w-3.5 h-3.5 fill-slate-950 shrink-0" />
                <span className="hidden sm:inline">Admin Dashboard</span>
                <span className="sm:hidden">Admin</span>
                {pendingApplicationsCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center border-2 border-white animate-bounce">
                    {pendingApplicationsCount}
                  </span>
                )}
              </button>
            )}

            {/* 2. Public "Become a House Agent" Button */}
            {!isAdmin && (
              <button
                onClick={onOpenBecomeAgent}
                className="hidden sm:inline-flex min-h-[44px] items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 text-xs font-bold transition-all cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5 text-indigo-600" />
                <span>Become an Agent</span>
              </button>
            )}

            {/* 3. Add Room Tour Button (Allowed for Admin or Agent) */}
            <button
              onClick={handleAddRoomClick}
              className="min-h-[44px] inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-xs font-bold shadow-md shadow-blue-600/25 transition-all cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Add Room Tour</span>
              <span className="sm:hidden">Add</span>
            </button>

            {/* 4. Auth State / Login & Logout */}
            {isAuthenticated ? (
              <div className="flex items-center gap-1.5 sm:gap-2 pl-0.5 sm:pl-1">
                {isAdmin ? (
                  <div className="hidden sm:flex px-2.5 py-1.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5 text-amber-600" />
                    <span>{user.name}</span>
                  </div>
                ) : (
                  /* Glowing House Agent Name & Badge */
                  <div className="relative group">
                    {/* Pulsing neon halo glow effect */}
                    <div className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-sky-400 via-blue-500 to-indigo-500 opacity-80 blur-xs animate-pulse group-hover:opacity-100 transition duration-300" />
                    
                    {/* Glowing Agent Badge Container */}
                    <div className="relative px-2 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 via-sky-600 to-indigo-600 text-white border-2 border-sky-200 shadow-[0_0_15px_rgba(14,165,233,0.75)] flex items-center gap-1.5 sm:gap-2 max-w-[120px] sm:max-w-none">
                      <span className="relative flex h-2 w-2 shrink-0">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-85"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-sky-200"></span>
                      </span>
                      <Briefcase className="w-3.5 h-3.5 text-sky-200 shrink-0 hidden sm:block" />
                      <span className="font-black tracking-wide text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.95)] animate-pulse text-xs truncate">
                        {user.name}
                      </span>
                      <span className="hidden sm:inline text-[10px] uppercase font-black px-1.5 py-0.5 rounded-md bg-white/20 text-sky-100 border border-white/30 tracking-wider">
                        AGENT
                      </span>
                    </div>
                  </div>
                )}
                
                <button
                  onClick={logout}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  title="Sign Out"
                  aria-label="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={onOpenAuthModal}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span>Sign In</span>
              </button>
            )}

          </div>

        </div>

        {/* Mobile Search & Become Agent Bar */}
        <div className="pb-3 md:hidden flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <Search className="h-4 w-4" />
            </div>
            <input
              type="text"
              placeholder="Search college, metro, PG..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[44px] pl-10 pr-4 py-2 text-xs bg-slate-100 border border-slate-200 rounded-full focus:bg-white outline-none"
            />
          </div>
          {!isAdmin && (
            <button
              onClick={onOpenBecomeAgent}
              className="min-h-[44px] px-3.5 py-2 bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              + Agent
            </button>
          )}
        </div>

      </div>
    </header>
  );
}
