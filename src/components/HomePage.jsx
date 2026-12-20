import React, { useState, useRef, useMemo, memo } from 'react';
import {
  Search,
  Video,
  Zap,
  MessageCircle,
  ShieldCheck,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Play,
  MapPin,
  FileCheck2,
  Ban,
  Smartphone,
  Download,
  CheckCircle2,
  Compass,
  Building2,
  Clock
} from 'lucide-react';
import { usePwaInstall } from '../hooks/usePwaInstall';
import HomeVideoBackground from './HomeVideoBackground';

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Search by campus or budget',
    description: 'Filter by college, price range, and amenities like AC or No Landlord.',
    icon: Search
  },
  {
    step: '02',
    title: 'Watch real room tour videos',
    description: 'Check exact space, attached washroom, and electricity cost per unit.',
    icon: Video
  },
  {
    step: '03',
    title: 'WhatsApp the agent & move in',
    description: 'Confirm availability directly and lock in your room fast.',
    icon: MessageCircle
  }
];

const EXPERIENCE_CARDS = [
  {
    id: 'video-verified',
    title: '100% Video Verified',
    description: 'Every room features a 3-part walkthrough of the Sleeping Room, Kitchen, and Washing Room.',
    icon: Video
  },
  {
    id: 'c-form',
    title: 'C-Form Provided (International Friendly)',
    description: 'Verified properties supporting C-Form registration for international university students.',
    icon: FileCheck2
  },
  {
    id: 'electricity',
    title: 'Exact Electricity Rates',
    description: 'See exact monthly rent and per-unit electricity rates (₹/unit) upfront with zero surprises.',
    icon: Zap
  },
  {
    id: 'no-brokerage',
    title: 'No Hidden Brokerage',
    description: 'Skip spammy listings and mystery charges. What you see on the card is what you pay.',
    icon: Ban
  },
  {
    id: 'whatsapp',
    title: 'Direct Agent WhatsApp',
    description: 'Message verified campus agents directly on WhatsApp to visit or reserve immediately.',
    icon: MessageCircle
  },
  {
    id: 'pwa-app',
    title: 'Fast PWA App Experience',
    description: 'Install Off-Campus directly to your home screen for instant, full-screen room browsing.',
    icon: Smartphone,
    isInstallCard: true
  }
];

const CARD_SHADOW_STYLE = { boxShadow: 'var(--oc-card-shadow)' };

