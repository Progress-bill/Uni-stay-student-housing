import React, { useRef, useState, useEffect, useCallback, memo } from 'react';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import RoomCard from './RoomCard';
import { useAuth } from '../context/AuthContext';

function PriceTierCarousel({
  tier,
  rooms,
  selectedRoomId,
  onWatchVideo,
  onSelectMapPin,
  onDeleteListing,
  onRequestDeleteListing,
  onUpdateStatus,
  onEditRoom
}) {
  const { isAdmin, isAgent } = useAuth();
  const isStaffCompact = isAdmin || isAgent;
  const trackRef = useRef(null);
  const rafRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollButtons = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const nextLeft = el.scrollLeft > 4;
    const nextRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setCanScrollLeft((prev) => (prev === nextLeft ? prev : nextLeft));
    setCanScrollRight((prev) => (prev === nextRight ? prev : nextRight));
  }, []);

  const handleTrackScroll = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      updateScrollButtons();
    });
  }, [updateScrollButtons]);

  useEffect(() => {
    updateScrollButtons();
    window.addEventListener('resize', updateScrollButtons, { passive: true });
    return () => {
      window.removeEventListener('resize', updateScrollButtons);
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [rooms.length, updateScrollButtons]);

  const handleScroll = (direction) => {
    const el = trackRef.current;
    if (!el) return;
    const scrollAmount = isStaffCompact ? 250 : 276;
    el.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth'
    });
  };

  if (!rooms || rooms.length === 0) return null;

  return (
    <section
      id={tier.id}
      className={`scroll-mt-[72px] md:scroll-mt-[92px] -mx-4 sm:mx-0 ${
        isStaffCompact ? 'py-3 sm:p-4' : 'py-4 sm:p-5'
      } border-y sm:border sm:rounded-2xl transition-colors ${tier.bandClass}`}
    >
      {/* Section Header (Per Price Tier) */}
      <div className="flex items-center justify-between gap-2 px-4 sm:px-0 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`h-2.5 w-2.5 rounded-full shrink-0 ring-4 ring-white/70 dark:ring-white/10 ${tier.accentDot}`} />
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-50 tracking-tight truncate">
            {tier.title}
          </h2>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold border shrink-0 whitespace-nowrap ${tier.badgeClass}`}
          >
            {rooms.length} {rooms.length === 1 ? 'room' : 'rooms'}
          </span>
          <span className="hidden sm:inline text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
            • {tier.rangeLabel}
          </span>
        </div>

        {/* Right Controls: Mobile "Swipe ->" Hint + Desktop Left/Right Arrows */}
        <div className="flex items-center gap-1.5 shrink-0">
          {rooms.length > 1 && (
            <span className="md:hidden inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
              <span>Swipe</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          )}

          <div className="hidden md:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleScroll('left')}
              disabled={!canScrollLeft}
              aria-label={`Scroll ${tier.title} left`}
              className="h-8 w-8 rounded-full border border-slate-200/90 bg-white hover:bg-slate-50 text-slate-700 dark:border-white/[0.08] dark:bg-[#141D2F] dark:hover:bg-[#1b273e] dark:text-slate-200 flex items-center justify-center shadow-xs transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleScroll('right')}
              disabled={!canScrollRight}
              aria-label={`Scroll ${tier.title} right`}
              className="h-8 w-8 rounded-full border border-slate-200/90 bg-white hover:bg-slate-50 text-slate-700 dark:border-white/[0.08] dark:bg-[#141D2F] dark:hover:bg-[#1b273e] dark:text-slate-200 flex items-center justify-center shadow-xs transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Horizontal Swipeable Room Carousel with Adaptive Overflow Edge Fade Cues */}
      <div className="relative">
        {/* Left Edge Fade Cue (shown when scrolled right) */}
        {canScrollLeft && (
          <div
            aria-hidden="true"
            className="hidden sm:block pointer-events-none absolute inset-y-0 left-0 w-10 z-20 transition-opacity duration-200"
            style={{
              background: `linear-gradient(to right, ${tier.fadeVar}, transparent)`
            }}
          />
        )}

        {/* Right Edge Fade Cue (shown when more cards overflow right) */}
        {canScrollRight && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-8 sm:w-12 z-20 transition-opacity duration-200"
            style={{
              background: `linear-gradient(to left, ${tier.fadeVar}, transparent)`
            }}
          />
        )}

        <div
          ref={trackRef}
          onScroll={handleTrackScroll}
          className={`carousel-track flex ${
            isStaffCompact ? 'gap-2.5' : 'gap-3'
          } overflow-x-auto snap-x snap-proximity sm:snap-mandatory scroll-smooth scrollbar-none pt-1.5 pb-2 px-4 sm:px-0.5 items-stretch`}
        >
          {rooms.map((room) => (
            <div
              key={room.id}
              className={`flex-none ${
                rooms.length === 1
                  ? 'basis-full max-w-none sm:basis-[300px] sm:max-w-[300px]'
                  : isStaffCompact
                  ? 'basis-[82%] max-w-[304px] md:basis-[240px] md:max-w-[240px]'
                  : 'basis-[86%] max-w-[330px] sm:basis-[280px] sm:max-w-[280px]'
              } snap-start flex`}
            >
              <RoomCard
                room={room}
                isSelected={selectedRoomId === room.id}
                onWatchVideo={onWatchVideo}
                onSelectMapPin={onSelectMapPin}
                onDeleteListing={onDeleteListing}
                onRequestDeleteListing={onRequestDeleteListing}
                onUpdateStatus={onUpdateStatus}
                onEditRoom={onEditRoom}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default memo(PriceTierCarousel);
