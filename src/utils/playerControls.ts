export type VideoFillMode = 'contain' | 'cover' | 'fill' | 'zoom';

export const MIN_VOLUME_PERCENT = 0;
export const MAX_VOLUME_PERCENT = 500;
export const DEFAULT_VOLUME_PERCENT = 100;

export const MIN_BRIGHTNESS_PERCENT = 40;
export const MAX_BRIGHTNESS_PERCENT = 200;
export const DEFAULT_BRIGHTNESS_PERCENT = 100;

export const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

export const VOLUME_BOOST_PRESETS = [100, 200, 350, 500] as const;
export const BRIGHTNESS_PRESETS = [70, 100, 135, 175] as const;

export const PLAYER_PREFS_STORAGE_KEY = 'reflix:addon-player-prefs:v1';

export interface PlayerPreferences {
  volumePercent: number;
  brightnessPercent: number;
  fillMode: VideoFillMode;
}

export const DEFAULT_PLAYER_PREFERENCES: PlayerPreferences = {
  volumePercent: DEFAULT_VOLUME_PERCENT,
  brightnessPercent: DEFAULT_BRIGHTNESS_PERCENT,
  fillMode: 'contain',
};

const FILL_MODE_ORDER: VideoFillMode[] = ['contain', 'cover', 'fill', 'zoom'];

export function clampVolumePercent(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_VOLUME_PERCENT;
  return Math.min(
    MAX_VOLUME_PERCENT,
    Math.max(MIN_VOLUME_PERCENT, Math.round(value))
  );
}

export function volumePercentToGain(percent: number, muted = false): number {
  if (muted) return 0;
  const clamped = clampVolumePercent(percent);
  return Number((clamped / 100).toFixed(2));
}

export function volumePercentToNativeVolume(
  percent: number,
  muted = false
): number {
  if (muted) return 0;
  const clamped = clampVolumePercent(percent);
  return Math.min(1, Number((clamped / 100).toFixed(2)));
}

export function isAudioBoostActive(percent: number, muted = false): boolean {
  return !muted && clampVolumePercent(percent) > 100;
}

export function clampBrightnessPercent(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_BRIGHTNESS_PERCENT;
  return Math.min(
    MAX_BRIGHTNESS_PERCENT,
    Math.max(MIN_BRIGHTNESS_PERCENT, Math.round(value))
  );
}

export function buildVideoFilterStyle(brightnessPercent: number): string {
  const clamped = clampBrightnessPercent(brightnessPercent);
  const factor = (clamped / 100).toFixed(2);
  return `brightness(${factor})`;
}

export function nextFillMode(current: VideoFillMode): VideoFillMode {
  const idx = FILL_MODE_ORDER.indexOf(current);
  if (idx === -1) return 'cover';
  return FILL_MODE_ORDER[(idx + 1) % FILL_MODE_ORDER.length];
}

export function getFillModeLabel(mode: VideoFillMode): string {
  switch (mode) {
    case 'contain':
      return 'Ajustar';
    case 'cover':
      return 'Preencher';
    case 'fill':
      return 'Esticar';
    case 'zoom':
      return 'Zoom Cinema';
  }
}

export function getFillModeClass(mode: VideoFillMode): string {
  switch (mode) {
    case 'contain':
      return 'object-contain';
    case 'cover':
      return 'object-cover';
    case 'fill':
      return 'object-fill';
    case 'zoom':
      return 'object-cover scale-[1.14]';
  }
}

export function nextPlaybackRate(current: number): number {
  const idx = PLAYBACK_RATES.findIndex((r) => Math.abs(r - current) < 0.01);
  if (idx === -1) return 1;
  return PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
}

export function formatPlayerTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function computeSeekPercent(
  currentTime: number,
  duration: number
): number {
  if (!Number.isFinite(currentTime) || !Number.isFinite(duration) || duration <= 0) {
    return 0;
  }
  const pct = (currentTime / duration) * 100;
  return Math.min(100, Math.max(0, Number(pct.toFixed(2))));
}

export function isSameOriginOrMediaStreamUrl(
  src: string,
  origin?: string
): boolean {
  if (!src) return false;
  if (src.startsWith('blob:') || src.startsWith('data:')) return true;
  if (src.startsWith('/')) return true;
  if (!origin) return false;
  try {
    return new URL(src, origin).origin === origin;
  } catch {
    return false;
  }
}

