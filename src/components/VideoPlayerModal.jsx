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

const NODE_META = {
  root: { label: 'Sleeping Room', barColor: 'bg-blue-500' },
  left: { label: 'Kitchen', barColor: 'bg-amber-500' },
  right: { label: 'Washing Room', barColor: 'bg-teal-500' }
};

export default function VideoPlayerModal({ room, onClose }) {
  const { isAdmin, isAgent, user } = useAuth();
  const [isPip, setIsPip] = useState(false);
  const videoRefs = useRef({});
  const warmedKeysRef = useRef(new Set());
  const isClosingRef = useRef(false);

  // Derive tree structure (with backward compatibility)
  const videoTree = useMemo(() => {
    return room?.videoTree || {
      root: room?.videoUrl ? { id: 'sleeping_room', title: 'Sleeping Room', role: 'root', url: room.videoUrl } : null,
      left: null,
      right: null
    };
  }, [room]);

  // Ordered sequence of available tour videos to play continuously as one connected tour
  const playlistKeys = useMemo(() => {
    return ['root', 'left', 'right'].filter((key) => Boolean(videoTree[key]?.url));
  }, [videoTree]);

  const isSingleVideo = playlistKeys.length <= 1;

  const [activeNodeKey, setActiveNodeKey] = useState(() => {
    if (videoTree.root?.url) return 'root';
    if (videoTree.left?.url) return 'left';
    if (videoTree.right?.url) return 'right';
    return 'root';
  });

  // Track which clips are promoted to full pre-buffering (active first, then upcoming clips like YouTube)
  const [preloadKeys, setPreloadKeys] = useState(() => {
    const initial = videoTree.root?.url
      ? 'root'
      : videoTree.left?.url
      ? 'left'
      : videoTree.right?.url
      ? 'right'
      : 'root';
    return [initial];
  });

  const [bufferProgress, setBufferProgress] = useState({});
  const [playProgress, setPlayProgress] = useState(0);
  const [isBuffering, setIsBuffering] = useState(false);

  const activeNode = videoTree[activeNodeKey] || videoTree.root || { title: 'Sleeping Room', url: room?.videoUrl };

  const getNextKey = useCallback((fromKey) => {
    if (playlistKeys.length <= 1) return fromKey;
    const idx = playlistKeys.indexOf(fromKey);
    return playlistKeys[idx >= 0 ? (idx + 1) % playlistKeys.length : 0];
  }, [playlistKeys]);

  // Promote a video clip to eager pre-buffering (fetches & buffers upcoming seconds in background)
  const warmUpClip = useCallback((key) => {
    if (!key || !videoTree[key]?.url || isClosingRef.current) return;

    setPreloadKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));

    const vid = videoRefs.current[key];
    if (vid && !warmedKeysRef.current.has(key)) {
      warmedKeysRef.current.add(key);
      if (vid.getAttribute('src') !== videoTree[key].url) {
        vid.setAttribute('src', videoTree[key].url);
      }
      vid.preload = 'auto';
      // Only trigger load() if the browser hasn't already buffered future frames
      if (vid.readyState < 3) {
        try {
          vid.load();
        } catch {
          // ignore
        }
      }
    }
  }, [videoTree]);

  // Read browser buffered ranges for YouTube-style buffer bar & readiness tracking
  const updateClipBuffer = useCallback((key, videoEl) => {
    if (!videoEl || !videoEl.duration || !isFinite(videoEl.duration)) return;
    const { buffered, duration, currentTime } = videoEl;
    if (!buffered || buffered.length === 0) return;

    // Prefer the buffered range covering currentTime (or the furthest range for pre-buffered upcoming clips)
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
    setBufferProgress((prev) => (prev[key] === pct ? prev : { ...prev, [key]: pct }));
  }, []);

  const stopAndCleanupAllVideos = useCallback(() => {
    Object.values(videoRefs.current).forEach((video) => {
      if (!video) return;
      video.loop = false;
      video.pause();
      video.currentTime = 0;
      video.removeAttribute('src');
      try {
        video.load();
      } catch {
        // ignore
      }
    });
    warmedKeysRef.current.clear();
  }, []);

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

  // Global unmount & page navigation cleanup (keeps buffers alive across clip switches, releases all on exit)
  useEffect(() => {
    isClosingRef.current = false;

    // Restore src attributes if needed (e.g., React StrictMode remount)
    playlistKeys.forEach((key) => {
      const vid = videoRefs.current[key];
      const url = videoTree[key]?.url;
      if (vid && url && vid.getAttribute('src') !== url) {
        vid.setAttribute('src', url);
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
  }, [playlistKeys, videoTree, stopAndCleanupAllVideos]);

  // Sync playback state whenever activeNodeKey changes (keeps inactive videos pre-buffered at frame 0)
  useEffect(() => {
    if (isClosingRef.current) return;

    playlistKeys.forEach((key) => {
      const vid = videoRefs.current[key];
      if (!vid) return;

      if (key === activeNodeKey) {
        const url = videoTree[key]?.url;
        if (url && vid.getAttribute('src') !== url) {
          vid.setAttribute('src', url);
          vid.load();
        }
        vid.preload = 'auto';
        vid.loop = isSingleVideo;
        vid.muted = true;
        warmedKeysRef.current.add(key);

        if (vid.readyState < 3) {
          setIsBuffering(true);
        } else {
          setIsBuffering(false);
        }

        if (vid.paused) {
          vid.play().catch(() => {});
        }
        updateClipBuffer(key, vid);
      } else {
        vid.loop = false;
        if (!vid.paused) {
          vid.pause();
        }
        if (vid.currentTime !== 0) {
          try {
            vid.currentTime = 0;
          } catch {
            // ignore before metadata loads
          }
        }
      }
    });
  }, [activeNodeKey, playlistKeys, videoTree, isSingleVideo, updateClipBuffer]);

  const handleVideoEnded = useCallback((endedKey) => {
    if (isClosingRef.current || endedKey !== activeNodeKey) return;

    if (playlistKeys.length > 1) {
      const nextKey = getNextKey(endedKey);
      const nextVideo = videoRefs.current[nextKey];
      const endedVideo = videoRefs.current[endedKey];

      // Start the pre-buffered next clip synchronously inside onEnded for a zero-flash handoff
      if (nextVideo) {
        nextVideo.muted = true;
        nextVideo.currentTime = 0;
        if (nextVideo.readyState < 3) {
          setIsBuffering(true);
        } else {
          setIsBuffering(false);
        }
        nextVideo.play().catch(() => {});
      }

      if (endedVideo) {
        endedVideo.pause();
      }

      setPlayProgress(0);
      setActiveNodeKey(nextKey);

      // Immediately pre-buffer the clip AFTER nextKey
      const afterNextKey = getNextKey(nextKey);
      if (afterNextKey && afterNextKey !== nextKey) {
        warmUpClip(afterNextKey);
      }
      return;
    }

    // Single-video fallback
    const video = videoRefs.current[endedKey];
    if (video) {
      video.currentTime = 0;
      video.play().catch(() => {});
    }
  }, [activeNodeKey, playlistKeys, getNextKey, warmUpClip]);

  const handleSwitchNode = useCallback((nodeKey) => {
    if (isClosingRef.current || !videoTree[nodeKey]?.url) return;

    const targetVideo = videoRefs.current[nodeKey];
    if (nodeKey === activeNodeKey) {
      if (targetVideo) {
        targetVideo.currentTime = 0;
        targetVideo.play().catch(() => {});
        setPlayProgress(0);
      }
      return;
    }

    const prevVideo = videoRefs.current[activeNodeKey];
    if (targetVideo) {
      targetVideo.preload = 'auto';
      targetVideo.muted = true;
      targetVideo.currentTime = 0;
      if (targetVideo.readyState < 3) {
        setIsBuffering(true);
      } else {
        setIsBuffering(false);
      }
      targetVideo.play().catch(() => {});
    }

    if (prevVideo) {
      prevVideo.pause();
    }

    setPlayProgress(0);
    setActiveNodeKey(nodeKey);

    // Pre-buffer the new upcoming clip right away
    const upcomingKey = getNextKey(nodeKey);
    if (upcomingKey && upcomingKey !== nodeKey) {
      warmUpClip(upcomingKey);
    }
  }, [activeNodeKey, videoTree, getNextKey, warmUpClip]);

  const handleTimeUpdate = useCallback((key, e) => {
    const video = e.currentTarget;
    if (key !== activeNodeKey || !video.duration || !isFinite(video.duration)) return;

    const pct = Math.min(100, Math.max(0, (video.currentTime / video.duration) * 100));
    setPlayProgress(pct);
    updateClipBuffer(key, video);

    // YouTube-style ahead-of-time buffering:
    // As soon as current clip is playing, warm up the next clip; as it nears the end, warm up all clips
    if (playlistKeys.length > 1) {
      const nextKey = getNextKey(key);
      if (video.currentTime > 0.25 && nextKey && nextKey !== key) {
        warmUpClip(nextKey);
      }
      const remaining = video.duration - video.currentTime;
      if (remaining <= 5 || pct >= 35) {
        playlistKeys.forEach((k) => {
          if (k !== key) warmUpClip(k);
        });
      }
    }
  }, [activeNodeKey, playlistKeys, getNextKey, warmUpClip, updateClipBuffer]);

  const handleClipCanPlay = useCallback((key, e) => {
    updateClipBuffer(key, e.currentTarget);
    if (key === activeNodeKey) {
      setIsBuffering(false);
      // Current clip is buffered and ready -> start buffering the next clip in background immediately
      if (playlistKeys.length > 1) {
        const nextKey = getNextKey(key);
        if (nextKey && nextKey !== key) {
          warmUpClip(nextKey);
        }
      }
    } else if (playlistKeys.length > 2) {
      // Once the next clip is buffered, also warm up the 3rd clip so the full 3-video loop stays instant
      const remainingKey = playlistKeys.find((k) => k !== activeNodeKey && k !== key);
      if (remainingKey) {
        warmUpClip(remainingKey);
      }
    }
  }, [activeNodeKey, playlistKeys, getNextKey, warmUpClip, updateClipBuffer]);

  if (!room || (!room.videoUrl && !room.videoTree)) return null;

  const activePlaylistIdx = playlistKeys.indexOf(activeNodeKey);
  const nextNodeKey = playlistKeys.length > 1 ? getNextKey(activeNodeKey) : null;
  const nextBufferPct = nextNodeKey ? (bufferProgress[nextNodeKey] || 0) : 0;
  const isNextReady = Boolean(
    nextNodeKey &&
    (nextBufferPct >= 10 || (videoRefs.current[nextNodeKey]?.readyState ?? 0) >= 3)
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
    const sectionName = activeNode?.title || 'Sleeping Room';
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
      {/* 1. Ultra-Visible Screen Exit Button (Pinned Top-Right for 100% device accessibility) */}
      {!isPip && (
        <button
          type="button"
          onClick={handleClose}
          className="fixed top-3 right-3 sm:top-5 sm:right-5 z-[70] h-10 w-10 sm:h-12 sm:w-12 rounded-full bg-slate-900/95 hover:bg-rose-600 text-white shadow-2xl border border-white/20 flex items-center justify-center transition-all hover:scale-110 active:scale-95 cursor-pointer backdrop-blur-md"
          title="Exit Video (Esc)"
          aria-label="Exit Video"
        >
          <X className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>
      )}

      {/* Modal Backdrop (Click backdrop to close) */}
      <div 
        onClick={(e) => {
          if (e.target === e.currentTarget && !isPip) handleClose();
        }}
        className={`fixed z-50 transition-all duration-300 ${
          isPip
            ? 'bottom-6 right-6 w-96 max-w-[90vw] shadow-2xl rounded-2xl overflow-hidden border border-slate-700/50'
            : 'inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-y-auto'
        }`}
      >
        <div 
          className={`bg-slate-950 text-white rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col my-auto border border-slate-800 ${
            isPip ? 'w-full' : 'w-full max-w-4xl max-h-[94vh] overflow-y-auto'
          }`}
        >
          {/* 2. Video Header Bar (Sticky Top) */}
          <div className="sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-slate-900/95 backdrop-blur-md border-b border-slate-800">
            <div className="flex items-center gap-2 truncate pr-2">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500 animate-ping shrink-0" />
              <span className="text-xs sm:text-sm font-bold truncate text-slate-100">
                {room.title}
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-600/25 text-blue-300 border border-blue-500/30 shrink-0">
                <GitFork className="w-2.5 h-2.5 rotate-180" />
                {activeNode?.title || 'Tour'}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsPip(!isPip)}
                className="p-1.5 sm:p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer border border-transparent hover:border-slate-700"
                title={isPip ? 'Expand' : 'Picture-in-Picture Mini View'}
              >
                {isPip ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-rose-600 text-white text-xs font-bold transition-all cursor-pointer border border-slate-700 hover:border-rose-500 shadow-sm"
                title="Exit Video"
                aria-label="Exit Video"
              >
                <X className="w-4 h-4" />
                <span className="text-xs">Exit</span>
              </button>
            </div>
          </div>

          {/* Tree Navigation Selector Bar */}
          <div className="bg-slate-950/90 border-b border-slate-800/80 px-3 py-2 flex items-center justify-between gap-2 overflow-x-auto shrink-0">
            <div className="flex items-center gap-1.5 w-full justify-center">
              {/* Left Child: Kitchen */}
              <button
                type="button"
                onClick={() => videoTree.left?.url && handleSwitchNode('left')}
                disabled={!videoTree.left?.url}
                className={`flex-1 max-w-[200px] flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  activeNodeKey === 'left'
                    ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30 ring-1 ring-amber-400'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
                }`}
              >
                <UtensilsCrossed className="w-3.5 h-3.5 text-amber-400" />
                <span className="truncate">Kitchen (Left)</span>
              </button>

              {/* Root Node: Sleeping Room */}
              <button
                type="button"
                onClick={() => videoTree.root?.url && handleSwitchNode('root')}
                disabled={!videoTree.root?.url}
                className={`flex-1 max-w-[240px] flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  activeNodeKey === 'root'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 ring-1 ring-blue-400'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
                }`}
              >
                <Bed className="w-3.5 h-3.5 text-blue-400" />
                <span className="truncate">Sleeping Room (Root)</span>
              </button>

              {/* Right Child: Washing Room */}
              <button
                type="button"
                onClick={() => videoTree.right?.url && handleSwitchNode('right')}
                disabled={!videoTree.right?.url}
                className={`flex-1 max-w-[200px] flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  activeNodeKey === 'right'
                    ? 'bg-teal-600 text-white shadow-md shadow-teal-600/30 ring-1 ring-teal-400'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
                }`}
              >
                <Bath className="w-3.5 h-3.5 text-teal-400" />
                <span className="truncate">Washing Room (Right)</span>
              </button>
            </div>
          </div>

          {/* 3. Cross-Browser Responsive Stacked Video Deck (Pre-Buffered & Seamless Switching) */}
          <div
            className="relative w-full bg-black flex items-center justify-center overflow-hidden"
            style={{
              height: isPip ? '220px' : 'min(62vh, 540px)'
            }}
          >
            {playlistKeys.map((key) => {
              const clipUrl = videoTree[key]?.url;
              if (!clipUrl) return null;
              const isActive = key === activeNodeKey;
              const shouldAutoPreload = isActive || preloadKeys.includes(key);

              return (
                <video
                  key={key}
                  ref={(el) => {
                    if (el) {
                      videoRefs.current[key] = el;
                    } else {
                      delete videoRefs.current[key];
                    }
                  }}
                  src={clipUrl}
                  controls={isActive}
                  autoPlay={isActive}
                  loop={isSingleVideo && isActive}
                  muted
                  playsInline
                  webkit-playsinline="true"
                  x5-playsinline="true"
                  preload={shouldAutoPreload ? 'auto' : 'metadata'}
                  tabIndex={isActive ? 0 : -1}
                  aria-hidden={!isActive}
                  onEnded={() => handleVideoEnded(key)}
                  onTimeUpdate={(e) => handleTimeUpdate(key, e)}
                  onProgress={(e) => updateClipBuffer(key, e.currentTarget)}
                  onLoadedData={(e) => updateClipBuffer(key, e.currentTarget)}
                  onCanPlay={(e) => handleClipCanPlay(key, e)}
                  onCanPlayThrough={(e) => handleClipCanPlay(key, e)}
                  onPlaying={() => {
                    if (key === activeNodeKey) setIsBuffering(false);
                  }}
                  onWaiting={() => {
                    if (key === activeNodeKey) setIsBuffering(true);
                  }}
                  className={`absolute inset-0 w-full h-full object-contain bg-black ${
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

          {/* YouTube-Style Continuous Tour Progress & Pre-Buffer Strip (Non-Blocking, Outside Video) */}
          {playlistKeys.length > 1 && (
            <div className="bg-slate-950 border-t border-slate-800/80 px-3 py-2 shrink-0">
              <div className="flex items-center gap-1.5">
                {playlistKeys.map((key, idx) => {
                  const meta = NODE_META[key] || { label: key, barColor: 'bg-blue-500' };
                  const isCurrent = key === activeNodeKey;
                  const isCompleted = activePlaylistIdx > idx;
                  const bufferedPct = bufferProgress[key] || 0;
                  const playedPct = isCurrent ? playProgress : isCompleted ? 100 : 0;

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleSwitchNode(key)}
                      title={`${meta.label} — Buffered ${bufferedPct}%`}
                      className="flex-1 group text-left cursor-pointer focus:outline-none"
                    >
                      <div className="relative h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        {/* Buffered track (YouTube-style grey ahead-of-time buffer) */}
                        <div
                          className="absolute inset-y-0 left-0 bg-slate-500/75 transition-all duration-300"
                          style={{ width: `${bufferedPct}%` }}
                        />
                        {/* Active / Played track */}
                        <div
                          className={`absolute inset-y-0 left-0 ${meta.barColor} transition-all duration-150`}
                          style={{ width: `${playedPct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
              {!isPip && nextNodeKey && (
                <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1 px-0.5">
                  <span className="font-semibold text-slate-300">
                    Playing {activePlaylistIdx + 1}/{playlistKeys.length}: {NODE_META[activeNodeKey]?.label || activeNode?.title}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span>Up next: <strong className="text-slate-200">{NODE_META[nextNodeKey]?.label}</strong></span>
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

          {/* Video Details Bar */}
          {!isPip && (
            <div className="p-4 sm:p-5 bg-slate-900 border-t border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-white">
                      {formatPrice(room.rentAmount)}
                    </span>
                    <span className="text-xs text-slate-400">/ month</span>
                    <span className="ml-2 inline-flex items-center gap-1 text-xs font-bold text-amber-400 bg-amber-400/10 border border-amber-400/20 px-2 py-0.5 rounded-md">
                      <Zap className="w-3 h-3 fill-amber-400" />
                      ₹{room.electricityPerUnit} / unit
                    </span>
                  </div>

                  {/* Location */}
                  {isAdmin ? (
                    <p className="text-xs text-slate-400 mt-1 flex items-center gap-1 font-mono">
                      <MapPin className="w-3.5 h-3.5 text-blue-400" />
                      {room.address}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                      Verified Student Room Tour
                    </p>
                  )}
                </div>

                {/* 4. Action Buttons: WhatsApp & Close */}
                <div className="flex items-center gap-2">
                  <a
                    href={getWhatsAppUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-emerald-600/30 transition-all cursor-pointer"
                    title={isAgent ? "Inquire room status with Admin for your client" : "Book Visit on WhatsApp (+91 9041543868)"}
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{isAgent ? 'Inquire Room Status for Client' : 'Book Visit on WhatsApp (+91 9041543868)'}</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-slate-700 transition-all cursor-pointer"
                    title="Close Video Tour"
                  >
                    <X className="w-4 h-4" />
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
