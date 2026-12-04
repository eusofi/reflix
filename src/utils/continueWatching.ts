import type { ContinueWatchingItem, MediaItem, MediaType } from '../types/media';
import { getMediaKey } from './media';

export const VIDRIFT_ALLOWED_ORIGINS = new Set([
  'https://embed.vidrift.net',
  'https://embed.vidrift.in',
]);

export const CONTINUE_WATCHING_STORAGE_KEY = 'reflix:continue-watching:v1';
const MAX_CONTINUE_WATCHING_ITEMS = 20;

export interface VidriftServerInfo {
  value: string;
  label: string;
  state: string;
}

export interface ParsedVidriftEvent {
  type:
    | 'vidrift:progress'
    | 'vidrift:state'
    | 'vidrift:paused'
    | 'vidrift:unpaused'
    | 'vidrift:ended'
    | 'vidrift:episode'
    | 'vidrift:command-error'
    | 'vidrift:providers'
    | 'vidrift:provider-picked'
    | 'vidrift:error'
    | 'vidrift:fullscreen';
  tmdbId?: number;
  mediaType?: MediaType;
  season?: number;
  episode?: number;
  currentTime?: number;
  duration?: number;
  paused?: boolean;
  command?: string;
  reason?: string;
  currentServer?: string;
  servers?: VidriftServerInfo[];
}

function parseVidriftServersList(rawList: unknown): VidriftServerInfo[] | undefined {
  if (!Array.isArray(rawList)) return undefined;
  const parsed: VidriftServerInfo[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const value = typeof obj.value === 'string' ? obj.value.trim() : '';
    const label = typeof obj.label === 'string' ? obj.label.trim() : value;
    const state = typeof obj.state === 'string' ? obj.state.trim().toLowerCase() : '';
    if (value) {
      parsed.push({ value, label: label || value, state });
    }
  }
  return parsed.length > 0 ? parsed : undefined;
}

export function pickNextVidriftServer(
  servers: readonly VidriftServerInfo[],
  triedServers: ReadonlySet<string>,
  currentServer?: string | null
): VidriftServerInfo | null {
  if (servers.length === 0) return null;
  const currentLower = (currentServer || '').toLowerCase();

  // Prefer servers explicitly marked ready that haven't been tried
  const readyCandidate = servers.find((srv) => {
    const val = srv.value.toLowerCase();
    return (
      val !== currentLower &&
      !triedServers.has(val) &&
      srv.state === 'ready'
    );
  });
  if (readyCandidate) return readyCandidate;

  // Otherwise pick any non-failed untried server
  const untriedCandidate = servers.find((srv) => {
    const val = srv.value.toLowerCase();
    return (
      val !== currentLower &&
      !triedServers.has(val) &&
      srv.state !== 'failed' &&
      srv.state !== 'unavailable'
    );
  });
  return untriedCandidate ?? null;
}

export function parseVidriftMessage(
  origin: string,
  data: unknown
): ParsedVidriftEvent | null {
  if (!VIDRIFT_ALLOWED_ORIGINS.has(origin)) return null;
  if (!data || typeof data !== 'object') return null;

  const raw = data as Record<string, unknown>;
  const type = raw.type;
  if (typeof type !== 'string' || !type.startsWith('vidrift:')) {
    return null;
  }

  const supported =
    type === 'vidrift:progress' ||
    type === 'vidrift:state' ||
    type === 'vidrift:paused' ||
    type === 'vidrift:unpaused' ||
    type === 'vidrift:ended' ||
    type === 'vidrift:episode' ||
    type === 'vidrift:command-error' ||
    type === 'vidrift:providers' ||
    type === 'vidrift:provider-picked' ||
    type === 'vidrift:error' ||
    type === 'vidrift:fullscreen';

  if (!supported) return null;

  const toFiniteNumber = (val: unknown): number | undefined => {
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    if (typeof val === 'string' && val.trim().length > 0) {
      const parsed = Number(val.trim());
      if (Number.isFinite(parsed)) return parsed;
    }
    return undefined;
  };

  const currentServerRaw =
    typeof raw.current === 'string'
      ? raw.current
      : typeof raw.server === 'string'
        ? raw.server
        : typeof raw.provider === 'string'
          ? raw.provider
          : undefined;

  const servers =
    parseVidriftServersList(raw.providers) ??
    parseVidriftServersList(raw.servers);

  return {
    type,
    tmdbId: toFiniteNumber(raw.tmdbId),
    mediaType:
      raw.mediaType === 'tv'
        ? 'tv'
        : raw.mediaType === 'movie'
          ? 'movie'
          : undefined,
    season: toFiniteNumber(raw.season),
    episode: toFiniteNumber(raw.episode),
    currentTime: toFiniteNumber(raw.currentTime),
    duration: toFiniteNumber(raw.duration),
    paused: typeof raw.paused === 'boolean' ? raw.paused : undefined,
    command: typeof raw.command === 'string' ? raw.command : undefined,
    reason:
      typeof raw.reason === 'string'
        ? raw.reason
        : typeof raw.message === 'string'
          ? raw.message
          : undefined,
    currentServer: currentServerRaw?.trim() || undefined,
    servers,
  };
}

