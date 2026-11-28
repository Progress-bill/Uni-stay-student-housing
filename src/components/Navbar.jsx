import React from 'react';
import { 
  PlusCircle, 
  Search, 
  ShieldCheck, 
  UserPlus, 
  LogIn, 
  LogOut, 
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
  setSearchQuery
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
        <div className="flex items-center justify-between gap-2 h-15 md:h-20">
          
          {/* Logo & Agent Branding */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <div className="h-10 w-10 sm:h-12 sm:w-12 md:h-14 md:w-14 rounded-xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-md shadow-blue-500/15 flex items-center justify-center overflow-hidden shrink-0">
              <img 
                src="/off-campus-logo.jpg" 
                alt="Off-Campus Logo" 
                className="h-full w-full object-cover scale-110"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="text-lg sm:text-xl md:text-2xl font-black tracking-tight bg-gradient-to-r from-slate-900 via-blue-900 to-indigo-900 bg-clip-text text-transparent truncate">
                  Off-Campus
                </span>
                <span className="inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                  <ShieldCheck className="w-3 h-3 mr-0.5 sm:mr-1 text-emerald-600 shrink-0" />
                  <span>Verified</span>
                  <span className="hidden sm:inline">&nbsp;Portal</span>
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 font-medium truncate">Student Housing & Video Tours</p>
            </div>
          </div>

          {/* Mobile Signed-In Identity Pill (Compact, right side of logo row on < 768px) */}
          {isAuthenticated && (
            <div className="flex md:hidden items-center shrink-0">
              {isAdmin ? (
                <div className="px-2 py-1 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-[11px] font-bold flex items-center gap-1">
                  <Crown className="w-3 h-3 text-amber-600 shrink-0" />
                  <span className="max-w-[80px] truncate">{user.name || 'Admin'}</span>
                </div>
              ) : (
                <div className="px-2 py-1 rounded-lg bg-gradient-to-r from-blue-600 via-sky-600 to-indigo-600 text-white border border-sky-200 shadow-sm flex items-center gap-1.5 max-w-[115px]">
                  <Briefcase className="w-3 h-3 text-sky-200 shrink-0" />
                  <span className="font-bold text-[11px] truncate">{user.name}</span>
                </div>
              )}
            </div>
          )}

          {/* Desktop Quick Search Bar */}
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

          {/* Desktop Actions & Role Controls (md:flex-row, normal sizing) */}
          <div className="hidden md:flex md:flex-row items-center gap-2.5 shrink-0">
            
            {/* 1. Main Admin Controls */}
            {isAdmin && (
              <button
                onClick={onOpenAdminPanel}
                className="relative inline-flex items-center gap-1.5 md:px-4 md:py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 md:text-sm font-extrabold shadow-sm shadow-amber-500/30 transition-all cursor-pointer whitespace-nowrap"
              >
                <Crown className="w-4 h-4 fill-slate-950 shrink-0" />
                <span>Admin Dashboard</span>
                {pendingApplicationsCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center border-2 border-white animate-bounce">
                    {pendingApplicationsCount}
                  </span>
                )}
              </button>
            )}

            {/* 2. Public "Become an Agent" Button */}
            {!isAdmin && (
              <button
                onClick={onOpenBecomeAgent}
                className="inline-flex items-center gap-1.5 md:px-4 md:py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 md:text-sm font-bold transition-all cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>Become an Agent</span>
              </button>
            )}

            {/* 3. Add Room Tour Button */}
            <button
              onClick={handleAddRoomClick}
              className="inline-flex items-center gap-1.5 md:px-4 md:py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white md:text-sm font-bold shadow-md shadow-blue-600/25 transition-all cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4 shrink-0" />
              <span>Add Room Tour</span>
            </button>

            {/* 4. Auth State / Login & Logout */}
            {isAuthenticated ? (
              <div className="flex items-center gap-2 pl-1">
                {isAdmin ? (
                  <div className="flex px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5 text-amber-600" />
                    <span>{user.name}</span>
                  </div>
                ) : (
                  /* Glowing House Agent Name & Badge */
                  <div className="relative group">
                    <div className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-sky-400 via-blue-500 to-indigo-500 opacity-80 blur-xs animate-pulse group-hover:opacity-100 transition duration-300" />
                    <div className="relative px-3 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 via-sky-600 to-indigo-600 text-white border-2 border-sky-200 shadow-[0_0_15px_rgba(14,165,233,0.75)] flex items-center gap-2">
                      <span className="relative flex h-2 w-2 shrink-0">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-85"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-sky-200"></span>
                      </span>
                      <Briefcase className="w-3.5 h-3.5 text-sky-200 shrink-0" />
                      <span className="font-black tracking-wide text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.95)] animate-pulse text-xs truncate">
                        {user.name}
                      </span>
                      <span className="text-[10px] uppercase font-black px-1.5 py-0.5 rounded-md bg-white/20 text-sky-100 border border-white/30 tracking-wider">
                        AGENT
                      </span>
                    </div>
                  </div>
                )}
                
                <button
                  onClick={logout}
                  className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  title="Sign Out"
                  aria-label="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={onOpenAuthModal}
                className="inline-flex items-center gap-1.5 md:px-4 md:py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 md:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-4 h-4 text-slate-500 shrink-0" />
                <span>Sign In</span>
              </button>
            )}

          </div>

        </div>

        {/* Mobile Search Bar & Dedicated Header Action Buttons Container (< 768px) */}
        <div className="md:hidden pb-2.5 space-y-2">
          {/* Mobile Search Input */}
          <div className="relative w-full">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
              <Search className="h-3.5 w-3.5" />
            </div>
            <input
              type="text"
              placeholder="Search college, metro, PG..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-100/90 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 outline-none"
            />
          </div>

          {/* Dedicated 3-Button Mobile Action Container */}
          <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-slate-50 border border-slate-200/80 rounded-xl w-full">
            {/* Slot 1: Become an Agent (or Admin Panel if Admin) */}
            {isAdmin ? (
              <button
                onClick={onOpenAdminPanel}
                className="relative inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-medium transition-all cursor-pointer min-w-0"
              >
                <Crown className="w-3.5 h-3.5 fill-slate-950 shrink-0" />
                <span className="truncate">Admin</span>
                {pendingApplicationsCount > 0 && (
                  <span className="ml-0.5 px-1 rounded-full bg-red-600 text-white text-[9px] font-black shrink-0">
                    {pendingApplicationsCount}
                  </span>
                )}
              </button>
            ) : (
              <button
                onClick={onOpenBecomeAgent}
                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 text-[11px] font-medium transition-all cursor-pointer min-w-0"
              >
                <UserPlus className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span className="truncate">Become Agent</span>
              </button>
            )}

            {/* Slot 2: Add Room Tour */}
            <button
              onClick={handleAddRoomClick}
              className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-[11px] font-medium shadow-xs shadow-blue-600/20 transition-all cursor-pointer min-w-0"
            >
              <PlusCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Add Room Tour</span>
            </button>

            {/* Slot 3: Sign In (or Sign Out if Authenticated) */}
            {isAuthenticated ? (
              <button
                onClick={logout}
                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-white hover:bg-red-50 text-slate-700 hover:text-red-600 border border-slate-200 text-[11px] font-medium transition-all cursor-pointer min-w-0"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Sign Out</span>
              </button>
            ) : (
              <button
                onClick={onOpenAuthModal}
                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-medium transition-all cursor-pointer min-w-0"
              >
                <LogIn className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="truncate">Sign In</span>
              </button>
            )}
          </div>
        </div>

      </div>
    </header>
  );
}
