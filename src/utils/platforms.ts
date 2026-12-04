import {
  PLATFORM_SEED_CATALOG,
  STREAMING_PLATFORMS,
} from '../data/streamingPlatforms';
import type {
  MediaItem,
  StreamingPlatformConfig,
  StreamingPlatformSlug,
} from '../types/media';

export function getPlatformBySlug(
  slug: string | null | undefined
): StreamingPlatformConfig | null {
  if (!slug) return null;
  const normalized = slug.trim().toLowerCase();
  return (
    STREAMING_PLATFORMS.find((platform) => platform.slug === normalized) ?? null
  );
}

export function isValidPlatformSlug(
  slug: string | null | undefined
): slug is StreamingPlatformSlug {
  return getPlatformBySlug(slug) !== null;
}

export interface EdgeFadeMetrics {
  showLeftFade: boolean;
  showRightFade: boolean;
  progress: number;
}

export function computeEdgeFadeMetrics(
  scrollLeft: number,
  scrollWidth: number,
  clientWidth: number,
  thresholdPx = 8
): EdgeFadeMetrics {
  const maxScroll = Math.max(0, scrollWidth - clientWidth);
  if (maxScroll <= thresholdPx) {
    return {
      showLeftFade: false,
      showRightFade: false,
      progress: 0,
    };
  }
  const clamped = Math.max(0, Math.min(maxScroll, scrollLeft));
  return {
    showLeftFade: clamped > thresholdPx,
    showRightFade: clamped < maxScroll - thresholdPx,
    progress: Number((clamped / maxScroll).toFixed(3)),
  };
}

export function splitSeedIntoPlatformSections(
  slug: StreamingPlatformSlug
): {
  originals: MediaItem[];
  highlights: MediaItem[];
  explore: MediaItem[];
} {
  const seed = PLATFORM_SEED_CATALOG[slug] ?? [];
  const tvItems = seed.filter((item) => item.mediaType === 'tv');
  const movieItems = seed.filter((item) => item.mediaType === 'movie');

  const originals = tvItems.length > 0 ? tvItems : seed.slice(0, 6);
  const highlights =
    movieItems.length > 0
      ? movieItems
      : seed.filter((item) => !originals.includes(item));
  const explore = [...seed];

  return {
    originals,
    highlights,
    explore,
  };
}

export function buildCollageTiles(
  items: MediaItem[],
  targetCount = 12
): MediaItem[] {
  if (items.length === 0 || targetCount <= 0) return [];
  const tiles: MediaItem[] = [];
  for (let i = 0; i < targetCount; i += 1) {
    tiles.push(items[i % items.length]);
  }
  return tiles;
}
