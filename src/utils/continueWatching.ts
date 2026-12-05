import type { ContinueWatchingItem, MediaItem } from '../types/media';
import { getMediaKey } from './media';

export const CONTINUE_WATCHING_STORAGE_KEY = 'reflix:continue-watching:v1';
const MAX_CONTINUE_WATCHING_ITEMS = 20;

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

  // Only track real playback once past the initial 5-second start mark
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
