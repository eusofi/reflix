export interface StandaloneCheckInput {
  matchMedia?: (query: string) => { matches: boolean } | null | undefined;
  navigatorStandalone?: boolean;
}

export type InstallUiMode =
  | 'installed'
  | 'native-prompt'
  | 'ios-guide'
  | 'android-guide'
  | 'unavailable';

export function detectStandaloneDisplayMode(
  input?: StandaloneCheckInput
): boolean {
  if (!input) return false;
  if (input.navigatorStandalone === true) {
    return true;
  }
  const mm = input.matchMedia;
  if (typeof mm !== 'function') {
    return false;
  }
  const queries = [
    '(display-mode: standalone)',
    '(display-mode: fullscreen)',
    '(display-mode: window-controls-overlay)',
  ];
  return queries.some((query) => {
    try {
      return Boolean(mm(query)?.matches);
    } catch {
      return false;
    }
  });
}

export function isIosUserAgent(
  userAgent: string,
  maxTouchPoints = 0
): boolean {
  const normalized = userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(normalized)) {
    return true;
  }
  return /macintosh/.test(normalized) && maxTouchPoints > 1;
}

export function isAndroidUserAgent(userAgent: string): boolean {
  return /android/i.test(userAgent);
}

export function resolveInstallUiMode(options: {
  isInstalled: boolean;
  hasDeferredPrompt: boolean;
  isIOS: boolean;
  isAndroid: boolean;
}): InstallUiMode {
  if (options.isInstalled) {
    return 'installed';
  }
  if (options.hasDeferredPrompt) {
    return 'native-prompt';
  }
  if (options.isIOS) {
    return 'ios-guide';
  }
  if (options.isAndroid) {
    return 'android-guide';
  }
  return 'unavailable';
}

export function canOfferInstallAction(mode: InstallUiMode): boolean {
  return (
    mode === 'native-prompt' ||
    mode === 'ios-guide' ||
    mode === 'android-guide'
  );
}
