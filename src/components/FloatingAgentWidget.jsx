import React, { useState, useRef, useEffect, useCallback, memo } from 'react';
import { 
  MessageCircle, 
  Map, 
  LayoutGrid, 
  Columns2, 
  Crown 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

function FloatingAgentWidget({ 
  viewMode, 
  setViewMode,
  isHomePage = false
}) {
  const { isAdmin, isAgent, user } = useAuth();
  const canAccessMap = (isAdmin || isAgent) && !isHomePage;

  // Dynamic opacity state: translucent when idle/scrolling, solid & opaque on click/hover/interaction
  const [isActiveState, setIsActiveState] = useState(false);
  const idleTimerRef = useRef(null);

  const scheduleIdle = useCallback(() => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => {
      setIsActiveState(false);
    }, 2400);
  }, []);

  const activateBar = useCallback(() => {
    setIsActiveState(true);
    scheduleIdle();
  }, [scheduleIdle]);

  useEffect(() => {
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, []);

  const handleSwitchMode = (mode) => {
    setViewMode(mode);
    activateBar();
  };

  const getFloatingWhatsAppUrl = () => {
    if (isAgent) {
      const agentIdentifier = user?.name ? `Agent ${user.name} (${user.phone})` : (user?.phone ? `Agent (${user.phone})` : 'an active House Agent');
      const text = `Hello Admin! I am ${agentIdentifier}. I have a client looking for a room and would like to inquire about available room status and vacancies.`;
      return `https://wa.me/919041543868?text=${encodeURIComponent(text)}`;
    }
    return `https://wa.me/919041543868?text=Hello%20Admin!%20I%20am%20a%20student%20looking%20for%20an%20affordable%20PG%20room.`;
  };

  return (
    <>
      {/* Floating View Switcher Bar (Visible to Admin and House Agent — compact on mobile, dynamic idle/active opacity) */}
      {canAccessMap && (
        <div
          onMouseEnter={() => {
            if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
            setIsActiveState(true);
          }}
          onMouseLeave={() => setIsActiveState(false)}
          onTouchStart={activateBar}
          onFocus={() => setIsActiveState(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) {
              setIsActiveState(false);
            }
          }}
          className={`fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] sm:bottom-[calc(1rem+env(safe-area-inset-bottom))] left-2.5 sm:left-1/2 sm:-translate-x-1/2 z-40 text-white px-1.5 py-1 sm:px-2.5 sm:py-1.5 rounded-full border flex items-center gap-0.5 sm:gap-1.5 max-w-[calc(100vw-4.5rem)] sm:max-w-none transition-all duration-200 animate-in fade-in ${
            isActiveState
              ? 'bg-slate-900/95 dark:bg-[#141D2F]/98 border-slate-700/90 dark:border-[#10B981]/40 opacity-100 backdrop-blur-md shadow-2xl dark:shadow-black/60'
              : 'bg-slate-900/55 dark:bg-[#141D2F]/60 border-slate-700/45 dark:border-white/[0.1] opacity-70 hover:opacity-100 backdrop-blur-sm shadow-lg'
          }`}
        >
          <span className="hidden sm:flex text-[10px] font-bold uppercase tracking-wider text-amber-400 dark:text-[#10B981] pl-1 pr-1 items-center gap-1 shrink-0">
            {isAdmin ? <Crown className="w-3 h-3" /> : <Map className="w-3 h-3 text-sky-400 dark:text-[#10B981]" />} {isAdmin ? 'Admin Map:' : 'Agent Map:'}
          </span>
          <span className="flex sm:hidden pl-1 pr-0.5 text-amber-400 dark:text-[#10B981] shrink-0" aria-hidden="true">
            {isAdmin ? <Crown className="w-3 h-3" /> : <Map className="w-3 h-3 text-sky-400 dark:text-[#10B981]" />}
          </span>

          <button
            type="button"
            onClick={() => handleSwitchMode('grid')}
            className={`flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-3 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap ${
              viewMode === 'grid'
                ? 'bg-blue-600 text-white dark:bg-[#10B981] dark:text-[#052E16] dark:font-bold shadow-sm'
                : 'text-slate-200/90 hover:text-white dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <LayoutGrid className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span>Rooms</span>
          </button>

          <button
            type="button"
            onClick={() => handleSwitchMode('split')}
            className={`hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap ${
              viewMode === 'split'
                ? 'bg-blue-600 text-white dark:bg-[#10B981] dark:text-[#052E16] dark:font-bold shadow-sm'
                : 'text-slate-200/90 hover:text-white dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5 shrink-0" />
            <span>Split Map</span>
          </button>

          <button
            type="button"
            onClick={() => handleSwitchMode('map')}
            className={`flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-3 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap ${
              viewMode === 'map'
                ? 'bg-blue-600 text-white dark:bg-[#10B981] dark:text-[#052E16] dark:font-bold shadow-sm'
                : 'text-slate-200/90 hover:text-white dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Map className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span>Map View</span>
          </button>
        </div>
      )}

      {/* Floating WhatsApp Action Button (Bottom Right, safe-area aware, no collision on mobile) */}
      <div className="fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] sm:bottom-[calc(1rem+env(safe-area-inset-bottom))] right-2.5 sm:right-6 z-40">
        <a
          href={getFloatingWhatsAppUrl()}
          target="_blank"
          rel="noopener noreferrer"
          className="h-11 w-11 sm:h-13 sm:w-13 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white dark:bg-[#10B981] dark:hover:bg-emerald-400 dark:text-[#052E16] shadow-xl shadow-emerald-600/35 dark:shadow-emerald-950/60 flex items-center justify-center transition-all hover:scale-110 active:scale-95 cursor-pointer"
          title={isAgent ? "Inquire Room Status for Client (+91 9041543868)" : "WhatsApp Admin (+91 9041543868)"}
        >
          <MessageCircle className="w-5 h-5 sm:w-7 sm:h-7" />
        </a>
      </div>
    </>
  );
}

export default memo(FloatingAgentWidget);
