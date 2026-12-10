import 'dotenv/config';
import express from 'express';
import { execFile, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  getConfiguredFirebaseAuthDomain,
  verifyFirebaseIdToken,
} from './server/firebaseTokenVerifier';
import { TorrentStreamManager } from './server/torrentStreamer';
import { CompatHlsManager } from './server/compatHlsTranscoder';
import { resolveDirectHdTrailer } from './server/trailerResolver';
import {
  getPresetCharacterAvatarGroups,
  searchOfficialCharacterAvatars,
  type CharacterAvatarGroup,
} from './server/characterAvatars';
import { CURATED_CATALOG, PORTUGUESE_GENRES } from './src/data/catalogSeed';
import {
  buildFallbackEpisodes,
  filterMediaCatalog,
  getMediaKey,
  pickBestTmdbLogo,
  pickBestTmdbTrailer,
  type TmdbLogoCandidate,
  type TmdbVideoCandidate,
} from './src/utils/media';
import { upgradeTmdbBackdropToOriginal } from './src/utils/trailerStream';
import { sanitizeDownloadFilename } from './src/utils/downloadHelper';
import { resolveMediaAwards } from './src/utils/awards';
import {
  buildSeedCategoryShelves,
  deduplicateCategoryShelves,
  getCategoriesForScope,
  interleaveMediaLists,
  normalizeCategoryScope,
  type CategoryScope,
} from './src/utils/categories';
import {
  buildSeedRecommendations,
  createEmptyTasteProfile,
} from './src/utils/tasteProfile';
import {
  DEFAULT_LANGUAGE,
  normalizeLanguageCode,
} from './src/i18n/translations';
import {
  CHRISTMAS_MOVIE_TMDB_IDS,
  CHRISTMAS_TV_TMDB_IDS,
  type CategoryShelfData,
} from './src/data/catalogCategories';
import {
  findCreditsChapterStartSec,
  type FFprobeChapterInput,
} from './src/utils/creditsDetector';
import {
  getPlatformBySlug,
  splitSeedIntoPlatformSections,
} from './src/utils/platforms';
import {
  buildStremioVideoIds,
  filterPlaceholderNoticeStreams,
  isBlockedHostname,
  isRateLimitNoticeStream,
  normalizeStremioManifestUrl,
  normalizeStremioStream,
  parseStremioManifest,
  pickBestCinemetaMatch,
  rankAndFilterStreams,
  sanitizeHttpUrl,
} from './src/utils/stremio';
import {
  inferMediaMimeType,
  isM3u8Response,
  rewriteM3u8PlaylistUrls,
} from './src/utils/streamPlayback';
import {
  KIDS_HIDDEN_CATEGORY_IDS,
  filterKidsCategoryShelves,
  filterKidsSafeItems,
} from './src/utils/kidsFilter';
import { resolveTmdbAuthConfig } from './src/utils/tmdbAuth';
import type {
  CastMember,
  EpisodeInfo,
  MediaItem,
  MediaType,
  SeasonSummary,
  StremioAddonStreamStatus,
  StremioStreamItem,
} from './src/types/media';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_POSTER = 'https://image.tmdb.org/t/p/w500';
const TMDB_IMAGE_BACKDROP = 'https://image.tmdb.org/t/p/w1280';

const GENRE_MAP = new Map<number, string>(
  PORTUGUESE_GENRES.map((g) => [g.id, g.name])
);

function getTmdbAuth() {
  return resolveTmdbAuthConfig(process.env);
}

function hasTmdbConfig(): boolean {
  return getTmdbAuth().mode !== 'none';
}

async function fetchTmdb<T>(
  endpoint: string,
  params: Record<string, string | number> = {},
  language = DEFAULT_LANGUAGE
): Promise<T> {
  const auth = getTmdbAuth();
  if (auth.mode === 'none' || !auth.token) {
    throw new Error('TMDB credentials not configured');
  }

  const url = new URL(`${TMDB_BASE}${endpoint}`);
  url.searchParams.set('language', normalizeLanguageCode(language));
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, String(v));
  }
  if (auth.mode === 'v3_key') {
    url.searchParams.set('api_key', auth.token);
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (auth.mode === 'v4_bearer') {
    headers.Authorization = `Bearer ${auth.token}`;
  }

  const res = await fetch(url.toString(), {
    headers,
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`TMDB HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

interface TmdbRawItem {
  id: number;
  adult?: boolean;
  media_type?: string;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  status?: string;
  original_language?: string;
  production_companies?: { name: string }[];
  networks?: { name: string }[];
  vote_average?: number;
  genre_ids?: number[];
  genres?: { id: number; name: string }[];
  runtime?: number | null;
  tagline?: string;
  seasons?: { season_number: number; name: string; episode_count: number }[];
  credits?: {
    cast?: {
      id: number;
      name: string;
      character?: string;
      profile_path?: string | null;
    }[];
    crew?: { name: string; job?: string }[];
  };
  created_by?: { name: string }[];
  images?: {
    logos?: TmdbLogoCandidate[];
  };
  external_ids?: {
    imdb_id?: string | null;
  };
  recommendations?: {
    results?: TmdbRawItem[];
  };
  similar?: {
    results?: TmdbRawItem[];
  };
}

function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/i, '');
  const version = net.isIP(clean);
  if (version === 4) {
    const parts = clean.split('.').map(Number);
    if (parts.length !== 4) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (version === 6) {
    const lower = clean.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
      return true;
    }
    return false;
  }
  return true;
}

async function assertPublicHttpUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Protocolo não permitido');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Credenciais na URL não são permitidas');
  }
  if (isBlockedHostname(parsed.hostname)) {
    throw new Error('Host privado ou local não permitido');
  }
  if (net.isIP(parsed.hostname)) {
    if (isPrivateOrReservedIp(parsed.hostname)) {
      throw new Error('Endereço IP privado não permitido');
    }
    return parsed;
  }
  const records = await dns.lookup(parsed.hostname, { all: true });
  if (!records || records.length === 0) {
    throw new Error('Host não resolvido');
  }
  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error('Destino resolve para rede privada');
    }
  }
  return parsed;
}

async function fetchExternalJsonSafe<T>(
  rawUrl: string,
  redirectsLeft = 2,
  timeoutMs = 15000,
  retriesLeft = 1
): Promise<T> {
  const safeUrl = await assertPublicHttpUrl(rawUrl);
  try {
    const res = await fetch(safeUrl.toString(), {
      headers: {
        Accept: 'application/json, text/plain, */*',
        'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (
      res.status >= 300 &&
      res.status < 400 &&
      res.headers.get('location') &&
      redirectsLeft > 0
    ) {
      const nextUrl = new URL(res.headers.get('location')!, safeUrl).toString();
      return fetchExternalJsonSafe<T>(
        nextUrl,
        redirectsLeft - 1,
        timeoutMs,
        retriesLeft
      );
    }

    if (!res.ok) {
      if (res.status >= 500 && retriesLeft > 0) {
        await new Promise((r) => setTimeout(r, 350));
        return fetchExternalJsonSafe<T>(
          rawUrl,
          redirectsLeft,
          timeoutMs,
          retriesLeft - 1
        );
      }
      throw new Error(`HTTP ${res.status}`);
    }

    const text = await res.text();
    if (text.length > 5_000_000) {
      throw new Error('Resposta do addon excedeu o tamanho máximo');
    }
    return JSON.parse(text) as T;
  } catch (err) {
    if (
      retriesLeft > 0 &&
      !(err instanceof Error && err.message.startsWith('HTTP 4'))
    ) {
      await new Promise((r) => setTimeout(r, 350));
      return fetchExternalJsonSafe<T>(
        rawUrl,
        redirectsLeft,
        timeoutMs,
        retriesLeft - 1
      );
    }
    throw err;
  }
}

const logoCache = new Map<string, string | null>();

async function fetchTmdbLogo(
  type: MediaType,
  id: number,
  language = DEFAULT_LANGUAGE
): Promise<string | null> {
  const shortLang = normalizeLanguageCode(language).split('-')[0];
  const cacheKey = `${type}:${id}:${shortLang}`;
  if (logoCache.has(cacheKey)) {
    return logoCache.get(cacheKey) ?? null;
  }
  try {
    const res = await fetchTmdb<{ logos?: TmdbLogoCandidate[] }>(
      `/${type}/${id}/images`,
      { include_image_language: `${shortLang},pt,en,null` },
      language
    );
    const best = pickBestTmdbLogo(res.logos, shortLang);
    logoCache.set(cacheKey, best);
    return best;
  } catch {
    return null;
  }
}

const CURATED_TRAILER_KEYS: Record<string, string> = {
  'movie:693134': 'Way9Dexny3w', // Dune: Part Two
  'movie:872585': 'uYPbbksJxIg', // Oppenheimer
  'movie:157336': 'zSWdZVtXT7E', // Interstellar
  'movie:155': 'EXeTwQWrcwY',    // The Dark Knight
  'movie:496243': '5xH0HfJHsaY', // Parasite
  'movie:545611': 'wxN1T1uxQ2g', // Everything Everywhere All at Once
  'movie:129': 'ByXuk9QqQkk',    // Spirited Away
  'movie:361743': 'giXco2jaZ_4', // Top Gun: Maverick
  'movie:1064213': 'GuPkf0-3vE0', // Anora
  'tv:1396': 'HhesaQXLuRY',      // Breaking Bad
  'tv:1399': 'KPLWWIOCOOQ',      // Game of Thrones
  'tv:126308': 'yAN5uspO_hk',    // Shōgun
  'tv:100088': 'uLtkt8BonwM',    // The Last of Us
  'tv:95396': 'xEQP4VVuyrY',     // Severance
  'tv:66732': 'b9EkMc79ZSU',     // Stranger Things
  'tv:94605': 'fXmAurh012s',     // Arcane
  'tv:136315': 'yBdaj5pI00E',    // The Bear
};

async function enrichLogos(
  items: MediaItem[],
  count: number,
  language = DEFAULT_LANGUAGE
): Promise<MediaItem[]> {
  const head = items.slice(0, count);
  const logos = await Promise.all(
    head.map((item) => fetchTmdbLogo(item.mediaType, item.id, language))
  );
  return items.map((item, idx) =>
    idx < count ? { ...item, logoUrl: logos[idx] } : item
  );
}

function mapTmdbItem(
  raw: TmdbRawItem,
  fallbackType?: MediaType,
  language = DEFAULT_LANGUAGE
): MediaItem {
  const mediaType: MediaType =
    raw.media_type === 'tv' || fallbackType === 'tv' ? 'tv' : 'movie';

  const title = raw.title || raw.name || 'Untitled';
  const originalTitle = raw.original_title || raw.original_name;
  const dateStr = raw.release_date || raw.first_air_date || '';
  const releaseYear = dateStr ? dateStr.slice(0, 4) : '—';

  const genreIds =
    raw.genre_ids ?? (raw.genres ? raw.genres.map((g) => g.id) : []);
  const genres = raw.genres
    ? raw.genres.map((g) => g.name)
    : genreIds.map((id) => GENRE_MAP.get(id)).filter((x): x is string => Boolean(x));

  const seasons: SeasonSummary[] | undefined = raw.seasons
    ?.filter((s) => s.season_number >= 1)
    .map((s) => ({
      seasonNumber: s.season_number,
      name: s.name || `Temporada ${s.season_number}`,
      episodeCount: s.episode_count || 1,
    }));

  const cast: CastMember[] | undefined = raw.credits?.cast
    ?.slice(0, 12)
    .map((c) => ({
      id: c.id,
      name: c.name,
      character: c.character || '',
      profileUrl: c.profile_path
        ? `https://image.tmdb.org/t/p/w185${c.profile_path}`
        : null,
    }));

  const director =
    raw.credits?.crew?.find((c) => c.job === 'Director')?.name ||
    raw.created_by?.map((c) => c.name).join(', ');

  const studios = Array.from(
    new Set([
      ...(raw.production_companies?.map((p) => p.name).filter(Boolean) ?? []),
      ...(raw.networks?.map((n) => n.name).filter(Boolean) ?? []),
    ])
  ).slice(0, 4);

  const shortLang = normalizeLanguageCode(language).split('-')[0];
  const logoUrl = raw.images?.logos
    ? pickBestTmdbLogo(raw.images.logos, shortLang)
    : undefined;

  return {
    id: raw.id,
    adult: raw.adult,
    mediaType,
    imdbId: raw.external_ids?.imdb_id || undefined,
    title,
    originalTitle,
    overview: raw.overview || '',
    posterUrl: raw.poster_path ? `${TMDB_IMAGE_POSTER}${raw.poster_path}` : null,
    backdropUrl: raw.backdrop_path
      ? `${TMDB_IMAGE_BACKDROP}${raw.backdrop_path}`
      : null,
    logoUrl,
    releaseYear,
    releaseDate: dateStr || undefined,
    status: raw.status || undefined,
    originalLanguage: raw.original_language
      ? raw.original_language.toUpperCase()
      : undefined,
    studios: studios.length > 0 ? studios : undefined,
    voteAverage: raw.vote_average ?? 0,
    genreIds,
    genres,
    runtime: raw.runtime ?? null,
    seasons,
    cast,
    directorOrCreator: director || undefined,
    tagline: raw.tagline || undefined,
  };
}

