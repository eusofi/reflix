import type { MediaType, StremioAddon, StremioStreamItem } from '../types/media';
import {
  DEFAULT_FENIXFLIX_ADDON,
  filterPlaceholderNoticeStreams,
  getPlayableStreamUrl,
} from './stremio';

const VALID_VIDEO_EXTENSIONS = new Set([
  '.mp4',
  '.m4v',
  '.mkv',
  '.webm',
  '.mov',
  '.avi',
]);

export function isFenixDownloadSource(entry: {
  id?: string;
  addonId?: string;
  addonName?: string;
  name?: string;
  baseUrl?: string;
  manifestUrl?: string;
  label?: string;
}): boolean {
  const id = String(entry.id || entry.addonId || '').trim().toLowerCase();
  const name = String(entry.addonName || entry.name || '').trim().toLowerCase();
  const baseUrl = String(entry.baseUrl || entry.manifestUrl || '').trim().toLowerCase();
  const label = String(entry.label || '').trim().toLowerCase();
  return (
    id === 'com.fenixflix' ||
    /fenixflix\.fenixhub\.online/.test(baseUrl) ||
    /\bfenix(?:flix)?\b/.test(name) ||
    /\bfenix(?:flix)?\b/.test(label)
  );
}

export function pickDownloadSourceAddons(
  installedAddons: readonly StremioAddon[]
): StremioAddon[] {
  const enabledStreamAddons = installedAddons.filter(
    (addon) =>
      Boolean(addon) &&
      addon.enabled &&
      (addon.resources.length === 0 || addon.resources.includes('stream'))
  );
  if (enabledStreamAddons.length > 0) {
    return enabledStreamAddons;
  }
  if (installedAddons.length === 0) {
    return [{ ...DEFAULT_FENIXFLIX_ADDON, enabled: true }];
  }
  return [];
}

export function sanitizeDownloadFilename(raw: string): string {
  const cleaned = (typeof raw === 'string' ? raw : '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\r\n\t\x00-\x1f\x7f]/g, '')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._]+|[._]+$/g, '');

  if (!cleaned) {
    return 'reflix_video.mp4';
  }

  const extMatch = cleaned.match(/(\.[a-zA-Z0-9]{2,5})$/);
  const candidateExt = extMatch ? extMatch[1].toLowerCase() : '';
  const hasValidExt = VALID_VIDEO_EXTENSIONS.has(candidateExt);

  const ext = hasValidExt ? candidateExt : '.mp4';
  const baseRaw = hasValidExt
    ? cleaned.slice(0, cleaned.length - candidateExt.length)
    : cleaned.replace(/\.[a-zA-Z0-9]{2,5}$/, '');
  const base = (baseRaw.replace(/^[._]+|[._]+$/g, '') || 'reflix_video').slice(
    0,
    112
  );

  return `${base}${ext}`;
}

function extractQualityTag(text: string): string | null {
  const match = text.match(/\b(4K|2160p|1080p|720p|480p)\b/i);
  if (!match) return null;
  const upper = match[1].toUpperCase();
  return upper === '4K' ? '4K' : upper.toLowerCase();
}

function inferVideoExtension(
  stream?: Pick<StremioStreamItem, 'filename' | 'url' | 'isHls'> | null
): string {
  if (!stream || stream.isHls) return '.mp4';
  const candidates = [stream.filename, stream.url];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const clean = candidate.split('?')[0].split('#')[0].toLowerCase();
    for (const ext of VALID_VIDEO_EXTENSIONS) {
      if (clean.endsWith(ext)) return ext;
    }
  }
  return '.mp4';
}

export function buildMediaDownloadFilename(params: {
  title: string;
  mediaType: MediaType;
  releaseYear?: string;
  season?: number;
  episode?: number;
  stream?: Pick<StremioStreamItem, 'filename' | 'label' | 'url' | 'isHls'> | null;
}): string {
  const titlePart = (params.title || 'REFLIX').trim();
  const qualityTag = params.stream
    ? extractQualityTag(
        `${params.stream.label || ''} ${params.stream.filename || ''}`
      )
    : null;
  const qualitySuffix = qualityTag ? `_${qualityTag}` : '';
  const ext = inferVideoExtension(params.stream);

  if (params.mediaType === 'tv') {
    const s = Math.max(1, Math.floor(params.season || 1));
    const e = Math.max(1, Math.floor(params.episode || 1));
    const code = `T${String(s).padStart(2, '0')}E${String(e).padStart(2, '0')}`;
    return sanitizeDownloadFilename(`${titlePart}_${code}${qualitySuffix}${ext}`);
  }

  const yearPart =
    typeof params.releaseYear === 'string' && /^\d{4}$/.test(params.releaseYear.trim())
      ? `_${params.releaseYear.trim()}`
      : '';
  return sanitizeDownloadFilename(`${titlePart}${yearPart}${qualitySuffix}${ext}`);
}

export function getDownloadableStreams(
  streams: readonly StremioStreamItem[]
): StremioStreamItem[] {
  const cleanStreams = filterPlaceholderNoticeStreams(streams);
  const downloadable = cleanStreams.filter((stream) => {
    if (!stream || stream.kind === 'external') return false;
    return Boolean(getPlayableStreamUrl(stream));
  });

  return [...downloadable].sort((a, b) => {
    const rank = (item: StremioStreamItem): number => {
      if (item.kind === 'direct' && !item.isHls) return 0;
      if (item.kind === 'direct' && item.isHls) return 1;
      if (item.kind === 'torrent') return 2;
      return 3;
    };
    return rank(a) - rank(b);
  });
}

export function buildServerDownloadUrl(params: {
  streamUrl: string;
  filename: string;
  token: string;
}): string {
  const safeFilename = sanitizeDownloadFilename(params.filename);
  return `/api/stremio/download?token=${encodeURIComponent(
    params.token
  )}&url=${encodeURIComponent(params.streamUrl)}&filename=${encodeURIComponent(
    safeFilename
  )}`;
}
