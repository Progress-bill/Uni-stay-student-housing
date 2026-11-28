import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import { 
  X, 
  Maximize2, 
  Minimize2, 
  MessageCircle, 
  Zap, 
  MapPin, 
  Building2,
  Bed,
  UtensilsCrossed,
  Bath,
  GitFork,
  VolumeX,
  Loader2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const CROSSFADE_MS = 300;

export default function VideoPlayerModal({ room, onClose }) {
  const { isAdmin, isAgent, user } = useAuth();
  const [isPip, setIsPip] = useState(false);
  const videoRefs = useRef([]);
  const rewindTimersRef = useRef({});
  const isClosingRef = useRef(false);

  // Derive tree structure (with backward compatibility)
  const videoTree = useMemo(() => {
    return room?.videoTree || {
      root: room?.videoUrl ? { id: 'sleeping_room', title: 'Sleeping Room', role: 'root', url: room.videoUrl } : null,
      left: null,
      right: null
    };
  }, [room]);

  // Flatten the 3-part tree into [rootVideoUrl, leftVideoUrl, rightVideoUrl]
  const playlist = useMemo(() => {
    const entries = [
      { key: 'root', title: videoTree.root?.title || 'Sleeping Room', url: videoTree.root?.url, barColor: 'bg-blue-500' },
      { key: 'left', title: videoTree.left?.title || 'Kitchen', url: videoTree.left?.url, barColor: 'bg-amber-500' },
      { key: 'right', title: videoTree.right?.title || 'Washing Room', url: videoTree.right?.url, barColor: 'bg-teal-500' }
    ];
    return entries.filter((item) => Boolean(item.url));
  }, [videoTree]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [bufferProgress, setBufferProgress] = useState({});
  const [playProgress, setPlayProgress] = useState(0);
  const [isBuffering, setIsBuffering] = useState(false);

  const safeActiveIndex = activeIndex < playlist.length ? activeIndex : 0;
  const activeClip = playlist[safeActiveIndex] || { key: 'root', title: 'Sleeping Room', url: room?.videoUrl };

  const clearRewindTimer = useCallback((index) => {
    if (rewindTimersRef.current[index]) {
      clearTimeout(rewindTimersRef.current[index]);
      delete rewindTimersRef.current[index];
    }
  }, []);

  const clearAllRewindTimers = useCallback(() => {
    Object.keys(rewindTimersRef.current).forEach((idx) => {
      clearTimeout(rewindTimersRef.current[idx]);
    });
    rewindTimersRef.current = {};
  }, []);

  // Rewind an inactive video back to 0 right after the crossfade completes so frame 0 never flashes
  const scheduleRewind = useCallback((index) => {
    clearRewindTimer(index);
    rewindTimersRef.current[index] = setTimeout(() => {
      delete rewindTimersRef.current[index];
      const vid = videoRefs.current[index];
      if (vid && !isClosingRef.current && vid.paused) {
        try {
          vid.currentTime = 0;
        } catch {
          // ignore before metadata loads
        }
      }
    }, CROSSFADE_MS + 40);
  }, [clearRewindTimer]);

  // Read browser buffered ranges for each pre-mounted video
  const updateClipBuffer = useCallback((index, videoEl) => {
    if (!videoEl || !videoEl.duration || !isFinite(videoEl.duration)) return;
    const { buffered, duration, currentTime } = videoEl;
    if (!buffered || buffered.length === 0) return;

    let bufferedEnd = 0;
    for (let i = 0; i < buffered.length; i++) {
      const start = buffered.start(i);
      const end = buffered.end(i);
      if (start <= currentTime + 0.5 && end > bufferedEnd) {
        bufferedEnd = end;
      }
    }
    if (bufferedEnd === 0) {
      bufferedEnd = buffered.end(buffered.length - 1);
    }

    const pct = Math.min(100, Math.max(0, Math.round((bufferedEnd / duration) * 100)));
    setBufferProgress((prev) => (prev[index] === pct ? prev : { ...prev, [index]: pct }));
  }, []);

  // Pause and reset currentTime to 0 on all pre-mounted video refs before exiting
  const stopAndCleanupAllVideos = useCallback(() => {
    clearAllRewindTimers();
    videoRefs.current.forEach((video) => {
      if (!video) return;
      video.pause();
      try {
        video.currentTime = 0;
      } catch {
        // ignore
      }
      video.removeAttribute('src');
      try {
        video.load();
      } catch {
        // ignore
      }
    });
  }, [clearAllRewindTimers]);

  const handleClose = useCallback(() => {
    isClosingRef.current = true;
    stopAndCleanupAllVideos();
    onClose();
  }, [onClose, stopAndCleanupAllVideos]);

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleClose]);

  // Global mount / unmount & page navigation cleanup across all pre-mounted videos
  useEffect(() => {
    isClosingRef.current = false;

    // Ensure all pre-mounted video elements have src & preload="auto" (also handles React StrictMode remount)
    playlist.forEach((item, idx) => {
      const vid = videoRefs.current[idx];
      if (!vid || !item.url) return;
      if (vid.getAttribute('src') !== item.url) {
        vid.setAttribute('src', item.url);
        try {
          vid.load();
        } catch {
          // ignore
        }
      }
    });

    const handlePageExit = () => {
      isClosingRef.current = true;
      stopAndCleanupAllVideos();
    };

    window.addEventListener('pagehide', handlePageExit);
    window.addEventListener('beforeunload', handlePageExit);

    return () => {
      window.removeEventListener('pagehide', handlePageExit);
      window.removeEventListener('beforeunload', handlePageExit);
      isClosingRef.current = true;
      stopAndCleanupAllVideos();
    };
  }, [playlist, stopAndCleanupAllVideos]);

  // Sync playback state whenever activeIndex changes
  useEffect(() => {
    if (isClosingRef.current) return;

    playlist.forEach((item, idx) => {
      const vid = videoRefs.current[idx];
      if (!vid) return;

      if (idx === safeActiveIndex) {
        clearRewindTimer(idx);
        if (item.url && vid.getAttribute('src') !== item.url) {
          vid.setAttribute('src', item.url);
          vid.load();
        }
        vid.muted = true;
        setIsBuffering(vid.readyState < 3);

        if (vid.paused) {
          vid.play().catch(() => {});
        }
        updateClipBuffer(idx, vid);
      } else {
        if (!vid.paused) {
          vid.pause();
        }
        if (vid.currentTime !== 0) {
          scheduleRewind(idx);
        }
      }
    });
  }, [safeActiveIndex, playlist, clearRewindTimer, scheduleRewind, updateClipBuffer]);

  // Sequential loop playback: advance activeIndex on end, wrapping index 2 -> index 0 continuously
  const handleVideoEnded = useCallback((endedIndex) => {
    if (isClosingRef.current || endedIndex !== safeActiveIndex || playlist.length === 0) return;

    if (playlist.length === 1) {
      const onlyVideo = videoRefs.current[0];
      if (onlyVideo) {
        onlyVideo.muted = true;
        onlyVideo.currentTime = 0;
        onlyVideo.play().catch(() => {});
      }
      setPlayProgress(0);
      return;
    }

    const nextIndex = (endedIndex + 1) % playlist.length;
    const nextVideo = videoRefs.current[nextIndex];
    const endedVideo = videoRefs.current[endedIndex];

    // Start the pre-buffered next video synchronously inside onEnded for zero black-screen lag
    clearRewindTimer(nextIndex);
    if (nextVideo) {
      nextVideo.muted = true;
      nextVideo.currentTime = 0;
      setIsBuffering(nextVideo.readyState < 3);
      nextVideo.play().catch(() => {});
    }

    if (endedVideo) {
      endedVideo.pause();
      scheduleRewind(endedIndex);
    }

    setPlayProgress(0);
    setActiveIndex(nextIndex);
  }, [safeActiveIndex, playlist.length, clearRewindTimer, scheduleRewind]);

  const handleSelectIndex = useCallback((targetIndex) => {
    if (isClosingRef.current || targetIndex < 0 || targetIndex >= playlist.length) return;

    const targetVideo = videoRefs.current[targetIndex];
    clearRewindTimer(targetIndex);

    if (targetIndex === safeActiveIndex) {
      if (targetVideo) {
        targetVideo.currentTime = 0;
        targetVideo.play().catch(() => {});
        setPlayProgress(0);
      }
      return;
    }

    const prevVideo = videoRefs.current[safeActiveIndex];
    if (targetVideo) {
      targetVideo.muted = true;
      targetVideo.currentTime = 0;
      setIsBuffering(targetVideo.readyState < 3);
      targetVideo.play().catch(() => {});
    }

    if (prevVideo) {
      prevVideo.pause();
      scheduleRewind(safeActiveIndex);
    }

    setPlayProgress(0);
    setActiveIndex(targetIndex);
  }, [safeActiveIndex, playlist.length, clearRewindTimer, scheduleRewind]);

  const handleSelectNodeKey = useCallback((nodeKey) => {
    const idx = playlist.findIndex((item) => item.key === nodeKey);
    if (idx !== -1) {
      handleSelectIndex(idx);
    }
  }, [playlist, handleSelectIndex]);

  const handleTimeUpdate = useCallback((index, e) => {
    const video = e.currentTarget;
    if (index !== safeActiveIndex || !video.duration || !isFinite(video.duration)) return;

    const pct = Math.min(100, Math.max(0, (video.currentTime / video.duration) * 100));
    setPlayProgress(pct);
    updateClipBuffer(index, video);
  }, [safeActiveIndex, updateClipBuffer]);

  if (!room || playlist.length === 0) return null;

  const nextIndex = playlist.length > 1 ? (safeActiveIndex + 1) % playlist.length : null;
  const nextClip = nextIndex !== null ? playlist[nextIndex] : null;
  const nextBufferPct = nextIndex !== null ? (bufferProgress[nextIndex] || 0) : 0;
  const isNextReady = Boolean(
    nextIndex !== null &&
    (nextBufferPct >= 10 || (videoRefs.current[nextIndex]?.readyState ?? 0) >= 3)
  );

  const formatPrice = (amt) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(amt);
  };

  const getWhatsAppUrl = () => {
    let msg = '';
    const sectionName = activeClip?.title || 'Sleeping Room';
    if (isAgent) {
      const agentIdentifier = user?.name ? `Agent ${user.name} (${user.phone})` : (user?.phone ? `Agent (${user.phone})` : 'an active House Agent');
      msg = `Hello Admin! I am ${agentIdentifier}. I reviewed the 3-part room tour (currently viewing: ${sectionName}) for "${room.title}" (Rent: ${formatPrice(room.rentAmount)}/mo). I have a client who wants this room and I am inquiring about the current room status — is it still vacant and available for my client to book?`;
    } else {
      msg = `Hello Admin! I am watching the ${sectionName} video tour of "${room.title}" (Rent: ${formatPrice(room.rentAmount)}/mo, Electricity: ₹${room.electricityPerUnit}/unit). I want to schedule a visit!`;
    }
    return `https://wa.me/919041543868?text=${encodeURIComponent(msg)}`;
  };

  return (
    <>
      {/* 1. Ultra-Visible Screen Exit Button (Pinned Top-Right on tablet/desktop backdrop, safe-area aware) */}
      {!isPip && (
        <button
          type="button"
          onClick={handleClose}
          className="hidden sm:flex fixed top-[calc(1rem+env(safe-area-inset-top))] right-[calc(1rem+env(safe-area-inset-right))] z-[70] min-h-[44px] min-w-[44px] h-12 w-12 rounded-full bg-slate-900/95 hover:bg-rose-600 text-white shadow-2xl border border-white/20 items-center justify-center transition-all hover:scale-110 active:scale-95 cursor-pointer backdrop-blur-md"
          title="Exit Video (Esc)"
          aria-label="Exit Video"
        >
          <X className="w-6 h-6" />
        </button>
      )}

      {/* Modal Backdrop (Dynamic mobile viewport height + safe-area insets) */}
      <div 
        onClick={(e) => {
          if (e.target === e.currentTarget && !isPip) handleClose();
        }}
        className={`fixed z-50 transition-all duration-300 ${
          isPip
            ? 'bottom-[calc(1rem+env(safe-area-inset-bottom))] right-3 left-3 sm:left-auto sm:right-6 sm:w-96 max-w-[calc(100vw-1.5rem)] shadow-2xl rounded-2xl overflow-hidden border border-slate-700/50'
            : 'inset-0 h-[100dvh] min-h-[100dvh] bg-black/95 backdrop-blur-md flex items-center justify-center sm:p-4 md:p-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] overflow-y-auto'
        }`}
      >
        <div 
          className={`bg-slate-950 text-white overflow-hidden shadow-2xl flex flex-col border-slate-800 ${
            isPip
              ? 'w-full rounded-2xl border'
              : 'w-full h-full sm:h-auto max-w-4xl sm:max-h-[94dvh] sm:my-auto sm:rounded-3xl sm:border overflow-y-auto'
          }`}
        >
          {/* 2. Video Header Bar (Sticky Top, safe-area padded & 44px touch targets) */}
          <div className="sticky top-0 z-30 flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 sm:py-3 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 shrink-0">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500 animate-ping shrink-0" />
              <span className="text-xs sm:text-sm font-bold truncate text-slate-100">
                {room.title}
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-600/25 text-blue-300 border border-blue-500/30 shrink-0 max-w-[120px] sm:max-w-none truncate">
                <GitFork className="w-2.5 h-2.5 rotate-180 shrink-0" />
                <span className="truncate">{activeClip?.title || 'Tour'}</span>
              </span>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsPip(!isPip)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer border border-transparent hover:border-slate-700"
                title={isPip ? 'Expand' : 'Picture-in-Picture Mini View'}
                aria-label={isPip ? 'Expand video' : 'Minimize video'}
              >
                {isPip ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center gap-1.5 px-3 rounded-xl bg-slate-800 hover:bg-rose-600 active:scale-95 text-white text-xs font-bold transition-all cursor-pointer border border-slate-700 hover:border-rose-500 shadow-sm"
                title="Exit Video"
                aria-label="Exit Video"
              >
                <X className="w-4 h-4 shrink-0" />
                <span className="text-xs">Exit</span>
              </button>
            </div>
          </div>

          {/* Tree Navigation Selector Bar (44px touch targets, wraps cleanly on narrow mobile) */}
          <div className="bg-slate-950/90 border-b border-slate-800/80 px-2.5 sm:px-3 py-2 shrink-0">
            <div className="grid grid-cols-3 gap-1.5 w-full max-w-2xl mx-auto">
              {/* Left Child: Kitchen */}
              <button
                type="button"
                onClick={() => handleSelectNodeKey('left')}
                disabled={!videoTree.left?.url}
                className={`min-h-[44px] flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed min-w-0 ${
                  activeClip.key === 'left'
                    ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30 ring-1 ring-amber-400'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
                }`}
              >
                <UtensilsCrossed className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">
                  <span className="sm:hidden">Kitchen</span>
                  <span className="hidden sm:inline">Kitchen (Left)</span>
                </span>
              </button>

              {/* Root Node: Sleeping Room */}
              <button
                type="button"
                onClick={() => handleSelectNodeKey('root')}
                disabled={!videoTree.root?.url}
                className={`min-h-[44px] flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-black transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed min-w-0 ${
                  activeClip.key === 'root'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 ring-1 ring-blue-400'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
                }`}
              >
                <Bed className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span className="truncate">
                  <span className="sm:hidden">Bedroom</span>
                  <span className="hidden sm:inline">Sleeping Room (Root)</span>
                </span>
              </button>

              {/* Right Child: Washing Room */}
              <button
                type="button"
                onClick={() => handleSelectNodeKey('right')}
                disabled={!videoTree.right?.url}
                className={`min-h-[44px] flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed min-w-0 ${
                  activeClip.key === 'right'
                    ? 'bg-teal-600 text-white shadow-md shadow-teal-600/30 ring-1 ring-teal-400'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
                }`}
              >
                <Bath className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                <span className="truncate">
                  <span className="sm:hidden">Washroom</span>
                  <span className="hidden sm:inline">Washing Room (Right)</span>
                </span>
              </button>
            </div>
          </div>

          {/* 3. Pre-Mounted Crossfade Video Container (Responsive dynamic height, zero cropping/overflow) */}
          <div
            className={`relative w-full bg-black flex items-center justify-center overflow-hidden ${
              isPip ? 'h-[200px]' : 'flex-1 min-h-[240px] max-h-[54dvh] sm:flex-none sm:h-[min(58dvh,540px)]'
            }`}
          >
            {playlist.map((clip, index) => {
              const isActive = index === safeActiveIndex;

              return (
                <video
                  key={`${clip.key}-${index}`}
                  ref={(el) => {
                    videoRefs.current[index] = el;
                  }}
                  src={clip.url}
                  controls={isActive}
                  autoPlay={isActive}
                  muted
                  playsInline
                  webkit-playsinline="true"
                  x5-playsinline="true"
                  preload="auto"
                  tabIndex={isActive ? 0 : -1}
                  aria-hidden={!isActive}
                  onEnded={() => handleVideoEnded(index)}
                  onTimeUpdate={(e) => handleTimeUpdate(index, e)}
                  onProgress={(e) => updateClipBuffer(index, e.currentTarget)}
                  onLoadedData={(e) => updateClipBuffer(index, e.currentTarget)}
                  onCanPlay={(e) => {
                    updateClipBuffer(index, e.currentTarget);
                    if (index === safeActiveIndex) setIsBuffering(false);
                  }}
                  onCanPlayThrough={(e) => {
                    updateClipBuffer(index, e.currentTarget);
                    if (index === safeActiveIndex) setIsBuffering(false);
                  }}
                  onPlaying={() => {
                    if (index === safeActiveIndex) setIsBuffering(false);
                  }}
                  onWaiting={() => {
                    if (index === safeActiveIndex) setIsBuffering(true);
                  }}
                  className={`absolute inset-0 w-full h-full object-contain bg-black transition-opacity duration-300 ${
                    isActive
                      ? 'opacity-100 z-10'
                      : 'opacity-0 z-0 pointer-events-none'
                  }`}
                >
                  Your browser does not support the video tag.
                </video>
              );
            })}

            {/* Subtle Buffering Indicator (only shown when network stalls on active clip) */}
            {isBuffering && (
              <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
                <div className="h-11 w-11 rounded-full bg-black/70 backdrop-blur-md border border-white/15 flex items-center justify-center shadow-xl">
                  <Loader2 className="w-5 h-5 text-white animate-spin" />
                </div>
              </div>
            )}

            {/* Muted Tour Badge Indicator */}
            <div className="absolute top-3 left-3 z-20 pointer-events-none">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-black/70 backdrop-blur-md text-slate-200 border border-white/10 shadow-sm">
                <VolumeX className="w-3.5 h-3.5 text-amber-400" />
                <span>Muted Walkthrough</span>
              </span>
            </div>
          </div>

          {/* Continuous Tour Progress & Pre-Buffer Strip (Non-Blocking, Safe-Area Aware) */}
          {playlist.length > 1 && (
            <div className="bg-slate-950 border-t border-slate-800/80 px-3 py-1.5 shrink-0">
              <div className="flex items-center gap-1.5">
                {playlist.map((clip, idx) => {
                  const isCurrent = idx === safeActiveIndex;
                  const isCompleted = safeActiveIndex > idx;
                  const bufferedPct = bufferProgress[idx] || 0;
                  const playedPct = isCurrent ? playProgress : isCompleted ? 100 : 0;

                  return (
                    <button
                      key={clip.key}
                      type="button"
                      onClick={() => handleSelectIndex(idx)}
                      title={`${clip.title} — Buffered ${bufferedPct}%`}
                      className="flex-1 py-2 group text-left cursor-pointer focus:outline-none"
                    >
                      <div className="relative h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        {/* Buffered track */}
                        <div
                          className="absolute inset-y-0 left-0 bg-slate-500/75 transition-all duration-300"
                          style={{ width: `${bufferedPct}%` }}
                        />
                        {/* Active / Played track */}
                        <div
                          className={`absolute inset-y-0 left-0 ${clip.barColor} transition-all duration-150`}
                          style={{ width: `${playedPct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
              {!isPip && nextClip && (
                <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-400 pb-0.5 px-0.5">
                  <span className="font-semibold text-slate-300 truncate">
                    Playing {safeActiveIndex + 1}/{playlist.length}: {activeClip.title}
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    <span>Up next: <strong className="text-slate-200">{nextClip.title}</strong></span>
                    <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                      isNextReady
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-slate-800 text-slate-400 border border-slate-700'
                    }`}>
                      {isNextReady
                        ? (nextBufferPct > 0 ? `Buffered ${nextBufferPct}%` : 'Ready')
                        : 'Buffering…'}
                    </span>
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Video Details Bar (Safe-area bottom padded, mobile stacked CTAs) */}
          {!isPip && (
            <div className="p-3.5 sm:p-5 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-5 bg-slate-900 border-t border-slate-800 space-y-3 shrink-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-xl sm:text-2xl font-black text-white">
                      {formatPrice(room.rentAmount)}
                    </span>
                    <span className="text-xs text-slate-400">/ month</span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-400 bg-amber-400/10 border border-amber-400/20 px-2 py-0.5 rounded-md">
                      <Zap className="w-3 h-3 fill-amber-400 shrink-0" />
                      ₹{room.electricityPerUnit} / unit
                    </span>
                  </div>

                  {/* Location */}
                  {isAdmin ? (
                    <p className="text-xs text-slate-400 mt-1 flex items-center gap-1 font-mono break-words">
                      <MapPin className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      <span className="min-w-0 break-words">{room.address}</span>
                    </p>
                  ) : (
                    <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Verified Student Room Tour</span>
                    </p>
                  )}
                </div>

                {/* 4. Action Buttons: WhatsApp & Close (44px touch targets, responsive width) */}
                <div className="flex flex-col xs:flex-row sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                  <a
                    href={getWhatsAppUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-emerald-600/30 transition-all cursor-pointer text-center"
                    title={isAgent ? "Inquire room status with Admin for your client" : "Book Visit on WhatsApp (+91 9041543868)"}
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span className="truncate">{isAgent ? 'Inquire Status for Client' : 'Book Visit on WhatsApp'}</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-bold px-4 py-2.5 rounded-xl border border-slate-700 transition-all cursor-pointer"
                    title="Close Video Tour"
                  >
                    <X className="w-4 h-4 shrink-0" />
                    <span>Close</span>
                  </button>
                </div>
              </div>

              {/* Amenity Badges in Player */}
              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800 text-xs">
                <span className="text-slate-400 font-medium">Features:</span>
                <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                  room.landlordAtPG ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'
                }`}>
                  {room.landlordAtPG ? 'Landlord at PG' : 'No Landlord (Freedom)'}
                </span>
                {room.electricityBackup && (
                  <span className="bg-slate-800 text-slate-300 px-2 py-0.5 rounded text-[11px]">
                    ⚡ Power Backup
                  </span>
                )}
                {room.acRoom && (
                  <span className="bg-sky-500/20 text-sky-300 px-2 py-0.5 rounded text-[11px]">
                    ❄️ AC Room
                  </span>
                )}
                {room.waterGeyser && (
                  <span className="bg-rose-500/20 text-rose-300 px-2 py-0.5 rounded text-[11px]">
                    🚿 Water Geyser
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
