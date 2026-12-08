import type {
  MediaType,
  PreferredPlayerSource,
  StremioAddon,
  StremioCatalogSummary,
  StremioStreamItem,
} from '../types/media';

export const STREMIO_ADDONS_STORAGE_KEY = 'reflix:stremio-addons:v1';
export const DISMISSED_ADDONS_STORAGE_KEY = 'reflix:dismissed-addons:v1';
export const PREFERRED_SOURCE_STORAGE_KEY = 'reflix:preferred-source:v1';

const LEGACY_OMEGATECH_MOVIEBOX_ADDON_ID = 'app.omegatech.moviebox4k';
const LEGACY_OMEGATECH_YTS_ADDON_ID = 'app.omegatech.yts4k';

export const DEFAULT_FENIXFLIX_MANIFEST_URL =
  'https://fenixflix.fenixhub.online/qualities=4k,1080p,720p,sd%7Caudio=dublado,legendado%7Ccatalogs=populares_movie,populares_series,recentes_movie,sazonal_movie,recentes_series,episodios_novos%7Cfallback=1/manifest.json';

export const DEFAULT_FENIXFLIX_ADDON: StremioAddon = {
  id: 'com.fenixflix',
  name: 'FenixFlix',
  version: '1.3.2',
  description:
    'Addon padrão do REFLIX com filmes, séries e animes em 4K, 1080p, 720p e SD (Dublado e Legendado).',
  logo: 'https://files.catbox.moe/mtoh35.png',
  manifestUrl: DEFAULT_FENIXFLIX_MANIFEST_URL,
  baseUrl: getAddonBaseUrl(DEFAULT_FENIXFLIX_MANIFEST_URL),
  resources: ['stream', 'catalog', 'meta'],
  types: ['movie', 'series', 'anime'],
  idPrefixes: [
    'tt',
    'tmdb',
    'dramabox',
    'kitsu',
    'mal',
    'anilist',
    'anidb',
    'zeusanime2',
    'zeusanimev2',
    'zeusanime',
  ],
  catalogs: [
    { type: 'movie', id: 'populares_movie', name: 'Populares' },
    { type: 'series', id: 'populares_series', name: 'Populares' },
    { type: 'movie', id: 'recentes_movie', name: 'Recentes' },
    { type: 'movie', id: 'sazonal_movie', name: 'Lançamentos do Ano' },
    { type: 'series', id: 'recentes_series', name: 'Recentes' },
    { type: 'series', id: 'episodios_novos', name: 'Episódios Novos' },
  ],
  enabled: true,
  installedAt: 0,
};

export function loadDismissedAddonIds(): Set<string> {
  if (typeof localStorage === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(DISMISSED_ADDONS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((id): id is string => typeof id === 'string'));
  } catch {
    return new Set();
  }
}

export function markDefaultAddonDismissed(addonId: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const next = loadDismissedAddonIds();
    next.add(addonId);
    localStorage.setItem(DISMISSED_ADDONS_STORAGE_KEY, JSON.stringify(Array.from(next)));
  } catch {
    // Ignore storage errors
  }
}

export function clearDefaultAddonDismissed(addonId: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const next = loadDismissedAddonIds();
    if (!next.delete(addonId)) return;
    localStorage.setItem(DISMISSED_ADDONS_STORAGE_KEY, JSON.stringify(Array.from(next)));
  } catch {
    // Ignore storage errors
  }
}

export function isLegacyOmegatechAddon(item: {
  id?: string;
  baseUrl?: string;
  manifestUrl?: string;
}): boolean {
  const id = String(item.id || '').trim();
  const baseUrl = String(item.baseUrl || '');
  const manifestUrl = String(item.manifestUrl || '');
  return (
    id === LEGACY_OMEGATECH_MOVIEBOX_ADDON_ID ||
    id === LEGACY_OMEGATECH_YTS_ADDON_ID ||
    /omegatech\.app/i.test(baseUrl) ||
    /omegatech\.app/i.test(manifestUrl)
  );
}

