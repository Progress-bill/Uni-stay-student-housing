import React, { useRef, useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import RoomCard from './RoomCard';

export const PRICE_TIERS = [
  {
    id: 'tier-5k',
    title: '₹5k Budget Rooms',
    rangeLabel: 'Up to ₹5,499/mo',
    accentDot: 'bg-emerald-500',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    match: (rent) => rent <= 5499
  },
  {
    id: 'tier-6k',
    title: '₹6k Rooms',
    rangeLabel: '₹5,500 – ₹6,499/mo',
    accentDot: 'bg-blue-500',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    match: (rent) => rent >= 5500 && rent <= 6499
  },
  {
    id: 'tier-7k',
    title: '₹7k Rooms',
    rangeLabel: '₹6,500 – ₹7,499/mo',
    accentDot: 'bg-sky-500',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    match: (rent) => rent >= 6500 && rent <= 7499
  },
  {
    id: 'tier-8k',
    title: '₹8k Rooms',
    rangeLabel: '₹7,500 – ₹8,499/mo',
    accentDot: 'bg-indigo-500',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    match: (rent) => rent >= 7500 && rent <= 8499
  },
  {
    id: 'tier-9k',
    title: '₹9k Rooms',
    rangeLabel: '₹8,500 – ₹9,499/mo',
    accentDot: 'bg-violet-500',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
    match: (rent) => rent >= 8500 && rent <= 9499
  },
  {
    id: 'tier-10k',
    title: '₹10k Premium Rooms',
    rangeLabel: '₹9,500+/mo',
    accentDot: 'bg-amber-500',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    match: (rent) => rent >= 9500
  }
];

export default function PriceTierCarousel({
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
  const trackRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollButtons = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    window.addEventListener('resize', updateScrollButtons);
    return () => window.removeEventListener('resize', updateScrollButtons);
  }, [rooms.length, updateScrollButtons]);

  const handleScroll = (direction) => {
    const el = trackRef.current;
    if (!el) return;
    const scrollAmount = 276; // 264px compact desktop card + 12px gap
    el.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth'
    });
  };

  if (!rooms || rooms.length === 0) return null;

  return (
    <section className="-mx-4 sm:mx-0">
      {/* Section Header (Per Price Tier) */}
      <div className="flex items-center justify-between gap-2 px-4 sm:px-0 mb-[10px]">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${tier.accentDot}`} />
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight truncate">
            {tier.title}
          </h2>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold border shrink-0 whitespace-nowrap ${tier.badgeClass}`}
          >
            {rooms.length} {rooms.length === 1 ? 'room' : 'rooms'}
          </span>
          <span className="hidden sm:inline text-xs font-medium text-slate-400 whitespace-nowrap">
            • {tier.rangeLabel}
          </span>
        </div>

        {/* Right Controls: Mobile "Swipe ->" Hint + Desktop Left/Right Arrows */}
        <div className="flex items-center gap-1.5 shrink-0">
          {rooms.length > 1 && (
            <span className="md:hidden inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-400 whitespace-nowrap">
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
              className="h-8 w-8 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center shadow-2xs transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleScroll('right')}
              disabled={!canScrollRight}
              aria-label={`Scroll ${tier.title} right`}
              className="h-8 w-8 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center shadow-2xs transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Horizontal Swipeable Room Carousel (Compact & Dense, CSS Scroll Snap + Hidden Scrollbar) */}
      <div
        ref={trackRef}
        onScroll={updateScrollButtons}
        className="flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-smooth scrollbar-none pt-1 pb-3 px-4 sm:px-0.5 items-stretch"
      >
        {rooms.map((room) => (
          <div
            key={room.id}
            className="flex-none basis-[76%] max-w-[272px] md:basis-[264px] md:max-w-[264px] snap-start flex"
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
    </section>
  );
}