export function parsePlayerPreferences(raw: string | null): PlayerPreferences {
  if (!raw) return { ...DEFAULT_PLAYER_PREFERENCES };
  try {
    const parsed = JSON.parse(raw) as Partial<PlayerPreferences>;
    const fillMode: VideoFillMode =
      parsed.fillMode === 'cover' ||
      parsed.fillMode === 'fill' ||
      parsed.fillMode === 'zoom' ||
      parsed.fillMode === 'contain'
        ? parsed.fillMode
        : 'contain';
    return {
      volumePercent: clampVolumePercent(
        typeof parsed.volumePercent === 'number'
          ? parsed.volumePercent
          : DEFAULT_VOLUME_PERCENT
      ),
      brightnessPercent: clampBrightnessPercent(
        typeof parsed.brightnessPercent === 'number'
          ? parsed.brightnessPercent
          : DEFAULT_BRIGHTNESS_PERCENT
      ),
      fillMode,
    };
  } catch {
    return { ...DEFAULT_PLAYER_PREFERENCES };
  }
}

export function loadPlayerPreferences(): PlayerPreferences {
  try {
    return parsePlayerPreferences(localStorage.getItem(PLAYER_PREFS_STORAGE_KEY));
  } catch {
    return { ...DEFAULT_PLAYER_PREFERENCES };
  }
}

export const PLAYER_PREFS_EVENT = 'reflix:player-prefs-updated';

export function savePlayerPreferences(
  prefs: PlayerPreferences,
  broadcast = false
): void {
  const normalized: PlayerPreferences = {
    volumePercent: clampVolumePercent(prefs.volumePercent),
    brightnessPercent: clampBrightnessPercent(prefs.brightnessPercent),
    fillMode: prefs.fillMode,
  };
  try {
    localStorage.setItem(
      PLAYER_PREFS_STORAGE_KEY,
      JSON.stringify(normalized)
    );
    if (broadcast && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent<PlayerPreferences>(PLAYER_PREFS_EVENT, {
          detail: normalized,
        })
      );
    }
  } catch {
    // Ignore storage errors
  }
}

export type PlayerPopoverMode =
  | 'portal-sheet'
  | 'fullscreen-centered'
  | 'anchored';

export interface PlayerPopoverLayout {
  mode: PlayerPopoverMode;
  maxHeightPx: number | null;
}

export function resolvePlayerPopoverLayout(params: {
  containerWidth: number;
  containerHeight: number;
  viewportWidth?: number;
  isFullscreen: boolean;
}): PlayerPopoverLayout {
  const { containerWidth, containerHeight, viewportWidth = 1024, isFullscreen } =
    params;

  const hasMeasuredSize = containerWidth > 0 && containerHeight > 0;
  const isCompactNonFullscreen =
    !isFullscreen &&
    (hasMeasuredSize
      ? containerHeight < 420 || containerWidth < 560
      : viewportWidth < 640);

  if (isCompactNonFullscreen) {
    return {
      mode: 'portal-sheet',
      maxHeightPx: null,
    };
  }

  if (isFullscreen && hasMeasuredSize && containerHeight < 460) {
    return {
      mode: 'fullscreen-centered',
      maxHeightPx: Math.max(180, containerHeight - 24),
    };
  }

  const anchoredMaxHeight = hasMeasuredSize
    ? Math.max(180, Math.min(400, Math.floor(containerHeight - 108)))
    : 360;

  return {
    mode: 'anchored',
    maxHeightPx: anchoredMaxHeight,
  };
}

export type SurfaceDoubleTapAction =
  | 'seek-backward'
  | 'seek-forward'
  | 'toggle-fullscreen';

export function resolveSurfaceDoubleTapAction(
  offsetX: number,
  containerWidth: number
): SurfaceDoubleTapAction {
  if (!Number.isFinite(offsetX) || !Number.isFinite(containerWidth) || containerWidth <= 0) {
    return 'toggle-fullscreen';
  }
  const ratio = offsetX / containerWidth;
  if (ratio < 0.35) return 'seek-backward';
  if (ratio > 0.65) return 'seek-forward';
  return 'toggle-fullscreen';
}

export type SurfaceSingleTapOutcome = 'close-panel' | 'toggle-controls';

export function resolveSurfaceSingleTapOutcome(params: {
  hasActivePanel: boolean;
}): SurfaceSingleTapOutcome {
  return params.hasActivePanel ? 'close-panel' : 'toggle-controls';
}

export function shouldIgnoreMouseMoveAfterTouch(
  nowMs: number,
  lastTouchAtMs: number,
  thresholdMs = 900
): boolean {
  return lastTouchAtMs > 0 && nowMs - lastTouchAtMs >= 0 && nowMs - lastTouchAtMs < thresholdMs;
}

export function shouldIgnoreSurfaceToggleHide(
  nowMs: number,
  controlsShownAtMs: number,
  guardMs = 450
): boolean {
  return (
    controlsShownAtMs > 0 &&
    nowMs - controlsShownAtMs >= 0 &&
    nowMs - controlsShownAtMs < guardMs
  );
}

