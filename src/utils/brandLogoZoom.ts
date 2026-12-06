export interface BrowserZoomMetrics {
  innerWidth: number;
  outerWidth: number;
  screenWidth?: number;
  devicePixelRatio: number;
  visualViewportScale?: number;
  isEmbedded?: boolean;
}

/**
 * Browser zoom ratio threshold corresponding to ~50% zoom (e.g. 50% -> 0.50,
 * while 67% -> 0.67, 75% -> 0.75, 100% -> 1.0 remain strictly above).
 */
export const FIFTY_PERCENT_ZOOM_MAX_SCALE = 0.58;

/**
 * Determines whether the browser viewport is currently zoomed out to ~50% (or
 * lower) across desktop standard/Retina displays, mobile browsers, and embeds.
 * Returns `false` at 100% default browser zoom and normal window sizes.
 */
export function isFiftyPercentBrowserZoom(metrics: BrowserZoomMetrics): boolean {
  const {
    innerWidth,
    outerWidth,
    screenWidth = 0,
    devicePixelRatio,
    visualViewportScale,
    isEmbedded = false,
  } = metrics;

  if (
    typeof visualViewportScale === 'number' &&
    Number.isFinite(visualViewportScale) &&
    visualViewportScale > 0 &&
    visualViewportScale <= FIFTY_PERCENT_ZOOM_MAX_SCALE
  ) {
    return true;
  }

  if (
    Number.isFinite(devicePixelRatio) &&
    devicePixelRatio > 0 &&
    devicePixelRatio <= FIFTY_PERCENT_ZOOM_MAX_SCALE
  ) {
    return true;
  }

  if (
    Number.isFinite(outerWidth) &&
    Number.isFinite(innerWidth) &&
    outerWidth > 0 &&
    innerWidth > 0
  ) {
    const viewportRatio = outerWidth / innerWidth;
    if (viewportRatio <= FIFTY_PERCENT_ZOOM_MAX_SCALE) {
      return true;
    }
  }

  if (
    !isEmbedded &&
    (!Number.isFinite(outerWidth) || outerWidth <= 0) &&
    Number.isFinite(screenWidth) &&
    Number.isFinite(innerWidth) &&
    screenWidth > 0 &&
    innerWidth > 0
  ) {
    const screenRatio = screenWidth / innerWidth;
    if (screenRatio <= FIFTY_PERCENT_ZOOM_MAX_SCALE) {
      return true;
    }
  }

  return false;
}

export function readBrowserZoomMetrics(): BrowserZoomMetrics {
  if (typeof window === 'undefined') {
    return {
      innerWidth: 1440,
      outerWidth: 1440,
      screenWidth: 1440,
      devicePixelRatio: 1,
      visualViewportScale: 1,
      isEmbedded: false,
    };
  }

  let isEmbedded = false;
  try {
    isEmbedded = window.self !== window.top;
  } catch {
    isEmbedded = true;
  }

  return {
    innerWidth: window.innerWidth || 0,
    outerWidth: window.outerWidth || 0,
    screenWidth: window.screen?.width || 0,
    devicePixelRatio: window.devicePixelRatio || 1,
    visualViewportScale: window.visualViewport?.scale,
    isEmbedded,
  };
}

export function resolveSantaHatVisibility(
  mode: boolean | 'auto',
  metrics?: BrowserZoomMetrics
): boolean {
  if (mode === false) return false;
  if (mode === true) return true;
  return isFiftyPercentBrowserZoom(metrics ?? readBrowserZoomMetrics());
}
