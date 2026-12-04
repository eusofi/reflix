import type { EpisodeInfo, MediaItem, MediaType, SeasonSummary } from '../types/media';

export interface VidriftEmbedOptions {
  mediaType: MediaType;
  tmdbId: number;
  season?: number;
  episode?: number;
  title?: string;
  brandColor?: string;
  posterUrl?: string | null;
}

/**
 * Builds an embed URL compliant with https://vidrift.net/docs
 * - Movie: https://embed.vidrift.net/embed/movie/{tmdb_id}
 * - TV:    https://embed.vidrift.net/embed/tv/{tmdb_id}/{season}/{episode}
 */
export function buildVidriftEmbedUrl(options: VidriftEmbedOptions): string {
  const { mediaType, tmdbId, title, brandColor = '0b57d0', posterUrl } = options;

  if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
    throw new Error(`Invalid TMDB ID: ${tmdbId}`);
  }

  const season = Math.max(1, Math.floor(options.season ?? 1));
  const episode = Math.max(1, Math.floor(options.episode ?? 1));

  const basePath =
    mediaType === 'tv'
      ? `https://embed.vidrift.net/embed/tv/${tmdbId}/${season}/${episode}`
      : `https://embed.vidrift.net/embed/movie/${tmdbId}`;

  const params = new URLSearchParams();
  params.set('brand', 'REFLIX');

  const cleanColor = brandColor.replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleanColor)) {
    params.set('brandColor', cleanColor);
  }

  if (title && title.trim().length > 0) {
    params.set('title', title.trim().slice(0, 80));
  }

  if (posterUrl && posterUrl.startsWith('https://')) {
    params.set('poster', posterUrl);
  }

  return `${basePath}?${params.toString()}`;
}

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export interface CatalogFilterCriteria {
  mediaType?: 'all' | MediaType;
  genreId?: number | null;
  query?: string;
  watchlistIds?: Set<string>;
  onlyWatchlist?: boolean;
}

export function getMediaKey(item: Pick<MediaItem, 'mediaType' | 'id'>): string {
  return `${item.mediaType}:${item.id}`;
}

export function filterMediaCatalog(
  items: MediaItem[],
  criteria: CatalogFilterCriteria
): MediaItem[] {
  const normalizedQuery = criteria.query ? normalizeText(criteria.query) : '';

  return items.filter((item) => {
    if (criteria.onlyWatchlist && criteria.watchlistIds) {
      if (!criteria.watchlistIds.has(getMediaKey(item))) {
        return false;
      }
    }

    if (criteria.mediaType && criteria.mediaType !== 'all') {
      if (item.mediaType !== criteria.mediaType) {
        return false;
      }
    }

    if (criteria.genreId && criteria.genreId > 0) {
      if (!item.genreIds.includes(criteria.genreId)) {
        return false;
      }
    }

    if (normalizedQuery.length > 0) {
      const haystack = normalizeText(
        `${item.title} ${item.originalTitle ?? ''} ${item.genres.join(' ')} ${item.overview}`
      );
      if (!haystack.includes(normalizedQuery)) {
        return false;
      }
    }

    return true;
  });
}

export function formatRuntime(minutes?: number | null): string | null {
  if (!minutes || minutes <= 0) return null;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins}min`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}min`;
}

export function formatVoteAverage(score: number): string {
  if (!Number.isFinite(score) || score <= 0) return '—';
  return score.toFixed(1);
}

export function clampSeasonAndEpisode(
  seasons: SeasonSummary[] | undefined,
  requestedSeason: number,
  requestedEpisode: number
): { season: number; episode: number } {
  if (!seasons || seasons.length === 0) {
    return {
      season: Math.max(1, Math.floor(requestedSeason || 1)),
      episode: Math.max(1, Math.floor(requestedEpisode || 1)),
    };
  }

  const validSeasons = seasons.filter((s) => s.seasonNumber >= 1);
  const pool = validSeasons.length > 0 ? validSeasons : seasons;

  const matchedSeason =
    pool.find((s) => s.seasonNumber === requestedSeason) ?? pool[0];

  const maxEp = Math.max(1, matchedSeason.episodeCount || 1);
  const episode = Math.min(Math.max(1, Math.floor(requestedEpisode || 1)), maxEp);

  return {
    season: matchedSeason.seasonNumber,
    episode,
  };
}

