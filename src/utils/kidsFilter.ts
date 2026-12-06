import type { CategoryShelfData } from '../data/catalogCategories';
import type { MediaItem } from '../types/media';
import { getMediaKey } from './media';

/**
 * Genres unsuitable for a Kids profile (Horror, Crime, Thriller, War, War & Politics,
 * News, Reality, Talk).
 */
export const KIDS_BLOCKED_GENRE_IDS = new Set<number>([
  27, // Horror
  80, // Crime
  53, // Thriller
  10752, // War
  10768, // War & Politics
  10763, // News
  10764, // Reality
  10767, // Talk
]);

/**
 * Positive child/family-friendly TMDB genre IDs.
 */
export const KIDS_POSITIVE_GENRE_IDS = new Set<number>([
  10751, // Family
  10762, // Kids
  16, // Animation
]);

/**
 * Category shelf IDs that only deliver mature/adult-oriented content and should be
 * omitted when Kids Mode is active.
 */
export const KIDS_HIDDEN_CATEGORY_IDS = new Set<string>([
  'crime-suspense',
  'terror-misterio',
  'misterio-investigacao',
  'maratonas-viciantes',
  'romance',
  'aclamados-critica',
  'drama',
]);

/**
 * Explicit blocklist for curated/popular titles that carry PG-13/TV-14/TV-MA ratings
 * or share genres like Animation (16), Comedy (35), or Sci-Fi/Fantasy (10765) but
 * are NOT appropriate for Kids mode.
 */
export const KIDS_BLOCKED_MEDIA_KEYS = new Set<string>([
  'movie:693134', // Dune: Part Two (PG-13)
  'movie:157336', // Interstellar (PG-13)
  'movie:155', // The Dark Knight (PG-13)
  'movie:872585', // Oppenheimer (R)
  'movie:27205', // Inception (PG-13)
  'movie:496243', // Parasite (R)
  'movie:335984', // Blade Runner 2049 (R)
  'movie:550', // Fight Club (R)
  'movie:313369', // La La Land (PG-13)
  'movie:11036', // The Notebook (PG-13)
  'movie:299534', // Avengers: Endgame (PG-13)
  'movie:361743', // Top Gun: Maverick (PG-13)
  'movie:1100782', // Smile 2 (R)
  'movie:419430', // Get Out (R)
  'movie:346698', // Barbie (PG-13)
  'movie:603692', // John Wick: Chapter 4 (R)
  'movie:238', // The Godfather (R)
  'movie:680', // Pulp Fiction (R)
  'movie:545611', // Everything Everywhere All at Once (R)
  'movie:1581', // The Holiday (PG-13)
  'tv:1396', // Breaking Bad (TV-MA)
  'tv:1399', // Game of Thrones (TV-MA)
  'tv:66732', // Stranger Things (TV-14)
  'tv:100088', // The Last of Us (TV-MA)
  'tv:95396', // Severance (TV-MA)
  'tv:94997', // House of the Dragon (TV-MA)
  'tv:1429', // Attack on Titan (TV-MA)
  'tv:91239', // Bridgerton (TV-MA)
  'tv:60574', // Peaky Blinders (TV-MA)
  'tv:1398', // The Sopranos (TV-MA)
  'tv:70523', // Dark (TV-MA)
  'tv:136315', // The Bear (TV-MA)
  'tv:94605', // Arcane (TV-14)
  'tv:119051', // Wednesday (TV-14)
  'tv:87108', // Chernobyl (TV-MA)
  'tv:76331', // Succession (TV-MA)
  'tv:88329', // Hawkeye (TV-14)
  'tv:95479', // Dash & Lily (TV-14)
  'tv:94954', // Home for Christmas (TV-MA)
]);

/**
 * Curated & classic family/kids titles explicitly verified as safe for children.
 */
export const KIDS_SAFE_MEDIA_KEYS = new Set<string>([
  'movie:1022789', // Divertida Mente 2
  'movie:9806', // Os Incríveis
  'movie:771', // Esqueceram de Mim
  'movie:772', // Esqueceram de Mim 2
  'movie:10719', // Um Duende em Nova York
  'movie:508965', // Klaus
  'movie:360920', // O Grinch (2018)
  'movie:8871', // O Grinch (2000)
  'movie:862', // Toy Story
  'movie:12', // Procurando Nemo
  'movie:129', // A Viagem de Chihiro
  'movie:20352', // Meu Malvado Favorito
  'movie:527774', // Crônicas de Natal / Raya
  'tv:194766', // Meu Papai é Noel (The Santa Clauses)
  'tv:246', // Avatar: A Lenda de Aang
  'tv:82728', // Bluey
  'tv:387', // Bob Esponja
]);

