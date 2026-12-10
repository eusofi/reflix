import { useEffect, useState } from 'react';
import {
  canOfferInstallAction,
  detectStandaloneDisplayMode,
  isAndroidUserAgent,
  isIosUserAgent,
  resolveInstallUiMode,
} from '../utils/pwa';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return detectStandaloneDisplayMode({
      matchMedia: (q) => window.matchMedia(q),
      navigatorStandalone: (
        window.navigator as unknown as { standalone?: boolean }
      ).standalone,
    });
  });
  const [isIOS, setIsIOS] = useState<boolean>(false);
  const [isAndroid, setIsAndroid] = useState<boolean>(false);

  useEffect(() => {
    const syncStandalone = () => {
      setIsInstalled(
        detectStandaloneDisplayMode({
          matchMedia: (q) => window.matchMedia(q),
          navigatorStandalone: (
            window.navigator as unknown as { standalone?: boolean }
          ).standalone,
        })
      );
    };

    syncStandalone();

    const ua = window.navigator.userAgent || '';
    const touchPoints = window.navigator.maxTouchPoints || 0;
    setIsIOS(isIosUserAgent(ua, touchPoints));
    setIsAndroid(isAndroidUserAgent(ua));

    const standaloneMq = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = () => syncStandalone();
    standaloneMq.addEventListener?.('change', handleDisplayModeChange);

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      standaloneMq.removeEventListener?.('change', handleDisplayModeChange);
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt
      );
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  const uiMode = resolveInstallUiMode({
    isInstalled,
    hasDeferredPrompt: Boolean(deferredPrompt),
    isIOS,
    isAndroid,
  });

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    isAndroid,
    uiMode,
    canOfferInstall: canOfferInstallAction(uiMode),
    install,
  };
}