async function startServer() {
  const app = express();

  // Keep Firebase's redirect helper on the app's own origin. This avoids
  // third-party storage restrictions in mobile browsers during Google OAuth.
  const firebaseAuthHost = getConfiguredFirebaseAuthDomain();
  app.use('/__/auth', (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'POST' && req.method !== 'OPTIONS') {
      return res.sendStatus(405);
    }
    const target = new URL(req.originalUrl, `https://${firebaseAuthHost}`);
    const headers = { ...req.headers, host: firebaseAuthHost };
    delete (headers as Record<string, unknown>).connection;
    const proxyRequest = https.request(
      target,
      { method: req.method, headers },
      (proxyResponse) => {
        res.status(proxyResponse.statusCode ?? 502);
        for (const [name, value] of Object.entries(proxyResponse.headers)) {
          if (value !== undefined && name.toLowerCase() !== 'transfer-encoding') {
            res.setHeader(name, value);
          }
        }
        proxyResponse.pipe(res);
      }
    );
    proxyRequest.on('error', (error) => {
      console.error('Firebase auth proxy failed:', error);
      if (!res.headersSent) res.status(502).send('Firebase authentication proxy error');
      else res.end();
    });
    req.pipe(proxyRequest);
  });

  app.use(express.json());

  app.get('/api/genres', async (req, res) => {
    const lang = normalizeLanguageCode(
      typeof req.query.lang === 'string' ? req.query.lang : undefined
    );
    if (hasTmdbConfig()) {
      try {
        const [movieGenres, tvGenres] = await Promise.all([
          fetchTmdb<{ genres: { id: number; name: string }[] }>(
            '/genre/movie/list',
            {},
            lang
          ),
          fetchTmdb<{ genres: { id: number; name: string }[] }>(
            '/genre/tv/list',
            {},
            lang
          ),
        ]);
        const merged = new Map<number, string>();
        for (const g of [...movieGenres.genres, ...tvGenres.genres]) {
          if (!merged.has(g.id)) merged.set(g.id, g.name);
        }
        return res.json({
          genres: Array.from(merged.entries())
            .map(([id, name]) => ({ id, name }))
            .slice(0, 12),
        });
      } catch {
        // Fallback to Portuguese seed genres
      }
    }
    return res.json({ genres: PORTUGUESE_GENRES });
  });

  const categoriesCache = new Map<
    string,
    { expiresAt: number; shelves: CategoryShelfData[]; source: 'tmdb' | 'curated' }
  >();

  app.get('/api/categories', async (req, res) => {
    const scope = normalizeCategoryScope(
      typeof req.query.scope === 'string' ? req.query.scope : 'all'
    );
    const lang = normalizeLanguageCode(
      typeof req.query.lang === 'string' ? req.query.lang : undefined
    );
    const isKids = req.query.kids === '1' || req.query.kids === 'true';
    const cacheKey = `${scope}:${lang}:${isKids ? 'kids' : 'std'}`;
    const cached = categoriesCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return res.json({
        scope,
        shelves: cached.shelves,
        source: cached.source,
      });
    }

    const seedShelves = buildSeedCategoryShelves(scope, CURATED_CATALOG, isKids);

    if (hasTmdbConfig()) {
      try {
        interface TmdbListResponse {
          results: TmdbRawItem[];
        }
        const rawConfigs = getCategoriesForScope(scope);
        const configs = isKids
          ? rawConfigs.filter((cat) => !KIDS_HIDDEN_CATEGORY_IDS.has(cat.id))
          : rawConfigs;

        const fetchDiscoverCandidates = async (
          mediaType: 'movie' | 'tv',
          params: Record<string, string | number>
        ): Promise<MediaItem[]> => {
          const kidsParams: Record<string, string | number> = isKids
            ? mediaType === 'movie'
              ? {
                  include_adult: 'false',
                  certification_country: 'US',
                  'certification.lte': 'PG',
                  without_genres: '27,80,53,10752',
                }
              : {
                  include_adult: 'false',
                  without_genres: '27,80,53,10752,10763,10764,10767,10768',
                }
            : {};

          const mergedParams = { ...params, ...kidsParams };
          if (isKids && mediaType === 'tv') {
            const baseGenres = String(params.with_genres || '');
            mergedParams.with_genres = baseGenres
              ? `${baseGenres},16|10751|10762`
              : '16|10751|10762';
          }
          if (isKids && mediaType === 'movie') {
            const baseGenres = String(params.with_genres || '');
            mergedParams.with_genres = baseGenres
              ? `${baseGenres},16|10751`
              : '16|10751';
          }

          const [p1, p2] = await Promise.all([
            fetchTmdb<TmdbListResponse>(
              `/discover/${mediaType}`,
              { ...mergedParams, page: 1 },
              lang
            ).catch(() => ({ results: [] })),
            fetchTmdb<TmdbListResponse>(
              `/discover/${mediaType}`,
              { ...mergedParams, page: 2 },
              lang
            ).catch(() => ({ results: [] })),
          ]);
          const mapped = [...p1.results, ...p2.results]
            .filter((r) => Boolean(r?.id && r.poster_path))
            .map((r) => mapTmdbItem(r, mediaType, lang));
          return isKids ? filterKidsSafeItems(mapped) : mapped;
        };

        const fetchCuratedIds = async (
          mediaType: 'movie' | 'tv',
          ids: readonly number[]
        ): Promise<MediaItem[]> => {
          const settled = await Promise.all(
            ids.map((id) =>
              fetchTmdb<TmdbRawItem>(`/${mediaType}/${id}`, {}, lang).catch(
                () => null
              )
            )
          );
          const mapped = settled
            .filter((r): r is TmdbRawItem => Boolean(r?.id && r.poster_path))
            .map((r) => mapTmdbItem(r, mediaType, lang));
          return isKids ? filterKidsSafeItems(mapped) : mapped;
        };

        const rawShelves: CategoryShelfData[] = await Promise.all(
          configs.map(async (cat, idx) => {
            const seedMatch = seedShelves[idx]?.items ?? [];
            const movieSort = cat.tmdbSort || 'popularity.desc';
            const tvSort =
              cat.tmdbSort === 'primary_release_date.desc'
                ? 'first_air_date.desc'
                : cat.tmdbSort || 'popularity.desc';
            const extra = cat.tmdbExtraParams ?? {};
            const supportsMovies = cat.supportedScopes.includes('movie');
            const supportsTv = cat.supportedScopes.includes('tv');

            const fetchHolidayMovies = async () => {
              const [pinned, discovered] = await Promise.all([
                fetchCuratedIds('movie', CHRISTMAS_MOVIE_TMDB_IDS),
                fetchDiscoverCandidates('movie', {
                  with_keywords: '207317',
                  'vote_count.gte': 120,
                  sort_by: 'popularity.desc',
                }),
              ]);
              return [...pinned, ...discovered];
            };

            const fetchHolidayTv = async () => {
              const [pinned, discovered] = await Promise.all([
                fetchCuratedIds('tv', CHRISTMAS_TV_TMDB_IDS),
                fetchDiscoverCandidates('tv', {
                  with_keywords: '207317',
                  without_genres: '10763,10764,10767',
                  'vote_count.gte': 20,
                  sort_by: 'popularity.desc',
                }),
              ]);
              return [...pinned, ...discovered];
            };

            if (cat.id === 'filmes-de-natal') {
              const holidayMovies = await fetchHolidayMovies();
              return {
                id: cat.id,
                title: cat.title,
                items: holidayMovies.length > 0 ? holidayMovies : seedMatch,
              };
            }

            if (cat.id === 'espetaculos-de-natal') {
              const holidayTv = await fetchHolidayTv();
              return {
                id: cat.id,
                title: cat.title,
                items: holidayTv.length > 0 ? holidayTv : seedMatch,
              };
            }

            if (scope === 'movie' || (supportsMovies && !supportsTv)) {
              const mapped = await fetchDiscoverCandidates('movie', {
                with_genres: cat.movieGenreExpr,
                'vote_count.gte': isKids ? 40 : 120,
                sort_by: movieSort,
                ...extra,
              });
              return {
                id: cat.id,
                title: cat.title,
                items: mapped.length > 0 ? mapped : seedMatch,
              };
            }

            if (scope === 'tv' || (supportsTv && !supportsMovies)) {
              const mapped = await fetchDiscoverCandidates('tv', {
                with_genres: cat.tvGenreExpr,
                without_genres: '10763,10764,10767',
                'vote_count.gte': isKids ? 25 : 100,
                sort_by: tvSort,
                ...extra,
              });
              return {
                id: cat.id,
                title: cat.title,
                items: mapped.length > 0 ? mapped : seedMatch,
              };
            }

            const [movies, tv] = await Promise.all([
              fetchDiscoverCandidates('movie', {
                with_genres: cat.movieGenreExpr,
                'vote_count.gte': isKids ? 40 : 120,
                sort_by: movieSort,
                ...extra,
              }),
              fetchDiscoverCandidates('tv', {
                with_genres: cat.tvGenreExpr,
                without_genres: '10763,10764,10767',
                'vote_count.gte': isKids ? 25 : 100,
                sort_by: tvSort,
                ...extra,
              }),
            ]);

            const merged = interleaveMediaLists(movies, tv, 40);
            return {
              id: cat.id,
              title: cat.title,
              items: merged.length > 0 ? merged : seedMatch,
            };
          })
        );

        const deduped = deduplicateCategoryShelves(rawShelves, 22, isKids ? 4 : 10);
        const nonEmpty = isKids
          ? filterKidsCategoryShelves(deduped, CURATED_CATALOG)
          : deduped;
        if (nonEmpty.length > 0) {
          categoriesCache.set(cacheKey, {
            expiresAt: Date.now() + 10 * 60 * 1000,
            shelves: nonEmpty,
            source: 'tmdb',
          });
          return res.json({
            scope,
            shelves: nonEmpty,
            source: 'tmdb',
          });
        }
      } catch (err) {
        console.warn('TMDB category shelves failed, using seed:', err);
      }
    }

    return res.json({
      scope,
      shelves: seedShelves,
      source: 'curated',
    });
  });

  const recommendationsCache = new Map<
    string,
    { expiresAt: number; items: MediaItem[]; source: 'tmdb' | 'curated' }
  >();

  app.get('/api/recommendations', async (req, res) => {
    const scope = normalizeCategoryScope(
      typeof req.query.scope === 'string' ? req.query.scope : 'all'
    );
    const lang = normalizeLanguageCode(
      typeof req.query.lang === 'string' ? req.query.lang : undefined
    );
    const isKids = req.query.kids === '1' || req.query.kids === 'true';
    const genreList = String(req.query.genres || '')
      .split(',')
      .map((g) => Number(g.trim()))
      .filter((n) => Number.isInteger(n) && n > 0)
      .slice(0, 3);
    const excludeKeys = new Set(
      String(req.query.exclude || '')
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
        .slice(0, 30)
    );

    const requestedLimit = Math.min(
      73,
      Math.max(8, Number(req.query.limit || 24) || 24)
    );
    const genresKey = genreList.join('|');
    const cacheKey = `${scope}:${lang}:${genresKey || 'trending'}:${isKids ? 'kids' : 'std'}`;
    const cached = recommendationsCache.get(cacheKey);

    if (cached && cached.expiresAt > Date.now()) {
      const filtered = cached.items
        .filter((item) => !excludeKeys.has(getMediaKey(item)))
        .slice(0, requestedLimit);
      if (filtered.length > 0) {
        return res.json({
          scope,
          items: filtered,
          source: cached.source,
        });
      }
    }

    if (hasTmdbConfig()) {
      try {
        interface TmdbListResponse {
          results: TmdbRawItem[];
        }

        let candidates: MediaItem[] = [];
        if (isKids) {
          const kidsMovieParams: Record<string, string | number> = {
            include_adult: 'false',
            certification_country: 'US',
            'certification.lte': 'PG',
            with_genres: '16|10751',
            without_genres: '27,80,53,10752',
            'vote_count.gte': 60,
            sort_by: 'popularity.desc',
            page: 1,
          };
          const kidsTvParams: Record<string, string | number> = {
            include_adult: 'false',
            with_genres: '16|10751|10762',
            without_genres: '27,80,53,10752,10763,10764,10767,10768',
            'vote_count.gte': 30,
            sort_by: 'popularity.desc',
            page: 1,
          };
          if (scope === 'movie') {
            const [p1, p2] = await Promise.all([
              fetchTmdb<TmdbListResponse>('/discover/movie', kidsMovieParams, lang).catch(() => ({ results: [] })),
              fetchTmdb<TmdbListResponse>('/discover/movie', { ...kidsMovieParams, page: 2 }, lang).catch(() => ({ results: [] })),
            ]);
            candidates = filterKidsSafeItems(
              [...p1.results, ...p2.results]
                .filter((r) => Boolean(r?.id && (r.backdrop_path || r.poster_path)))
                .map((r) => mapTmdbItem(r, 'movie', lang))
            );
          } else if (scope === 'tv') {
            const [p1, p2] = await Promise.all([
              fetchTmdb<TmdbListResponse>('/discover/tv', kidsTvParams, lang).catch(() => ({ results: [] })),
              fetchTmdb<TmdbListResponse>('/discover/tv', { ...kidsTvParams, page: 2 }, lang).catch(() => ({ results: [] })),
            ]);
            candidates = filterKidsSafeItems(
              [...p1.results, ...p2.results]
                .filter((r) => Boolean(r?.id && (r.backdrop_path || r.poster_path)))
                .map((r) => mapTmdbItem(r, 'tv', lang))
            );
          } else {
            const [mRes, tRes] = await Promise.all([
              fetchTmdb<TmdbListResponse>('/discover/movie', kidsMovieParams, lang).catch(() => ({ results: [] })),
              fetchTmdb<TmdbListResponse>('/discover/tv', kidsTvParams, lang).catch(() => ({ results: [] })),
            ]);
            const movies = filterKidsSafeItems(
              mRes.results
                .filter((r) => Boolean(r?.id && (r.backdrop_path || r.poster_path)))
                .map((r) => mapTmdbItem(r, 'movie', lang))
            );
            const tvs = filterKidsSafeItems(
              tRes.results
                .filter((r) => Boolean(r?.id && (r.backdrop_path || r.poster_path)))
                .map((r) => mapTmdbItem(r, 'tv', lang))
            );
            candidates = interleaveMediaLists(movies, tvs, 32);
          }
        } else if (genreList.length > 0) {
          const mapTvGenre = (id: number) =>
            id === 28 || id === 12 ? 10759 : id === 878 || id === 14 ? 10765 : id;
          const primaryMovieGenre = String(genreList[0]);
          const primaryTvGenre = String(mapTvGenre(genreList[0]));

          if (scope === 'movie') {
            const [p1, p2] = await Promise.all([
              fetchTmdb<TmdbListResponse>(
                '/discover/movie',
                {
                  with_genres: primaryMovieGenre,
                  'vote_count.gte': 150,
                  sort_by: 'popularity.desc',
                  page: 1,
                },
                lang
              ).catch(() => ({ results: [] })),
              fetchTmdb<TmdbListResponse>(
                '/discover/movie',
                {
                  with_genres: primaryMovieGenre,
                  'vote_count.gte': 150,
                  sort_by: 'popularity.desc',
                  page: 2,
                },
                lang
              ).catch(() => ({ results: [] })),
            ]);
            candidates = [...p1.results, ...p2.results]
              .filter((r) => Boolean(r?.id && (r.backdrop_path || r.poster_path)))
              .map((r) => mapTmdbItem(r, 'movie', lang));
          } else if (scope === 'tv') {
            const [p1, p2] = await Promise.all([
              fetchTmdb<TmdbListResponse>(
                '/discover/tv',
                {
                  with_genres: primaryTvGenre,
                  without_genres: '10763,10764,10767',
                  'vote_count.gte': 100,
                  sort_by: 'popularity.desc',
                  page: 1,
                },
                lang
              ).catch(() => ({ results: [] })),
              fetchTmdb<TmdbListResponse>(
                '/discover/tv',
                {
                  with_genres: primaryTvGenre,
                  without_genres: '10763,10764,10767',
                  'vote_count.gte': 100,
                  sort_by: 'popularity.desc',
                  page: 2,
                },
                lang
              ).catch(() => ({ results: [] })),
            ]);
            candidates = [...p1.results, ...p2.results]
              .filter((r) => Boolean(r?.id && (r.backdrop_path || r.poster_path)))
              .map((r) => mapTmdbItem(r, 'tv', lang));
          } else {
            const [mRes, tRes] = await Promise.all([
              fetchTmdb<TmdbListResponse>(
                '/discover/movie',
                {
                  with_genres: primaryMovieGenre,
                  'vote_count.gte': 150,
                  sort_by: 'popularity.desc',
                  page: 1,
                },
                lang
              ).catch(() => ({ results: [] })),
              fetchTmdb<TmdbListResponse>(
                '/discover/tv',
                {
                  with_genres: primaryTvGenre,
                  without_genres: '10763,10764,10767',
                  'vote_count.gte': 100,
                  sort_by: 'popularity.desc',
                  page: 1,
                },
                lang
              ).catch(() => ({ results: [] })),
            ]);
            const movies = mRes.results
              .filter((r) => Boolean(r?.id && (r.backdrop_path || r.poster_path)))
              .map((r) => mapTmdbItem(r, 'movie', lang));
            const tvs = tRes.results
              .filter((r) => Boolean(r?.id && (r.backdrop_path || r.poster_path)))
              .map((r) => mapTmdbItem(r, 'tv', lang));
            candidates = interleaveMediaLists(movies, tvs, 32);
          }
        } else {
          const endpoint =
            scope === 'movie'
              ? '/trending/movie/week'
              : scope === 'tv'
                ? '/trending/tv/week'
                : '/trending/all/week';
          const [p1, p2, p3, p4] = await Promise.all([
            fetchTmdb<TmdbListResponse>(endpoint, { page: 1 }, lang).catch(() => ({
              results: [],
            })),
            fetchTmdb<TmdbListResponse>(endpoint, { page: 2 }, lang).catch(() => ({
              results: [],
            })),
            fetchTmdb<TmdbListResponse>(endpoint, { page: 3 }, lang).catch(() => ({
              results: [],
            })),
            fetchTmdb<TmdbListResponse>(endpoint, { page: 4 }, lang).catch(() => ({
              results: [],
            })),
          ]);
          const fallbackType: MediaType | undefined =
            scope === 'movie' ? 'movie' : scope === 'tv' ? 'tv' : undefined;
          const seenRecIds = new Set<string>();
          candidates = [];
          for (const r of [...p1.results, ...p2.results, ...p3.results, ...p4.results]) {
            if (
              !r?.id ||
              !(r.backdrop_path || r.poster_path) ||
              (r.media_type !== 'movie' && r.media_type !== 'tv' && fallbackType === undefined)
            ) {
              continue;
            }
            const item = mapTmdbItem(r, fallbackType, lang);
            const k = getMediaKey(item);
            if (seenRecIds.has(k)) continue;
            seenRecIds.add(k);
            candidates.push(item);
            if (candidates.length >= 80) break;
          }
        }

        if (isKids) {
          candidates = filterKidsSafeItems(candidates);
        }

        if (candidates.length > 0) {
          const enriched = await enrichLogos(candidates, candidates.length, lang);
          recommendationsCache.set(cacheKey, {
            expiresAt: Date.now() + 10 * 60 * 1000,
            items: enriched,
            source: 'tmdb',
          });
          return res.json({
            scope,
            items: enriched
              .filter((item) => !excludeKeys.has(getMediaKey(item)))
              .slice(0, requestedLimit),
            source: 'tmdb',
          });
        }
      } catch (err) {
        console.warn('TMDB recommendations failed, using curated fallback:', err);
      }
    }

    const seedProfile = createEmptyTasteProfile();
    seedProfile.watchedKeys = Array.from(excludeKeys);
    genreList.forEach((gid, idx) => {
      seedProfile.genreScores[String(gid)] = (genreList.length - idx) * 6;
    });
    const fallbackPool = isKids ? filterKidsSafeItems(CURATED_CATALOG) : CURATED_CATALOG;
    const fallbackItems = buildSeedRecommendations(
      fallbackPool,
      seedProfile,
      scope,
      requestedLimit
    );
    return res.json({
      scope,
      items: fallbackItems,
      source: 'curated',
    });
  });

  app.get('/api/catalog', async (req, res) => {
    const category = String(req.query.category || 'home');
    const query = String(req.query.query || '').trim();
    const genreParam = Number(req.query.genre || 0);
    const page = Math.max(1, Number(req.query.page || 1));
    const isKids = req.query.kids === '1' || req.query.kids === 'true';
    const lang = normalizeLanguageCode(
      typeof req.query.lang === 'string' ? req.query.lang : undefined
    );

    if (hasTmdbConfig()) {
      try {
        interface TmdbListResponse {
          results: TmdbRawItem[];
          page: number;
          total_pages: number;
        }

        if (query.length > 0) {
          const endpoint =
            category === 'movie'
              ? '/search/movie'
              : category === 'tv'
                ? '/search/tv'
                : '/search/multi';
          const fallbackType: MediaType | undefined =
            category === 'movie' ? 'movie' : category === 'tv' ? 'tv' : undefined;

          const data = await fetchTmdb<TmdbListResponse>(
            endpoint,
            { query, page, ...(isKids ? { include_adult: 'false' } : {}) },
            lang
          );
          const rawMapped = data.results
            .filter(
              (r) =>
                Boolean(r.id) &&
                (r.media_type === 'movie' ||
                  r.media_type === 'tv' ||
                  fallbackType !== undefined)
            )
            .map((r) => mapTmdbItem(r, fallbackType, lang));
          const items = isKids ? filterKidsSafeItems(rawMapped) : rawMapped;

          return res.json({
            items,
            page: data.page || 1,
            totalPages: Math.min(data.total_pages || 1, 20),
            source: 'tmdb',
          });
        }

        if (isKids) {
          if (category === 'movie') {
            const data = await fetchTmdb<TmdbListResponse>(
              '/discover/movie',
              {
                include_adult: 'false',
                certification_country: 'US',
                'certification.lte': 'PG',
                with_genres: genreParam > 0 ? `${genreParam},16|10751` : '16|10751',
                without_genres: '27,80,53,10752',
                sort_by: 'popularity.desc',
                page,
              },
              lang
            );
            const items = filterKidsSafeItems(
              data.results.map((r) => mapTmdbItem(r, 'movie', lang))
            );
            return res.json({
              items:
                items.length > 0
                  ? items
                  : filterKidsSafeItems(CURATED_CATALOG).filter((m) => m.mediaType === 'movie'),
              page: data.page || 1,
              totalPages: Math.min(data.total_pages || 1, 20),
              source: items.length > 0 ? 'tmdb' : 'curated',
            });
          }

          if (category === 'tv') {
            const data = await fetchTmdb<TmdbListResponse>(
              '/discover/tv',
              {
                include_adult: 'false',
                with_genres: genreParam > 0 ? `${genreParam},16|10751|10762` : '16|10751|10762',
                without_genres: '27,80,53,10752,10763,10764,10767,10768',
                sort_by: 'popularity.desc',
                page,
              },
              lang
            );
            const items = filterKidsSafeItems(
              data.results.map((r) => mapTmdbItem(r, 'tv', lang))
            );
            return res.json({
              items:
                items.length > 0
                  ? items
                  : filterKidsSafeItems(CURATED_CATALOG).filter((m) => m.mediaType === 'tv'),
              page: data.page || 1,
              totalPages: Math.min(data.total_pages || 1, 20),
              source: items.length > 0 ? 'tmdb' : 'curated',
            });
          }

          const [moviesRes, tvRes] = await Promise.all([
            fetchTmdb<TmdbListResponse>(
              '/discover/movie',
              {
                include_adult: 'false',
                certification_country: 'US',
                'certification.lte': 'PG',
                with_genres: genreParam > 0 ? `${genreParam},16|10751` : '16|10751',
                without_genres: '27,80,53,10752',
                'vote_count.gte': 60,
                sort_by: 'popularity.desc',
                page,
              },
              lang
            ).catch(() => ({ results: [], page: 1, total_pages: 1 })),
            fetchTmdb<TmdbListResponse>(
              '/discover/tv',
              {
                include_adult: 'false',
                with_genres: genreParam > 0 ? `${genreParam},16|10751|10762` : '16|10751|10762',
                without_genres: '27,80,53,10752,10763,10764,10767,10768',
                'vote_count.gte': 30,
                sort_by: 'popularity.desc',
                page,
              },
              lang
            ).catch(() => ({ results: [], page: 1, total_pages: 1 })),
          ]);

          const safeMovies = filterKidsSafeItems(
            moviesRes.results.map((r) => mapTmdbItem(r, 'movie', lang))
          );
          const safeTv = filterKidsSafeItems(
            tvRes.results.map((r) => mapTmdbItem(r, 'tv', lang))
          );
          let items = interleaveMediaLists(safeMovies, safeTv, 24);
          if (items.length > 0 && page === 1) {
            items = await enrichLogos(items, Math.min(10, items.length), lang);
          }
          if (items.length > 0) {
            return res.json({
              items,
              page,
              totalPages: Math.min(
                Math.max(moviesRes.total_pages || 1, tvRes.total_pages || 1),
                20
              ),
              source: 'tmdb',
            });
          }
        }

        if (genreParam > 0) {
          if (category === 'movie' || category === 'tv') {
            const data = await fetchTmdb<TmdbListResponse>(
              `/discover/${category}`,
              {
                with_genres: genreParam,
                sort_by: 'popularity.desc',
                page,
              },
              lang
            );
            return res.json({
              items: data.results.map((r) => mapTmdbItem(r, category)),
              page: data.page || 1,
              totalPages: Math.min(data.total_pages || 1, 20),
              source: 'tmdb',
            });
          }

          // When browsing all types by genre, query both movies and TV series
          const [moviesRes, tvRes] = await Promise.all([
            fetchTmdb<TmdbListResponse>(
              '/discover/movie',
              {
                with_genres: genreParam,
                sort_by: 'popularity.desc',
                page,
              },
              lang
            ),
            fetchTmdb<TmdbListResponse>(
              '/discover/tv',
              {
                with_genres: genreParam,
                sort_by: 'popularity.desc',
                page,
              },
              lang
            ),
          ]);

          const combined: MediaItem[] = [];
          const maxLen = Math.max(moviesRes.results.length, tvRes.results.length);
          for (let i = 0; i < maxLen; i++) {
            if (moviesRes.results[i]) {
              combined.push(mapTmdbItem(moviesRes.results[i], 'movie'));
            }
            if (tvRes.results[i]) {
              combined.push(mapTmdbItem(tvRes.results[i], 'tv'));
            }
          }

          return res.json({
            items: combined,
            page,
            totalPages: Math.min(
              Math.max(moviesRes.total_pages || 1, tvRes.total_pages || 1),
              20
            ),
            source: 'tmdb',
          });
        }

        if (category === 'movie') {
          const data = await fetchTmdb<TmdbListResponse>('/movie/popular', { page }, lang);
          return res.json({
            items: data.results.map((r) => mapTmdbItem(r, 'movie')),
            page: data.page || 1,
            totalPages: Math.min(data.total_pages || 1, 20),
            source: 'tmdb',
          });
        }

        if (category === 'tv') {
          const data = await fetchTmdb<TmdbListResponse>('/tv/popular', { page }, lang);
          return res.json({
            items: data.results.map((r) => mapTmdbItem(r, 'tv')),
            page: data.page || 1,
            totalPages: Math.min(data.total_pages || 1, 20),
            source: 'tmdb',
          });
        }

        const endpoint =
          category === 'trending' ? '/trending/all/week' : '/trending/all/day';
        const data = await fetchTmdb<TmdbListResponse>(endpoint, { page }, lang);
        let items = data.results
          .filter(
            (r) =>
              Boolean(r.id) && (r.media_type === 'movie' || r.media_type === 'tv')
          )
          .map((r) => mapTmdbItem(r));

        if (category === 'home' && page === 1 && items.length > 0) {
          items = await enrichLogos(items, 12, lang);
        }

        return res.json({
          items,
          page: data.page || 1,
          totalPages: Math.min(data.total_pages || 1, 20),
          source: 'tmdb',
        });
      } catch (err) {
        console.warn('TMDB catalog request failed, using curated fallback:', err);
      }
    }

    const mediaTypeFilter =
      category === 'movie' ? 'movie' : category === 'tv' ? 'tv' : 'all';

    const curatedPool = isKids
      ? filterKidsSafeItems(CURATED_CATALOG)
      : CURATED_CATALOG;
    let items = filterMediaCatalog(curatedPool, {
      mediaType: mediaTypeFilter,
      genreId: genreParam > 0 ? genreParam : null,
      query,
    });

    if (category === 'trending' && !query && genreParam <= 0) {
      items = [...items].sort((a, b) => b.voteAverage - a.voteAverage);
    }

    return res.json({
      items,
      page: 1,
      totalPages: 1,
      source: 'curated',
    });
  });

  app.get('/api/top10', async (req, res) => {
    const rawType = String(req.query.type || 'all');
    const type =
      rawType === 'movie' || rawType === 'tv' ? rawType : 'all';
    const isKids = req.query.kids === '1' || req.query.kids === 'true';
    const lang = normalizeLanguageCode(
      typeof req.query.lang === 'string' ? req.query.lang : undefined
    );

    if (hasTmdbConfig()) {
      try {
        interface TmdbListResponse {
          results: TmdbRawItem[];
        }
        let rawItems: MediaItem[] = [];

        if (isKids) {
          if (type === 'movie') {
            const d = await fetchTmdb<TmdbListResponse>(
              '/discover/movie',
              {
                include_adult: 'false',
                certification_country: 'US',
                'certification.lte': 'PG',
                with_genres: '16|10751',
                without_genres: '27,80,53,10752',
                'vote_count.gte': 100,
                sort_by: 'popularity.desc',
                page: 1,
              },
              lang
            );
            rawItems = filterKidsSafeItems(
              d.results.map((r) => mapTmdbItem(r, 'movie', lang))
            ).slice(0, 10);
          } else if (type === 'tv') {
            const d = await fetchTmdb<TmdbListResponse>(
              '/discover/tv',
              {
                include_adult: 'false',
                with_genres: '16|10751|10762',
                without_genres: '27,80,53,10752,10763,10764,10767,10768',
                'vote_count.gte': 40,
                sort_by: 'popularity.desc',
                page: 1,
              },
              lang
            );
            rawItems = filterKidsSafeItems(
              d.results.map((r) => mapTmdbItem(r, 'tv', lang))
            ).slice(0, 10);
          } else {
            const [dm, dt] = await Promise.all([
              fetchTmdb<TmdbListResponse>(
                '/discover/movie',
                {
                  include_adult: 'false',
                  certification_country: 'US',
                  'certification.lte': 'PG',
                  with_genres: '16|10751',
                  without_genres: '27,80,53,10752',
                  'vote_count.gte': 100,
                  sort_by: 'popularity.desc',
                  page: 1,
                },
                lang
              ).catch(() => ({ results: [] })),
              fetchTmdb<TmdbListResponse>(
                '/discover/tv',
                {
                  include_adult: 'false',
                  with_genres: '16|10751|10762',
                  without_genres: '27,80,53,10752,10763,10764,10767,10768',
                  'vote_count.gte': 40,
                  sort_by: 'popularity.desc',
                  page: 1,
                },
                lang
              ).catch(() => ({ results: [] })),
            ]);
            const mSafe = filterKidsSafeItems(
              dm.results.map((r) => mapTmdbItem(r, 'movie', lang))
            );
            const tSafe = filterKidsSafeItems(
              dt.results.map((r) => mapTmdbItem(r, 'tv', lang))
            );
            rawItems = interleaveMediaLists(mSafe, tSafe, 10).slice(0, 10);
          }
        } else {
          const data = await fetchTmdb<TmdbListResponse>(
            `/trending/${type}/day`,
            { page: 1 },
            lang
          );
          const fallbackType: MediaType | undefined =
            type === 'movie' ? 'movie' : type === 'tv' ? 'tv' : undefined;

          rawItems = data.results
            .filter(
              (r) =>
                Boolean(r.id) &&
                (r.media_type === 'movie' ||
                  r.media_type === 'tv' ||
                  fallbackType !== undefined)
            )
            .slice(0, 10)
            .map((r) => mapTmdbItem(r, fallbackType, lang));
        }

        if (rawItems.length > 0) {
          const enriched = await enrichLogos(rawItems, rawItems.length, lang);
          const items = enriched.map((item) => ({
            ...item,
            backdropUrl: upgradeTmdbBackdropToOriginal(item.backdropUrl),
          }));

          return res.json({
            items,
            source: 'tmdb',
          });
        }
      } catch (err) {
        console.warn('TMDB top10 failed, using curated fallback:', err);
      }
    }

    const baseCurated = isKids
      ? filterKidsSafeItems(CURATED_CATALOG)
      : CURATED_CATALOG;
    const filtered =
      type === 'all'
        ? baseCurated
        : baseCurated.filter((item) => item.mediaType === type);
    const items = [...filtered]
      .sort((a, b) => b.voteAverage - a.voteAverage)
      .slice(0, 10)
      .map((item) => ({
        ...item,
        backdropUrl: upgradeTmdbBackdropToOriginal(item.backdropUrl),
      }));

    return res.json({
      items,
      source: 'curated',
    });
  });

  app.get('/api/trailer/:type/:id', async (req, res) => {
    const type: MediaType = req.params.type === 'tv' ? 'tv' : 'movie';
    const id = Number(req.params.id);
    const lang = normalizeLanguageCode(
      typeof req.query.lang === 'string' ? req.query.lang : undefined
    );

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID inválido' });
    }

    let title =
      typeof req.query.title === 'string' && req.query.title.trim()
        ? req.query.title.trim().slice(0, 140)
        : undefined;
    let originalTitle =
      typeof req.query.originalTitle === 'string' && req.query.originalTitle.trim()
        ? req.query.originalTitle.trim().slice(0, 140)
        : undefined;

    if ((!title || !originalTitle) && hasTmdbConfig()) {
      try {
        const raw = await fetchTmdb<TmdbRawItem>(`/${type}/${id}`, {}, lang);
        title = title || raw.title || raw.name;
        originalTitle = originalTitle || raw.original_title || raw.original_name;
      } catch {
        // Ignore TMDB lookup error and fall through to curated lookup
      }
    }

    if (!title || !originalTitle) {
      const curated = CURATED_CATALOG.find(
        (entry) => entry.mediaType === type && entry.id === id
      );
      if (curated) {
        title = title || curated.title;
        originalTitle = originalTitle || curated.originalTitle;
      }
    }

    const stream = await resolveDirectHdTrailer({
      mediaType: type,
      id,
      title,
      originalTitle,
      lang,
    });

    return res.json({
      streamUrl: stream?.streamUrl ?? null,
      streamType: stream?.streamType ?? null,
      qualityLabel: stream?.qualityLabel ?? null,
      source: stream?.source ?? null,
      matchedTitle: stream?.matchedTitle ?? null,
    });
  });

  app.get('/api/platform/:slug', async (req, res) => {
    const config = getPlatformBySlug(req.params.slug);
    if (!config) {
      return res.status(404).json({ error: 'Plataforma não encontrada' });
    }
    const isKids = req.query.kids === '1' || req.query.kids === 'true';
    const lang = normalizeLanguageCode(
      typeof req.query.lang === 'string' ? req.query.lang : undefined
    );

    const rawSeedSections = splitSeedIntoPlatformSections(config.slug);
    const kidsSeedFallback = filterKidsSafeItems(CURATED_CATALOG);
    const seedSections = isKids
      ? {
          originals:
            filterKidsSafeItems(rawSeedSections.originals).length > 0
              ? filterKidsSafeItems(rawSeedSections.originals)
              : kidsSeedFallback.filter((m) => m.mediaType === 'tv'),
          highlights:
            filterKidsSafeItems(rawSeedSections.highlights).length > 0
              ? filterKidsSafeItems(rawSeedSections.highlights)
              : kidsSeedFallback.filter((m) => m.mediaType === 'movie'),
          explore:
            filterKidsSafeItems(rawSeedSections.explore).length > 0
              ? filterKidsSafeItems(rawSeedSections.explore)
              : kidsSeedFallback,
        }
      : rawSeedSections;

    if (hasTmdbConfig()) {
      try {
        interface TmdbListResponse {
          results: TmdbRawItem[];
        }

        const [
          networkTvRes1,
          networkTvRes2,
          providerMoviesRes1,
          providerMoviesRes2,
          providerTvRes1,
          providerTvRes2,
        ] = await Promise.all([
          fetchTmdb<TmdbListResponse>(
            '/discover/tv',
            {
              with_networks: config.tmdbNetworkIds,
              without_genres: isKids
                ? '27,80,53,10752,10763,10764,10767,10768'
                : '10763,10764,10767',
              ...(isKids
                ? { include_adult: 'false', with_genres: '16|10751|10762' }
                : {}),
              'vote_count.gte': isKids ? 25 : 80,
              sort_by: 'popularity.desc',
              page: 1,
            },
            lang
          ).catch(() => ({ results: [] })),
          fetchTmdb<TmdbListResponse>(
            '/discover/tv',
            {
              with_networks: config.tmdbNetworkIds,
              without_genres: isKids
                ? '27,80,53,10752,10763,10764,10767,10768'
                : '10763,10764,10767',
              ...(isKids
                ? { include_adult: 'false', with_genres: '16|10751|10762' }
                : {}),
              'vote_count.gte': isKids ? 25 : 80,
              sort_by: 'popularity.desc',
              page: 2,
            },
            lang
          ).catch(() => ({ results: [] })),
          fetchTmdb<TmdbListResponse>(
            '/discover/movie',
            {
              with_watch_providers: config.tmdbWatchProviderId,
              watch_region: config.watchRegion,
              ...(isKids
                ? {
                    include_adult: 'false',
                    certification_country: 'US',
                    'certification.lte': 'PG',
                    with_genres: '16|10751',
                    without_genres: '27,80,53,10752',
                  }
                : {}),
              'vote_count.gte': isKids ? 30 : 80,
              sort_by: 'popularity.desc',
              page: 1,
            },
            lang
          ).catch(() => ({ results: [] })),
          fetchTmdb<TmdbListResponse>(
            '/discover/movie',
            {
              with_watch_providers: config.tmdbWatchProviderId,
              watch_region: config.watchRegion,
              ...(isKids
                ? {
                    include_adult: 'false',
                    certification_country: 'US',
                    'certification.lte': 'PG',
                    with_genres: '16|10751',
                    without_genres: '27,80,53,10752',
                  }
                : {}),
              'vote_count.gte': isKids ? 30 : 80,
              sort_by: 'popularity.desc',
              page: 2,
            },
            lang
          ).catch(() => ({ results: [] })),
          fetchTmdb<TmdbListResponse>(
            '/discover/tv',
            {
              with_watch_providers: config.tmdbWatchProviderId,
              watch_region: config.watchRegion,
              without_genres: isKids
                ? '27,80,53,10752,10763,10764,10767,10768'
                : '10763,10764,10767',
              ...(isKids
                ? { include_adult: 'false', with_genres: '16|10751|10762' }
                : {}),
              'vote_count.gte': isKids ? 20 : 60,
              sort_by: 'vote_average.desc',
              page: 1,
            },
            lang
          ).catch(() => ({ results: [] })),
          fetchTmdb<TmdbListResponse>(
            '/discover/tv',
            {
              with_watch_providers: config.tmdbWatchProviderId,
              watch_region: config.watchRegion,
              without_genres: isKids
                ? '27,80,53,10752,10763,10764,10767,10768'
                : '10763,10764,10767',
              ...(isKids
                ? { include_adult: 'false', with_genres: '16|10751|10762' }
                : {}),
              'vote_count.gte': isKids ? 20 : 60,
              sort_by: 'vote_average.desc',
              page: 2,
            },
            lang
          ).catch(() => ({ results: [] })),
        ]);

        const mapUnique = (
          rows: TmdbRawItem[],
          forcedType: MediaType
        ): MediaItem[] => {
          const seen = new Set<string>();
          const out: MediaItem[] = [];
          for (const row of rows) {
            if (!row?.id || !row.poster_path) continue;
            const item = mapTmdbItem(row, forcedType, lang);
            if (isKids && !filterKidsSafeItems([item]).length) continue;
            const key = getMediaKey(item);
            if (!seen.has(key)) {
              seen.add(key);
              out.push(item);
            }
          }
          return out;
        };

        const tmdbOriginals = mapUnique(
          [...networkTvRes1.results, ...networkTvRes2.results],
          'tv'
        );
        const tmdbMovies = mapUnique(
          [...providerMoviesRes1.results, ...providerMoviesRes2.results],
          'movie'
        );
        const tmdbMoreTv = mapUnique(
          [...providerTvRes1.results, ...providerTvRes2.results],
          'tv'
        );

        const minOrig = isKids ? 3 : 6;
        const minHigh = isKids ? 2 : 4;
        const originals =
          tmdbOriginals.length >= minOrig ? tmdbOriginals.slice(0, 22) : seedSections.originals;
        const highlights =
          tmdbMovies.length >= minHigh
            ? tmdbMovies.slice(0, 22)
            : tmdbMoreTv.length >= minHigh
              ? tmdbMoreTv.slice(0, 22)
              : seedSections.highlights;

        const exploreSeen = new Set<string>();
        const explore: MediaItem[] = [];
        const pool = [...tmdbOriginals, ...tmdbMovies, ...tmdbMoreTv, ...seedSections.explore];
        for (const entry of pool) {
          const key = getMediaKey(entry);
          if (!exploreSeen.has(key)) {
            exploreSeen.add(key);
            explore.push(entry);
          }
        }

        if (originals.length > 0 || highlights.length > 0 || explore.length > 0) {
          return res.json({
            platform: config,
            originals,
            highlights,
            explore: explore.length > 0 ? explore.slice(0, 45) : seedSections.explore,
            source: tmdbOriginals.length > 0 || tmdbMovies.length > 0 ? 'tmdb' : 'curated',
          });
        }
      } catch (err) {
        console.warn(`Platform catalog fetch failed for ${config.slug}:`, err);
      }
    }

    return res.json({
      platform: config,
      originals: seedSections.originals,
      highlights: seedSections.highlights,
      explore: seedSections.explore,
      source: 'curated',
    });
  });

  app.get('/api/details/:type/:id', async (req, res) => {
    const type: MediaType = req.params.type === 'tv' ? 'tv' : 'movie';
    const id = Number(req.params.id);
    const isKids = req.query.kids === '1' || req.query.kids === 'true';
    const lang = normalizeLanguageCode(
      typeof req.query.lang === 'string' ? req.query.lang : undefined
    );

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID inválido' });
    }

    if (hasTmdbConfig()) {
      try {
        const shortLang = lang.split('-')[0];
        const [raw, trendingRes] = await Promise.all([
          fetchTmdb<TmdbRawItem>(
            `/${type}/${id}`,
            {
              append_to_response:
                'credits,images,external_ids,videos,recommendations,similar',
              include_image_language: `${shortLang},pt,en,null`,
            },
            lang
          ),
          isKids
            ? fetchTmdb<{ results?: TmdbRawItem[] }>(
                '/discover/movie',
                {
                  include_adult: 'false',
                  certification_country: 'US',
                  'certification.lte': 'PG',
                  with_genres: '16|10751',
                  without_genres: '27,80,53,10752',
                  sort_by: 'popularity.desc',
                  page: 1,
                },
                lang
              ).catch(() => ({ results: [] }))
            : fetchTmdb<{ results?: TmdbRawItem[] }>(
                '/trending/all/week',
                { page: 1 },
                lang
              ).catch(() => ({ results: [] })),
        ]);
        const mapped = mapTmdbItem(raw, type, lang);
        const rawVideos = (
          raw as TmdbRawItem & { videos?: { results?: TmdbVideoCandidate[] } }
        ).videos?.results;
        const trailerYoutubeKey =
          pickBestTmdbTrailer(rawVideos, shortLang) ??
          CURATED_TRAILER_KEYS[`${type}:${id}`] ??
          null;

        const recCandidatesRaw = [
          ...(raw.recommendations?.results ?? []),
          ...(raw.similar?.results ?? []),
        ]
          .filter((r) => Boolean(r?.id && (r.poster_path || r.backdrop_path)))
          .map((r) => mapTmdbItem(r, type, lang));
        const recCandidates = isKids
          ? filterKidsSafeItems(recCandidatesRaw)
          : recCandidatesRaw;

        const seenRecs = new Set<string>([`${type}:${id}`]);
        const youMightAlsoLike: MediaItem[] = [];
        for (const rec of recCandidates) {
          const key = getMediaKey(rec);
          if (!seenRecs.has(key)) {
            seenRecs.add(key);
            youMightAlsoLike.push(rec);
            if (youMightAlsoLike.length >= 12) break;
          }
        }

        const trendingRaw = (trendingRes.results ?? [])
          .filter(
            (r) =>
              Boolean(r?.id && (r.poster_path || r.backdrop_path)) &&
              (isKids || r.media_type === 'movie' || r.media_type === 'tv')
          )
          .map((r) => mapTmdbItem(r, isKids ? 'movie' : undefined, lang));
        const trendingNow: MediaItem[] = (
          isKids ? filterKidsSafeItems(trendingRaw) : trendingRaw
        ).slice(0, 12);

        return res.json({
          item: {
            ...mapped,
            awards: resolveMediaAwards(mapped),
            trailerYoutubeKey,
          },
          youMightAlsoLike,
          trendingNow,
          source: 'tmdb',
        });
      } catch {
        // Fallback to curated catalog if present
      }
    }

    const found = CURATED_CATALOG.find(
      (item) => item.id === id && item.mediaType === type
    );
    if (!found) {
      return res.status(404).json({ error: 'Título não encontrado' });
    }

    const baseOthers = isKids
      ? filterKidsSafeItems(CURATED_CATALOG)
      : CURATED_CATALOG;
    const curatedOthers = baseOthers.filter(
      (entry) => !(entry.id === id && entry.mediaType === type)
    );
    const sameTypeOrGenre = curatedOthers.filter(
      (entry) =>
        entry.mediaType === found.mediaType ||
        entry.genreIds.some((gid) => found.genreIds.includes(gid))
    );
    const youMightAlsoLike = [
      ...sameTypeOrGenre,
      ...curatedOthers.filter((e) => !sameTypeOrGenre.includes(e)),
    ].slice(0, 12);
    const trendingNow = [...curatedOthers].reverse().slice(0, 12);

    return res.json({
      item: {
        ...found,
        awards: resolveMediaAwards(found),
        trailerYoutubeKey: CURATED_TRAILER_KEYS[`${type}:${id}`] ?? null,
      },
      youMightAlsoLike,
      trendingNow,
      source: 'curated',
    });
  });

  app.get('/api/tv/:id/season/:season', async (req, res) => {
    const id = Number(req.params.id);
    const season = Math.max(1, Number(req.params.season || 1));
    const lang = normalizeLanguageCode(
      typeof req.query.lang === 'string' ? req.query.lang : undefined
    );

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID inválido' });
    }

    if (hasTmdbConfig()) {
      try {
        const data = await fetchTmdb<{
          episodes?: {
            episode_number: number;
            name?: string;
            overview?: string;
            runtime?: number | null;
            still_path?: string | null;
            vote_average?: number | null;
          }[];
        }>(`/tv/${id}/season/${season}`, {}, lang);

        const episodes: EpisodeInfo[] = (data.episodes ?? []).map((ep) => ({
          episodeNumber: ep.episode_number,
          name: ep.name || `Episódio ${ep.episode_number}`,
          overview: ep.overview || '',
          runtime: ep.runtime ?? null,
          stillUrl: ep.still_path ? `${TMDB_IMAGE_POSTER}${ep.still_path}` : null,
          voteAverage:
            typeof ep.vote_average === 'number' && Number.isFinite(ep.vote_average)
              ? ep.vote_average
              : null,
        }));

        if (episodes.length > 0) {
          return res.json({
            seasonNumber: season,
            episodes,
            source: 'tmdb',
          });
        }
      } catch {
        // Fallback below
      }
    }

    const show = CURATED_CATALOG.find(
      (item) => item.id === id && item.mediaType === 'tv'
    );
    const seasonMeta = show?.seasons?.find((s) => s.seasonNumber === season);
    const episodeCount = seasonMeta?.episodeCount ?? 10;

    return res.json({
      seasonNumber: season,
      episodes: buildFallbackEpisodes(
        season,
        episodeCount,
        show?.backdropUrl || show?.posterUrl || null,
        show?.voteAverage ?? null
      ),
      source: 'curated',
    });
  });

  const avatarPacksCache = new Map<
    string,
    {
      expiresAt: number;
      groups: CharacterAvatarGroup[];
    }
  >();

  app.get('/api/tmdb/character-avatars', async (req, res) => {
    const query = String(req.query.query || '').trim();
    const lang = normalizeLanguageCode(
      typeof req.query.lang === 'string' ? req.query.lang : undefined
    );
    const cacheKey = `${lang}:${query.toLowerCase()}`;
    const cached = avatarPacksCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return res.json({ groups: cached.groups, source: 'official' });
    }

    try {
      let groups: CharacterAvatarGroup[] = [];

      if (query.length > 0) {
        let localizedHint: string | undefined;
        if (hasTmdbConfig()) {
          const tmdbSearch = await fetchTmdb<{
            results?: {
              media_type?: string;
              original_title?: string;
              original_name?: string;
            }[];
          }>('/search/multi', { query, page: 1 }, lang).catch(() => null);
          const firstMatch = (tmdbSearch?.results ?? []).find(
            (r) => r.media_type === 'movie' || r.media_type === 'tv'
          );
          localizedHint =
            firstMatch?.original_title || firstMatch?.original_name || undefined;
        }
        groups = await searchOfficialCharacterAvatars(query, localizedHint);
      } else {
        groups = await getPresetCharacterAvatarGroups();
      }

      if (groups.length > 0) {
        avatarPacksCache.set(cacheKey, {
          expiresAt: Date.now() + 6 * 60 * 60 * 1000,
          groups,
        });
      }
      return res.json({ groups, source: 'official' });
    } catch {
      return res.json({ groups: [], source: 'curated' });
    }
  });

  app.get('/api/logo/:type/:id', async (req, res) => {
    const type: MediaType = req.params.type === 'tv' ? 'tv' : 'movie';
    const id = Number(req.params.id);
    const lang = normalizeLanguageCode(
      typeof req.query.lang === 'string' ? req.query.lang : undefined
    );

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID inválido' });
    }

    let logoUrl: string | null = null;
    if (hasTmdbConfig()) {
      logoUrl = await fetchTmdbLogo(type, id, lang);
    }
    if (!logoUrl) {
      const curated = CURATED_CATALOG.find(
        (entry) => entry.mediaType === type && entry.id === id
      );
      logoUrl = curated?.logoUrl ?? null;
    }

    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.json({ logoUrl });
  });

  app.get('/api/title-logo', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      return res.status(400).end();
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return res.status(400).end();
    }

    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname !== 'image.tmdb.org' ||
      parsed.username ||
      parsed.password ||
      !parsed.pathname.startsWith('/t/p/') ||
      !/\.png$/i.test(parsed.pathname)
    ) {
      return res.status(400).end();
    }

    try {
      const upstream = await fetch(parsed.toString(), {
        signal: AbortSignal.timeout(8000),
      });
      if (!upstream.ok) {
        return res.status(502).end();
      }
      const contentType = upstream.headers.get('content-type') || '';
      if (!contentType.startsWith('image/')) {
        return res.status(415).end();
      }
      const arrayBuf = await upstream.arrayBuffer();
      if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > 4_000_000) {
        return res.status(502).end();
      }
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Content-Disposition', 'inline');
      res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.send(Buffer.from(arrayBuf));
    } catch {
      return res.status(502).end();
    }
  });

  // Same-origin proxy for TMDB artwork thumbnails so client canvas can safely extract per-title theme colors without CORS tainting
  app.get('/api/tmdb-thumb', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      return res.status(400).end();
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return res.status(400).end();
    }

    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname !== 'image.tmdb.org' ||
      parsed.username ||
      parsed.password ||
      !parsed.pathname.startsWith('/t/p/') ||
      !/\.(jpe?g|png|webp)$/i.test(parsed.pathname)
    ) {
      return res.status(400).end();
    }

    try {
      const upstream = await fetch(parsed.toString(), {
        signal: AbortSignal.timeout(8000),
      });
      if (!upstream.ok) {
        return res.status(502).end();
      }
      const contentType = upstream.headers.get('content-type') || '';
      if (!contentType.startsWith('image/')) {
        return res.status(415).end();
      }
      const arrayBuf = await upstream.arrayBuffer();
      if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > 4_000_000) {
        return res.status(502).end();
      }
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', 'inline');
      res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.send(Buffer.from(arrayBuf));
    } catch {
      return res.status(502).end();
    }
  });

  app.post('/api/stremio/inspect', async (req, res) => {
    const rawUrl =
      typeof req.body?.manifestUrl === 'string' ? req.body.manifestUrl.trim() : '';

    let normalizedUrl: string;
    try {
      normalizedUrl = normalizeStremioManifestUrl(rawUrl);
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'URL do addon inválida.',
      });
    }

    try {
      const manifestRaw = await fetchExternalJsonSafe<unknown>(normalizedUrl);
      const addon = parseStremioManifest(manifestRaw, normalizedUrl);
      return res.json({ addon });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Não foi possível ler o manifesto do addon.';
      return res.status(422).json({
        error: `Falha ao conectar com o addon (${message}).`,
      });
    }
  });

  app.post('/api/stremio/streams', async (req, res) => {
    const body = req.body ?? {};
    const mediaType: MediaType = body.mediaType === 'tv' ? 'tv' : 'movie';
    const tmdbId = Number(body.tmdbId);
    const season = Math.max(1, Math.floor(Number(body.season || 1)));
    const episode = Math.max(1, Math.floor(Number(body.episode || 1)));
    const reqTitle = typeof body.title === 'string' ? body.title.trim().slice(0, 140) : '';
    const reqOriginalTitle =
      typeof body.originalTitle === 'string'
        ? body.originalTitle.trim().slice(0, 140)
        : '';
    const reqReleaseYear =
      typeof body.releaseYear === 'string' ? body.releaseYear.trim().slice(0, 10) : '';
    const rawEpisodeRuntime = Number(body.episodeRuntime ?? body.runtime ?? 0);
    const expectedRuntimeMinutes =
      Number.isFinite(rawEpisodeRuntime) && rawEpisodeRuntime >= 15 && rawEpisodeRuntime <= 600
        ? rawEpisodeRuntime
        : null;

    let imdbId =
      typeof body.imdbId === 'string' && /^tt\d+$/i.test(body.imdbId.trim())
        ? body.imdbId.trim()
        : undefined;

    const bypassCache = Boolean(body.bypassCache);
    let clientDisconnected = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
      }
    });
    if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
      return res.status(400).json({ error: 'TMDB ID inválido.' });
    }

    const rawAddons = Array.isArray(body.addons) ? body.addons.slice(0, 10) : [];
    if (rawAddons.length === 0) {
      return res.json({ streams: [], statuses: [], imdbId });
    }

    if (!imdbId && hasTmdbConfig()) {
      try {
        const ext = await fetchTmdb<{ imdb_id?: string | null }>(
          `/${mediaType}/${tmdbId}/external_ids`
        );
        if (ext.imdb_id && /^tt\d+$/i.test(ext.imdb_id)) {
          imdbId = ext.imdb_id;
        }
      } catch {
        // Proceed with Cinemeta fallback or tmdb: prefix
      }
    }

    const stremioType = mediaType === 'tv' ? 'series' : 'movie';

    const imdbCacheKey = `${stremioType}:${tmdbId}`;
    if (!imdbId) {
      const cachedImdb = stremioImdbCache.get(imdbCacheKey);
      if (cachedImdb && Date.now() < cachedImdb.expiresAt) {
        imdbId = cachedImdb.imdbId;
      }
    }

    if (!imdbId && (reqOriginalTitle || reqTitle)) {
      const searchCandidates = Array.from(
        new Set(
          [reqOriginalTitle, reqTitle]
            .map((v) => v.trim().slice(0, 120))
            .filter(Boolean)
        )
      );
      for (const searchTitle of searchCandidates) {
        try {
          const cinemetaUrl = `https://v3-cinemeta.strem.io/catalog/${stremioType}/top/search=${encodeURIComponent(
            searchTitle
          )}.json`;
          const metaRes = await fetchExternalJsonSafe<{
            metas?: {
              id?: string;
              imdb_id?: string;
              name?: string;
              year?: string | number;
              releaseInfo?: string;
            }[];
          }>(cinemetaUrl);
          const matchedId = pickBestCinemetaMatch(metaRes.metas ?? [], {
            title: reqTitle,
            originalTitle: reqOriginalTitle,
            releaseYear: reqReleaseYear,
          });
          if (matchedId && /^tt\d+$/i.test(matchedId)) {
            imdbId = matchedId;
            stremioImdbCache.set(imdbCacheKey, {
              imdbId,
              expiresAt: Date.now() + 60 * 60 * 1000,
            });
            break;
          }
        } catch {
          // Try next search candidate or proceed with tmdb: fallback
        }
      }
    } else if (imdbId) {
      stremioImdbCache.set(imdbCacheKey, {
        imdbId,
        expiresAt: Date.now() + 60 * 60 * 1000,
      });
    }

    const allStreams: StremioStreamItem[] = [];
    const statuses: StremioAddonStreamStatus[] = [];

    await Promise.all(
      rawAddons.map(async (rawAddon: unknown) => {
        if (!rawAddon || typeof rawAddon !== 'object') return;
        const entry = rawAddon as Record<string, unknown>;
        const addonId =
          typeof entry.id === 'string' ? entry.id.slice(0, 120) : 'addon';
        const addonName =
          typeof entry.name === 'string' ? entry.name.slice(0, 80) : addonId;

        const baseUrl = sanitizeHttpUrl(entry.baseUrl)?.replace(/\/+$/, '');
        if (!baseUrl) {
          statuses.push({
            addonId,
            addonName,
            status: 'error',
            count: 0,
            error: 'URL do addon inválida',
          });
          return;
        }

        const isFenixAddon =
          addonId === 'com.fenixflix' ||
          /fenixflix\.fenixhub\.online/i.test(baseUrl);
        const fenixRootBaseUrl = 'https://fenixflix.fenixhub.online';
        const baseUrlsToTry =
          isFenixAddon && baseUrl !== fenixRootBaseUrl
            ? [baseUrl, fenixRootBaseUrl]
            : [baseUrl];
        const rawPrefixes = Array.isArray(entry.idPrefixes)
          ? entry.idPrefixes.filter((p): p is string => typeof p === 'string')
          : ['tt'];
        const idPrefixes = isFenixAddon
          ? Array.from(new Set(['tt', 'tmdb', ...rawPrefixes]))
          : rawPrefixes;

        const candidateIds = buildStremioVideoIds({
          mediaType,
          tmdbId,
          imdbId,
          season,
          episode,
          idPrefixes,
        });

        if (candidateIds.length === 0) {
          statuses.push({
            addonId,
            addonName,
            status: 'empty',
            count: 0,
            error: 'IMDb ID indisponível para este título',
          });
          return;
        }

        let lastError: string | undefined;
        let rateLimited = false;
        const mergedStreams: StremioStreamItem[] = [];
        if (bypassCache) {
          for (const candidateBase of baseUrlsToTry) {
            stremioAddonCooldownUntil.delete(candidateBase);
          }
        }

        for (const candidateBase of baseUrlsToTry) {
          if (clientDisconnected) break;
          const cooldownUntil = stremioAddonCooldownUntil.get(candidateBase) ?? 0;
          const isInCooldown = !bypassCache && Date.now() < cooldownUntil;

          for (const videoId of candidateIds) {
            if (clientDisconnected) break;
            const streamUrl = `${candidateBase}/stream/${stremioType}/${encodeURIComponent(
              videoId
            )}.json`;
            if (!bypassCache) {
              const cached = stremioStreamResponseCache.get(streamUrl);
              if (cached && Date.now() < cached.expiresAt) {
                const cachedClean = filterPlaceholderNoticeStreams(cached.streams).map(
                  (s) => ({
                    ...s,
                    addonId,
                    addonName,
                  })
                );
                if (cachedClean.length > 0) {
                  mergedStreams.push(...cachedClean);
                  break;
                }
              }
            } else {
              stremioStreamResponseCache.delete(streamUrl);
            }
            if (isInCooldown) {
              rateLimited = true;
              break;
            }
            try {
              const payload = await fetchExternalJsonSafe<{ streams?: unknown[] }>(
                streamUrl
              );
              const rawList = Array.isArray(payload.streams) ? payload.streams : [];
              const mapped = rawList
                .map((s, idx) =>
                  normalizeStremioStream(s, { id: addonId, name: addonName }, idx)
                )
                .filter((s): s is StremioStreamItem => Boolean(s));

              if (mapped.some((s) => isRateLimitNoticeStream(s))) {
                rateLimited = true;
                stremioAddonCooldownUntil.set(candidateBase, Date.now() + 4_000);
              }

              const normalized = filterPlaceholderNoticeStreams(mapped);
              if (normalized.length > 0) {
                if (stremioStreamResponseCache.size >= 120) {
                  const firstKey = stremioStreamResponseCache.keys().next().value;
                  if (firstKey) stremioStreamResponseCache.delete(firstKey);
                }
                stremioStreamResponseCache.set(streamUrl, {
                  streams: normalized,
                  expiresAt: Date.now() + 15 * 60 * 1000,
                });
                mergedStreams.push(...normalized);
                break;
              }
              if (rateLimited) {
                break;
              }
            } catch (err) {
              const msg = err instanceof Error ? err.message : 'Falha na consulta';
              lastError = msg;
              if (/\b429\b|rate.?limit/i.test(msg)) {
                rateLimited = true;
                stremioAddonCooldownUntil.set(candidateBase, Date.now() + 4_000);
                break;
              }
            }
          }

          if (mergedStreams.length > 0 || rateLimited || clientDisconnected) {
            break;
          }
        }

        if (mergedStreams.length > 0) {
          allStreams.push(...mergedStreams);
          statuses.push({
            addonId,
            addonName,
            status: 'ok',
            count: mergedStreams.length,
          });
        } else if (rateLimited) {
          statuses.push({
            addonId,
            addonName,
            status: 'error',
            count: 0,
            rateLimited: true,
            error: `A addon ${addonName} atingiu o limite temporário de requisições.`,
          });
        } else if (lastError) {
          statuses.push({
            addonId,
            addonName,
            status: 'error',
            count: 0,
            error: lastError,
          });
        } else {
          statuses.push({
            addonId,
            addonName,
            status: 'empty',
            count: 0,
          });
        }
      })
    );

    const directCandidates = allStreams
      .filter((s) => s.kind === 'direct' && Boolean(s.url))
      .slice(0, 24);

    const resolvedUrlsByUid: Record<string, string> = {};
    if (directCandidates.length > 0 && !clientDisconnected) {
      await Promise.race([
        Promise.all(
          directCandidates.map(async (stream) => {
            if (!stream.url) return;
            const resolved = await resolveFinalStreamUrlQuick(stream.url, 2);
            if (resolved) {
              resolvedUrlsByUid[stream.uid] = resolved;
            }
          })
        ),
        new Promise<void>((resolve) => setTimeout(resolve, 2400)),
      ]);
    }

    const probedDurationSecByUid: Record<string, number> = {};
    const hasAmbiguousBlackMirror = directCandidates.some((s) => {
      const combined = `${s.label} ${s.description || ''} ${resolvedUrlsByUid[s.uid] || s.url || ''}`;
      return /vellocecdn\.click|\bblack\b/i.test(combined);
    });
    if (expectedRuntimeMinutes && hasAmbiguousBlackMirror) {
      const toProbe = directCandidates
        .filter((s) => {
          const url = resolvedUrlsByUid[s.uid] || s.url || '';
          return /\.(mp4|mkv|webm|m3u8)(\?|$)/i.test(url) || /vellocecdn\.click|trendtopbr|jucabala/i.test(url);
        })
        .slice(0, 4);
      await Promise.all(
        toProbe.map(async (stream) => {
          const targetUrl = resolvedUrlsByUid[stream.uid] || stream.url;
          if (!targetUrl) return;
          const durationSec = await probeRemoteDurationSecQuick(targetUrl);
          if (durationSec !== null) {
            probedDurationSecByUid[stream.uid] = durationSec;
          }
        })
      );
    }

    const rankedStreams = rankAndFilterStreams(allStreams, {
      mediaType,
      title: reqTitle || undefined,
      originalTitle: reqOriginalTitle || undefined,
      releaseYear: reqReleaseYear || undefined,
      season,
      episode,
      expectedRuntimeMinutes,
      resolvedUrlsByUid,
      probedDurationSecByUid,
    });

    return res.json({
      streams: rankedStreams,
      statuses,
      imdbId,
    });
  });

  const stremioImdbCache = new Map<string, { imdbId: string; expiresAt: number }>();
  const stremioStreamResponseCache = new Map<
    string,
    { streams: StremioStreamItem[]; expiresAt: number }
  >();
  const stremioAddonCooldownUntil = new Map<string, number>();
  const stremioRedirectUrlCache = new Map<
    string,
    { resolvedUrl: string; expiresAt: number }
  >();
  const stremioDurationProbeCache = new Map<
    string,
    { durationSec: number | null; expiresAt: number }
  >();
  const stremioCreditsProbeCache = new Map<
    string,
    { creditsStartSec: number | null; durationSec: number | null; expiresAt: number }
  >();

  async function resolveFinalStreamUrlQuick(
    rawUrl: string,
    redirectsLeft = 4
  ): Promise<string | null> {
    const cached = stremioRedirectUrlCache.get(rawUrl);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.resolvedUrl;
    }
    try {
      let current = rawUrl;
      for (let hop = 0; hop <= redirectsLeft; hop += 1) {
        const safeUrl = await assertPublicHttpUrl(current);
        const headRes = await fetch(safeUrl.toString(), {
          method: 'HEAD',
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            Accept: '*/*',
          },
          redirect: 'manual',
          signal: AbortSignal.timeout(2200),
        });
        const location = headRes.headers.get('location');
        if (headRes.status >= 300 && headRes.status < 400 && location) {
          current = new URL(location, safeUrl).toString();
          continue;
        }
        if (stremioRedirectUrlCache.size >= 240) {
          const firstKey = stremioRedirectUrlCache.keys().next().value;
          if (firstKey) stremioRedirectUrlCache.delete(firstKey);
        }
        stremioRedirectUrlCache.set(rawUrl, {
          resolvedUrl: safeUrl.toString(),
          expiresAt: Date.now() + 15 * 60 * 1000,
        });
        return safeUrl.toString();
      }
      return current;
    } catch {
      return null;
    }
  }

  async function probeRemoteDurationSecQuick(
    rawUrl: string
  ): Promise<number | null> {
    const cached = stremioDurationProbeCache.get(rawUrl);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.durationSec;
    }
    try {
      const safeUrl = await assertPublicHttpUrl(rawUrl);
      const durationSec = await new Promise<number | null>((resolve) => {
        execFile(
          'ffprobe',
          [
            '-v',
            'error',
            '-show_entries',
            'format=duration',
            '-of',
            'default=noprint_wrappers=1:nokey=1',
            safeUrl.toString(),
          ],
          { timeout: 2500 },
          (err, stdout) => {
            if (err) {
              resolve(null);
              return;
            }
            const parsed = Number(String(stdout || '').trim());
            resolve(Number.isFinite(parsed) && parsed > 0 ? parsed : null);
          }
        );
      });
      if (stremioDurationProbeCache.size >= 160) {
        const firstKey = stremioDurationProbeCache.keys().next().value;
        if (firstKey) stremioDurationProbeCache.delete(firstKey);
      }
      stremioDurationProbeCache.set(rawUrl, {
        durationSec,
        expiresAt: Date.now() + 30 * 60 * 1000,
      });
      return durationSec;
    } catch {
      return null;
    }
  }

  async function probeRemoteCreditsMarkers(rawUrl: string): Promise<{
    creditsStartSec: number | null;
    durationSec: number | null;
  }> {
    const cached = stremioCreditsProbeCache.get(rawUrl);
    if (cached && Date.now() < cached.expiresAt) {
      return {
        creditsStartSec: cached.creditsStartSec,
        durationSec: cached.durationSec,
      };
    }
    try {
      const resolvedUrl = (await resolveFinalStreamUrlQuick(rawUrl)) || rawUrl;
      const safeUrl = await assertPublicHttpUrl(resolvedUrl);
      const parsedResult = await new Promise<{
        creditsStartSec: number | null;
        durationSec: number | null;
      }>((resolve) => {
        execFile(
          'ffprobe',
          [
            '-v',
            'error',
            '-show_chapters',
            '-show_entries',
            'format=duration',
            '-of',
            'json',
            safeUrl.toString(),
          ],
          { timeout: 3500, maxBuffer: 512 * 1024 },
          (err, stdout) => {
            if (err || !stdout) {
              resolve({ creditsStartSec: null, durationSec: null });
              return;
            }
            try {
              const json = JSON.parse(stdout) as {
                chapters?: FFprobeChapterInput[];
                format?: { duration?: string | number };
              };
              const durRaw = Number(json.format?.duration ?? NaN);
              const durationSec =
                Number.isFinite(durRaw) && durRaw > 0 ? durRaw : null;
              const creditsStartSec = durationSec
                ? findCreditsChapterStartSec(json.chapters ?? [], durationSec)
                : null;
              resolve({ creditsStartSec, durationSec });
            } catch {
              resolve({ creditsStartSec: null, durationSec: null });
            }
          }
        );
      });

      if (stremioCreditsProbeCache.size >= 160) {
        const firstKey = stremioCreditsProbeCache.keys().next().value;
        if (firstKey) stremioCreditsProbeCache.delete(firstKey);
      }
      stremioCreditsProbeCache.set(rawUrl, {
        ...parsedResult,
        expiresAt: Date.now() + 30 * 60 * 1000,
      });
      return parsedResult;
    } catch {
      return { creditsStartSec: null, durationSec: null };
    }
  }

  app.get('/api/stremio/credits-markers', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
      return res.json({ creditsStartSec: null, durationSec: null });
    }
    const markers = await probeRemoteCreditsMarkers(rawUrl);
    return res.json(markers);
  });

  const torrentStreamManager = new TorrentStreamManager();
  const compatHlsManager = new CompatHlsManager();

  app.head('/api/stremio/torrent-stream/:infoHash', (req, res) => {
    void torrentStreamManager.handleHttpStream(req, res);
  });
  app.head('/api/stremio/torrent-stream/:infoHash/:filename', (req, res) => {
    void torrentStreamManager.handleHttpStream(req, res);
  });
  app.get('/api/stremio/torrent-stream/:infoHash', (req, res) => {
    void torrentStreamManager.handleHttpStream(req, res);
  });
  app.get('/api/stremio/torrent-stream/:infoHash/:filename', (req, res) => {
    void torrentStreamManager.handleHttpStream(req, res);
  });

  async function fetchExternalStreamSafe(
    rawUrl: string,
    method: 'GET' | 'HEAD',
    rangeHeader: string | undefined,
    abortSignal: AbortSignal,
    redirectsLeft = 3
  ): Promise<Response> {
    const safeUrl = await assertPublicHttpUrl(rawUrl);
    const reqHeaders: Record<string, string> = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: '*/*',
      'Accept-Encoding': 'identity',
    };
    const hostLower = safeUrl.hostname.toLowerCase();
    if (
      hostLower.endsWith('hakunaymatata.com') ||
      hostLower.endsWith('aoneroom.com') ||
      hostLower.endsWith('movieboxhd.net')
    ) {
      reqHeaders.Referer = 'https://movieboxhd.net/';
      reqHeaders.Origin = 'https://movieboxhd.net';
    }
    if (rangeHeader) {
      reqHeaders.Range = rangeHeader;
    }

    const upstream = await fetch(safeUrl.toString(), {
      method,
      headers: reqHeaders,
      redirect: 'manual',
      signal: abortSignal,
    });

    if (
      upstream.status >= 300 &&
      upstream.status < 400 &&
      upstream.headers.get('location') &&
      redirectsLeft > 0
    ) {
      try {
        await upstream.body?.cancel();
      } catch {
        // Ignore upstream body cancel error on redirect
      }
      const nextUrl = new URL(upstream.headers.get('location')!, safeUrl).toString();
      return fetchExternalStreamSafe(
        nextUrl,
        method,
        rangeHeader,
        abortSignal,
        redirectsLeft - 1
      );
    }

    return upstream;
  }

  async function resolvePublicMediaUrlForFfmpeg(
    rawUrl: string,
    redirectsLeft = 3
  ): Promise<string> {
    const safeUrl = await assertPublicHttpUrl(rawUrl);
    try {
      const probeRes = await fetch(safeUrl.toString(), {
        method: 'HEAD',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: '*/*',
        },
        redirect: 'manual',
        signal: AbortSignal.timeout(5000),
      });
      if (
        probeRes.status >= 300 &&
        probeRes.status < 400 &&
        probeRes.headers.get('location') &&
        redirectsLeft > 0
      ) {
        const nextUrl = new URL(
          probeRes.headers.get('location')!,
          safeUrl
        ).toString();
        return resolvePublicMediaUrlForFfmpeg(nextUrl, redirectsLeft - 1);
      }
    } catch {
      // Keep original validated public URL if HEAD is unsupported
    }
    return safeUrl.toString();
  }

  const soloPlaybackSecret = process.env.STREAM_PROXY_SECRET?.trim()
    ? crypto.createHash('sha256').update(process.env.STREAM_PROXY_SECRET).digest()
    : crypto.randomBytes(32);

  function issueSoloPlaybackToken(uid: string): string {
    const payload = Buffer.from(
      JSON.stringify({
        v: 1,
        scope: 'solo',
        uid,
        exp: Date.now() + 12 * 60 * 60 * 1000,
      }),
      'utf8'
    ).toString('base64url');
    const sig = crypto
      .createHmac('sha256', soloPlaybackSecret)
      .update(payload)
      .digest('base64url');
    return `${payload}.${sig}`;
  }

  function verifySoloPlaybackToken(token: string): { uid: string } | null {
    if (!token || !token.includes('.')) return null;
    const [payload, sig] = token.split('.');
    if (!payload || !sig) return null;
    try {
      const expectedSig = crypto
        .createHmac('sha256', soloPlaybackSecret)
        .update(payload)
        .digest('base64url');
      const sigBuf = Buffer.from(sig, 'utf8');
      const expectedBuf = Buffer.from(expectedSig, 'utf8');
      if (
        sigBuf.length !== expectedBuf.length ||
        !crypto.timingSafeEqual(sigBuf, expectedBuf)
      ) {
        return null;
      }
      const parsed = JSON.parse(
        Buffer.from(payload, 'base64url').toString('utf8')
      ) as { v?: number; scope?: string; uid?: string; exp?: number };
      if (
        parsed.v !== 1 ||
        parsed.scope !== 'solo' ||
        typeof parsed.uid !== 'string' ||
        !parsed.uid ||
        typeof parsed.exp !== 'number' ||
        Date.now() > parsed.exp
      ) {
        return null;
      }
      return { uid: parsed.uid };
    } catch {
      return null;
    }
  }

  async function authenticateStremioUser(
    req: express.Request,
    res: express.Response
  ): Promise<{ uid: string; name?: string } | null> {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice('Bearer '.length).trim();
      try {
        return await verifyFirebaseIdToken(token);
      } catch (err) {
        res.status(401).json({
          error:
            err instanceof Error ? err.message : 'Token de sessão inválido.',
        });
        return null;
      }
    }
    if (process.env.NODE_ENV !== 'production') {
      return { uid: 'dev-solo-user', name: 'Dev' };
    }
    res.status(401).json({ error: 'Autenticação obrigatória.' });
    return null;
  }

  async function proxyMediaRequest(params: {
    req: express.Request;
    res: express.Response;
    targetUrl: string;
    proxyBasePath: string;
    token: string;
  }): Promise<void> {
    const { req, res, targetUrl, proxyBasePath, token } = params;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30_000);
    const onClose = () => {
      controller.abort();
    };
    req.on('close', onClose);

    try {
      const upstream = await fetchExternalStreamSafe(
        targetUrl,
        req.method === 'HEAD' ? 'HEAD' : 'GET',
        typeof req.headers.range === 'string' ? req.headers.range : undefined,
        controller.signal
      );
      clearTimeout(timeoutId);

      const rawContentType = upstream.headers.get('content-type') || '';
      if (/^text\/html/i.test(rawContentType)) {
        try {
          await upstream.body?.cancel();
        } catch {
          // Ignore
        }
        res
          .status(415)
          .json({ error: 'Destino retornou HTML em vez de fluxo de vídeo.' });
        return;
      }

      if (!upstream.ok && upstream.status !== 206) {
        res
          .status(upstream.status)
          .json({ error: `Origem retornou HTTP ${upstream.status}` });
        return;
      }

      const resolvedUpstreamUrl = upstream.url || targetUrl;
      const inferredMime = inferMediaMimeType(
        resolvedUpstreamUrl,
        rawContentType
      );
      const rawLength = Number(upstream.headers.get('content-length') || 0);
      const shouldRewriteM3u8 =
        req.method === 'GET' &&
        Boolean(upstream.body) &&
        isM3u8Response(resolvedUpstreamUrl, inferredMime) &&
        (!rawLength || rawLength <= 2 * 1024 * 1024);

      if (shouldRewriteM3u8 && upstream.body) {
        const playlistText = await upstream.text();
        const rewritten = rewriteM3u8PlaylistUrls(
          playlistText,
          resolvedUpstreamUrl,
          (resolvedTargetUrl) =>
            `${proxyBasePath}?token=${encodeURIComponent(
              token
            )}&url=${encodeURIComponent(resolvedTargetUrl)}`
        );
        res.status(200);
        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.send(rewritten);
        return;
      }

      res.status(upstream.status);
      const copyHeaders = [
        'content-length',
        'content-range',
        'accept-ranges',
        'etag',
        'last-modified',
      ];
      for (const h of copyHeaders) {
        const val = upstream.headers.get(h);
        if (val) res.setHeader(h, val);
      }
      if (inferredMime) {
        res.setHeader('Content-Type', inferredMime);
      }
      if (!res.getHeader('accept-ranges')) {
        res.setHeader('Accept-Ranges', 'bytes');
      }
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');

      if (req.method === 'HEAD' || !upstream.body) {
        res.end();
        return;
      }

      const nodeStream = Readable.fromWeb(
        upstream.body as unknown as WebReadableStream<Uint8Array>
      );
      nodeStream.on('error', () => {
        if (!res.headersSent) {
          res.status(502).end();
        } else {
          res.destroy();
        }
      });
      res.on('close', () => {
        nodeStream.destroy();
      });
      nodeStream.pipe(res);
    } catch (err) {
      clearTimeout(timeoutId);
      if (!res.headersSent) {
        res.status(502).json({
          error:
            err instanceof Error
              ? err.message
              : 'Falha ao transferir stream pela ponte segura REFLIX.',
        });
      }
    } finally {
      req.off('close', onClose);
    }
  }

  async function resolveInputUrlForCompatHls(
    rawSourceUrl: string
  ): Promise<string> {
    const localPort = Number(process.env.PORT || 3000);
    if (rawSourceUrl.startsWith('/api/stremio/stream-proxy')) {
      const parsedProxy = new URL(rawSourceUrl, 'http://reflix.local');
      const unwrapped = parsedProxy.searchParams.get('url') || '';
      if (!unwrapped) {
        throw new Error('URL de origem ausente.');
      }
      return resolvePublicMediaUrlForFfmpeg(unwrapped);
    }
    if (
      /^\/api\/stremio\/torrent-stream\/(?:[a-fA-F0-9]{40}|[a-zA-Z2-7]{32})(?:\/[^?#\s]*)?(?:\?[^#\s]*)?$/.test(
        rawSourceUrl
      )
    ) {
      return `http://127.0.0.1:${localPort}${rawSourceUrl}`;
    }
    if (
      process.env.NODE_ENV !== 'production' &&
      rawSourceUrl === '/api/dev/sample-video'
    ) {
      return `http://127.0.0.1:${localPort}/api/dev/sample-video`;
    }
    return resolvePublicMediaUrlForFfmpeg(rawSourceUrl);
  }

  // Stremio Addon Proxy & H.264 Compat-HLS Routes
  app.post('/api/stremio/proxy-token', async (req, res) => {
    const user = await authenticateStremioUser(req, res);
    if (!user) return;
    return res.json({ token: issueSoloPlaybackToken(user.uid) });
  });

  async function handleSoloStremioStreamProxy(
    req: express.Request,
    res: express.Response
  ) {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const targetUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const claims = verifySoloPlaybackToken(token);
    if (!claims) {
      return res.status(401).json({ error: 'Token de playback inválido ou expirado.' });
    }
    if (!targetUrl) {
      return res.status(400).json({ error: 'URL de mídia ausente.' });
    }
    await proxyMediaRequest({
      req,
      res,
      targetUrl,
      proxyBasePath: '/api/stremio/stream-proxy',
      token,
    });
  }

  app.head('/api/stremio/stream-proxy', (req, res) => {
    void handleSoloStremioStreamProxy(req, res);
  });
  app.get('/api/stremio/stream-proxy', (req, res) => {
    void handleSoloStremioStreamProxy(req, res);
  });

  function setAttachmentHeaders(res: express.Response, safeFilename: string) {
    const asciiFallback = safeFilename.replace(/[^\x20-\x7e]/g, '_');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(
        safeFilename
      )}`
    );
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
  }

  async function handleSoloStremioDownload(
    req: express.Request,
    res: express.Response
  ) {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const rawFilename =
      typeof req.query.filename === 'string' ? req.query.filename : '';
    const claims = verifySoloPlaybackToken(token);
    if (!claims) {
      return res.status(401).json({ error: 'Token de download inválido ou expirado.' });
    }
    if (!rawUrl || rawUrl.length > 2048) {
      return res.status(400).json({ error: 'URL de mídia ausente ou inválida.' });
    }

    const safeFilename = sanitizeDownloadFilename(rawFilename || 'reflix_video.mp4');

    // Dev sample video file attachment support
    if (
      process.env.NODE_ENV !== 'production' &&
      rawUrl === '/api/dev/sample-video'
    ) {
      const samplePath = path.resolve(__dirname, '.playwright-cli/sample-4x3.mp4');
      const fallbackPath = path.join(os.tmpdir(), 'reflix-dev-sample.mp4');
      const targetFile = fs.existsSync(samplePath) ? samplePath : fallbackPath;
      if (!fs.existsSync(targetFile)) {
        await new Promise<void>((resolve, reject) => {
          execFile(
            'ffmpeg',
            [
              '-y',
              '-f',
              'lavfi',
              '-i',
              'color=c=#0b0c11:s=640x360:d=3',
              '-f',
              'lavfi',
              '-i',
              'anullsrc=r=44100:cl=stereo',
              '-t',
              '3',
              '-c:v',
              'libx264',
              '-pix_fmt',
              'yuv420p',
              '-c:a',
              'aac',
              '-movflags',
              '+faststart',
              fallbackPath,
            ],
            { timeout: 15_000 },
            (err) => (err ? reject(err) : resolve())
          );
        }).catch(() => {});
      }
      if (!fs.existsSync(targetFile)) {
        return res.status(404).json({ error: 'Arquivo de demonstração indisponível.' });
      }
      setAttachmentHeaders(res, safeFilename);
      res.setHeader('Content-Type', 'video/mp4');
      if (req.method === 'HEAD') {
        const stat = fs.statSync(targetFile);
        res.setHeader('Content-Length', String(stat.size));
        return res.status(200).end();
      }
      return res.sendFile(targetFile);
    }

    // Unwrap stream-proxy URL if passed
    let targetUrl = rawUrl;
    if (targetUrl.startsWith('/api/stremio/stream-proxy')) {
      const parsedProxy = new URL(targetUrl, 'http://reflix.local');
      targetUrl = (parsedProxy.searchParams.get('url') || '').trim();
      if (!targetUrl) {
        return res.status(400).json({ error: 'URL de mídia ausente.' });
      }
    }

    // Support internal torrent stream proxy route via validated path regex
    const isLocalTorrent =
      /^\/api\/stremio\/torrent-stream\/(?:[a-fA-F0-9]{40}|[a-zA-Z2-7]{32})(?:\/[^?#\s]*)?(?:\?[^#\s]*)?$/.test(
        targetUrl
      );

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30_000);
    const onClose = () => {
      controller.abort();
    };
    req.on('close', onClose);

    try {
      let upstream = isLocalTorrent
        ? await fetch(`http://127.0.0.1:${Number(process.env.PORT || 3000)}${targetUrl}`, {
            method: req.method === 'HEAD' ? 'HEAD' : 'GET',
            headers:
              typeof req.headers.range === 'string'
                ? { Range: req.headers.range }
                : undefined,
            signal: controller.signal,
          })
        : await fetchExternalStreamSafe(
            targetUrl,
            req.method === 'HEAD' ? 'HEAD' : 'GET',
            typeof req.headers.range === 'string' ? req.headers.range : undefined,
            controller.signal
          );
      if (
        req.method === 'HEAD' &&
        !isLocalTorrent &&
        (upstream.status === 403 || upstream.status === 405 || upstream.status === 501)
      ) {
        try {
          await upstream.body?.cancel();
        } catch {
          // Ignore cancel error
        }
        upstream = await fetchExternalStreamSafe(
          targetUrl,
          'GET',
          'bytes=0-0',
          controller.signal
        );
      }
      clearTimeout(timeoutId);

      const rawContentType = upstream.headers.get('content-type') || '';
      if (/^text\/html/i.test(rawContentType)) {
        try {
          await upstream.body?.cancel();
        } catch {
          // Ignore cancel errors
        }
        return res
          .status(415)
          .json({ error: 'Destino retornou HTML em vez de arquivo de vídeo.' });
      }

      if (!upstream.ok && upstream.status !== 206) {
        if (req.method === 'HEAD') {
          try {
            await upstream.body?.cancel();
          } catch {
            // Ignore cancel error
          }
        }
        return res
          .status(upstream.status)
          .json({ error: `Origem retornou HTTP ${upstream.status}` });
      }

      const resolvedUpstreamUrl = isLocalTorrent
        ? targetUrl
        : upstream.url || targetUrl;
      const inferredMime = inferMediaMimeType(
        resolvedUpstreamUrl,
        rawContentType
      );

      if (isM3u8Response(resolvedUpstreamUrl, inferredMime)) {
        try {
          await upstream.body?.cancel();
        } catch {
          // Ignore
        }
        const mp4Filename = safeFilename.replace(/\.[^.]+$/, '.mp4');
        setAttachmentHeaders(res, mp4Filename);
        res.setHeader('Content-Type', 'video/mp4');
        if (req.method === 'HEAD') {
          return res.status(200).end();
        }

        const resolvedFfmpegUrl = await resolvePublicMediaUrlForFfmpeg(
          resolvedUpstreamUrl
        );
        const ffProc = spawn(
          'ffmpeg',
          [
            '-loglevel',
            'error',
            '-user_agent',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            '-reconnect',
            '1',
            '-reconnect_streamed',
            '1',
            '-reconnect_delay_max',
            '2',
            '-fflags',
            '+genpts',
            '-i',
            resolvedFfmpegUrl,
            '-c',
            'copy',
            '-bsf:a',
            'aac_adtstoasc',
            '-movflags',
            'frag_keyframe+empty_moov',
            '-f',
            'mp4',
            'pipe:1',
          ],
          { stdio: ['ignore', 'pipe', 'pipe'] }
        );
        res.status(200);
        ffProc.stdout.pipe(res);
        ffProc.on('error', () => {
          if (!res.headersSent) {
            res.status(502).end();
          } else {
            res.destroy();
          }
        });
        res.on('close', () => {
          if (!ffProc.killed) {
            ffProc.kill('SIGKILL');
          }
        });
        return;
      }

      res.status(upstream.status);
      const copyHeaders = [
        'content-length',
        'content-range',
        'accept-ranges',
        'etag',
        'last-modified',
      ];
      for (const h of copyHeaders) {
        const val = upstream.headers.get(h);
        if (val) res.setHeader(h, val);
      }
      setAttachmentHeaders(res, safeFilename);
      res.setHeader('Content-Type', inferredMime || 'video/mp4');
      if (!res.getHeader('accept-ranges')) {
        res.setHeader('Accept-Ranges', 'bytes');
      }

      if (req.method === 'HEAD' || !upstream.body) {
        res.end();
        return;
      }

      const nodeStream = Readable.fromWeb(
        upstream.body as unknown as WebReadableStream<Uint8Array>
      );
      nodeStream.on('error', () => {
        if (!res.headersSent) {
          res.status(502).end();
        } else {
          res.destroy();
        }
      });
      res.on('close', () => {
        nodeStream.destroy();
      });
      nodeStream.pipe(res);
    } catch (err) {
      clearTimeout(timeoutId);
      if (!res.headersSent) {
        res.status(502).json({
          error:
            err instanceof Error
              ? err.message
              : 'Falha ao iniciar o download do arquivo.',
        });
      }
    } finally {
      req.off('close', onClose);
    }
  }

  app.head('/api/stremio/download', (req, res) => {
    void handleSoloStremioDownload(req, res);
  });
  app.get('/api/stremio/download', (req, res) => {
    void handleSoloStremioDownload(req, res);
  });

  app.post('/api/stremio/compat-hls/start', async (req, res) => {
    const user = await authenticateStremioUser(req, res);
    if (!user) return;
    const body = req.body ?? {};
    const rawSourceUrl =
      typeof body.sourceUrl === 'string' ? body.sourceUrl.trim() : '';
    if (!rawSourceUrl || rawSourceUrl.length > 2048) {
      return res.status(400).json({ error: 'URL do stream ausente ou inválida.' });
    }
    const startSec =
      typeof body.startSec === 'number' && Number.isFinite(body.startSec)
        ? Math.max(0, Math.floor(body.startSec))
        : 0;

    let resolvedInputUrl: string;
    try {
      resolvedInputUrl = await resolveInputUrlForCompatHls(rawSourceUrl);
    } catch (err) {
      return res.status(400).json({
        error:
          err instanceof Error
            ? err.message
            : 'Fonte de vídeo não permitida para transcodificação.',
      });
    }

    const soloScopeKey = `solo:${user.uid}`;
    const soloToken = issueSoloPlaybackToken(user.uid);
    try {
      const session = await compatHlsManager.ensureSession({
        scopeKey: soloScopeKey,
        resolvedInputUrl,
        startSec,
      });
      await session.readyPromise;
      return res.json({
        playlistUrl: `/api/stremio/compat-hls/${encodeURIComponent(
          session.id
        )}/index.m3u8?token=${encodeURIComponent(soloToken)}`,
        startOffsetSec: session.startSec,
        mode: session.strategyMode,
      });
    } catch (err) {
      return res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : 'Não foi possível preparar a transmissão compatível H.264.',
      });
    }
  });

  app.get('/api/stremio/compat-hls/:sessionId/index.m3u8', (req, res) => {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const claims = verifySoloPlaybackToken(token);
    if (!claims) {
      return res.status(401).json({ error: 'Token inválido.' });
    }
    void compatHlsManager.servePlaylist({
      sessionId: req.params.sessionId,
      scopeKey: `solo:${claims.uid}`,
      token,
      playlistBasePath: `/api/stremio/compat-hls/${encodeURIComponent(
        req.params.sessionId
      )}`,
      res,
    });
  });

  app.get('/api/stremio/compat-hls/:sessionId/:segment', (req, res) => {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const claims = verifySoloPlaybackToken(token);
    if (!claims) {
      return res.status(401).end();
    }
    void compatHlsManager.serveSegment({
      sessionId: req.params.sessionId,
      scopeKey: `solo:${claims.uid}`,
      segmentName: req.params.segment,
      res,
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    app.get('/api/dev/sample-video', async (_req, res) => {
      const samplePath = path.resolve(__dirname, '.playwright-cli/sample-4x3.mp4');
      if (fs.existsSync(samplePath)) {
        res.sendFile(samplePath);
        return;
      }
      const fallbackPath = path.join(os.tmpdir(), 'reflix-dev-sample.mp4');
      if (!fs.existsSync(fallbackPath)) {
        await new Promise<void>((resolve, reject) => {
          execFile(
            'ffmpeg',
            [
              '-y',
              '-f',
              'lavfi',
              '-i',
              'color=c=#0b0c11:s=640x360:d=3',
              '-f',
              'lavfi',
              '-i',
              'anullsrc=r=44100:cl=stereo',
              '-t',
              '3',
              '-c:v',
              'libx264',
              '-pix_fmt',
              'yuv420p',
              '-c:a',
              'aac',
              '-movflags',
              '+faststart',
              fallbackPath,
            ],
            { timeout: 15_000 },
            (err) => (err ? reject(err) : resolve())
          );
        }).catch(() => {});
      }
      if (fs.existsSync(fallbackPath)) {
        res.sendFile(fallbackPath);
        return;
      }
      res.status(404).end();
    });

    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(`${path.sep}sw.js`)) {
            res.setHeader(
              'Cache-Control',
              'no-cache, no-store, must-revalidate'
            );
            res.setHeader('Service-Worker-Allowed', '/');
          } else if (filePath.endsWith(`${path.sep}manifest.webmanifest`)) {
            res.setHeader(
              'Content-Type',
              'application/manifest+json; charset=utf-8'
            );
            res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  const httpServer = http.createServer(app);
  httpServer.listen(PORT, '0.0.0.0', () => {
    const auth = getTmdbAuth();
    console.log(
      `REFLIX server listening on http://localhost:${PORT} (TMDB: ${
        auth.mode === 'none' ? 'curated-fallback' : `${auth.mode} via ${auth.envSource}`
      })`
    );
  });

  const shutdownTorrents = () => {
    void torrentStreamManager.destroyAll();
    void compatHlsManager.destroyAll();
  };
  process.once('SIGTERM', shutdownTorrents);
  process.once('SIGINT', shutdownTorrents);
}

startServer();