export const KIDS_UNSAFE_CERTIFICATIONS = new Set<string>([
  'R',
  'NC-17',
  'X',
  'NR',
  'UNRATED',
  'TV-MA',
  'TV-14',
  '14',
  '16',
  '18',
]);

export const KIDS_SAFE_CERTIFICATIONS = new Set<string>([
  'G',
  'PG',
  'TV-Y',
  'TV-Y7',
  'TV-Y7-FV',
  'TV-G',
  'TV-PG',
  'L',
  'AL',
  '10',
]);

export interface KidsSafetyCandidate {
  id: number;
  mediaType: 'movie' | 'tv';
  genreIds?: number[];
  adult?: boolean;
  certification?: string | null;
}

export function isKidsSafeMedia(item: KidsSafetyCandidate | null | undefined): boolean {
  if (!item || !Number.isInteger(item.id)) return false;
  if (item.adult === true) return false;

  const key = getMediaKey(item);
  if (KIDS_BLOCKED_MEDIA_KEYS.has(key)) return false;

  if (item.certification) {
    const cert = item.certification.trim().toUpperCase();
    if (KIDS_UNSAFE_CERTIFICATIONS.has(cert)) return false;
  }

  if (KIDS_SAFE_MEDIA_KEYS.has(key)) return true;

  const genreIds = Array.isArray(item.genreIds) ? item.genreIds : [];
  if (genreIds.length === 0) return false;

  if (genreIds.some((gid) => KIDS_BLOCKED_GENRE_IDS.has(gid))) {
    return false;
  }

  // Romance-centric or Mystery-centric titles without an explicit Family/Kids tag
  // are excluded so mature dramas/mysteries do not leak into Kids mode.
  const hasFamilyOrKidsGenre =
    genreIds.includes(10751) || genreIds.includes(10762);
  if (genreIds.includes(10749) && !hasFamilyOrKidsGenre) return false;
  if (genreIds.includes(9648) && !hasFamilyOrKidsGenre) return false;

  if (item.certification) {
    const cert = item.certification.trim().toUpperCase();
    if (KIDS_SAFE_CERTIFICATIONS.has(cert)) {
      return genreIds.some(
        (gid) =>
          KIDS_POSITIVE_GENRE_IDS.has(gid) || gid === 12 || gid === 35 || gid === 14
      );
    }
  }

  return genreIds.some((gid) => KIDS_POSITIVE_GENRE_IDS.has(gid));
}

export function filterKidsSafeItems<T extends KidsSafetyCandidate>(items: T[]): T[] {
  return items.filter((item) => isKidsSafeMedia(item));
}

export function filterKidsCategoryShelves(
  shelves: CategoryShelfData[],
  fallbackCatalog: MediaItem[] = []
): CategoryShelfData[] {
  const safeCatalog = filterKidsSafeItems(fallbackCatalog);

  return shelves
    .filter((shelf) => !KIDS_HIDDEN_CATEGORY_IDS.has(shelf.id))
    .map((shelf) => {
      const safeItems = filterKidsSafeItems(shelf.items);
      if (safeItems.length >= 3 || safeCatalog.length === 0) {
        return {
          ...shelf,
          items: safeItems,
        };
      }
      // Top up sparsely populated kids shelves (e.g. Espetáculos de Natal) using kids-safe items of the matching type when appropriate
      const seen = new Set(safeItems.map((entry) => getMediaKey(entry)));
      const scopedExtras = safeCatalog.filter((entry) => {
        if (seen.has(getMediaKey(entry))) return false;
        if (shelf.id === 'filmes-de-natal' || shelf.id === 'espetaculos-de-natal') {
          return shelf.id === 'filmes-de-natal'
            ? entry.mediaType === 'movie'
            : entry.mediaType === 'tv';
        }
        return entry.genreIds.some((gid) =>
          shelf.id === 'acao-aventura'
            ? gid === 12 || gid === 28 || gid === 10759
            : shelf.id === 'ficcao-fantasia'
              ? gid === 14 || gid === 878 || gid === 10765
              : shelf.id === 'comedia'
                ? gid === 35
                : shelf.id === 'animacao'
                  ? gid === 16
                  : gid === 10751 || gid === 10762
        );
      });
      return {
        ...shelf,
        items: [...safeItems, ...scopedExtras].slice(0, 14),
      };
    })
    .filter((shelf) => shelf.items.length > 0);
}
