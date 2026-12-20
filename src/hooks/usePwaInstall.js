import { useEffect, useState, useCallback } from 'react';

const INSTALLED_STORAGE_KEY = 'offcampus_pwa_installed';

// Module-level shared store so beforeinstallprompt captured anywhere is available to both
// InstallAppBanner and HomePage's "Install App" button.
let sharedDeferredPrompt = null;
const promptListeners = new Set();

function notifyPromptListeners() {
  promptListeners.forEach((cb) => cb(sharedDeferredPrompt));
}

if (typeof window !== 'undefined' && !window.__ocPwaInstallWired) {
  window.__ocPwaInstallWired = true;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    sharedDeferredPrompt = e;
    notifyPromptListeners();
  });
  window.addEventListener('appinstalled', () => {
    sharedDeferredPrompt = null;
    try {
      localStorage.setItem(INSTALLED_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
    notifyPromptListeners();
  });
}

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState(sharedDeferredPrompt);
  const [isIos, setIsIos] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [isInstalled, setIsInstalled] = useState(() => {
    try {
      return localStorage.getItem(INSTALLED_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;

    if (standalone) {
      setIsInstalled(true);
      try {
        localStorage.setItem(INSTALLED_STORAGE_KEY, '1');
      } catch {
        // ignore
      }
    } else if (typeof navigator.getInstalledRelatedApps === 'function') {
      navigator
        .getInstalledRelatedApps()
        .then((apps) => {
          if (Array.isArray(apps) && apps.length > 0) {
            setIsInstalled(true);
            try {
              localStorage.setItem(INSTALLED_STORAGE_KEY, '1');
            } catch {
              // ignore
            }
          }
        })
        .catch(() => {});
    }

    const ua = window.navigator.userAgent || '';
    const iosDevice =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const mobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);

    setIsIos(iosDevice);
    setIsDesktop(!mobileDevice);

    const onPromptChange = (nextPrompt) => {
      setDeferredPrompt(nextPrompt);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    promptListeners.add(onPromptChange);
    window.addEventListener('appinstalled', onInstalled);
    setDeferredPrompt(sharedDeferredPrompt);

    return () => {
      promptListeners.delete(onPromptChange);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const triggerInstall = useCallback(async () => {
    if (sharedDeferredPrompt) {
      try {
        sharedDeferredPrompt.prompt();
        const choice = await sharedDeferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          setIsInstalled(true);
          return { outcome: 'accepted' };
        }
        return { outcome: choice?.outcome || 'dismissed' };
      } catch {
        return { outcome: 'error' };
      } finally {
        sharedDeferredPrompt = null;
        notifyPromptListeners();
      }
    }
    if (isInstalled) return { outcome: 'already_installed' };
    if (isIos) return { outcome: 'ios_guide' };
    return { outcome: 'manual_guide' };
  }, [isInstalled, isIos]);

  return {
    deferredPrompt,
    canPromptInstall: Boolean(deferredPrompt),
    isIos,
    isDesktop,
    isInstalled,
    triggerInstall
  };
}
