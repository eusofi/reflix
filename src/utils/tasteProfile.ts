import { CURATED_CATALOG } from '../data/catalogSeed';
import type { MediaItem } from '../types/media';
import type { CategoryScope } from './categories';
import { getMediaKey } from './media';

export interface TasteProfile {
  genreScores: Record<string, number>;
  watchedKeys: string[];
  lastWatchedTitle?: string;
  lastWatchedGenreIds?: number[];
  updatedAt: number;
}

export const TASTE_PROFILE_DEFAULT_KEY = 'reflix:taste-profile:v1';

const COMPOSITE_GENRE_EXPANSION: Record<number, number[]> = {
  10759: [10759, 28, 12],
  10765: [10765, 878, 14],
};

export function createEmptyTasteProfile(): TasteProfile {
  return {
    genreScores: {},
    watchedKeys: [],
    updatedAt: 0,
  };
}

export function parseTasteProfile(raw: string | null): TasteProfile {
  if (!raw) return createEmptyTasteProfile();
  try {
    const parsed = JSON.parse(raw) as Partial<TasteProfile>;
    const genreScores: Record<string, number> = {};
    if (parsed.genreScores && typeof parsed.genreScores === 'object') {
      for (const [k, v] of Object.entries(parsed.genreScores)) {
        if (/^\d+$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v > 0) {
          genreScores[k] = v;
        }
      }
    }
    const watchedKeys = Array.isArray(parsed.watchedKeys)
      ? parsed.watchedKeys
          .filter((x): x is string => typeof x === 'string' && x.includes(':'))
          .slice(0, 40)
      : [];
    return {
      genreScores,
      watchedKeys,
      lastWatchedTitle:
        typeof parsed.lastWatchedTitle === 'string'
          ? parsed.lastWatchedTitle
          : undefined,
      lastWatchedGenreIds: Array.isArray(parsed.lastWatchedGenreIds)
        ? parsed.lastWatchedGenreIds.filter(
            (n): n is number => typeof n === 'number' && Number.isInteger(n)
          )
        : undefined,
      updatedAt:
        typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : 0,
    };
  } catch {
    return createEmptyTasteProfile();
  }
}

export function loadTasteProfile(storageKey = TASTE_PROFILE_DEFAULT_KEY): TasteProfile {
  try {
    return parseTasteProfile(localStorage.getItem(storageKey));
  } catch {
    return createEmptyTasteProfile();
  }
}

export function saveTasteProfile(
  profile: TasteProfile,
  storageKey = TASTE_PROFILE_DEFAULT_KEY
): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}

export function recordTasteInteraction(
  current: TasteProfile,
  item: MediaItem,
  weight = 5
): TasteProfile {
  const safeWeight = Math.max(1, Math.min(20, Math.round(weight)));
  const nextScores: Record<string, number> = { ...current.genreScores };

  const rawGenres = item.genreIds ?? [];
  const primaryGenre = rawGenres[0];

  for (const gid of rawGenres) {
    const expanded = COMPOSITE_GENRE_EXPANSION[gid] ?? [gid];
    for (const targetGid of expanded) {
      const key = String(targetGid);
      const boost = targetGid === primaryGenre ? safeWeight + 1 : safeWeight;
      nextScores[key] = (nextScores[key] ?? 0) + boost;
    }
  }

  const mediaKey = getMediaKey(item);
  const nextWatched = [
    mediaKey,
    ...current.watchedKeys.filter((k) => k !== mediaKey),
  ].slice(0, 40);

  return {
    genreScores: nextScores,
    watchedKeys: nextWatched,
    lastWatchedTitle: item.title,
    lastWatchedGenreIds: rawGenres,
    updatedAt: Date.now(),
  };
}

export function getTopTasteGenreIds(
  profile: TasteProfile,
  limit = 3
): number[] {
  return Object.entries(profile.genreScores)
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([idStr]) => Number(idStr));
}

export function getDominantTasteGenreId(profile: TasteProfile): number | null {
  // Prefer the strongest explicit genre; if user recently watched Romance (10749) etc., return highest score
  const top = getTopTasteGenreIds(profile, 1);
  return top.length > 0 ? top[0] : null;
}

export function buildSeedRecommendations(
  catalog: MediaItem[] = CURATED_CATALOG,
  profile: TasteProfile = createEmptyTasteProfile(),
  scope: CategoryScope = 'all',
  limit = 10
): MediaItem[] {
  const excludeSet = new Set(profile.watchedKeys);
  const scoped = catalog.filter((item) =>
    scope === 'all' ? true : item.mediaType === scope
  );

  const hasSignals = Object.keys(profile.genreScores).length > 0;

  const scored = scoped.map((item) => {
    const key = getMediaKey(item);
    const alreadyWatchedPenalty = excludeSet.has(key) ? -100 : 0;
    let affinityScore = 0;
    if (hasSignals) {
      for (const gid of item.genreIds) {
        const expanded = COMPOSITE_GENRE_EXPANSION[gid] ?? [gid];
        for (const target of expanded) {
          affinityScore += profile.genreScores[String(target)] ?? 0;
        }
      }
    }
    const artBonus = item.backdropUrl ? 2 : 0;
    const total = alreadyWatchedPenalty + affinityScore * 3 + item.voteAverage + artBonus;
    return { item, total, affinityScore };
  });

  scored.sort((a, b) => b.total - a.total);
  return scored.slice(0, limit).map((entry) => entry.item);
}
