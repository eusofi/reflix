export type MediaType = 'movie' | 'tv';

export interface Genre {
  id: number;
  name: string;
}

export interface SeasonSummary {
  seasonNumber: number;
  name: string;
  episodeCount: number;
}

export interface EpisodeInfo {
  episodeNumber: number;
  name: string;
  overview: string;
  runtime?: number | null;
  stillUrl?: string | null;
  voteAverage?: number | null;
}

export interface CastMember {
  id: number;
  name: string;
  character: string;
  profileUrl?: string | null;
}

export interface MediaAwardInfo {
  wins: number;
  nominations?: number;
  label: string;
  ceremony?: string;
  isBestOfYear?: boolean;
}

export interface MediaItem {
  id: number;
  mediaType: MediaType;
  imdbId?: string;
  title: string;
  originalTitle?: string;
  overview: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  logoUrl?: string | null;
  releaseYear: string;
  voteAverage: number;
  genreIds: number[];
  genres: string[];
  runtime?: number | null;
  releaseDate?: string;
  status?: string;
  originalLanguage?: string;
  studios?: string[];
  seasons?: SeasonSummary[];
  cast?: CastMember[];
  directorOrCreator?: string;
  tagline?: string;
  awards?: MediaAwardInfo;
  trailerYoutubeKey?: string | null;
  adult?: boolean;
  certification?: string;
  palette?: {
    from: string;
    to: string;
    accent: string;
  };
}

export type NavSection = 'home' | 'trending' | 'movie' | 'tv' | 'watchlist';

export type StreamingPlatformSlug =
  | 'netflix'
  | 'hulu'
  | 'prime'
  | 'appletv'
  | 'disney'
  | 'hbomax';

export interface StreamingPlatformConfig {
  slug: StreamingPlatformSlug;
  name: string;
  tagline: string;
  bannerUrl: string;
  officialLogoUrl: string;
  invertLogoOnDark: boolean;
  cardAccentColor: string;
  heroGlowColor: string;
  pageBgColor: string;
  emblemBgColor: string;
  originalsHeading: string;
  highlightsHeading: string;
  exploreHeading: string;
  tmdbWatchProviderId: string;
  tmdbNetworkIds: string;
  watchRegion: 'BR' | 'US';
}

export interface PlatformCatalogResponse {
  platform: StreamingPlatformSlug;
  originals: MediaItem[];
  highlights: MediaItem[];
  explore: MediaItem[];
  source: 'tmdb' | 'curated';
}

export interface CatalogResponse {
  items: MediaItem[];
  page: number;
  totalPages: number;
  source: 'tmdb' | 'curated';
}

export interface SeasonEpisodesResponse {
  seasonNumber: number;
  episodes: EpisodeInfo[];
  source: 'tmdb' | 'curated';
}

export interface ContinueWatchingItem {
  media: MediaItem;
  currentTime: number;
  duration: number;
  season?: number;
  episode?: number;
  episodeName?: string;
  updatedAt: number;
}

export interface StremioCatalogSummary {
  type: string;
  id: string;
  name?: string;
}

export interface StremioAddon {
  id: string;
  name: string;
  version: string;
  description?: string;
  logo?: string | null;
  manifestUrl: string;
  baseUrl: string;
  resources: string[];
  types: string[];
  idPrefixes: string[];
  catalogs: StremioCatalogSummary[];
  enabled: boolean;
  installedAt: number;
}

export type StremioStreamKind = 'direct' | 'torrent' | 'external';

export interface StremioStreamItem {
  uid: string;
  addonId: string;
  addonName: string;
  kind: StremioStreamKind;
  label: string;
  description?: string;
  url?: string;
  externalUrl?: string;
  magnetUrl?: string;
  infoHash?: string;
  fileIdx?: number;
  trackers?: string[];
  filename?: string;
  isHls?: boolean;
}

export interface StremioAddonStreamStatus {
  addonId: string;
  addonName: string;
  status: 'ok' | 'empty' | 'error';
  count: number;
  error?: string;
  rateLimited?: boolean;
}

export interface StremioStreamsResponse {
  streams: StremioStreamItem[];
  statuses: StremioAddonStreamStatus[];
  imdbId?: string;
}

export type PreferredPlayerSource = 'stremio';

export interface AllowedUserRecord {
  emailLower: string;
  displayName?: string;
  role: 'member' | 'admin';
  active: boolean;
  addedByUid: string;
  addedByEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VipUserRecord {
  emailLower: string;
  displayName?: string;
  planLabel?: string;
  active: boolean;
  addedByUid: string;
  addedByEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ProfileDataUsageTier = 'low' | 'medium' | 'high';

export interface UserProfile {
  id: string;
  ownerUid: string;
  name: string;
  avatarId: string;
  avatarUrl?: string | null;
  isKids: boolean;
  isLocked?: boolean;
  pinHash?: string | null;
  displayLanguage?: string;
  subtitleLanguage?: string;
  autoplayNextEpisode?: boolean;
  autoplayPreviews?: boolean;
  autoSkipIntro?: boolean;
  dataUsage?: ProfileDataUsageTier;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MediabunnyInspectionResult {
  formatName: string;
  mimeType: string;
  duration: number | null;
  title?: string;
  video?: {
    codec: string | null;
    width: number;
    height: number;
    fps: number | null;
    canDecode: boolean;
  };
  audio?: {
    codec: string | null;
    channels: number;
    sampleRate: number;
    canDecode: boolean;
  };
}
