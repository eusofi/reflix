export function isHlsStreamUrl(
  url: string | null | undefined,
  explicitIsHls?: boolean
): boolean {
  if (explicitIsHls) return true;
  if (typeof url !== 'string' || !url.trim()) return false;
  return /\.m3u8(\?|$)/i.test(url) || /[?&]type=m3u8\b/i.test(url);
}

export function isTorrentProxyUrl(url: string | null | undefined): boolean {
  if (typeof url !== 'string') return false;
  return url.startsWith('/api/stremio/torrent-stream/');
}

const MIME_BY_EXTENSION: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mkv': 'video/x-matroska',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.avi': 'video/x-msvideo',
  '.ts': 'video/mp2t',
  '.m3u8': 'application/vnd.apple.mpegurl',
  '.ogg': 'video/ogg',
  '.ogv': 'video/ogg',
};

export function inferMediaMimeType(
  urlOrFilename: string,
  upstreamContentType?: string | null
): string | undefined {
  const cleanCt =
    typeof upstreamContentType === 'string'
      ? upstreamContentType.split(';')[0].trim().toLowerCase()
      : '';
  if (
    cleanCt &&
    cleanCt !== 'application/octet-stream' &&
    cleanCt !== 'binary/octet-stream'
  ) {
    return upstreamContentType || cleanCt;
  }

  const cleanPath = urlOrFilename.split('?')[0].split('#')[0].toLowerCase();
  for (const [ext, mime] of Object.entries(MIME_BY_EXTENSION)) {
    if (cleanPath.endsWith(ext)) {
      return mime;
    }
  }
  return upstreamContentType || undefined;
}

export function isM3u8Response(
  url: string,
  contentType?: string | null
): boolean {
  const lowerCt = (contentType || '').toLowerCase();
  if (
    lowerCt.includes('mpegurl') ||
    lowerCt.includes('application/x-mpegurl') ||
    lowerCt.includes('vnd.apple.mpegurl')
  ) {
    return true;
  }
  return /\.m3u8(\?|$)/i.test(url);
}

/**
 * Rewrites segment URIs and inline URI="..." attributes inside a fetched HLS
 * playlist so relative/non-CORS upstream segments flow cleanly through REFLIX's
 * authenticated stream proxy without failing CORS or mixed-content checks.
 */
export function rewriteM3u8PlaylistUrls(
  playlistContent: string,
  playlistSourceUrl: string,
  makeProxyUrl: (resolvedTargetUrl: string) => string
): string {
  let base: URL;
  try {
    base = new URL(playlistSourceUrl);
  } catch {
    return playlistContent;
  }

  const resolveUri = (rawUri: string): string => {
    const trimmed = rawUri.trim();
    if (!trimmed) return rawUri;
    try {
      const abs = new URL(trimmed, base).toString();
      if (/^https?:\/\//i.test(abs)) {
        return makeProxyUrl(abs);
      }
    } catch {
      // Leave unparseable relative paths unchanged
    }
    return rawUri;
  };

  return playlistContent
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith('#')) {
        return line.replace(/URI="([^"]+)"/g, (_m, uriValue: string) => {
          return `URI="${resolveUri(uriValue)}"`;
        });
      }
      return resolveUri(trimmed);
    })
    .join('\n');
}

export function resolveSoloStremioPlaybackUrl(params: {
  streamUrl?: string | null;
  pageProtocol?: string;
  forceProxy?: boolean;
  proxyAuthToken?: string | null;
}): string {
  const cleanUrl =
    typeof params.streamUrl === 'string' ? params.streamUrl.trim() : '';
  if (!cleanUrl) return '';
  if (
    cleanUrl.startsWith('/') ||
    cleanUrl.startsWith('blob:') ||
    cleanUrl.startsWith('data:')
  ) {
    return cleanUrl;
  }

  const isMixedHttpOnHttps =
    params.pageProtocol === 'https:' && /^http:\/\//i.test(cleanUrl);
  const shouldProxy = Boolean(params.forceProxy || isMixedHttpOnHttps);
  if (shouldProxy && params.proxyAuthToken) {
    return `/api/stremio/stream-proxy?token=${encodeURIComponent(
      params.proxyAuthToken
    )}&url=${encodeURIComponent(cleanUrl)}`;
  }

  return cleanUrl;
}
