import type { EpisodeInfo, MediaType, SeasonSummary } from '../types/media';

export interface NextEpisodeTarget {
  season: number;
  episode: number;
  episodeName?: string;
  isNextSeason: boolean;
}

export const NEXT_EPISODE_COUNTDOWN_MS = 10_000;

export function resolveNextEpisodeTarget(params: {
  mediaType: MediaType;
  currentSeason: number;
  currentEpisode: number;
  episodes?: EpisodeInfo[];
  seasons?: SeasonSummary[];
}): NextEpisodeTarget | null {
  const {
    mediaType,
    currentSeason,
    currentEpisode,
    episodes = [],
    seasons = [],
  } = params;

  if (mediaType !== 'tv') return null;

  const currentSeasonMeta = seasons.find(
    (s) => s.seasonNumber === currentSeason
  );
  const episodesInSeason = Math.max(
    episodes.length,
    currentSeasonMeta?.episodeCount ?? 0
  );

  if (currentEpisode < episodesInSeason) {
    const nextNum = currentEpisode + 1;
    const nextEpInfo = episodes.find((ep) => ep.episodeNumber === nextNum);
    return {
      season: currentSeason,
      episode: nextNum,
      episodeName: nextEpInfo?.name,
      isNextSeason: false,
    };
  }

  const nextSeasonMeta = [...seasons]
    .filter(
      (s) => s.seasonNumber > currentSeason && s.seasonNumber > 0 && s.episodeCount > 0
    )
    .sort((a, b) => a.seasonNumber - b.seasonNumber)[0];

  if (nextSeasonMeta) {
    return {
      season: nextSeasonMeta.seasonNumber,
      episode: 1,
      isNextSeason: true,
    };
  }

  return null;
}

/**
 * Returns how many seconds before the end of an episode the fallback Next Episode
 * prompt should appear when chapter markers or visual credits detection haven't
 * already fired earlier.
 */
export function getCreditsThresholdSeconds(durationSeconds: number): number {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return 0;

  if (durationSeconds < 20) {
    return Number(
      Math.min(durationSeconds * 0.4, Math.max(0.8, durationSeconds * 0.28)).toFixed(
        2
      )
    );
  }

  if (durationSeconds < 120) {
    return Math.min(18, Math.max(5, Math.round(durationSeconds * 0.18)));
  }

  if (durationSeconds < 1200) {
    return Math.min(90, Math.max(24, Math.round(durationSeconds * 0.09)));
  }

  if (durationSeconds < 2400) {
    return Math.min(135, Math.max(90, Math.round(durationSeconds * 0.075)));
  }

  return Math.min(210, Math.max(120, Math.round(durationSeconds * 0.065)));
}

export function shouldShowNextEpisodePrompt(params: {
  hasNextEpisode: boolean;
  currentTime: number;
  duration: number;
  hasEnded: boolean;
  dismissed: boolean;
  detectedCreditsAtSec?: number | null;
}): boolean {
  const {
    hasNextEpisode,
    currentTime,
    duration,
    hasEnded,
    dismissed,
    detectedCreditsAtSec = null,
  } = params;
  if (!hasNextEpisode || dismissed) return false;
  if (hasEnded) return true;
  if (!Number.isFinite(duration) || duration <= 0) return false;
  if (!Number.isFinite(currentTime) || currentTime <= 0) return false;

  const minElapsed = Math.min(1.2, duration * 0.35);
  if (currentTime < minElapsed) return false;

  if (
    typeof detectedCreditsAtSec === 'number' &&
    Number.isFinite(detectedCreditsAtSec) &&
    detectedCreditsAtSec > 0 &&
    currentTime >= detectedCreditsAtSec
  ) {
    return true;
  }

  const threshold = getCreditsThresholdSeconds(duration);
  if (threshold <= 0) return false;

  const remaining = Math.max(0, duration - currentTime);
  return remaining <= threshold;
}

export function computeLiquidFillState(
  elapsedMs: number,
  totalMs = NEXT_EPISODE_COUNTDOWN_MS
): {
  percent: number;
  remainingSeconds: number;
  complete: boolean;
} {
  const safeTotal = Math.max(1, totalMs);
  const clampedElapsed = Math.min(safeTotal, Math.max(0, elapsedMs));
  const percent = Number(((clampedElapsed / safeTotal) * 100).toFixed(2));
  const remainingSeconds = Math.max(
    0,
    Math.ceil((safeTotal - clampedElapsed) / 1000)
  );
  return {
    percent,
    remainingSeconds,
    complete: clampedElapsed >= safeTotal,
  };
}
