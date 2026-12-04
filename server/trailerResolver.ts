import type { MediaType } from '../src/types/media';
import {
  decodeAcObfuscatedUrl,
  extractAcstaMp4Urls,
  normalizeTitleForMatch,
  pickHighestQualityMp4Url,
  rankAcstaVideoCandidates,
  scoreAutocompleteMatch,
  type AcstaAutocompleteItem,
  type AcstaVideoEntry,
  type DirectTrailerStream,
} from '../src/utils/trailerStream';

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

interface CachedTrailerEntry {
  expiresAt: number;
  stream: DirectTrailerStream | null;
}

const directTrailerCache = new Map<string, CachedTrailerEntry>();
const inflightResolves = new Map<string, Promise<DirectTrailerStream | null>>();

function setTrailerCache(key: string, stream: DirectTrailerStream | null) {
  if (directTrailerCache.size >= 160) {
    const first = directTrailerCache.keys().next().value;
    if (first) directTrailerCache.delete(first);
  }
  directTrailerCache.set(key, {
    expiresAt: Date.now() + (stream ? 30 * 60 * 1000 : 5 * 60 * 1000),
    stream,
  });
}

async function fetchTextSafe(url: string, timeoutMs = 4500): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

async function fetchJsonSafe<T>(url: string, timeoutMs = 4500): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': USER_AGENT,
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function resolveFromWebedia(
  domain: 'www.adorocinema.com' | 'www.allocine.fr',
  source: 'adorocinema' | 'allocine',
  params: { title?: string; originalTitle?: string; mediaType: MediaType }
): Promise<DirectTrailerStream | null> {
  const queries = Array.from(
    new Set(
      [params.originalTitle, params.title]
        .map((q) => (q ?? '').trim())
        .filter((q) => q.length > 0)
    )
  );
  if (queries.length === 0) return null;

  let bestMatch: { item: AcstaAutocompleteItem; score: number } | null = null;

  for (const query of queries) {
    const auto = await fetchJsonSafe<{ results?: AcstaAutocompleteItem[] }>(
      `https://${domain}/_/autocomplete/${encodeURIComponent(query)}`
    );
    const results = auto?.results ?? [];
    for (const candidate of results) {
      const score = scoreAutocompleteMatch(candidate, params);
      if (score >= 45 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { item: candidate, score };
      }
    }
    if (bestMatch && bestMatch.score >= 90) break;
  }

  if (!bestMatch?.item.entity_id) return null;

  const entityId = String(bestMatch.item.entity_id);
  const isSeries = bestMatch.item.entity_type === 'series';

  const pageUrl =
    domain === 'www.adorocinema.com'
      ? isSeries
        ? `https://${domain}/series/serie-${entityId}/`
        : `https://${domain}/filmes/filme-${entityId}/`
      : isSeries
        ? `https://${domain}/series/ficheserie_gen_cserie=${entityId}.html`
        : `https://${domain}/film/fichefilm_gen_cfilm=${entityId}.html`;

  const html = await fetchTextSafe(pageUrl);
  if (!html) return null;

  const modelMatch = html.match(/data-model="([^"]*videos[^"]*)"/);
  if (!modelMatch?.[1]) return null;

  let videos: AcstaVideoEntry[] = [];
  try {
    const decoded = modelMatch[1].replace(/&quot;/g, '"');
    const parsed = JSON.parse(decoded) as { videos?: AcstaVideoEntry[] };
    videos = parsed.videos ?? [];
  } catch {
    return null;
  }

  const candidates = rankAcstaVideoCandidates(videos).slice(0, 3);
  if (candidates.length === 0) return null;

  let bestMp4: { url: string; qualityLabel: string; rank: number } | null = null;

  for (const vid of candidates) {
    if (!vid.id) continue;
    const trailerPageUrl =
      decodeAcObfuscatedUrl(vid.mediaUrl) ||
      (domain === 'www.adorocinema.com'
        ? isSeries
          ? `https://${domain}/series/serie-${entityId}/video-${vid.id}/`
          : `https://${domain}/filmes/filme-${entityId}/trailer-${vid.id}/`
        : `https://${domain}/video/player_gen_cmedia=${vid.id}&${
            isSeries ? 'cserie' : 'cfilm'
          }=${entityId}.html`);

    const trailerHtml = await fetchTextSafe(trailerPageUrl);
    if (!trailerHtml) continue;

    const mp4Urls = extractAcstaMp4Urls(trailerHtml);
    const picked = pickHighestQualityMp4Url(mp4Urls);
    if (picked && (!bestMp4 || picked.rank > bestMp4.rank)) {
      bestMp4 = picked;
      if (bestMp4.rank >= 80) break; // Found >= 720p HD stream
    }
  }

  if (!bestMp4) return null;

  return {
    streamUrl: bestMp4.url,
    streamType: 'mp4',
    qualityLabel: bestMp4.qualityLabel,
    source,
    matchedTitle: bestMatch.item.original_label || bestMatch.item.label,
  };
}

