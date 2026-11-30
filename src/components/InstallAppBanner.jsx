import React, { useEffect, useState } from 'react';
import { Download, Share, PlusSquare, X, Smartphone, Monitor } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DISMISS_STORAGE_KEY = 'offcampus_pwa_banner_dismissed';

export default function InstallAppBanner() {
  const { isAdmin, isAgent } = useAuth();
  const hasFloatingMapBar = isAdmin || isAgent;
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isIos, setIsIos] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [isDismissed, setIsDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    // Check if already running as an installed standalone app
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;

    if (standalone) {
      setIsInstalled(true);
      return;
    }

    const ua = window.navigator.userAgent || '';
    const iosDevice =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const mobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);

    setIsIos(iosDevice);
    setIsDesktop(!mobileDevice);

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowIosGuide(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleDismiss = () => {
    setIsDismissed(true);
    setShowIosGuide(false);
    try {
      sessionStorage.setItem(DISMISS_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
  };

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          setIsInstalled(true);
        }
      } catch {
        // ignore
      } finally {
        setDeferredPrompt(null);
      }
      return;
    }

    if (isIos) {
      setShowIosGuide((prev) => !prev);
    }
  };

  // Hide if already installed, dismissed, or browser has no install path (non-iOS without prompt)
  if (isInstalled || isDismissed) return null;
  if (!deferredPrompt && !isIos) return null;

  return (
    <div
      className={`fixed left-3 sm:left-5 z-40 max-w-[calc(100vw-5.5rem)] sm:max-w-sm animate-in fade-in slide-in-from-bottom-3 ${
        hasFloatingMapBar
          ? 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))] sm:bottom-[calc(1rem+env(safe-area-inset-bottom))]'
          : 'bottom-[calc(1rem+env(safe-area-inset-bottom))]'
      }`}
    >
      <div className="bg-white/95 dark:bg-[#141D2F]/95 backdrop-blur-md border border-slate-200/90 dark:border-white/[0.08] rounded-2xl shadow-xl shadow-slate-900/15 dark:shadow-black/50 p-3 space-y-2.5">
        <div className="flex items-center gap-2.5">
          <img
            src="/off-campus-logo.png"
            alt="Off-Campus"
            className="w-10 h-10 rounded-full shrink-0 shadow-xs ring-1 ring-slate-200 dark:ring-white/15"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold text-slate-900 dark:text-slate-50 truncate">
              Install Off-Campus App
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight flex items-center gap-1">
              {isDesktop ? (
                <>
                  <Monitor className="w-3 h-3 text-blue-600 dark:text-[#10B981] shrink-0" />
                  <span className="truncate">Fast desktop app experience</span>
                </>
              ) : (
                <>
                  <Smartphone className="w-3 h-3 text-blue-600 dark:text-[#10B981] shrink-0" />
                  <span className="truncate">
                    {isIos ? 'Add to your iPhone / iPad Home Screen' : 'Quick home screen access'}
                  </span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss install banner"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action Button */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleInstallClick}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white dark:bg-[#10B981] dark:hover:bg-emerald-400 dark:text-[#052E16] active:scale-95 text-xs font-bold shadow-sm shadow-blue-600/25 dark:shadow-emerald-950/40 transition-all cursor-pointer"
          >
            {isIos ? <Share className="w-3.5 h-3.5 shrink-0" /> : <Download className="w-3.5 h-3.5 shrink-0" />}
            <span>{isIos ? (showIosGuide ? 'Hide iOS Steps' : 'How to Install on iOS') : 'Install App'}</span>
          </button>
        </div>

        {/* iOS Safari Native Add-to-Home-Screen Instructions */}
        {isIos && showIosGuide && (
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#0B1120]/80 border border-slate-200/80 dark:border-white/[0.08] text-[11px] text-slate-700 dark:text-slate-300 space-y-1.5 leading-snug">
            <p className="font-bold text-slate-900 dark:text-slate-100">Install in Safari (3 quick steps):</p>
            <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-300">
              <li className="flex items-start gap-1.5">
                <span className="font-bold text-blue-600 dark:text-[#10B981]">1.</span>
                <span>
                  Tap the <Share className="inline w-3.5 h-3.5 text-blue-600 dark:text-[#10B981] mx-0.5 -mt-0.5" /> <strong className="dark:text-white">Share</strong> button in Safari&apos;s toolbar.
                </span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="font-bold text-blue-600 dark:text-[#10B981]">2.</span>
                <span>
                  Scroll down and tap <PlusSquare className="inline w-3.5 h-3.5 text-blue-600 dark:text-[#10B981] mx-0.5 -mt-0.5" /> <strong className="dark:text-white">Add to Home Screen</strong>.
                </span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="font-bold text-blue-600 dark:text-[#10B981]">3.</span>
                <span>
                  Tap <strong className="dark:text-white">Add</strong> in the top-right corner to launch Off-Campus full-screen.
                </span>
              </li>
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}