export function isPlaybackCompleted(
  currentTime: number,
  duration: number
): boolean {
  if (!Number.isFinite(currentTime) || !Number.isFinite(duration)) return false;
  if (duration < 60) return false;
  return currentTime / duration >= 0.95;
}

export function computeProgressPercent(
  currentTime: number,
  duration: number
): number {
  if (!Number.isFinite(currentTime) || currentTime <= 0) return 0;
  if (!Number.isFinite(duration) || duration <= 0) return 8;
  const pct = (currentTime / duration) * 100;
  return Math.min(100, Math.max(4, Math.round(pct)));
}

export function formatRemainingTime(
  currentTime: number,
  duration: number
): string {
  if (!Number.isFinite(duration) || duration <= 0) {
    return formatPlaybackTimestamp(currentTime);
  }
  const remainingSec = Math.max(0, Math.round(duration - currentTime));
  if (remainingSec <= 30) {
    return 'Quase no fim';
  }
  const totalMins = Math.max(1, Math.round(remainingSec / 60));
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs > 0 && mins > 0) return `Restam ${hrs}h ${mins}m`;
  if (hrs > 0) return `Restam ${hrs}h`;
  return `Restam ${mins}m`;
}

export function formatPlaybackTimestamp(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0m';
  const totalSec = Math.floor(seconds);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  }
  if (mins > 0) {
    return `${mins}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${secs}s`;
}

export interface UpsertContinueWatchingPayload {
  media: MediaItem;
  currentTime: number;
  duration?: number | null;
  season?: number;
  episode?: number;
  episodeName?: string;
  now?: number;
}

export function upsertContinueWatching(
  list: ContinueWatchingItem[],
  payload: UpsertContinueWatchingPayload
): ContinueWatchingItem[] {
  const key = getMediaKey(payload.media);
  const existing = list.find((entry) => getMediaKey(entry.media) === key);

  const safeCurrentTime = Math.max(0, Math.floor(payload.currentTime));
  const fallbackDuration = payload.media.runtime
    ? payload.media.runtime * 60
    : existing?.duration ?? 0;
  const effectiveDuration =
    payload.duration && payload.duration > 0
      ? Math.floor(payload.duration)
      : fallbackDuration;

  // Only track real playback once past VidRift's initial 5-second start mark
  // unless already tracked in Continue Watching.
  if (safeCurrentTime < 5 && !existing) {
    return list;
  }

  if (isPlaybackCompleted(safeCurrentTime, effectiveDuration)) {
    return list.filter((entry) => getMediaKey(entry.media) !== key);
  }

  const nextItem: ContinueWatchingItem = {
    media: {
      ...existing?.media,
      ...payload.media,
      logoUrl: payload.media.logoUrl ?? existing?.media.logoUrl ?? null,
      backdropUrl:
        payload.media.backdropUrl ?? existing?.media.backdropUrl ?? null,
      posterUrl: payload.media.posterUrl ?? existing?.media.posterUrl ?? null,
    },
    currentTime: safeCurrentTime,
    duration: effectiveDuration,
    season:
      payload.media.mediaType === 'tv'
        ? payload.season ?? existing?.season ?? 1
        : undefined,
    episode:
      payload.media.mediaType === 'tv'
        ? payload.episode ?? existing?.episode ?? 1
        : undefined,
    episodeName:
      payload.media.mediaType === 'tv'
        ? payload.episodeName ?? existing?.episodeName
        : undefined,
    updatedAt: payload.now ?? Date.now(),
  };

  const withoutCurrent = list.filter((entry) => getMediaKey(entry.media) !== key);
  return [nextItem, ...withoutCurrent]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_CONTINUE_WATCHING_ITEMS);
}

export function removeContinueWatching(
  list: ContinueWatchingItem[],
  mediaKey: string
): ContinueWatchingItem[] {
  return list.filter((entry) => getMediaKey(entry.media) !== mediaKey);
}

export function loadContinueWatching(): ContinueWatchingItem[] {
  try {
    const raw = localStorage.getItem(CONTINUE_WATCHING_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ContinueWatchingItem =>
          Boolean(item) &&
          typeof item === 'object' &&
          Boolean((item as ContinueWatchingItem).media?.id) &&
          typeof (item as ContinueWatchingItem).currentTime === 'number'
      )
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_CONTINUE_WATCHING_ITEMS);
  } catch {
    return [];
  }
}

export function saveContinueWatching(list: ContinueWatchingItem[]): void {
  try {
    localStorage.setItem(CONTINUE_WATCHING_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore quota or storage restriction errors
  }
}
