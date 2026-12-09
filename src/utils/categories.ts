import {
  CHRISTMAS_MOVIE_TMDB_IDS,
  CHRISTMAS_TV_TMDB_IDS,
  PORTUGUESE_CATEGORY_SHELVES,
  type CatalogCategoryConfig,
  type CategoryShelfData,
} from '../data/catalogCategories';
import { CURATED_CATALOG } from '../data/catalogSeed';
import type { MediaItem } from '../types/media';
import { getMediaKey } from './media';

export type CategoryScope = 'all' | 'movie' | 'tv';

export function normalizeCategoryScope(
  input: string | null | undefined
): CategoryScope {
  if (input === 'movie') return 'movie';
  if (input === 'tv') return 'tv';
  return 'all';
}

export function getCategoriesForScope(
  scope: CategoryScope
): CatalogCategoryConfig[] {
  return PORTUGUESE_CATEGORY_SHELVES.filter((cat) =>
    cat.supportedScopes.includes(scope)
  );
}

export function interleaveMediaLists(
  first: MediaItem[],
  second: MediaItem[],
  limit = 16
): MediaItem[] {
  const seen = new Set<string>();
  const merged: MediaItem[] = [];
  const maxLen = Math.max(first.length, second.length);

  for (let i = 0; i < maxLen; i += 1) {
    for (const candidate of [first[i], second[i]]) {
      if (!candidate) continue;
      const key = getMediaKey(candidate);
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(candidate);
        if (merged.length >= limit) return merged;
      }
    }
  }
  return merged;
}

export function deduplicateCategoryShelves(
  shelves: CategoryShelfData[],
  maxItemsPerShelf = 14,
  minItemsPerShelf = 6
): CategoryShelfData[] {
  const seenGlobal = new Set<string>();

  return shelves
    .map((shelf) => {
      const seenLocal = new Set<string>();
      const uniqueWithinShelf: MediaItem[] = [];
      for (const item of shelf.items) {
        const key = getMediaKey(item);
        if (!seenLocal.has(key)) {
          seenLocal.add(key);
          uniqueWithinShelf.push(item);
        }
      }

      const fresh: MediaItem[] = [];
      const fallback: MediaItem[] = [];
      for (const item of uniqueWithinShelf) {
        const key = getMediaKey(item);
        if (!seenGlobal.has(key)) {
          fresh.push(item);
        } else {
          fallback.push(item);
        }
      }

      const chosen: MediaItem[] = [];
      for (const item of fresh) {
        if (chosen.length >= maxItemsPerShelf) break;
        chosen.push(item);
        seenGlobal.add(getMediaKey(item));
      }

      if (chosen.length < minItemsPerShelf) {
        for (const item of fallback) {
          if (chosen.length >= minItemsPerShelf) break;
          chosen.push(item);
        }
      }

      return {
        id: shelf.id,
        title: shelf.title,
        items: chosen,
      };
    })
    .filter((shelf) => shelf.items.length > 0);
}

import {
  filterKidsCategoryShelves,
  filterKidsSafeItems,
} from './kidsFilter';

const CHRISTMAS_MOVIE_ID_SET = new Set<number>(CHRISTMAS_MOVIE_TMDB_IDS);
const CHRISTMAS_TV_ID_SET = new Set<number>(CHRISTMAS_TV_TMDB_IDS);

export function buildSeedCategoryShelves(
  scope: CategoryScope,
  sourceCatalog: MediaItem[] = CURATED_CATALOG,
  isKids = false
): CategoryShelfData[] {
  const effectiveCatalog = isKids
    ? filterKidsSafeItems(sourceCatalog)
    : sourceCatalog;
  const categories = getCategoriesForScope(scope);
  const rawShelves: CategoryShelfData[] = categories.map((cat) => {
    if (cat.id === 'filmes-de-natal') {
      const holidayMovies = effectiveCatalog.filter(
        (item) => item.mediaType === 'movie' && CHRISTMAS_MOVIE_ID_SET.has(item.id)
      );
      const familyFallback = effectiveCatalog.filter(
        (item) =>
          item.mediaType === 'movie' &&
          !CHRISTMAS_MOVIE_ID_SET.has(item.id) &&
          item.genreIds.some((gid) => cat.seedGenreIds.includes(gid))
      );
      return {
        id: cat.id,
        title: cat.title,
        items: [...holidayMovies, ...familyFallback],
      };
    }

    if (cat.id === 'espetaculos-de-natal') {
      const holidayTv = effectiveCatalog.filter(
        (item) => item.mediaType === 'tv' && CHRISTMAS_TV_ID_SET.has(item.id)
      );
      const familyFallback = effectiveCatalog.filter(
        (item) =>
          item.mediaType === 'tv' &&
          !CHRISTMAS_TV_ID_SET.has(item.id) &&
          item.genreIds.some((gid) => cat.seedGenreIds.includes(gid))
      );
      return {
        id: cat.id,
        title: cat.title,
        items: [...holidayTv, ...familyFallback],
      };
    }

    const matching = effectiveCatalog.filter((item) => {
      if (scope !== 'all' && item.mediaType !== scope) return false;
      return item.genreIds.some((gid) => cat.seedGenreIds.includes(gid));
    });
    const fallbackPool =
      matching.length >= 4
        ? matching
        : [
            ...matching,
            ...effectiveCatalog.filter(
              (item) =>
                (scope === 'all' || item.mediaType === scope) &&
                !matching.includes(item)
            ),
          ];
    return {
      id: cat.id,
      title: cat.title,
      items: fallbackPool,
    };
  });

  const deduplicated = deduplicateCategoryShelves(rawShelves, 18, 6);
  return isKids
    ? filterKidsCategoryShelves(deduplicated, effectiveCatalog)
    : deduplicated;
}
