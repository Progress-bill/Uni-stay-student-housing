import React, { useEffect, useRef, useState, memo } from 'react';

/**
 * Memory-optimized live looping video background for the Off-Campus Hero ("/").
 *
 * - Single <video> decoder instance (absolute inset-0, object-cover, pointer-events-none).
 * - Warm neutral fallback (#1E1A16) + static poster (/hero-student-room.jpg) prevents any blank flash.
 * - Pauses automatically on tab/app backgrounding (Page Visibility API) and resumes when returning.
 * - StrictMode-safe mount/unmount: releases decoder buffers cleanly on unmount (pause -> remove src -> load).
 * - Respects prefers-reduced-motion: reduce by rendering only the static poster frame.
 */
function HomeVideoBackground({
  src = '/background.mp4',
  poster = '/hero-student-room.jpg',
  isActive = true
}) {
  const videoRef = useRef(null);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (e) => setPrefersReducedMotion(e.matches);
    setPrefersReducedMotion(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || prefersReducedMotion || videoFailed) return;

    // Restore src if stripped by a prior cleanup (e.g. React 18 StrictMode double-mount)
    if (video.getAttribute('src') !== src) {
      video.setAttribute('src', src);
      video.load();
    }

    video.defaultMuted = true;
    video.muted = true;
    video.playsInline = true;

    const tryPlay = () => {
      if (!isActive || document.hidden) return;
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Autoplay blocked; static poster remains visible gracefully
        });
      }
    };

    if (isActive && !document.hidden) {
      tryPlay();
    } else {
      video.pause();
    }

    const handleVisibilityChange = () => {
      if (document.hidden || !isActive) {
        video.pause();
      } else {
        tryPlay();
      }
    };

    const handlePageHide = () => video.pause();
    const handlePageShow = () => {
      if (isActive && !document.hidden) tryPlay();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);

      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {
        // ignore detached node cleanup errors
      }
    };
  }, [isActive, prefersReducedMotion, videoFailed, src]);

  const shouldMountVideo = isActive && !prefersReducedMotion && !videoFailed;

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 z-0 pointer-events-none overflow-hidden select-none"
      style={{ backgroundColor: '#1E1A16' }}
    >
      {/* Warm atmospheric lifestyle poster — prevents any blank flash before video renders */}
      <img
        src={poster}
        alt=""
        decoding="async"
        className="absolute inset-0 w-full h-full object-cover object-center"
      />

      {/* Single GPU-accelerated looping background video (omitted under prefers-reduced-motion) */}
      {shouldMountVideo && (
        <video
          ref={videoRef}
          src={src}
          poster={poster}
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
          disablePictureInPicture
          disableRemotePlayback
          tabIndex={-1}
          onLoadedData={() => setVideoReady(true)}
          onCanPlay={() => setVideoReady(true)}
          onPlaying={() => setVideoReady(true)}
          onError={(e) => {
            if (!e.currentTarget.getAttribute('src')) return;
            setVideoFailed(true);
            setVideoReady(false);
          }}
          className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-700 ${
            videoReady ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            transform: 'translateZ(0)',
            willChange: 'transform',
            pointerEvents: 'none'
          }}
        />
      )}

      {/* Dark translucent scrim (rgba(0,0,0,0.35) -> rgba(0,0,0,0.45)) so white hero text & icons pop cleanly */}
      <div
        className="absolute inset-0"
        style={{
          background: 'linear-gradient(180deg, rgba(0, 0, 0, 0.35) 0%, rgba(0, 0, 0, 0.45) 100%)'
        }}
      />
    </div>
  );
}

export default memo(HomeVideoBackground);