export function ensureDefaultMemberAddons(
  addons: readonly StremioAddon[]
): StremioAddon[] {
  const valid = addons.filter(
    (item): item is StremioAddon =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof item.id === 'string' &&
      typeof item.baseUrl === 'string' &&
      !isLegacyOmegatechAddon(item)
  );

  const next = [...valid];

  // Ensure FenixFlix is installed first (preserving user toggle while healing corrupted prefixes/resources/urls)
  const fenixIndex = next.findIndex(
    (item) =>
      item.id === DEFAULT_FENIXFLIX_ADDON.id ||
      item.manifestUrl === DEFAULT_FENIXFLIX_MANIFEST_URL ||
      /fenixflix\.fenixhub\.online/i.test(item.baseUrl)
  );

  if (fenixIndex === -1) {
    next.unshift({
      ...DEFAULT_FENIXFLIX_ADDON,
      installedAt: Date.now(),
    });
  } else {
    const existing = next[fenixIndex];
    const safeBaseUrl = sanitizeHttpUrl(existing.baseUrl)
      ? existing.baseUrl.replace(/\/+$/, '')
      : DEFAULT_FENIXFLIX_ADDON.baseUrl;
    const safeManifestUrl = sanitizeHttpUrl(existing.manifestUrl)
      ? existing.manifestUrl
      : DEFAULT_FENIXFLIX_ADDON.manifestUrl;
    const mergedPrefixes = Array.from(
      new Set([
        'tt',
        'tmdb',
        ...(Array.isArray(existing.idPrefixes) ? existing.idPrefixes : []),
        ...DEFAULT_FENIXFLIX_ADDON.idPrefixes,
      ])
    );
    const mergedResources = Array.from(
      new Set([
        'stream',
        ...(Array.isArray(existing.resources) ? existing.resources : []),
      ])
    );
    next[fenixIndex] = {
      ...DEFAULT_FENIXFLIX_ADDON,
      ...existing,
      id: DEFAULT_FENIXFLIX_ADDON.id,
      manifestUrl: safeManifestUrl,
      baseUrl: safeBaseUrl,
      logo: existing.logo ?? DEFAULT_FENIXFLIX_ADDON.logo,
      idPrefixes: mergedPrefixes,
      resources: mergedResources,
      enabled: typeof existing.enabled === 'boolean' ? existing.enabled : true,
    };
  }

  return next;
}

const BLOCKED_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /^\[::1\]$/,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /\.local$/i,
  /\.internal$/i,
  /\.localhost$/i,
];

export function isBlockedHostname(hostname: string): boolean {
  const clean = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!clean) return true;
  return BLOCKED_HOST_PATTERNS.some((pattern) => pattern.test(clean));
}

