import type {
  MediaType,
  PreferredPlayerSource,
  StremioAddon,
  StremioCatalogSummary,
  StremioStreamItem,
} from '../types/media';

export const STREMIO_ADDONS_STORAGE_KEY = 'reflix:stremio-addons:v1';
export const PREFERRED_SOURCE_STORAGE_KEY = 'reflix:preferred-source:v1';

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

export function ensureDefaultMemberAddons(
  addons: readonly StremioAddon[]
): StremioAddon[] {
  const valid = addons.filter(
    (item): item is StremioAddon =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof item.id === 'string' &&
      typeof item.baseUrl === 'string'
  );

  const existingIndex = valid.findIndex(
    (item) =>
      item.id === DEFAULT_FENIXFLIX_ADDON.id ||
      item.manifestUrl === DEFAULT_FENIXFLIX_MANIFEST_URL
  );

  if (existingIndex === -1) {
    return [
      {
        ...DEFAULT_FENIXFLIX_ADDON,
        installedAt: Date.now(),
      },
      ...valid,
    ];
  }

  const existing = valid[existingIndex];
  const mergedDefault: StremioAddon = {
    ...DEFAULT_FENIXFLIX_ADDON,
    ...existing,
    logo: existing.logo ?? DEFAULT_FENIXFLIX_ADDON.logo,
    idPrefixes:
      Array.isArray(existing.idPrefixes) && existing.idPrefixes.length > 0
        ? existing.idPrefixes
        : DEFAULT_FENIXFLIX_ADDON.idPrefixes,
    resources:
      Array.isArray(existing.resources) && existing.resources.length > 0
        ? existing.resources
        : DEFAULT_FENIXFLIX_ADDON.resources,
    enabled: typeof existing.enabled === 'boolean' ? existing.enabled : true,
  };

  const next = [...valid];
  next[existingIndex] = mergedDefault;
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
      uid: `${addon.id}-direct-${index}`,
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
      uid: `${addon.id}-torrent-${index}`,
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
      uid: `${addon.id}-ext-${index}`,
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