function HomePage({
  listings = [],
  recentRooms = [],
  loading = false,
  onNavigateRooms,
  onOpenBecomeAgent,
  onOpenAuthModal,
  onOpenAddModal,
  isAuthenticated = false,
  canViewAllRooms = false
}) {
  const [heroQuery, setHeroQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [installFeedback, setInstallFeedback] = useState('');
  const carouselRef = useRef(null);
  const { isInstalled, isIos, triggerInstall } = usePwaInstall();

  const handleHeroSearch = (e) => {
    e.preventDefault();
    onNavigateRooms({ q: heroQuery.trim() });
  };

  const scrollCarousel = (direction) => {
    const el = carouselRef.current;
    if (!el) return;
    const step = Math.max(280, Math.round(el.clientWidth * 0.75));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const handleInstallButton = async () => {
    const res = await triggerInstall();
    if (res.outcome === 'accepted') {
      setInstallFeedback('Off-Campus installed! Launch it from your home screen.');
    } else if (res.outcome === 'already_installed') {
      setInstallFeedback('Off-Campus is already installed on this device.');
    } else if (res.outcome === 'ios_guide') {
      setInstallFeedback('In Safari: tap Share → Add to Home Screen → Add.');
    } else if (res.outcome === 'manual_guide') {
      setInstallFeedback('Open browser menu (⋮) → Install Off-Campus / Add to Home Screen.');
    }
  };

  // Reconcile recently visited rooms from localStorage against live listings when loaded
  const visibleRecentRooms = useMemo(() => {
    if (!Array.isArray(recentRooms) || recentRooms.length === 0) return [];
    if (loading && listings.length === 0) return recentRooms;

    const liveMap = new Map(listings.map((item) => [item.id, item]));
    return recentRooms
      .filter((item) => liveMap.has(item.id))
      .map((item) => {
        const live = liveMap.get(item.id);
        return {
          ...item,
          title: live.title || item.title,
          address: live.address || item.address,
          rentAmount: live.rentAmount ?? item.rentAmount,
          electricityPerUnit: live.electricityPerUnit ?? item.electricityPerUnit,
          thumbnail: (Array.isArray(live.images) && live.images[0]) || item.thumbnail || '/hero-student-room.jpg',
          status: live.status || item.status
        };
      });
  }, [recentRooms, listings, loading]);

  const featuredRooms = listings.slice(0, 10);

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#FFFFFF] dark:bg-[#0B1120] text-[#1F2937] dark:text-[#F8FAFC] font-['Plus_Jakarta_Sans','Inter',sans-serif] transition-colors duration-200">
      {/* ====================================================================
          1. HERO SECTION — Full-Width Live Video Backdrop + Scrim + Solid Pill Search
         ==================================================================== */}
      <section className="relative w-full h-[460px] md:h-[540px] overflow-hidden">
        {/* Live Looping Apartment Video + Warm Poster Fallback + Dark Scrim (rgba(0,0,0,0.35 -> 0.45)) */}
        <HomeVideoBackground src="/background.mp4" poster="/hero-student-room.jpg" isActive />

        {/* Centered Hero Content Stack */}
        <div className="relative z-10 flex flex-col items-center justify-center h-full text-center px-4 max-w-4xl mx-auto">
          <h1
            className="text-[28px] sm:text-[32px] md:text-[44px] lg:text-[48px] font-bold leading-[1.15] tracking-[-0.02em] text-[#FFFFFF] mb-6 max-w-3xl"
            style={{ textShadow: '0 2px 12px rgba(0, 0, 0, 0.35)' }}
          >
            Find verified student PGs &amp; rooms with real video tours.
          </h1>

          {/* Solid Floating Pill Search Bar (Light: #FFFFFF | Dark: #141D2F, zero glassmorphism) */}
          <form
            onSubmit={handleHeroSearch}
            role="search"
            aria-label="Search student rooms"
            className="w-full max-w-2xl"
          >
            <div
              className="w-full bg-[#FFFFFF] dark:bg-[#141D2F] rounded-full p-2 pl-5 sm:pl-6 flex items-center gap-2 border border-[#EBEBEB] dark:border-[#1E293B] transition-colors duration-200"
              style={{ boxShadow: '0 12px 32px rgba(0, 0, 0, 0.16)' }}
            >
              <div className="relative flex-1 min-w-0 flex items-center">
                {!heroQuery && !searchFocused && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center text-[15px] sm:text-[16px] text-[#6B7280] dark:text-[#94A3B8] truncate pr-2"
                  >
                    Search by&nbsp;
                    <strong className="font-bold text-[#111827] dark:text-[#F8FAFC]">College, Area, or Room Type...</strong>
                  </span>
                )}
                <input
                  type="text"
                  value={heroQuery}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setSearchFocused(false)}
                  onChange={(e) => setHeroQuery(e.target.value)}
                  placeholder={searchFocused ? 'Search by College, Area, or Room Type...' : ''}
                  aria-label="Search by College, Area, or Room Type"
                  className="w-full min-w-0 bg-transparent text-[#111827] dark:text-[#F8FAFC] placeholder-[#6B7280] dark:placeholder-[#94A3B8] text-[15px] sm:text-[16px] font-medium focus:outline-none py-1.5"
                />
              </div>

              <button
                type="submit"
                aria-label="Search rooms"
                title="Search rooms"
                className="h-11 w-11 md:h-12 md:w-12 rounded-full bg-[#ED3A56] hover:bg-[#D62844] active:scale-95 text-[#FFFFFF] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <Search className="w-5 h-5 text-[#FFFFFF] stroke-[2.5]" />
              </button>
            </div>
          </form>

          {/* Trust Strip (Directly Below Search Bar) */}
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 md:gap-6 mt-5 text-[13px] md:text-[14px] text-[#FFFFFF] font-medium">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#00B67A] shrink-0" />
              <span>Verified Video Tours</span>
            </span>
            <span
              className="h-4 w-px hidden md:block"
              style={{ backgroundColor: 'rgba(255, 255, 255, 0.4)' }}
              aria-hidden="true"
            />
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#00B67A] shrink-0" />
              <span>Exact Electricity Rates</span>
            </span>
            <span
              className="h-4 w-px hidden md:block"
              style={{ backgroundColor: 'rgba(255, 255, 255, 0.4)' }}
              aria-hidden="true"
            />
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#00B67A] shrink-0" />
              <span>Direct WhatsApp Agents</span>
            </span>
          </div>
        </div>
      </section>

      {/* ====================================================================
          2. "WELCOME BACK" — RECENTLY VISITED ROOMS (from localStorage)
         ==================================================================== */}
      <section aria-labelledby="welcome-back-heading" className="pt-12 pb-8 px-4 sm:px-6 max-w-7xl mx-auto">
        <div className="flex items-end justify-between gap-3 mb-5">
          <div>
            <h2
              id="welcome-back-heading"
              className="text-[24px] md:text-[28px] font-bold tracking-[-0.015em] text-[#1F2937] dark:text-[#F8FAFC] leading-tight"
            >
              Welcome back
            </h2>
            <p className="text-[14px] md:text-[15px] text-[#6B7280] dark:text-[#94A3B8] mt-1">
              Pick up right where you left off with rooms you recently watched.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateRooms({})}
            className="inline-flex items-center gap-1 text-[14px] font-bold text-[#ED3A56] hover:text-[#D62844] dark:hover:text-[#FB7185] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <span>Explore Rooms →</span>
          </button>
        </div>

        {visibleRecentRooms.length === 0 ? (
          <div
            className="rounded-2xl bg-[#FFFFFF] dark:bg-[#141D2F] border border-[#EBEBEB] dark:border-[#1E293B] p-6 sm:p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-colors"
            style={CARD_SHADOW_STYLE}
          >
            <div className="flex items-start gap-3.5">
              <div className="h-11 w-11 rounded-2xl bg-[#F9FAFB] dark:bg-[#0F172A] border border-[#EBEBEB] dark:border-[#1E293B] flex items-center justify-center text-[#00B67A] dark:text-[#34D399] shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-[16px] font-bold text-[#1F2937] dark:text-[#F8FAFC]">
                  No recently visited rooms yet
                </h3>
                <p className="text-[14px] text-[#6B7280] dark:text-[#94A3B8] mt-0.5 leading-relaxed">
                  Watch a room&apos;s 3-part video tour and it will appear right here so you can revisit it anytime.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigateRooms({})}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#ED3A56] hover:bg-[#D62844] text-[#FFFFFF] text-[14px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Start Exploring Rooms</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleRecentRooms.map((room) => (
              <article
                key={room.id}
                onClick={() => onNavigateRooms({ roomId: room.id })}
                className="group rounded-2xl bg-[#FFFFFF] dark:bg-[#141D2F] border border-[#EBEBEB] dark:border-[#1E293B] hover:border-[#D1D5DB] dark:hover:border-[#334155] p-3.5 flex items-center gap-3.5 transition-all cursor-pointer"
                style={CARD_SHADOW_STYLE}
              >
                <div className="relative h-20 w-24 rounded-xl overflow-hidden bg-[#F3F4F6] dark:bg-[#0F172A] shrink-0 border border-[#EBEBEB] dark:border-[#1E293B]">
                  <img
                    src={room.thumbnail || '/hero-student-room.jpg'}
                    alt={room.title}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="absolute bottom-1.5 right-1.5 h-6 w-6 rounded-full bg-[#1F2937] dark:bg-[#0B1120] text-[#FFFFFF] flex items-center justify-center">
                    <Play className="w-3 h-3 fill-current" />
                  </span>
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[15px] font-bold text-[#1F2937] dark:text-[#F8FAFC] truncate group-hover:text-[#ED3A56] dark:group-hover:text-[#FB7185] transition-colors">
                      {room.title}
                    </h3>
                  </div>

                  {room.address && (
                    <p className="text-[13px] text-[#6B7280] dark:text-[#94A3B8] flex items-center gap-1 truncate">
                      <MapPin className="w-3.5 h-3.5 text-[#00B67A] dark:text-[#34D399] shrink-0" />
                      <span className="truncate">{room.address}</span>
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-2 text-[13px]">
                      <span className="font-bold text-[#1F2937] dark:text-[#F8FAFC]">
                        ₹{Number(room.rentAmount).toLocaleString()}/mo
                      </span>
                      <span className="text-[#EBEBEB] dark:text-[#334155]">•</span>
                      <span className="text-[#6B7280] dark:text-[#94A3B8] font-medium">
                        ₹{room.electricityPerUnit ?? 8}/unit
                      </span>
                    </div>
                    <span className="text-[12px] font-bold text-[#ED3A56] dark:text-[#FB7185] shrink-0 whitespace-nowrap">
                      View Tour →
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* ====================================================================
            3. "RECOMMENDED FOR YOU" — HORIZONTAL ROOM PREVIEW CAROUSEL
           ==================================================================== */}
        <div className="mt-12 space-y-5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="text-[24px] md:text-[28px] font-bold tracking-[-0.015em] text-[#1F2937] dark:text-[#F8FAFC] leading-tight">
                Recommended for you
              </h2>
              <p className="text-[14px] md:text-[15px] text-[#6B7280] dark:text-[#94A3B8] mt-1">
                Verified student rooms with real 3-part video walkthroughs and upfront bills.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {featuredRooms.length > 1 && (
                <div className="hidden md:flex items-center gap-1.5 mr-1">
                  <button
                    type="button"
                    onClick={() => scrollCarousel(-1)}
                    aria-label="Scroll recommended rooms left"
                    className="h-9 w-9 rounded-full bg-[#FFFFFF] dark:bg-[#141D2F] hover:bg-[#F9FAFB] dark:hover:bg-[#1E293B] border border-[#EBEBEB] dark:border-[#1E293B] flex items-center justify-center text-[#1F2937] dark:text-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollCarousel(1)}
                    aria-label="Scroll recommended rooms right"
                    className="h-9 w-9 rounded-full bg-[#FFFFFF] dark:bg-[#141D2F] hover:bg-[#F9FAFB] dark:hover:bg-[#1E293B] border border-[#EBEBEB] dark:border-[#1E293B] flex items-center justify-center text-[#1F2937] dark:text-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => onNavigateRooms({})}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[14px] font-bold text-[#ED3A56] hover:bg-[#FEF2F2] dark:hover:bg-[#4C0519] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>See all →</span>
              </button>
            </div>
          </div>

          {loading ? (
            <div className="flex gap-5 overflow-x-auto scrollbar-none pb-2">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="shrink-0 w-[285px] sm:w-[320px] rounded-2xl bg-[#FFFFFF] dark:bg-[#141D2F] border border-[#EBEBEB] dark:border-[#1E293B] overflow-hidden animate-pulse"
                  style={CARD_SHADOW_STYLE}
                >
                  <div className="h-44 bg-[#F3F4F6] dark:bg-[#1E293B]" />
                  <div className="p-4 space-y-2.5">
                    <div className="h-4 w-2/3 rounded bg-[#F3F4F6] dark:bg-[#1E293B]" />
                    <div className="h-3 w-1/2 rounded bg-[#F3F4F6] dark:bg-[#1E293B]" />
                    <div className="h-10 w-full rounded-full bg-[#F3F4F6] dark:bg-[#1E293B] mt-3" />
                  </div>
                </div>
              ))}
            </div>
          ) : featuredRooms.length === 0 ? (
            <div
              className="rounded-2xl bg-[#FFFFFF] dark:bg-[#141D2F] border border-[#EBEBEB] dark:border-[#1E293B] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
              style={CARD_SHADOW_STYLE}
            >
              <div className="flex items-start gap-3.5">
                <div className="h-11 w-11 rounded-2xl bg-[#ECFDF5] dark:bg-[#064E3B] border border-[#00B67A]/30 flex items-center justify-center text-[#00B67A] dark:text-[#34D399] shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-[16px] font-bold text-[#1F2937] dark:text-[#F8FAFC]">
                    Fresh verified room tours are arriving
                  </h3>
                  <p className="text-[14px] text-[#6B7280] dark:text-[#94A3B8] mt-1 max-w-lg">
                    Open the Room Tours portal to check live availability or post a new 3-part video walkthrough.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateRooms({})}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#ED3A56] hover:bg-[#D62844] text-[#FFFFFF] text-[14px] font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Explore Rooms</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div
              ref={carouselRef}
              className="flex gap-5 overflow-x-auto scrollbar-none pb-3 -mx-1 px-1 snap-x snap-mandatory carousel-track"
            >
              {featuredRooms.map((room) => {
                const isBooked = room.isBooked === true || (room.status && room.status !== 'available');
                const hasVideo = Boolean(
                  room.videoUrl ||
                    room.videoTree?.root?.url ||
                    room.videoTree?.left?.url ||
                    room.videoTree?.right?.url
                );
                const coverImg =
                  (Array.isArray(room.images) && room.images[0]) || '/hero-student-room.jpg';
                const amenityTags = [
                  ...(Array.isArray(room.customCategories) ? room.customCategories.slice(0, 2) : []),
                  room.landlordAtPG === false ? 'No Landlord' : null,
                  room.electricityBackup ? 'Power Backup' : null,
                  room.acRoom ? 'AC Room' : null,
                  room.waterGeyser ? 'Geyser' : null
                ]
                  .filter(Boolean)
                  .filter((tag, idx, arr) => arr.indexOf(tag) === idx)
                  .slice(0, 3);

                return (
                  <article
                    key={room.id}
                    onClick={() => onNavigateRooms({ roomId: room.id })}
                    className="group snap-start shrink-0 w-[285px] sm:w-[325px] rounded-2xl bg-[#FFFFFF] dark:bg-[#141D2F] border border-[#EBEBEB] dark:border-[#1E293B] hover:border-[#D1D5DB] dark:hover:border-[#334155] overflow-hidden transition-all duration-200 flex flex-col cursor-pointer"
                    style={CARD_SHADOW_STYLE}
                  >
                    {/* Crisp Rounded Thumbnail */}
                    <div className="relative h-48 w-full overflow-hidden bg-[#F3F4F6] dark:bg-[#0F172A]">
                      <img
                        src={coverImg}
                        alt={room.title}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />

                      {/* Solid Top Badges (No Glassmorphism) */}
                      <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] font-bold uppercase tracking-[0.04em] ${
                            isBooked && canViewAllRooms
                              ? 'bg-[#ED3A56] text-[#FFFFFF]'
                              : 'bg-[#00B67A] text-[#FFFFFF]'
                          }`}
                        >
                          {isBooked && canViewAllRooms ? (room.status || 'Booked') : 'AVAILABLE'}
                        </span>

                        {hasVideo && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] font-bold bg-[#1F2937] dark:bg-[#0B1120] text-[#FFFFFF]">
                            <Play className="w-3 h-3 fill-[#00B67A] text-[#00B67A]" />
                            <span>Tour Video</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Solid Card Body */}
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3.5 bg-[#FFFFFF] dark:bg-[#141D2F] transition-colors">
                      <div className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="flex items-baseline gap-1">
                            <span className="text-[20px] font-bold text-[#1F2937] dark:text-[#F8FAFC]">
                              ₹{Number(room.rentAmount).toLocaleString()}
                            </span>
                            <span className="text-[13px] font-normal text-[#6B7280] dark:text-[#94A3B8]">/mo</span>
                          </div>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F9FAFB] dark:bg-[#0F172A] border border-[#EBEBEB] dark:border-[#1E293B] text-[12px] font-semibold text-[#1F2937] dark:text-[#E2E8F0]">
                            <Zap className="w-3 h-3 text-[#00B67A] dark:text-[#34D399]" />
                            ₹{room.electricityPerUnit ?? 8}/unit
                          </span>
                        </div>

                        <h3 className="text-[16px] font-bold text-[#1F2937] dark:text-[#F8FAFC] truncate group-hover:text-[#ED3A56] dark:group-hover:text-[#FB7185] transition-colors">
                          {room.title}
                        </h3>

                        {room.address && (
                          <p className="text-[13px] text-[#6B7280] dark:text-[#94A3B8] flex items-center gap-1 truncate">
                            <MapPin className="w-3.5 h-3.5 text-[#00B67A] dark:text-[#34D399] shrink-0" />
                            <span className="truncate">{room.address}</span>
                          </p>
                        )}

                        {amenityTags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1.5">
                            {amenityTags.map((tag) => (
                              <span
                                key={tag}
                                className="px-2.5 py-0.5 rounded-full text-[12px] font-medium bg-[#F9FAFB] dark:bg-[#0F172A] text-[#6B7280] dark:text-[#CBD5E1] border border-[#EBEBEB] dark:border-[#1E293B]"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onNavigateRooms({ roomId: room.id });
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-[#ED3A56] hover:bg-[#D62844] text-[#FFFFFF] text-[13px] font-bold transition-colors cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>View Room Tour</span>
                      </button>
                    </div>
                  </article>
                );
              })}

              {/* Trailing "Explore All" Solid Card */}
              <button
                type="button"
                onClick={() => onNavigateRooms({})}
                className="snap-start shrink-0 w-[230px] sm:w-[250px] rounded-2xl bg-[#FFFFFF] dark:bg-[#141D2F] hover:bg-[#F9FAFB] dark:hover:bg-[#182235] border border-[#EBEBEB] dark:border-[#1E293B] hover:border-[#ED3A56] dark:hover:border-[#ED3A56] p-6 flex flex-col items-center justify-center text-center gap-3 transition-colors cursor-pointer group"
                style={CARD_SHADOW_STYLE}
              >
                <div className="h-12 w-12 rounded-full bg-[#ECFDF5] dark:bg-[#064E3B] border border-[#00B67A]/30 flex items-center justify-center text-[#00B67A] dark:text-[#34D399]">
                  <Compass className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-[15px] font-bold text-[#1F2937] dark:text-[#F8FAFC]">Explore All Rooms</p>
                  <p className="text-[13px] text-[#6B7280] dark:text-[#94A3B8] mt-1">
                    Filter by rent, amenities &amp; 3-part videos
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-[13px] font-bold text-[#ED3A56] dark:text-[#FB7185]">
                  <span>See all rooms</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* ====================================================================
          4. KEY METRICS BAR, 3 EASY STEPS, WHY OFF-CAMPUS & CTA (Solid Light / Dark)
         ==================================================================== */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12 sm:space-y-16 pb-14 pt-4">
        {/* Key Metrics Bar */}
        <section aria-label="Key platform pillars">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div
              className="p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#141D2F] border border-[#EBEBEB] dark:border-[#1E293B] flex items-start gap-4 transition-colors"
              style={CARD_SHADOW_STYLE}
            >
              <div className="h-11 w-11 rounded-2xl bg-[#ECFDF5] dark:bg-[#064E3B] border border-[#00B67A]/25 flex items-center justify-center text-[#00B67A] dark:text-[#34D399] shrink-0">
                <Video className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-[16px] font-bold text-[#1F2937] dark:text-[#F8FAFC]">
                  Verified Video Tours
                </h3>
                <p className="text-[14px] text-[#6B7280] dark:text-[#94A3B8] mt-1 leading-relaxed">
                  Real walkthroughs, no fake photos. Inspect the sleeping room, kitchen, and washroom before visiting.
                </p>
              </div>
            </div>

            <div
              className="p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#141D2F] border border-[#EBEBEB] dark:border-[#1E293B] flex items-start gap-4 transition-colors"
              style={CARD_SHADOW_STYLE}
            >
              <div className="h-11 w-11 rounded-2xl bg-[#ECFDF5] dark:bg-[#064E3B] border border-[#00B67A]/25 flex items-center justify-center text-[#00B67A] dark:text-[#34D399] shrink-0">
                <Zap className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-[16px] font-bold text-[#1F2937] dark:text-[#F8FAFC]">
                  Exact Cost Clarity
                </h3>
                <p className="text-[14px] text-[#6B7280] dark:text-[#94A3B8] mt-1 leading-relaxed">
                  Monthly rent + electricity rate per unit upfront so you can budget every rupee clearly.
                </p>
              </div>
            </div>

            <div
              className="p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#141D2F] border border-[#EBEBEB] dark:border-[#1E293B] flex items-start gap-4 transition-colors"
              style={CARD_SHADOW_STYLE}
            >
              <div className="h-11 w-11 rounded-2xl bg-[#ECFDF5] dark:bg-[#064E3B] border border-[#00B67A]/25 flex items-center justify-center text-[#00B67A] dark:text-[#34D399] shrink-0">
                <MessageCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-[16px] font-bold text-[#1F2937] dark:text-[#F8FAFC]">
                  Direct WhatsApp Connect
                </h3>
                <p className="text-[14px] text-[#6B7280] dark:text-[#94A3B8] mt-1 leading-relaxed">
                  Talk straight to verified campus agents — zero broker spam, instant answers.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Book Your Room in 3 Easy Steps */}
        <section
          aria-labelledby="steps-heading"
          className="rounded-2xl bg-[#FFFFFF] dark:bg-[#141D2F] border border-[#EBEBEB] dark:border-[#1E293B] p-6 sm:p-8 lg:p-10 transition-colors"
          style={CARD_SHADOW_STYLE}
        >
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.04em] text-[#00B67A] dark:text-[#34D399]">
              <ShieldCheck className="w-4 h-4" />
              <span>Simple Student Flow</span>
            </span>
            <h2
              id="steps-heading"
              className="mt-2 text-[24px] md:text-[28px] font-bold tracking-[-0.015em] text-[#1F2937] dark:text-[#F8FAFC]"
            >
              Book Your Room in 3 Easy Steps
            </h2>
            <p className="mt-1.5 text-[14px] md:text-[16px] text-[#6B7280] dark:text-[#94A3B8]">
              From shortlisting near your campus to moving in — fast, visual, and completely transparent.
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 md:grid-cols-3 gap-5 relative">
            {HOW_IT_WORKS_STEPS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="relative p-5 rounded-2xl bg-[#F9FAFB] dark:bg-[#0F172A] border border-[#EBEBEB] dark:border-[#1E293B] flex flex-col gap-3.5 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="h-10 w-10 rounded-xl bg-[#FFFFFF] dark:bg-[#141D2F] border border-[#EBEBEB] dark:border-[#1E293B] flex items-center justify-center text-[#00B67A] dark:text-[#34D399]">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[12px] font-bold uppercase tracking-[0.04em] px-3 py-1 rounded-full bg-[#FFFFFF] dark:bg-[#141D2F] text-[#1F2937] dark:text-[#E2E8F0] border border-[#EBEBEB] dark:border-[#1E293B]">
                      Step {item.step}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-[16px] font-bold text-[#1F2937] dark:text-[#F8FAFC]">
                      {item.title}
                    </h3>
                    <p className="text-[14px] text-[#6B7280] dark:text-[#94A3B8] mt-1.5 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                  {idx < HOW_IT_WORKS_STEPS.length - 1 && (
                    <div
                      aria-hidden="true"
                      className="hidden md:flex absolute -right-3.5 top-1/2 -translate-y-1/2 z-10 h-7 w-7 rounded-full bg-[#FFFFFF] dark:bg-[#141D2F] border border-[#EBEBEB] dark:border-[#1E293B] items-center justify-center text-[#00B67A] dark:text-[#34D399]"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Why Students Choose Off-Campus (2x3 Grid + Install App Trigger) */}
        <section aria-labelledby="why-offcampus-heading" className="space-y-6">
          <div className="max-w-2xl">
            <h2
              id="why-offcampus-heading"
              className="text-[24px] md:text-[28px] font-bold tracking-[-0.015em] text-[#1F2937] dark:text-[#F8FAFC]"
            >
              Why students choose Off-Campus
            </h2>
            <p className="mt-1.5 text-[14px] md:text-[16px] text-[#6B7280] dark:text-[#94A3B8]">
              Built for university life — honest tours, upfront bills, and international C-Form support.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {EXPERIENCE_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.id}
                  className="p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#141D2F] border border-[#EBEBEB] dark:border-[#1E293B] hover:border-[#D1D5DB] dark:hover:border-[#334155] transition-colors flex flex-col justify-between gap-4"
                  style={CARD_SHADOW_STYLE}
                >
                  <div className="space-y-3">
                    <div className="h-10 w-10 rounded-xl bg-[#ECFDF5] dark:bg-[#064E3B] border border-[#00B67A]/25 flex items-center justify-center text-[#00B67A] dark:text-[#34D399]">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-[16px] font-bold text-[#1F2937] dark:text-[#F8FAFC]">
                        {card.title}
                      </h3>
                      <p className="text-[14px] text-[#6B7280] dark:text-[#94A3B8] mt-1.5 leading-relaxed">
                        {card.description}
                      </p>
                    </div>
                  </div>

                  {card.isInstallCard && (
                    <div className="space-y-2 pt-1">
                      <button
                        type="button"
                        onClick={handleInstallButton}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#ED3A56] hover:bg-[#D62844] text-[#FFFFFF] text-[13px] font-bold transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isInstalled
                            ? 'App Installed'
                            : isIos
                            ? 'Install App (iOS Guide)'
                            : 'Install App'}
                        </span>
                      </button>
                      {installFeedback && (
                        <p className="text-[12px] font-medium text-[#00B67A] dark:text-[#34D399] leading-snug">
                          {installFeedback}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Final Call-to-Action Banner */}
        <section aria-labelledby="final-cta-heading">
          <div
            className="rounded-2xl bg-[#F9FAFB] dark:bg-[#141D2F] border border-[#EBEBEB] dark:border-[#1E293B] p-8 sm:p-10 lg:p-12 text-center transition-colors"
            style={CARD_SHADOW_STYLE}
          >
            <div className="max-w-xl mx-auto space-y-4">
              <h2
                id="final-cta-heading"
                className="text-[24px] md:text-[32px] font-bold tracking-[-0.02em] text-[#1F2937] dark:text-[#F8FAFC]"
              >
                Ready to see your next room?
              </h2>
              <p className="text-[14px] md:text-[16px] text-[#6B7280] dark:text-[#94A3B8] leading-relaxed">
                Watch verified 3-part room tours, compare exact rent &amp; electricity rates, and connect with campus agents directly.
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigateRooms({})}
                  className="inline-flex items-center justify-center gap-2 px-7 sm:px-8 py-3.5 rounded-full bg-[#ED3A56] hover:bg-[#D62844] text-[#FFFFFF] font-bold text-[15px] transition-colors cursor-pointer"
                >
                  <span>Explore All Room Tours →</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* COMPACT SOLID FOOTER */}
      <footer className="border-t border-[#EBEBEB] dark:border-[#1E293B] bg-[#FFFFFF] dark:bg-[#0B1120] transition-colors duration-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col md:flex-row items-center justify-between gap-5">
          <div className="flex items-center gap-3">
            <img
              src="/off-campus-logo.png"
              alt="Off-Campus"
              className="w-9 h-9 rounded-full object-cover border border-[#EBEBEB] dark:border-[#1E293B]"
            />
            <div>
              <p className="text-[15px] font-bold text-[#1F2937] dark:text-[#F8FAFC] leading-none">
                Off-Campus
              </p>
              <p className="text-[12px] text-[#6B7280] dark:text-[#94A3B8] mt-1">
                Student Housing &amp; PG Video Tours
              </p>
            </div>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] font-semibold text-[#1F2937] dark:text-[#E2E8F0]">
            <button
              type="button"
              onClick={() => onNavigateRooms({})}
              className="hover:text-[#ED3A56] dark:hover:text-[#FB7185] transition-colors cursor-pointer"
            >
              Explore Rooms
            </button>
            <button
              type="button"
              onClick={onOpenBecomeAgent}
              className="hover:text-[#ED3A56] dark:hover:text-[#FB7185] transition-colors cursor-pointer"
            >
              Become an Agent
            </button>
            <button
              type="button"
              onClick={onOpenAddModal}
              className="hover:text-[#ED3A56] dark:hover:text-[#FB7185] transition-colors cursor-pointer"
            >
              Add Room Tour
            </button>
            {!isAuthenticated && (
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="hover:text-[#ED3A56] dark:hover:text-[#FB7185] transition-colors cursor-pointer"
              >
                Sign In
              </button>
            )}
            <a
              href="https://wa.me/919041543868?text=Hello%20Off-Campus%20Support,%20I%20need%20help%20finding%20a%20student%20room."
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#00B67A] dark:text-[#34D399] hover:underline"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp Support</span>
            </a>
          </nav>

          <p className="text-[12px] text-[#6B7280] dark:text-[#64748B]">
            © {new Date().getFullYear()} Off-Campus. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}

export default memo(HomePage);