export function buildFallbackEpisodes(
  seasonNumber: number,
  episodeCount: number
): EpisodeInfo[] {
  const count = Math.min(Math.max(1, episodeCount || 1), 60);
  return Array.from({ length: count }, (_, idx) => {
    const ep = idx + 1;
    return {
      episodeNumber: ep,
      name: `Episódio ${ep}`,
      overview: `Temporada ${seasonNumber}, Episódio ${ep}.`,
      runtime: null,
    };
  });
}

export interface TmdbLogoCandidate {
  file_path: string;
  iso_639_1?: string | null;
  vote_average?: number;
  width?: number;
  aspect_ratio?: number;
}

const TMDB_LOGO_BASE = 'https://image.tmdb.org/t/p/w500';

/**
 * Selects the cleanest official title logo from TMDB `/images` response,
 * prioritizing Portuguese ('pt'), then English ('en'), then language-neutral (null).
 */
export function pickBestTmdbLogo(
  logos: TmdbLogoCandidate[] | undefined | null,
  preferredLang = 'pt'
): string | null {
  if (!logos || logos.length === 0) return null;

  const valid = logos.filter(
    (l) => Boolean(l.file_path) && !l.file_path.toLowerCase().endsWith('.svg')
  );
  const pool = valid.length > 0 ? valid : logos.filter((l) => Boolean(l.file_path));
  if (pool.length === 0) return null;

  const normPreferred = (preferredLang || 'pt').split('-')[0].toLowerCase();

  const langScore = (iso?: string | null): number => {
    if (iso === normPreferred) return 4;
    if (iso === 'en') return 3;
    if (iso === 'pt') return 2;
    if (iso === null || iso === undefined || iso === '') return 1;
    return 0;
  };

  const sorted = [...pool].sort((a, b) => {
    const langDiff = langScore(b.iso_639_1) - langScore(a.iso_639_1);
    if (langDiff !== 0) return langDiff;
    const voteDiff = (b.vote_average ?? 0) - (a.vote_average ?? 0);
    if (voteDiff !== 0) return voteDiff;
    return (b.width ?? 0) - (a.width ?? 0);
  });

  const best = sorted[0];
  return best?.file_path ? `${TMDB_LOGO_BASE}${best.file_path}` : null;
}

export interface TmdbVideoCandidate {
  key?: string;
  site?: string;
  type?: string;
  official?: boolean;
  iso_639_1?: string | null;
  size?: number;
}

/**
 * Picks the highest-priority YouTube trailer key from TMDB `/videos`,
 * favoring official Trailers in the preferred language before Teasers/other clips.
 */
export function pickBestTmdbTrailer(
  videos: TmdbVideoCandidate[] | undefined | null,
  preferredLang = 'pt'
): string | null {
  if (!videos || videos.length === 0) return null;

  const youtubeVideos = videos.filter(
    (v) =>
      v &&
      typeof v.key === 'string' &&
      v.key.trim().length > 0 &&
      (v.site ?? '').toLowerCase() === 'youtube'
  );
  if (youtubeVideos.length === 0) return null;

  const normPreferred = (preferredLang || 'pt').split('-')[0].toLowerCase();

  const scoreVideo = (v: TmdbVideoCandidate): number => {
    let score = 0;
    const type = (v.type ?? '').toLowerCase();
    if (type === 'trailer') score += 40;
    else if (type === 'teaser') score += 24;
    else if (type === 'clip') score += 10;
    else score += 2;

    if (v.official) score += 12;

    const iso = (v.iso_639_1 ?? '').toLowerCase();
    if (iso === normPreferred) score += 8;
    else if (iso === 'pt') score += 6;
    else if (iso === 'en') score += 4;

    if (typeof v.size === 'number' && v.size >= 1080) score += 2;
    return score;
  };

  const sorted = [...youtubeVideos].sort((a, b) => scoreVideo(b) - scoreVideo(a));
  return sorted[0]?.key?.trim() || null;
}

/**
 * Builds an autoplay muted looping YouTube iframe URL with JS API control enabled
 * for custom Pause/Play and Mute/Unmute glass buttons.
 */
export function buildYouTubeTrailerEmbedUrl(
  youtubeKey: string,
  origin?: string
): string {
  const cleanKey = youtubeKey.trim();
  const params = new URLSearchParams({
    autoplay: '1',
    mute: '1',
    loop: '1',
    playlist: cleanKey,
    controls: '0',
    modestbranding: '1',
    rel: '0',
    playsinline: '1',
    enablejsapi: '1',
    iv_load_policy: '3',
    disablekb: '1',
    fs: '0',
  });
  if (origin && origin.startsWith('http')) {
    params.set('origin', origin);
  }
  return `https://www.youtube.com/embed/${encodeURIComponent(cleanKey)}?${params.toString()}`;
}
