import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import { 
  X, 
  Maximize,
  Minimize,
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
  Loader2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import ModalPortal from './ModalPortal';

const CROSSFADE_MS = 300;

export default function VideoPlayerModal({ room, onClose }) {
  const { isAdmin, isAgent, user } = useAuth();
  const [isPip, setIsPip] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isCssFullscreen, setIsCssFullscreen] = useState(false);

  const stageContainerRef = useRef(null);
  const videoRefs = useRef([]);
  const rewindTimersRef = useRef({});
  const isClosingRef = useRef(false);

  const isFullscreen = isNativeFullscreen || isCssFullscreen;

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
  const nextIndex = playlist.length > 1 ? (safeActiveIndex + 1) % playlist.length : null;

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

  // Safely exit native or CSS fullscreen without throwing
  const exitAnyFullscreen = useCallback(async () => {
    setIsCssFullscreen(false);
    try {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
      if (fsEl) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        } else if (document.mozCancelFullScreen) {
          document.mozCancelFullScreen();
        } else if (document.msExitFullscreen) {
          document.msExitFullscreen();
        }
      }
    } catch {
      // ignore fullscreen exit errors
    } finally {
      setIsNativeFullscreen(false);
    }
  }, []);

  // Container-level fullscreen toggle (NEVER individual <video> fullscreen) with iOS Safari CSS fallback
  const toggleFullscreen = useCallback(async () => {
    if (isPip) {
      setIsPip(false);
    }

    if (isFullscreen) {
      await exitAnyFullscreen();
      return;
    }

    const container = stageContainerRef.current;
    if (!container) {
      setIsCssFullscreen(true);
      return;
    }

    try {
      const reqFs =
        container.requestFullscreen ||
        container.webkitRequestFullscreen ||
        container.mozRequestFullScreen ||
        container.msRequestFullscreen;

      if (typeof reqFs === 'function') {
        const result = reqFs.call(container);
        if (result && typeof result.then === 'function') {
          await result;
        }
        // Verify fullscreen actually engaged (some mobile browsers silently no-op)
        const activeFs =
          document.fullscreenElement ||
          document.webkitFullscreenElement ||
          document.mozFullScreenElement ||
          document.msFullscreenElement;
        if (activeFs) {
          setIsNativeFullscreen(true);
          setIsCssFullscreen(false);
        } else {
          setIsCssFullscreen(true);
        }
      } else {
        // iOS Safari & unsupported browsers: smooth full-viewport CSS overlay fallback
        setIsCssFullscreen(true);
      }
    } catch {
      // Native fullscreen rejected or unsupported -> fall back seamlessly to full-viewport CSS overlay
      setIsNativeFullscreen(false);
      setIsCssFullscreen(true);
    }
  }, [isPip, isFullscreen, exitAnyFullscreen]);

  // Keep isFullscreen state synced when user presses Esc or swipes out of native fullscreen
  useEffect(() => {
    const handleFullscreenChange = () => {
      const fsEl =
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement ||
        document.msFullscreenElement;
      setIsNativeFullscreen(Boolean(fsEl));
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, []);

  // Pause and reset currentTime to 0 on all pre-mounted video refs before exiting
  const stopAndCleanupAllVideos = useCallback(() => {
    clearAllRewindTimers();
    videoRefs.current.forEach((video) => {
      if (!video) return;
      try {
        video.pause();
      } catch {
        // ignore
      }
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
    exitAnyFullscreen();
    stopAndCleanupAllVideos();
    onClose();
  }, [exitAnyFullscreen, stopAndCleanupAllVideos, onClose]);

  // Escape key: exit CSS fullscreen first if active, otherwise close modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isCssFullscreen) {
          setIsCssFullscreen(false);
          return;
        }
        if (!isNativeFullscreen) {
          handleClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleClose, isCssFullscreen, isNativeFullscreen]);

  // Global mount / unmount & page navigation cleanup across all pre-mounted videos
  useEffect(() => {
    isClosingRef.current = false;

    // Restore src attributes if needed (e.g., React StrictMode remount)
    playlist.forEach((item, idx) => {
      const vid = videoRefs.current[idx];
      if (!vid || !item.url) return;
      if (vid.getAttribute('src') !== item.url) {
        vid.setAttribute('src', item.url);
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

  // Sync playback & memory-safe preload strategy whenever activeIndex changes:
  // - Active video & immediate next video: preload="auto"
  // - Remaining video(s): preload="metadata" (prevents mobile browser OOM crashes)
  useEffect(() => {
    if (isClosingRef.current) return;

    playlist.forEach((item, idx) => {
      const vid = videoRefs.current[idx];
      if (!vid) return;

      const isActive = idx === safeActiveIndex;
      const isImmediateNext = nextIndex !== null && idx === nextIndex;
      const targetPreload = isActive || isImmediateNext ? 'auto' : 'metadata';

      if (vid.preload !== targetPreload) {
        vid.preload = targetPreload;
      }

      if (isActive) {
        clearRewindTimer(idx);
        if (item.url && vid.getAttribute('src') !== item.url) {
          vid.setAttribute('src', item.url);
          try {
            vid.load();
          } catch {
            // ignore
          }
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
        // Trigger background buffering for the immediate next clip if not yet buffered
        if (isImmediateNext && vid.readyState < 3) {
          try {
            vid.load();
          } catch {
            // ignore
          }
        }
      }
    });
  }, [safeActiveIndex, nextIndex, playlist, clearRewindTimer, scheduleRewind, updateClipBuffer]);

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

    const upcomingIndex = (endedIndex + 1) % playlist.length;
    const nextVideo = videoRefs.current[upcomingIndex];
    const endedVideo = videoRefs.current[endedIndex];

    // Start the pre-buffered next video synchronously inside onEnded so fullscreen never exits or lags
    clearRewindTimer(upcomingIndex);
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
    setActiveIndex(upcomingIndex);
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
      targetVideo.preload = 'auto';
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

  const nextClip = nextIndex !== null ? playlist[nextIndex] : null;

  const formatPrice = (amt) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(amt);
  };

  const normalizeDigits = (val) => String(val || '').replace(/[^\d]/g, '');
  const phonesMatch = (p1, p2) => {
    const d1 = normalizeDigits(p1);
    const d2 = normalizeDigits(p2);
    if (!d1 || !d2) return false;
    if (d1 === d2) return true;
    return d1.length >= 10 && d2.length >= 10 && d1.slice(-10) === d2.slice(-10);
  };

  // Detect whether this room tour was uploaded by the Main Admin
  const isUploadedByMainAdmin = Boolean(
    room.uploaderRole === 'admin' ||
    room.agentId === 'user-admin-1' ||
    (isAdmin && user?.id && room.agentId === user.id) ||
    (isAdmin && phonesMatch(room.agentPhone, user?.phone)) ||
    phonesMatch(room.agentPhone, '9041543868') ||
    (!room.agentId && !room.agentPhone)
  );

  // Format uploading agent's phone for wa.me link and display
  const rawUploaderPhone = String(room.agentPhone || '').trim();
  const uploaderWaDigits = (() => {
    const d = normalizeDigits(rawUploaderPhone);
    if (!d) return '';
    return d.length === 10 ? `91${d}` : d;
  })();

  // Hide WhatsApp button when Main Admin views their own uploaded video (or if an agent upload lacks a phone)
  const shouldShowWhatsAppButton = isAdmin
    ? (!isUploadedByMainAdmin && Boolean(uploaderWaDigits))
    : true;

  const whatsAppButtonLabel = isAdmin
    ? `Uploading Agent (${rawUploaderPhone})`
    : isAgent
    ? 'Inquire Status'
    : 'Book Agent';

  const whatsAppButtonTitle = isAdmin
    ? `WhatsApp Uploading Agent (${room.agentName || 'Agent'}: ${rawUploaderPhone})`
    : isAgent
    ? 'Inquire room status with Admin for your client'
    : 'Book Visit on WhatsApp (+91 9041543868)';

  const getWhatsAppUrl = () => {
    let msg = '';
    const sectionName = activeClip?.title || 'Sleeping Room';
    if (isAdmin && !isUploadedByMainAdmin && uploaderWaDigits) {
      msg = `Hello ${room.agentName || 'Agent'}, this is Main Admin regarding your uploaded room tour "${room.title}" (currently viewing: ${sectionName}, Rent: ${formatPrice(room.rentAmount)}/mo).`;
      return `https://wa.me/${uploaderWaDigits}?text=${encodeURIComponent(msg)}`;
    }
    if (isAgent) {
      const agentIdentifier = user?.name ? `Agent ${user.name} (${user.phone})` : (user?.phone ? `Agent (${user.phone})` : 'an active House Agent');
      msg = `Hello Admin! I am ${agentIdentifier}. I reviewed the 3-part room tour (currently viewing: ${sectionName}) for "${room.title}" (Rent: ${formatPrice(room.rentAmount)}/mo). I have a client who wants this room and I am inquiring about the current room status — is it still vacant and available for my client to book?`;
    } else {
      msg = `Hello Admin! I am watching the ${sectionName} video tour of "${room.title}" (Rent: ${formatPrice(room.rentAmount)}/mo, Electricity: ₹${room.electricityPerUnit}/unit). I want to schedule a visit!`;
    }
    return `https://wa.me/919041543868?text=${encodeURIComponent(msg)}`;
  };

  return (
    <ModalPortal
      isOpen={Boolean(room && playlist.length > 0)}
      tier={isPip ? 'floating' : isCssFullscreen ? 'critical' : 'base'}
      blockBackground={!isPip}
      closeOnEscape={false}
    >
      {/* 1. Compact Screen Exit Button (Pinned Top-Right on tablet/desktop backdrop, safe-area aware) */}
      {!isPip && !isFullscreen && (
        <button
          type="button"
          onClick={handleClose}
          className="hidden sm:flex fixed top-[calc(1rem+env(safe-area-inset-top))] right-[calc(1rem+env(safe-area-inset-right))] z-40 h-9 w-9 rounded-full bg-slate-900/95 hover:bg-rose-600 text-white shadow-xl border border-white/20 items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer backdrop-blur-md"
          title="Exit Video (Esc)"
          aria-label="Exit Video"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      {/* Modal Backdrop (Dynamic mobile viewport height + safe-area insets) */}
      <div 
        onClick={(e) => {
          e.stopPropagation();
          if (e.target === e.currentTarget && !isPip && !isFullscreen) handleClose();
        }}
        role={isPip ? 'region' : 'dialog'}
        aria-modal={!isPip}
        aria-label={room.title}
        className={`fixed transition-all duration-300 ${
          isPip
            ? 'z-40 bottom-[calc(1rem+env(safe-area-inset-bottom))] right-3 left-3 sm:left-auto sm:right-6 sm:w-96 max-w-[calc(100vw-1.5rem)] shadow-2xl rounded-2xl overflow-hidden border border-slate-700/50'
            : 'inset-0 z-30 h-[100dvh] min-h-[100dvh] bg-black/95 backdrop-blur-md flex items-center justify-center sm:p-4 md:p-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] overflow-y-auto'
        }`}
      >
        <div 
          className={`bg-slate-950 text-white overflow-hidden shadow-2xl flex flex-col border-slate-800 ${
            isPip
              ? 'w-full rounded-2xl border'
              : 'w-full h-full sm:h-auto max-w-4xl sm:max-h-[94dvh] sm:my-auto sm:rounded-3xl sm:border overflow-y-auto'
          }`}
        >
          {/* Outer Room Tour Stage Container (Container-Level Fullscreen Target — NEVER individual <video>) */}
          <div
            ref={stageContainerRef}
            className={`flex flex-col bg-black text-white ${
              isCssFullscreen
                ? 'fixed inset-0 z-[80] w-screen h-[100dvh] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]'
                : isNativeFullscreen
                ? 'w-full h-full min-h-[100dvh] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]'
                : 'w-full flex-1 sm:flex-none'
            }`}
          >
            {/* 2. Compact Video Header Bar */}
            <div className="sticky top-0 z-30 flex items-center justify-between gap-2 px-3 py-2 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 shrink-0">
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <span className="h-2 w-2 rounded-full bg-red-500 animate-ping shrink-0" />
                <span className="text-xs font-bold truncate text-slate-100">
                  {room.title}
                </span>
                <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-blue-600/25 text-blue-300 border border-blue-500/30 shrink-0 max-w-[110px] sm:max-w-none truncate">
                  <GitFork className="w-2.5 h-2.5 rotate-180 shrink-0" />
                  <span className="truncate">{activeClip?.title || 'Tour'}</span>
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {/* Container-Level Fullscreen Toggle */}
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="h-8 w-8 flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer border border-slate-800 hover:border-slate-700"
                  title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Room Tour'}
                  aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                >
                  {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
                </button>
                {!isFullscreen && (
                  <button
                    type="button"
                    onClick={() => setIsPip(!isPip)}
                    className="h-8 w-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer border border-transparent hover:border-slate-700"
                    title={isPip ? 'Expand' : 'Picture-in-Picture Mini View'}
                    aria-label={isPip ? 'Expand video' : 'Minimize video'}
                  >
                    {isPip ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleClose}
                  className="h-8 flex items-center justify-center gap-1 px-2.5 rounded-lg bg-slate-800 hover:bg-rose-600 active:scale-95 text-white text-[11px] font-bold transition-all cursor-pointer border border-slate-700 hover:border-rose-500 shadow-sm"
                  title="Exit Video"
                  aria-label="Exit Video"
                >
                  <X className="w-3.5 h-3.5 shrink-0" />
                  <span>Exit</span>
                </button>
              </div>
            </div>

            {/* Compact Tree Navigation Selector Bar */}
            <div className="bg-slate-950/90 border-b border-slate-800/80 px-2 py-1.5 shrink-0">
              <div className="grid grid-cols-3 gap-1.5 w-full max-w-xl mx-auto">
                {/* Left Child: Kitchen */}
                <button
                  type="button"
                  onClick={() => handleSelectNodeKey('left')}
                  disabled={!videoTree.left?.url}
                  className={`py-1.5 px-2 rounded-lg flex items-center justify-center gap-1 text-[10px] sm:text-[11px] font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed min-w-0 ${
                    activeClip.key === 'left'
                      ? 'bg-amber-600 text-white shadow-sm shadow-amber-600/30 ring-1 ring-amber-400'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
                  }`}
                >
                  <UtensilsCrossed className="w-3 h-3 text-amber-400 shrink-0" />
                  <span className="truncate">Kitchen</span>
                </button>

                {/* Root Node: Sleeping Room */}
                <button
                  type="button"
                  onClick={() => handleSelectNodeKey('root')}
                  disabled={!videoTree.root?.url}
                  className={`py-1.5 px-2 rounded-lg flex items-center justify-center gap-1 text-[10px] sm:text-[11px] font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed min-w-0 ${
                    activeClip.key === 'root'
                      ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30 ring-1 ring-blue-400'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
                  }`}
                >
                  <Bed className="w-3 h-3 text-blue-400 shrink-0" />
                  <span className="truncate">
                    <span className="sm:hidden">Bedroom</span>
                    <span className="hidden sm:inline">Sleeping Room</span>
                  </span>
                </button>

                {/* Right Child: Washing Room */}
                <button
                  type="button"
                  onClick={() => handleSelectNodeKey('right')}
                  disabled={!videoTree.right?.url}
                  className={`py-1.5 px-2 rounded-lg flex items-center justify-center gap-1 text-[10px] sm:text-[11px] font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed min-w-0 ${
                    activeClip.key === 'right'
                      ? 'bg-teal-600 text-white shadow-sm shadow-teal-600/30 ring-1 ring-teal-400'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
                  }`}
                >
                  <Bath className="w-3 h-3 text-teal-400 shrink-0" />
                  <span className="truncate">
                    <span className="sm:hidden">Washroom</span>
                    <span className="hidden sm:inline">Washing Room</span>
                  </span>
                </button>
              </div>
            </div>

            {/* 3. Pre-Mounted Crossfade Video Stage (All 3 videos mounted; preload="auto" only on active & immediate next) */}
            <div
              className={`relative w-full bg-black flex items-center justify-center overflow-hidden ${
                isFullscreen
                  ? 'flex-1 min-h-0'
                  : isPip
                  ? 'h-[200px]'
                  : 'flex-1 min-h-[240px] max-h-[54dvh] sm:flex-none sm:h-[min(58dvh,540px)]'
              }`}
            >
              {playlist.map((clip, index) => {
                const isActive = index === safeActiveIndex;
                const isImmediateNext = nextIndex !== null && index === nextIndex;
                const preloadMode = isActive || isImmediateNext ? 'auto' : 'metadata';

                return (
                  <video
                    key={`${clip.key}-${index}`}
                    ref={(el) => {
                      videoRefs.current[index] = el;
                    }}
                    src={clip.url}
                    controls={isActive}
                    controlsList="nofullscreen nodownload noremoteplayback"
                    disablePictureInPicture
                    autoPlay={isActive}
                    muted
                    playsInline
                    webkit-playsinline="true"
                    x5-playsinline="true"
                    preload={preloadMode}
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

              {/* Quick Container-Fullscreen Button (Top-Right of Video Stage) */}
              <button
                type="button"
                onClick={toggleFullscreen}
                className="absolute top-2.5 right-2.5 z-20 h-9 w-9 flex items-center justify-center rounded-full bg-black/65 hover:bg-black/90 text-white border border-white/15 backdrop-blur-md shadow-lg transition-all active:scale-95 cursor-pointer"
                title={isFullscreen ? 'Exit Fullscreen' : 'Expand Fullscreen'}
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'Expand Fullscreen'}
              >
                {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
              </button>
            </div>

            {/* Continuous Tour Progress Strip (Inside fullscreen container so it stays visible seamlessly) */}
            {playlist.length > 1 && (
              <div className="bg-slate-950 border-t border-slate-800/80 px-3 py-1 shrink-0">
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
                        title={clip.title}
                        className="flex-1 py-1.5 group text-left cursor-pointer focus:outline-none"
                      >
                        <div className="relative h-1 w-full rounded-full bg-slate-800 overflow-hidden">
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
                  <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400 pb-0.5 px-0.5">
                    <span className="font-semibold text-slate-300 truncate">
                      {safeActiveIndex + 1}/{playlist.length}: {activeClip.title}
                    </span>
                    <span className="shrink-0">
                      Next: <strong className="text-slate-200">{nextClip.title}</strong>
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Fullscreen Bottom-Right Quick Book Agent Bar (Inside stageContainerRef so visible in Native & iOS CSS Fullscreen) */}
            {isFullscreen && !isPip && shouldShowWhatsAppButton && (
              <div className="bg-slate-950/95 border-t border-slate-800/80 px-3 py-2 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-baseline gap-1.5 min-w-0">
                  <span className="text-sm font-black text-white whitespace-nowrap">
                    {formatPrice(room.rentAmount)}
                  </span>
                  <span className="text-[10px] text-slate-400 whitespace-nowrap">/ mo</span>
                </div>
                <a
                  href={getWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-auto inline-flex items-center justify-center gap-1.5 bg-[#10B981] hover:bg-emerald-400 active:scale-95 text-[#052E16] text-xs font-extrabold px-3.5 py-2 rounded-xl shadow-lg shadow-emerald-950/50 transition-all cursor-pointer whitespace-nowrap shrink-0"
                  title={whatsAppButtonTitle}
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>{whatsAppButtonLabel}</span>
                </a>
              </div>
            )}
          </div>

          {/* Compact Video Details Bar */}
          {!isPip && !isFullscreen && (
            <div
              className={`p-3 sm:p-4 sm:pb-4 bg-slate-900 border-t border-slate-800 space-y-2 shrink-0 ${
                shouldShowWhatsAppButton
                  ? 'pb-[calc(4.5rem+env(safe-area-inset-bottom))]'
                  : 'pb-[calc(0.75rem+env(safe-area-inset-bottom))]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-1.5">
                    <span className="text-lg sm:text-xl font-black text-white">
                      {formatPrice(room.rentAmount)}
                    </span>
                    <span className="text-[11px] text-slate-400">/ mo</span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-400 bg-amber-400/10 border border-amber-400/20 px-1.5 py-0.5 rounded-md">
                      <Zap className="w-3 h-3 fill-amber-400 shrink-0" />
                      ₹{room.electricityPerUnit}/u
                    </span>
                  </div>

                  {/* Location */}
                  {isAdmin ? (
                    <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1 font-mono break-words">
                      <MapPin className="w-3 h-3 text-blue-400 shrink-0" />
                      <span className="min-w-0 break-words">{room.address}</span>
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                      <Building2 className="w-3 h-3 text-emerald-400 shrink-0" />
                      <span>Verified Student Room Tour</span>
                    </p>
                  )}
                </div>

                {/* 4. Desktop/Tablet Inline Action Buttons (Mobile uses the pinned bottom-right Book Agent button) */}
                <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                  {shouldShowWhatsAppButton && (
                    <a
                      href={getWhatsAppUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 bg-[#10B981] hover:bg-emerald-400 text-[#052E16] text-[11px] font-extrabold px-3 py-1.5 rounded-lg shadow-sm shadow-emerald-950/40 transition-all cursor-pointer whitespace-nowrap"
                      title={whatsAppButtonTitle}
                    >
                      <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{whatsAppButtonLabel}</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={handleClose}
                    className="inline-flex items-center justify-center gap-1 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] font-bold px-2.5 py-1.5 rounded-lg border border-slate-700 transition-all cursor-pointer whitespace-nowrap"
                    title="Close Video Tour"
                  >
                    <X className="w-3.5 h-3.5 shrink-0" />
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

      {/* Mobile Pinned Bottom-Right Book Agent Button (Always accessible during video playback) */}
      {!isPip && !isFullscreen && shouldShowWhatsAppButton && (
        <a
          href={getWhatsAppUrl()}
          target="_blank"
          rel="noopener noreferrer"
          className="sm:hidden fixed bottom-[calc(0.9rem+env(safe-area-inset-bottom))] right-[calc(0.9rem+env(safe-area-inset-right))] z-50 inline-flex items-center justify-center gap-2 bg-[#10B981] hover:bg-emerald-400 active:scale-95 text-[#052E16] text-xs font-extrabold px-4 py-2.5 rounded-full shadow-xl shadow-emerald-950/60 ring-2 ring-emerald-300/35 transition-all cursor-pointer whitespace-nowrap"
          title={whatsAppButtonTitle}
        >
          <MessageCircle className="w-4 h-4 shrink-0" />
          <span>{whatsAppButtonLabel}</span>
        </a>
      )}
    </ModalPortal>
  );
}
