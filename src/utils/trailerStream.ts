import { normalizeText } from './media';
import type { MediaType } from '../types/media';

export interface AcstaAutocompleteItem {
  entity_type?: string;
  entity_id?: string | number;
  label?: string;
  original_label?: string;
  text_search_data?: string[];
  year?: number | string;
}

export interface AcstaVideoEntry {
  id?: number;
  title?: string;
  file_type?: string;
  mediaUrl?: string;
  added_at?: { date?: string };
}

export interface DirectTrailerStream {
  streamUrl: string;
  streamType: 'mp4' | 'hls';
  qualityLabel: string;
  source: 'apple' | 'adorocinema' | 'allocine';
  matchedTitle?: string;
}

/**
 * Decodes Webedia obfuscated `AC...` base64 links embedded in `data-model` payloads
 * (inserts `ACr` tokens into standard base64).
 */
export function decodeAcObfuscatedUrl(encoded?: string | null): string | null {
  if (!encoded || typeof encoded !== 'string') return null;
  const trimmed = encoded.trim();
  if (!trimmed.startsWith('AC')) return null;

  const cleaned = trimmed.replace(/ACr/g, '').replace(/^AC/, '');
  try {
    const decoded =
      typeof Buffer !== 'undefined'
        ? Buffer.from(cleaned, 'base64').toString('utf8')
        : atob(cleaned);
    const parsed = new URL(decoded);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Normalizes a title string for fuzzy cross-language title matching.
 */
export function normalizeTitleForMatch(value: string): string {
  return normalizeText(value)
    .replace(/[:\-–—.,!?'"()[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Scores an AdoroCinema/AlloCiné autocomplete candidate against target TMDB metadata.
 */
export function scoreAutocompleteMatch(
  candidate: AcstaAutocompleteItem,
  targets: {
    title?: string;
    originalTitle?: string;
    mediaType: MediaType;
  }
): number {
  const expectedEntity = targets.mediaType === 'tv' ? 'series' : 'movie';
  if (candidate.entity_type && candidate.entity_type !== expectedEntity) {
    return -1;
  }
  if (!candidate.entity_id) return -1;

  const candidateNames = [
    candidate.original_label,
    candidate.label,
    ...(candidate.text_search_data ?? []),
  ]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map(normalizeTitleForMatch);

  const targetNames = [targets.originalTitle, targets.title]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map(normalizeTitleForMatch);

  if (candidateNames.length === 0 || targetNames.length === 0) return 0;

  let best = 0;
  for (const target of targetNames) {
    for (const cand of candidateNames) {
      if (cand === target) {
        best = Math.max(best, 100);
      } else if (cand.startsWith(target) || target.startsWith(cand)) {
        best = Math.max(best, 75);
      } else {
        const targetWords = target.split(' ').filter((w) => w.length > 1);
        const candWords = new Set(cand.split(' ').filter((w) => w.length > 1));
        if (targetWords.length > 0) {
          const hits = targetWords.filter((w) => candWords.has(w)).length;
          const ratio = hits / targetWords.length;
          if (ratio >= 0.75) {
            best = Math.max(best, Math.round(50 * ratio));
          }
        }
      }
    }
  }
  return best;
}

/**
 * Orders trailer entries so official TRAILER entries (and newer ones) are checked first.
 */
export function rankAcstaVideoCandidates(
  videos: AcstaVideoEntry[] | undefined | null
): AcstaVideoEntry[] {
  if (!videos || videos.length === 0) return [];

  const scoreEntry = (v: AcstaVideoEntry): number => {
    let score = 0;
    const ftype = (v.file_type ?? '').toUpperCase();
    const title = normalizeText(v.title ?? '');
    if (ftype === 'TRAILER') score += 100;
    else if (ftype === 'TEASER') score += 70;
    else if (ftype.includes('CLIP') || ftype.includes('EXTRACT')) score += 20;
    else score += 5;

    if (title.includes('trailer oficial') || title.includes('official trailer')) {
      score += 20;
    } else if (title.includes('trailer')) {
      score += 10;
    }
    if (title.includes('dublado')) {
      score -= 4; // Prefer clean original/subtitled theatrical master where equal
    }
    if (title.includes('entrevista') || title.includes('bastidores')) {
      score -= 40;
    }
    return score;
  };

  return [...videos]
    .filter((v) => Boolean(v && v.id))
    .sort((a, b) => scoreEntry(b) - scoreEntry(a));
}

/**
 * Extracts `.mp4` URLs from a trailer HTML page (handling JSON-escaped slashes and HTML entities).
 */
export function extractAcstaMp4Urls(html: string): string[] {
  if (!html) return [];
  const normalized = html
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\\\//g, '/');
  const matches = normalized.match(/https?:\/\/[^"'\s<>\\]+\.mp4(?:\?[^"'\s<>\\]*)?/gi) ?? [];
  return Array.from(new Set(matches));
}

/**
 * Picks the highest-resolution MP4 URL from candidate CDN URLs (`_fhd_` > `_1080_` > `_hd_` > `_h_` > `_m_`).
 */
export function pickHighestQualityMp4Url(
  urls: string[]
): { url: string; qualityLabel: string; rank: number } | null {
  if (!urls || urls.length === 0) return null;

  const scoreUrl = (raw: string): { rank: number; qualityLabel: string } => {
    const lower = raw.toLowerCase();
    if (lower.includes('_fhd_') || lower.includes('_1080') || lower.includes('1080p')) {
      return { rank: 100, qualityLabel: '1080p' };
    }
    if (lower.includes('_hd_') || lower.includes('720p')) {
      return { rank: 80, qualityLabel: '720p HD' };
    }
    if (lower.includes('_h_')) {
      return { rank: 60, qualityLabel: 'HD' };
    }
    if (lower.includes('_m_') || lower.includes('_sd_')) {
      return { rank: 30, qualityLabel: 'SD' };
    }
    if (lower.includes('_l_')) {
      return { rank: 10, qualityLabel: 'LD' };
    }
    return { rank: 40, qualityLabel: 'HD' };
  };

  const valid = urls.filter((u) => {
    try {
      const parsed = new URL(u);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  });

  if (valid.length === 0) return null;

  const ranked = valid
    .map((url) => ({ url, ...scoreUrl(url) }))
    .sort((a, b) => b.rank - a.rank);

  return ranked[0] ?? null;
}

/**
 * Upgrades TMDB backdrop URLs (`w780`, `w1280`) to `original` so hero trailers and posters stay razor sharp.
 */
export function upgradeTmdbBackdropToOriginal(url?: string | null): string | null {
  if (!url) return null;
  if (!url.includes('image.tmdb.org/t/p/')) return url;
  return url.replace(/\/t\/p\/w\d+\//, '/t/p/original/');
}