export function sanitizeHttpUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return undefined;
    }
    if (parsed.username || parsed.password) {
      return undefined;
    }
    if (isBlockedHostname(parsed.hostname)) {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function isValidInfoHash(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  return /^[a-fA-F0-9]{40}$|^[a-zA-Z2-7]{32}$/.test(trimmed);
}

export function sanitizeTrackerUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  let cleaned = raw.trim();
  if (!cleaned) return undefined;
  if (cleaned.startsWith('tracker:')) {
    cleaned = cleaned.slice('tracker:'.length).trim();
  }
  try {
    const parsed = new URL(cleaned);
    if (
      parsed.protocol !== 'udp:' &&
      parsed.protocol !== 'http:' &&
      parsed.protocol !== 'https:' &&
      parsed.protocol !== 'wss:'
    ) {
      return undefined;
    }
    if (parsed.username || parsed.password) {
      return undefined;
    }
    if (isBlockedHostname(parsed.hostname)) {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function sanitizeTorrentFilename(raw: unknown, fallback = 'video.mp4'): string {
  if (typeof raw !== 'string') return fallback;
  const base = raw.split(/[/\\]/).pop()?.trim() ?? '';
  const cleaned = base.replace(/[^a-zA-Z0-9._\-() ]+/g, '_').slice(0, 140).trim();
  if (!cleaned) return fallback;
  return /\.[a-z0-9]{2,5}$/i.test(cleaned) ? cleaned : `${cleaned}.mp4`;
}

export function normalizeStremioManifestUrl(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Informe a URL do manifest.json do addon Stremio.');
  }

  let withScheme = trimmed;
  if (withScheme.startsWith('stremio://')) {
    withScheme = `https://${withScheme.slice('stremio://'.length)}`;
  } else if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(withScheme)) {
    if (withScheme.includes('.')) {
      withScheme = `https://${withScheme}`;
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error('URL do addon inválida.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Use apenas URLs http://, https:// ou stremio://.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('URLs com credenciais embutidas não são permitidas.');
  }

  if (isBlockedHostname(parsed.hostname)) {
    throw new Error('Endereços locais ou privados não são permitidos.');
  }

  if (!parsed.pathname.endsWith('.json')) {
    let basePath = parsed.pathname.replace(/\/+$/, '');
    if (basePath === '/configure' || basePath.endsWith('/configure')) {
      basePath = basePath.slice(0, -'/configure'.length);
    }
    parsed.pathname = `${basePath}/manifest.json`;
  }

  return parsed.toString();
}

export function getAddonBaseUrl(manifestUrl: string): string {
  const parsed = new URL(manifestUrl);
  parsed.search = '';
  parsed.hash = '';
  if (parsed.pathname.endsWith('/manifest.json')) {
    parsed.pathname = parsed.pathname.slice(0, -'/manifest.json'.length) || '/';
  } else {
    parsed.pathname = parsed.pathname.replace(/\/[^/]*\.json$/, '') || '/';
  }
  return parsed.toString().replace(/\/+$/, '');
}

export function parseStremioManifest(
  raw: unknown,
  manifestUrl: string,
  now = Date.now()
): StremioAddon {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Manifesto Stremio inválido.');
  }
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id.trim() : '';
  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  const version = typeof obj.version === 'string' ? obj.version.trim() : '1.0.0';

  if (!id || !name) {
    throw new Error('Manifesto inválido: campos "id" e "name" são obrigatórios.');
  }

  const resourcesRaw = Array.isArray(obj.resources) ? obj.resources : [];
  const resources: string[] = [];
  const resourcePrefixes: string[] = [];

  for (const entry of resourcesRaw) {
    if (typeof entry === 'string') {
      resources.push(entry);
    } else if (entry && typeof entry === 'object') {
      const rObj = entry as Record<string, unknown>;
      if (typeof rObj.name === 'string') {
        resources.push(rObj.name);
        if (rObj.name === 'stream' && Array.isArray(rObj.idPrefixes)) {
          for (const p of rObj.idPrefixes) {
            if (typeof p === 'string' && p.trim()) resourcePrefixes.push(p.trim());
          }
        }
      }
    }
  }

  const types = Array.isArray(obj.types)
    ? obj.types.filter((t): t is string => typeof t === 'string')
    : [];

  const manifestPrefixes = Array.isArray(obj.idPrefixes)
    ? obj.idPrefixes.filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
    : [];

  const idPrefixes = Array.from(
    new Set(
      resourcePrefixes.length > 0
        ? resourcePrefixes
        : manifestPrefixes.length > 0
          ? manifestPrefixes
          : ['tt']
    )
  );

  const catalogsRaw = Array.isArray(obj.catalogs) ? obj.catalogs : [];
  const catalogs: StremioCatalogSummary[] = catalogsRaw
    .filter((c): c is Record<string, unknown> => Boolean(c) && typeof c === 'object')
    .map((c) => ({
      type: typeof c.type === 'string' ? c.type : 'movie',
      id: typeof c.id === 'string' ? c.id : 'top',
      name: typeof c.name === 'string' ? c.name : undefined,
    }));

  const normalizedManifestUrl = normalizeStremioManifestUrl(manifestUrl);

  return {
    id,
    name,
    version,
    description:
      typeof obj.description === 'string' ? obj.description.trim() : undefined,
    logo: sanitizeHttpUrl(obj.logo) ?? null,
    manifestUrl: normalizedManifestUrl,
    baseUrl: getAddonBaseUrl(normalizedManifestUrl),
    resources: Array.from(new Set(resources)),
    types,
    idPrefixes,
    catalogs,
    enabled: true,
    installedAt: now,
  };
}

export function buildStremioVideoIds(params: {
  mediaType: MediaType;
  tmdbId: number;
  imdbId?: string;
  season?: number;
  episode?: number;
  idPrefixes?: string[];
}): string[] {
  const { mediaType, tmdbId, imdbId, season = 1, episode = 1, idPrefixes = ['tt'] } = params;
  const suffix = mediaType === 'tv' ? `:${Math.max(1, season)}:${Math.max(1, episode)}` : '';
  const candidates: string[] = [];

  const wantsImdb =
    idPrefixes.length === 0 || idPrefixes.some((p) => p === 'tt' || p.startsWith('tt'));
  const wantsTmdb = idPrefixes.some((p) => p === 'tmdb' || p === 'tmdb:');

  if (wantsImdb && imdbId && /^tt\d+$/i.test(imdbId.trim())) {
    candidates.push(`${imdbId.trim()}${suffix}`);
  }
  if (wantsTmdb && Number.isInteger(tmdbId) && tmdbId > 0) {
    candidates.push(`tmdb:${tmdbId}${suffix}`);
  }

  return Array.from(new Set(candidates));
}

export function hashStreamIdentity(value: string): string {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function normalizeCinemetaComparableTitle(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function pickBestCinemetaMatch(
  metas: readonly {
    id?: string;
    imdb_id?: string;
    name?: string;
    year?: string | number;
    releaseInfo?: string;
  }[],
  options: {
    title?: string;
    originalTitle?: string;
    releaseYear?: string;
  }
): string | undefined {
  const targetTitles = [options.originalTitle, options.title]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map(normalizeCinemetaComparableTitle)
    .filter(Boolean);

  const targetYear =
    typeof options.releaseYear === 'string' && /^\d{4}/.test(options.releaseYear.trim())
      ? options.releaseYear.trim().slice(0, 4)
      : '';

  let bestId: string | undefined;
  let bestScore = -Infinity;

  metas.forEach((meta, idx) => {
    const candidateId = String(meta?.imdb_id || meta?.id || '').trim();
    if (!/^tt\d+$/i.test(candidateId)) return;

    let score = -idx * 2;
    const candidateName = normalizeCinemetaComparableTitle(meta?.name || '');

    if (candidateName && targetTitles.length > 0) {
      let matchedTitleScore = 0;
      for (const target of targetTitles) {
        if (candidateName === target) {
          matchedTitleScore = Math.max(matchedTitleScore, 120);
        } else if (
          candidateName.startsWith(`${target} `) ||
          candidateName.endsWith(` ${target}`)
        ) {
          matchedTitleScore = Math.max(matchedTitleScore, 55);
        } else if (candidateName.includes(target)) {
          matchedTitleScore = Math.max(matchedTitleScore, 30);
        }
      }
      score += matchedTitleScore > 0 ? matchedTitleScore : -25;
    }

    const rawYear = String(meta?.year ?? meta?.releaseInfo ?? '').trim();
    const yearMatch = rawYear.match(/\d{4}/)?.[0] ?? '';
    if (targetYear && yearMatch) {
      if (yearMatch === targetYear) {
        score += 45;
      } else {
        const diff = Math.abs(Number(yearMatch) - Number(targetYear));
        score -= Math.min(80, diff * 12);
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestId = candidateId;
    }
  });

  return bestId;
}

export function parseSeasonEpisodeTag(
  textOrUrl: string
): { season: number; episode: number } | null {
  if (!textOrUrl) return null;
  let decoded = textOrUrl;
  try {
    decoded = decodeURIComponent(textOrUrl);
  } catch {
    // Keep original text if URL decoding fails
  }

  const sxe = decoded.match(/(?:^|[^a-z0-9])s(\d{1,2})\s*[-_.]?\s*e(\d{1,3})(?:$|[^a-z0-9])/i);
  if (sxe) {
    const s = Number(sxe[1]);
    const e = Number(sxe[2]);
    if (Number.isInteger(s) && Number.isInteger(e) && s > 0 && e > 0) {
      return { season: s, episode: e };
    }
  }

  const slashPath = decoded.match(/\/s(\d{1,2})\/(?:e|ep)?(\d{1,3})(?:\.[a-z0-9]+|$|\/)/i);
  if (slashPath) {
    const s = Number(slashPath[1]);
    const e = Number(slashPath[2]);
    if (Number.isInteger(s) && Number.isInteger(e) && s > 0 && e > 0) {
      return { season: s, episode: e };
    }
  }

  const cross = decoded.match(/(?:^|[^a-z0-9])(\d{1,2})x(\d{1,3})(?:$|[^a-z0-9])/i);
  if (cross) {
    const s = Number(cross[1]);
    const e = Number(cross[2]);
    if (Number.isInteger(s) && Number.isInteger(e) && s > 0 && e > 0) {
      return { season: s, episode: e };
    }
  }

  return null;
}

const STREAM_STOPWORDS = new Set([
  'the',
  'a',
  'an',
  'o',
  'as',
  'os',
  'de',
  'do',
  'da',
  'dos',
  'das',
  'e',
  'and',
  'of',
  'in',
  'la',
  'el',
]);

function extractSignificantTitleTokens(value?: string): string[] {
  if (!value) return [];
  return normalizeCinemetaComparableTitle(value)
    .split(' ')
    .filter((token) => token.length >= 4 && !STREAM_STOPWORDS.has(token));
}

const RATE_LIMIT_NOTICE_STREAM_PATTERN =
  /\b(?:muitas\s+requisi[cç][oõ]es|remover\s+o\s+bloqueio|entrar\s+com\s+o\s+discord|clique\s+aqui\s+para\s+abrir\s+o\s+site)\b/i;

const UNAVAILABLE_NOTICE_STREAM_PATTERN =
  /\b(?:addon\s+(?:nao|não)\s+(?:esta|está)\s+dispon[ií]vel|addon\s+indispon[ií]vel|indispon[ií]vel\s+no\s+momento|em\s+manuten[cç][aã]o|conteudo\s+indispon[ií]vel|conte[uú]do\s+indispon[ií]vel|muitas\s+requisi[cç][oõ]es|remover\s+o\s+bloqueio)\b/i;

export function isRateLimitNoticeStream(
  stream: Pick<StremioStreamItem, 'label' | 'description' | 'filename'>
): boolean {
  const combined = `${stream.label || ''} ${stream.description || ''} ${stream.filename || ''}`;
  return RATE_LIMIT_NOTICE_STREAM_PATTERN.test(combined);
}

export function isPlaceholderAddonNoticeStream(
  stream: Pick<StremioStreamItem, 'label' | 'description' | 'filename'>
): boolean {
  const combined = `${stream.label || ''} ${stream.description || ''} ${stream.filename || ''}`;
  return UNAVAILABLE_NOTICE_STREAM_PATTERN.test(combined);
}

export function filterPlaceholderNoticeStreams(
  streams: readonly StremioStreamItem[]
): StremioStreamItem[] {
  return streams.filter((stream) => !isPlaceholderAddonNoticeStream(stream));
}

export function rankAndFilterStreams(
  streams: readonly StremioStreamItem[],
  context: {
    mediaType: MediaType;
    title?: string;
    originalTitle?: string;
    releaseYear?: string;
    season?: number;
    episode?: number;
    expectedRuntimeMinutes?: number | null;
    resolvedUrlsByUid?: Readonly<Record<string, string>>;
    probedDurationSecByUid?: Readonly<Record<string, number>>;
  }
): StremioStreamItem[] {
  const {
    mediaType,
    title,
    originalTitle,
    season = 1,
    episode = 1,
    expectedRuntimeMinutes,
    resolvedUrlsByUid = {},
    probedDurationSecByUid = {},
  } = context;

  const cleanStreams = filterPlaceholderNoticeStreams(streams);

  const expectedTokens = Array.from(
    new Set([
      ...extractSignificantTitleTokens(title),
      ...extractSignificantTitleTokens(originalTitle),
    ])
  );
  const expectedRuntimeSec =
    typeof expectedRuntimeMinutes === 'number' &&
    Number.isFinite(expectedRuntimeMinutes) &&
    expectedRuntimeMinutes >= 15
      ? expectedRuntimeMinutes * 60
      : null;

  const scored = cleanStreams.map((stream, originalIndex) => {
    const resolvedUrl = resolvedUrlsByUid[stream.uid] || stream.url || '';
    const inspectText = [
      resolvedUrl,
      stream.filename || '',
      stream.label || '',
      stream.description || '',
    ]
      .filter(Boolean)
      .join(' ');
    const lowerAll = inspectText.toLowerCase();
    const lowerUrl = resolvedUrl.toLowerCase();

    let score = 0;

    if (stream.kind === 'direct') score += 20;
    else if (stream.kind === 'torrent') score += 5;

    // Provider precision heuristics based on observed FenixFlix upstream mirrors
    if (/cdn\.jucabala\.lat|trendtopbr\.org|farah|hypex|crown|zeus/i.test(inspectText)) {
      score += 32;
    }
    if (/hollymovies|embedplayer2\.xyz/i.test(inspectText)) {
      score += 18;
    }
    if (/vellocecdn\.click|\bblack\b/i.test(inspectText)) {
      score -= 48;
    }

    if (mediaType === 'tv') {
      if (/\/(?:movie|movies|filme|filmes)\//i.test(lowerUrl)) {
        score -= 90;
      }
      if (/\/(?:series|tv|episod)/i.test(lowerUrl)) {
        score += 12;
      }
      const parsedEp = parseSeasonEpisodeTag(
        `${resolvedUrl} ${stream.filename || ''} ${stream.description || ''}`
      );
      if (parsedEp) {
        if (parsedEp.season === season && parsedEp.episode === episode) {
          score += 65;
        } else {
          score -= 240;
        }
      }
    } else {
      if (/\/(?:series|temporada)\//i.test(lowerUrl)) {
        score -= 80;
      }
      const parsedEp = parseSeasonEpisodeTag(`${resolvedUrl} ${stream.filename || ''}`);
      if (parsedEp) {
        score -= 80;
      }
    }

    // Check title slug presence in resolved file path / filename (without penalizing opaque IDs)
    const normalizedPathText = normalizeCinemetaComparableTitle(
      `${resolvedUrl} ${stream.filename || ''}`
    );
    if (expectedTokens.length > 0 && normalizedPathText) {
      const matchedCount = expectedTokens.filter((tok) =>
        normalizedPathText.includes(tok)
      ).length;
      if (matchedCount > 0) {
        score += Math.min(36, matchedCount * 18);
      }
      if (
        normalizedPathText.includes('diaries') &&
        !expectedTokens.includes('diaries')
      ) {
        score -= 120;
      }
    }

    // Runtime verification against TMDB episode/movie runtime when duration was probed
    const probedSec = probedDurationSecByUid[stream.uid];
    if (expectedRuntimeSec && typeof probedSec === 'number' && probedSec > 60) {
      const diffRatio = Math.abs(probedSec - expectedRuntimeSec) / expectedRuntimeSec;
      if (diffRatio <= 0.14) {
        score += 45;
      } else if (diffRatio >= 0.22) {
        score -= 125;
      }
    }

    // Prefer crisp 4K / HD streams cleanly when accuracy scores tie
    if (/\b4k\b|\b2160p\b/i.test(lowerAll)) score += 14;
    else if (/\b1080p\b|\bfhd\b/i.test(lowerAll)) score += 6;
    else if (/\b720p\b|\bhd\b/i.test(lowerAll)) score += 3;

    const dedupeKey =
      stream.kind === 'direct'
        ? `direct:${resolvedUrl || stream.url || stream.uid}`
        : stream.kind === 'torrent'
          ? `torrent:${stream.infoHash}:${stream.fileIdx ?? ''}`
          : `ext:${stream.externalUrl || stream.uid}`;

    return { stream, score, originalIndex, dedupeKey };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.originalIndex - b.originalIndex;
  });

  const seenKeys = new Set<string>();
  const deduped: StremioStreamItem[] = [];
  for (const entry of scored) {
    if (seenKeys.has(entry.dedupeKey)) continue;
    seenKeys.add(entry.dedupeKey);
    deduped.push(entry.stream);
  }
  return deduped;
}

export function normalizeStremioStream(
  raw: unknown,
  addon: { id: string; name: string },
  index: number
): StremioStreamItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const directUrl = sanitizeHttpUrl(obj.url);
  const externalUrl = sanitizeHttpUrl(obj.externalUrl);
  const rawHash = typeof obj.infoHash === 'string' ? obj.infoHash.trim() : '';
  const cleanHash = isValidInfoHash(rawHash) ? rawHash.toLowerCase() : undefined;

  const fileIdx =
    typeof obj.fileIdx === 'number' &&
    Number.isInteger(obj.fileIdx) &&
    obj.fileIdx >= 0 &&
    obj.fileIdx <= 10_000
      ? obj.fileIdx
      : undefined;

  const trackers = Array.isArray(obj.sources)
    ? Array.from(
        new Set(
          obj.sources
            .map((entry) => sanitizeTrackerUrl(entry))
            .filter((t): t is string => Boolean(t))
        )
      ).slice(0, 20)
    : undefined;

  const behaviorHints =
    obj.behaviorHints && typeof obj.behaviorHints === 'object'
      ? (obj.behaviorHints as Record<string, unknown>)
      : null;

  const filename =
    behaviorHints && typeof behaviorHints.filename === 'string'
      ? behaviorHints.filename.trim() || undefined
      : undefined;

  const rawName = typeof obj.name === 'string' ? obj.name.trim() : '';
  const rawTitle =
    typeof obj.title === 'string'
      ? obj.title.trim()
      : typeof obj.description === 'string'
        ? obj.description.trim()
        : '';

  const label = rawName
    ? rawName.replace(/\s+/g, ' ').trim()
    : rawTitle.split('\n')[0] || addon.name;
  const description =
    rawTitle && rawTitle !== label
      ? rawTitle
      : filename;

  if (directUrl) {
    return {
      uid: `${addon.id}-direct-${index}-${hashStreamIdentity(directUrl)}`,
      addonId: addon.id,
      addonName: addon.name,
      kind: 'direct',
      label,
      description,
      url: directUrl,
      filename,
      isHls: /\.m3u8(\?|$)/i.test(directUrl),
    };
  }

  if (cleanHash) {
    const trackerParams = (trackers ?? [])
      .map((tr) => `&tr=${encodeURIComponent(tr)}`)
      .join('');
    const magnetUrl = `magnet:?xt=urn:btih:${cleanHash}&dn=${encodeURIComponent(
      filename || label
    )}${trackerParams}`;
    return {
      uid: `${addon.id}-torrent-${index}-${hashStreamIdentity(`${cleanHash}:${fileIdx ?? ''}`)}`,
      addonId: addon.id,
      addonName: addon.name,
      kind: 'torrent',
      label,
      description,
      infoHash: cleanHash,
      fileIdx,
      trackers: trackers && trackers.length > 0 ? trackers : undefined,
      filename,
      magnetUrl,
    };
  }

  if (externalUrl) {
    return {
      uid: `${addon.id}-ext-${index}-${hashStreamIdentity(externalUrl)}`,
      addonId: addon.id,
      addonName: addon.name,
      kind: 'external',
      label,
      description,
      externalUrl,
    };
  }

  return null;
}

export function buildTorrentPlaybackUrl(stream: {
  infoHash?: string;
  fileIdx?: number;
  trackers?: string[];
  filename?: string;
}): string | undefined {
  if (!isValidInfoHash(stream.infoHash)) return undefined;
  const hash = stream.infoHash.trim().toLowerCase();
  const safeName = sanitizeTorrentFilename(stream.filename, 'stream.mp4');
  const params = new URLSearchParams();
  if (
    typeof stream.fileIdx === 'number' &&
    Number.isInteger(stream.fileIdx) &&
    stream.fileIdx >= 0
  ) {
    params.set('fileIdx', String(stream.fileIdx));
  }
  if (Array.isArray(stream.trackers)) {
    for (const tr of stream.trackers.slice(0, 12)) {
      const cleanTr = sanitizeTrackerUrl(tr);
      if (cleanTr) {
        params.append('tr', cleanTr);
      }
    }
  }
  const query = params.toString();
  return `/api/stremio/torrent-stream/${encodeURIComponent(hash)}/${encodeURIComponent(
    safeName
  )}${query ? `?${query}` : ''}`;
}

export function getPlayableStreamUrl(
  stream: StremioStreamItem | null | undefined
): string | undefined {
  if (!stream) return undefined;
  if (stream.kind === 'direct' && stream.url) return stream.url;
  if (stream.kind === 'torrent') return buildTorrentPlaybackUrl(stream);
  return undefined;
}

export function pickPreferredPlayableStream(
  streams: StremioStreamItem[],
  options: { includeTorrents?: boolean } = {}
): StremioStreamItem | null {
  const direct = streams.find((s) => s.kind === 'direct' && Boolean(s.url));
  if (direct) return direct;
  if (!options.includeTorrents) return null;

  return (
    streams.find(
      (s) => s.kind === 'torrent' && Boolean(buildTorrentPlaybackUrl(s))
    ) ?? null
  );
}

export function loadInstalledAddons(): StremioAddon[] {
  try {
    const raw = localStorage.getItem(STREMIO_ADDONS_STORAGE_KEY);
    if (!raw) return ensureDefaultMemberAddons([]);
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return ensureDefaultMemberAddons([]);
    return ensureDefaultMemberAddons(parsed as StremioAddon[]);
  } catch {
    return ensureDefaultMemberAddons([]);
  }
}

export function saveInstalledAddons(addons: StremioAddon[]): void {
  try {
    localStorage.setItem(
      STREMIO_ADDONS_STORAGE_KEY,
      JSON.stringify(ensureDefaultMemberAddons(addons))
    );
  } catch {
    // Ignore quota/storage errors
  }
}

export function loadPreferredSource(): PreferredPlayerSource {
  return 'stremio';
}

export function savePreferredSource(_source: PreferredPlayerSource): void {
  try {
    localStorage.setItem(PREFERRED_SOURCE_STORAGE_KEY, 'stremio');
  } catch {
    // Ignore storage errors
  }
}
