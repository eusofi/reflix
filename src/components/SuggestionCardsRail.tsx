import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Info, Play } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { MediaItem } from '../types/media';
import {
  PROTECTED_CONTAINER_PROPS,
  PROTECTED_IMAGE_PROPS,
} from '../utils/imageProtection';
import { getMediaKey } from '../utils/media';
import {
  buildTitleLogoCacheKey,
  useResolvedTitleLogos,
} from '../utils/titleLogoCache';
import {
  EdgeFadeHorizontalRail,
  type EdgeFadeHorizontalRailHandle,
} from './EdgeFadeHorizontalRail';
import { CardSnowCap } from './CardSnowCap';
import { ProtectedTitleLogo } from './ProtectedTitleLogo';

interface SuggestionCardsRailProps {
  id: string;
  title: string;
  subtitle?: string | null;
  items: MediaItem[];
  onPlay: (item: MediaItem) => void;
  onMoreInfo: (item: MediaItem) => void;
}

export function SuggestionCardsRail({
  id,
  title,
  subtitle,
  items,
  onPlay,
  onMoreInfo,
}: SuggestionCardsRailProps) {
  const { language, t } = useLanguage();
  const railRef = useRef<EdgeFadeHorizontalRailHandle>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [loadedImages, setLoadedImages] = useState<Record<string, boolean>>({});
  const [failedLogos, setFailedLogos] = useState<Record<string, boolean>>({});
  const resolvedLogos = useResolvedTitleLogos(items, language);

  if (items.length === 0) return null;

  return (
    <section
      aria-labelledby={`suggestion-heading-${id}`}
      data-testid={`suggestion-rail-${id}`}
      className="space-y-3.5"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id={`suggestion-heading-${id}`}
            className="font-display text-[20px] font-bold tracking-tight text-[#1d1d1f] dark:text-[#f5f5f7] sm:text-2xl"
          >
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs font-medium text-[#6e6e73] dark:text-[#98989d] sm:text-sm">
              {subtitle}
            </p>
          )}
        </div>

        {items.length > 1 && (
          <div className="hidden items-center gap-1.5 sm:flex">
            <button
              type="button"
              onClick={() => railRef.current?.scrollByOffset(-1)}
              aria-label={`${t.previousLabel} · ${title}`}
              className="glass-panel apple-glass-interactive inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#1d1d1f] hover:bg-white/80 dark:text-[#f2f3f5] dark:hover:bg-white/[0.1]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => railRef.current?.scrollByOffset(1)}
              aria-label={`${t.nextLabel} · ${title}`}
              className="glass-panel apple-glass-interactive inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#1d1d1f] hover:bg-white/80 dark:text-[#f2f3f5] dark:hover:bg-white/[0.1]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <EdgeFadeHorizontalRail
        railRef={railRef}
        ariaLabel={title}
        fadeMode="adaptive"
        scrollStepPx={520}
        trackClassName="gap-3 sm:gap-3.5"
      >
        {items.map((item) => {
          const key = getMediaKey(item);
          const artwork = item.backdropUrl || item.posterUrl;
          const hasArtwork = Boolean(artwork) && !failedImages[key];
          const isArtworkLoaded = Boolean(loadedImages[key]);
          const logoUrl =
            item.logoUrl ||
            resolvedLogos[buildTitleLogoCacheKey(item.mediaType, item.id, language)] ||
            null;
          const hasLogo = Boolean(logoUrl) && !failedLogos[key];

          return (
            <article
              key={`suggest-${id}-${key}`}
              data-testid={`suggestion-card-${key}`}
              {...PROTECTED_CONTAINER_PROPS}
              className="apple-glass-card group relative aspect-[16/10.6] w-[344px] shrink-0 snap-start overflow-hidden rounded-[3px] bg-[#1a1b20] ring-1 ring-black/[0.08] hover:ring-black/25 dark:ring-white/[0.12] dark:hover:ring-white/30 sm:aspect-[16/10] sm:w-[496px] lg:w-[548px]"
            >
              {hasArtwork && !isArtworkLoaded && (
                <div
                  aria-hidden="true"
                  className="mirror-shimmer pointer-events-none absolute inset-0"
                />
              )}
              {hasArtwork ? (
                <img
                  ref={(el) => {
                    if (el?.complete && el.naturalWidth > 0 && !loadedImages[key]) {
                      setLoadedImages((prev) =>
                        prev[key] ? prev : { ...prev, [key]: true }
                      );
                    }
                  }}
                  src={artwork!}
                  alt={item.title}
                  loading="lazy"
                  {...PROTECTED_IMAGE_PROPS}
                  referrerPolicy="no-referrer"
                  onLoad={() =>
                    setLoadedImages((prev) =>
                      prev[key] ? prev : { ...prev, [key]: true }
                    )
                  }
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [key]: true }))
                  }
                  className={`pointer-events-none h-full w-full select-none object-cover object-center transition-all duration-300 ease-out group-hover:scale-[1.03] ${
                    isArtworkLoaded ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              ) : (
                <div
                  className="h-full w-full"
                  style={{
                    background: `linear-gradient(135deg, ${
                      item.palette?.from ?? '#181c24'
                    } 0%, ${item.palette?.to ?? '#313a4e'} 100%)`,
                  }}
                />
              )}

              {/* Left & Bottom Cinematic Contrast Scrim (matches reference card lighting) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/85 via-black/35 to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent"
              />

              <CardSnowCap variant="wide" />

              {/* Click-anywhere on backdrop to Play (accessible layer behind buttons) */}
              <button
                type="button"
                onClick={() => onPlay(item)}
                aria-label={`${t.playButton}: ${item.title}`}
                className="absolute inset-0 z-10 focus-visible:outline-2 focus-visible:outline-white"
              />

              {/* Bottom-Left Logo/Title + Dual Capsule Action Buttons */}
              <div className="pointer-events-none absolute inset-x-4 bottom-4 z-20 flex flex-col items-start gap-3 sm:inset-x-5 sm:bottom-5">
                {hasLogo ? (
                  <ProtectedTitleLogo
                    src={logoUrl!}
                    alt={item.title}
                    align="left"
                    surface="dark"
                    interactiveParent
                    onError={() =>
                      setFailedLogos((prev) => ({ ...prev, [key]: true }))
                    }
                    className="max-h-12 w-auto max-w-[66%] drop-shadow-[0_3px_12px_rgba(0,0,0,0.9)] sm:max-h-14"
                    fallback={
                      <span className="font-display line-clamp-2 max-w-[72%] text-xl font-bold leading-tight tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] sm:text-2xl">
                        {item.title}
                      </span>
                    }
                  />
                ) : (
                  <span className="font-display line-clamp-2 max-w-[72%] text-xl font-bold leading-tight tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] sm:text-2xl">
                    {item.title}
                  </span>
                )}

                <div className="pointer-events-auto flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onPlay(item)}
                    className="apple-glass-interactive inline-flex h-9 items-center gap-1.5 rounded-full bg-white/92 px-4 text-xs font-semibold text-[#111317] backdrop-blur-md hover:bg-white sm:h-10 sm:px-5 sm:text-sm whitespace-nowrap shrink-0"
                  >
                    <Play className="h-3.5 w-3.5 fill-current sm:h-4 sm:w-4" aria-hidden="true" />
                    <span>{t.playButton}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onMoreInfo(item)}
                    className="apple-glass-interactive inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-[#2a2c32]/78 px-4 text-xs font-semibold text-white backdrop-blur-md hover:bg-[#3a3d45]/90 sm:h-10 sm:px-5 sm:text-sm whitespace-nowrap shrink-0"
                  >
                    <Info className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                    <span>{t.moreInfoButton}</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </EdgeFadeHorizontalRail>
    </section>
  );
}