/**
 * Checks Apple TV+ web pages when an exact title match exists (delivers 1080p ~8 Mbps HLS `.m3u8`).
 */
async function resolveFromAppleTv(params: {
  title?: string;
  originalTitle?: string;
  mediaType: MediaType;
}): Promise<DirectTrailerStream | null> {
  const query = (params.originalTitle || params.title || '').trim();
  if (!query) return null;

  const targetNorms = [params.originalTitle, params.title]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map(normalizeTitleForMatch);
  if (targetNorms.length === 0) return null;

  const searchHtml = await fetchTextSafe(
    `https://tv.apple.com/us/search?term=${encodeURIComponent(query)}`,
    3800
  );
  if (!searchHtml) return null;

  const kind = params.mediaType === 'tv' ? 'show' : 'movie';
  const linkRegex = new RegExp(
    `https:\\/\\/tv\\.apple\\.com\\/us\\/${kind}\\/([a-z0-9-]+)\\/umc\\.cmc\\.[a-z0-9]+`,
    'g'
  );

  const matchedLinks: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = linkRegex.exec(searchHtml)) !== null) {
    const fullUrl = match[0];
    const slugNorm = normalizeTitleForMatch(match[1].replace(/-/g, ' '));
    if (targetNorms.some((t) => slugNorm === t || slugNorm.startsWith(t))) {
      if (!matchedLinks.includes(fullUrl)) matchedLinks.push(fullUrl);
    }
  }

  const candidatePageUrl = matchedLinks[0];
  if (!candidatePageUrl) return null;

  const pageHtml = await fetchTextSafe(candidatePageUrl, 3800);
  if (!pageHtml) return null;

  const rawStreams =
    pageHtml.match(/https:\/\/play-edge\.itunes\.apple\.com\/[^"'\s<>\\]+\.m3u8[^"'\s<>\\]*/g) ??
    [];
  const cleanStreams = Array.from(
    new Set(rawStreams.map((u) => u.replace(/&amp;/g, '&')))
  );
  const hlsUrl = cleanStreams[0];
  if (!hlsUrl) return null;

  // Verify master playlist title & presence of high-res video streams (no DRM blocking)
  const manifest = await fetchTextSafe(hlsUrl, 3500);
  if (!manifest || !manifest.includes('#EXT-X-STREAM-INF')) return null;

  const sessionTitleMatch = manifest.match(
    /DATA-ID="com\.apple\.hls\.title",VALUE="([^"]+)"/
  );
  if (sessionTitleMatch?.[1]) {
    const manifestTitleNorm = normalizeTitleForMatch(sessionTitleMatch[1]);
    const exactMatch = targetNorms.some(
      (t) => manifestTitleNorm === t || manifestTitleNorm.includes(t)
    );
    if (!exactMatch) return null;
  }

  const is1080 = manifest.includes('RESOLUTION=19') || manifest.includes('aec=UHD');
  return {
    streamUrl: hlsUrl,
    streamType: 'hls',
    qualityLabel: is1080 ? '1080p HD' : '720p HD',
    source: 'apple',
    matchedTitle: sessionTitleMatch?.[1] || query,
  };
}

export async function resolveDirectHdTrailer(params: {
  mediaType: MediaType;
  id: number;
  title?: string;
  originalTitle?: string;
  lang?: string;
}): Promise<DirectTrailerStream | null> {
  const cacheKey = `${params.mediaType}:${params.id}:${params.lang || 'pt-BR'}`;
  const cached = directTrailerCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.stream;
  }

  const inflight = inflightResolves.get(cacheKey);
  if (inflight) return inflight;

  const task = (async (): Promise<DirectTrailerStream | null> => {
    try {
      // Query Apple TV (1080p HLS for exact matches) & AdoroCinema (720p HD MP4) concurrently
      const [appleResult, adoroResult] = await Promise.all([
        resolveFromAppleTv(params).catch(() => null),
        resolveFromWebedia('www.adorocinema.com', 'adorocinema', params).catch(() => null),
      ]);

      // Prefer 1080p Apple TV HLS when matched cleanly
      if (appleResult) {
        setTrailerCache(cacheKey, appleResult);
        return appleResult;
      }

      // If AdoroCinema already gave >= 720p HD MP4, use it right away
      if (adoroResult && adoroResult.qualityLabel !== 'SD') {
        setTrailerCache(cacheKey, adoroResult);
        return adoroResult;
      }

      // Otherwise try AlloCiné which often carries HD `_hd_013.mp4` for international & upcoming titles
      const allocineResult = await resolveFromWebedia('www.allocine.fr', 'allocine', params).catch(
        () => null
      );

      const finalResult =
        (allocineResult && allocineResult.qualityLabel !== 'SD' ? allocineResult : null) ??
        adoroResult ??
        allocineResult ??
        null;

      setTrailerCache(cacheKey, finalResult);
      return finalResult;
    } finally {
      inflightResolves.delete(cacheKey);
    }
  })();

  inflightResolves.set(cacheKey, task);
  return task;
}
