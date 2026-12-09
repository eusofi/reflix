import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Pause, Play } from 'lucide-react';
import { motion } from 'motion/react';
import { CURATED_CATALOG } from '../data/catalogSeed';
import { useLanguage } from '../i18n/LanguageContext';
import type {
  MediaItem,
  PlatformCatalogResponse,
  StreamingPlatformConfig,
} from '../types/media';
import { filterKidsSafeItems } from '../utils/kidsFilter';
import {
  PROTECTED_IMAGE_PROPS,
  PROTECTED_MEDIA_STYLE,
  preventImageSaveEvent,
} from '../utils/imageProtection';
import { getMediaKey } from '../utils/media';
import {
  buildCollageTiles,
  splitSeedIntoPlatformSections,
} from '../utils/platforms';
import { EdgeFadeHorizontalRail } from './EdgeFadeHorizontalRail';
import { MediaCard } from './MediaCard';

interface PlatformShowcaseViewProps {
  platform: StreamingPlatformConfig;
  watchlistKeys: Set<string>;
  isKids?: boolean;
  onSelectMedia: (item: MediaItem) => void;
  onToggleWatchlist: (item: MediaItem) => void;
  onBack: () => void;
}

export function PlatformShowcaseView({
  platform,
  watchlistKeys,
  isKids = false,
  onSelectMedia,
  onToggleWatchlist,
  onBack,
}: PlatformShowcaseViewProps) {
  const { language, t } = useLanguage();
  const buildSeedSections = useCallback(() => {
    const seed = splitSeedIntoPlatformSections(platform.slug);
    if (!isKids) return seed;
    const safeOriginals = filterKidsSafeItems(seed.originals);
    const safeHighlights = filterKidsSafeItems(seed.highlights);
    const safeExplore = filterKidsSafeItems(seed.explore);
    const safeFallback = filterKidsSafeItems(CURATED_CATALOG);
    return {
      originals: safeOriginals.length > 0 ? safeOriginals : safeFallback.slice(0, 10),
      highlights: safeHighlights.length > 0 ? safeHighlights : safeFallback.slice(6, 16),
      explore: safeExplore.length > 0 ? safeExplore : safeFallback,
    };
  }, [platform.slug, isKids]);

  const initialSeed = useMemo(() => buildSeedSections(), [buildSeedSections]);

  const [originals, setOriginals] = useState<MediaItem[]>(initialSeed.originals);
  const [highlights, setHighlights] = useState<MediaItem[]>(
    initialSeed.highlights
  );
  const [explore, setExplore] = useState<MediaItem[]>(initialSeed.explore);
  const [loading, setLoading] = useState<boolean>(true);
  const [ambientPaused, setAmbientPaused] = useState<boolean>(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [platform.slug]);

  useEffect(() => {
    const seed = buildSeedSections();
    setOriginals(seed.originals);
    setHighlights(seed.highlights);
    setExplore(seed.explore);
    setLoading(true);

    let active = true;
    fetch(
      `/api/platform/${platform.slug}?lang=${encodeURIComponent(language)}${isKids ? '&kids=1' : ''}`
    )
      .then((res) => (res.ok ? (res.json() as Promise<PlatformCatalogResponse>) : null))
      .then((data) => {
        if (!active || !data) return;
        const filterList = (list?: MediaItem[]) =>
          isKids ? filterKidsSafeItems(list ?? []) : (list ?? []);
        const nextOriginals = filterList(data.originals);
        const nextHighlights = filterList(data.highlights);
        const nextExplore = filterList(data.explore);
        if (nextOriginals.length) setOriginals(nextOriginals);
        if (nextHighlights.length) setHighlights(nextHighlights);
        if (nextExplore.length) setExplore(nextExplore);
      })
      .catch(() => {
        // Keep seed fallback cleanly
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [platform.slug, language, isKids, buildSeedSections]);

  const collageTiles = useMemo(() => {
    const withPosters = [...originals, ...highlights, ...explore].filter((m) =>
      Boolean(m.posterUrl)
    );
    const pool = withPosters.length > 0 ? withPosters : explore;
    return buildCollageTiles(pool, 15);
  }, [originals, highlights, explore]);

  return (
    <section
      aria-label={`Hub exclusivo ${platform.name}`}
      data-testid={`platform-showcase-${platform.slug}`}
      data-platform-bg={platform.pageBgColor}
      className="relative pb-24"
    >
      {/* Full-Bleed Tilted Poster Collage Hero seamlessly bleeding behind the floating header and dissolving into platform.pageBgColor */}
      <div className="relative -mx-3.5 -mt-[90px] overflow-hidden sm:-mx-6 lg:-mx-8">
        <div className="relative min-h-[420px] w-full overflow-hidden sm:min-h-[470px] lg:min-h-[510px]">
          {/* Subtle top platform ambient glow behind collage */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(ellipse 85% 60% at 50% 28%, ${platform.heroGlowColor} 0%, transparent 72%)`,
            }}
          />

          {/* Angled Tilted Poster Mosaic Backdrop */}
          <motion.div
            aria-hidden="true"
            animate={
              ambientPaused
                ? { x: 0, y: 0 }
                : { x: [-12, 12, -12], y: [-4, 4, -4] }
            }
            transition={{
              duration: 22,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className="pointer-events-none absolute -inset-12 -rotate-12 scale-[1.18] select-none opacity-60"
          >
            <div className="grid grid-cols-5 gap-2.5 sm:gap-3.5">
              {collageTiles.map((tile, idx) => (
                <div
                  key={`collage-${platform.slug}-${getMediaKey(tile)}-${idx}`}
                  onContextMenu={preventImageSaveEvent}
                  onDragStart={preventImageSaveEvent}
                  className="aspect-[2/3] select-none overflow-hidden rounded-lg ring-1 ring-white/[0.08]"
                  style={{
                    ...PROTECTED_MEDIA_STYLE,
                    backgroundColor: platform.emblemBgColor,
                  }}
                >
                  {tile.posterUrl ? (
                    <img
                      src={tile.posterUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      {...PROTECTED_IMAGE_PROPS}
                      className="pointer-events-none h-full w-full select-none object-cover object-center"
                    />
                  ) : (
                    <div
                      className="h-full w-full"
                      style={{
                        background: `linear-gradient(135deg, ${platform.emblemBgColor} 0%, ${platform.pageBgColor} 100%)`,
                      }}
                    />
                  )}
                </div>
              ))}
            </div>
          </motion.div>

          {/* Atmospheric vignettes fading 100% seamlessly at top (below header) and bottom into platform.pageBgColor */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: `linear-gradient(to bottom, ${platform.pageBgColor} 0%, ${platform.pageBgColor}d9 14%, ${platform.pageBgColor}66 29%, transparent 45%, transparent 52%, ${platform.pageBgColor}a6 75%, ${platform.pageBgColor} 100%)`,
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: `linear-gradient(to right, ${platform.pageBgColor}e0 0%, transparent 24%, transparent 76%, ${platform.pageBgColor}e0 100%)`,
            }}
          />

          {/* Centered Floating Rounded Emblem Badge */}
          <div className="pointer-events-none absolute left-1/2 top-[43%] z-10 -translate-x-1/2 -translate-y-1/2 sm:top-[46%]">
            <div
              onContextMenu={preventImageSaveEvent}
              onDragStart={preventImageSaveEvent}
              className="flex h-16 w-16 -rotate-6 select-none items-center justify-center overflow-hidden rounded-2xl border border-white/20 backdrop-blur-md sm:h-20 sm:w-20"
              style={{
                ...PROTECTED_MEDIA_STYLE,
                backgroundColor: platform.emblemBgColor,
              }}
            >
              {platform.slug === 'netflix' ? (
                <img
                  src={platform.bannerUrl}
                  alt=""
                  {...PROTECTED_IMAGE_PROPS}
                  className="pointer-events-none h-full w-full scale-150 select-none object-cover object-center"
                />
              ) : (
                <img
                  src={platform.officialLogoUrl}
                  alt=""
                  {...PROTECTED_IMAGE_PROPS}
                  className={`pointer-events-none max-h-[62%] max-w-[78%] select-none object-contain ${
                    platform.invertLogoOnDark ? 'brightness-0 invert' : ''
                  }`}
                />
              )}
            </div>
          </div>

          {/* Bottom Bar: Official SVG Wordmark Bottom-Left + Ambient Toggle Bottom-Right */}
          <div className="relative z-10 mx-auto flex min-h-[420px] max-w-[1440px] items-end justify-between gap-4 px-5 pb-6 pt-52 sm:min-h-[470px] sm:px-8 sm:pb-8 sm:pt-56 lg:min-h-[510px]">
            <div className="min-w-0">
              <h1 className="sr-only">{platform.name}</h1>
              <img
                src={platform.officialLogoUrl}
                alt={`Logo oficial ${platform.name}`}
                {...PROTECTED_IMAGE_PROPS}
                className={`pointer-events-none h-9 w-auto max-w-[200px] select-none object-contain object-left sm:h-12 sm:max-w-[260px] ${
                  platform.invertLogoOnDark ? 'brightness-0 invert' : ''
                }`}
              />
              <p className="mt-2.5 max-w-md text-xs leading-relaxed text-[#d2d6df] sm:text-sm">
                {platform.tagline}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setAmbientPaused((prev) => !prev)}
              aria-pressed={ambientPaused}
              aria-label={
                ambientPaused
                  ? 'Retomar animação do fundo'
                  : 'Pausar animação do fundo'
              }
              className="apple-glass-interactive inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/30 bg-black/45 text-white backdrop-blur-md hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-white"
            >
              {ambientPaused ? (
                <Play className="h-4 w-4 translate-x-[1px] fill-current" aria-hidden="true" />
              ) : (
                <Pause className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Exclusive Rails & Grid */}
      <div className="mt-8 space-y-10">
        {/* Originals Horizontal Rail */}
        <section aria-labelledby="platform-originals-heading" className="space-y-4">
          <h2
            id="platform-originals-heading"
            className="font-display text-[20px] font-bold tracking-tight text-white sm:text-2xl"
          >
            {platform.originalsHeading}
          </h2>

          {loading && originals.every((m) => !m.posterUrl) ? (
            <div className="flex gap-3 overflow-hidden">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="mirror-shimmer aspect-[2/3] w-[170px] shrink-0 rounded-[2px] ring-1 ring-white/[0.08] sm:w-[208px] md:w-[226px] lg:w-[248px]"
                />
              ))}
            </div>
          ) : (
            <EdgeFadeHorizontalRail
              ariaLabel={platform.originalsHeading}
              showNavButtons
              fadeMode="dark"
              trackClassName="gap-3 sm:gap-3.5"
            >
              {originals.map((item) => (
                <div
                  key={`orig-${platform.slug}-${getMediaKey(item)}`}
                  className="w-[170px] shrink-0 snap-start sm:w-[208px] md:w-[226px] lg:w-[248px]"
                >
                  <MediaCard
                    item={item}
                    isSaved={watchlistKeys.has(getMediaKey(item))}
                    onSelect={onSelectMedia}
                    onToggleWatchlist={onToggleWatchlist}
                  />
                </div>
              ))}
            </EdgeFadeHorizontalRail>
          )}
        </section>

        {/* Highlights Horizontal Rail */}
        {highlights.length > 0 && (
          <section aria-labelledby="platform-highlights-heading" className="space-y-4">
            <h2
              id="platform-highlights-heading"
              className="font-display text-[20px] font-bold tracking-tight text-white sm:text-2xl"
            >
              {platform.highlightsHeading}
            </h2>

            <EdgeFadeHorizontalRail
              ariaLabel={platform.highlightsHeading}
              showNavButtons
              fadeMode="dark"
              trackClassName="gap-3 sm:gap-3.5"
            >
              {highlights.map((item) => (
                <div
                  key={`high-${platform.slug}-${getMediaKey(item)}`}
                  className="w-[170px] shrink-0 snap-start sm:w-[208px] md:w-[226px] lg:w-[248px]"
                >
                  <MediaCard
                    item={item}
                    isSaved={watchlistKeys.has(getMediaKey(item))}
                    onSelect={onSelectMedia}
                    onToggleWatchlist={onToggleWatchlist}
                  />
                </div>
              ))}
            </EdgeFadeHorizontalRail>
          </section>
        )}

        {/* Explore Platform Full Poster Grid */}
        {explore.length > 0 && (
          <section aria-labelledby="platform-explore-heading" className="space-y-4">
            <h2
              id="platform-explore-heading"
              className="font-display text-[20px] font-bold tracking-tight text-white sm:text-2xl"
            >
              {platform.exploreHeading}
            </h2>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
              {explore.map((item) => (
                <MediaCard
                  key={`explore-${platform.slug}-${getMediaKey(item)}`}
                  item={item}
                  isSaved={watchlistKeys.has(getMediaKey(item))}
                  onSelect={onSelectMedia}
                  onToggleWatchlist={onToggleWatchlist}
                />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Bottom Floating Centered Liquid Glass Pill Back Button */}
      <button
        type="button"
        onClick={onBack}
        className="apple-glass-interactive fixed bottom-5 left-1/2 z-40 inline-flex h-11 -translate-x-1/2 items-center gap-2 rounded-full border border-white/25 bg-[#121318]/85 px-6 text-sm font-semibold text-white shadow-[0_14px_36px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.22)] backdrop-blur-xl hover:bg-[#191b22]/95 focus-visible:outline-2 focus-visible:outline-white"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>{t.backButton}</span>
      </button>
    </section>
  );
}
