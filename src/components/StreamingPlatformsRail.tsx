import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { STREAMING_PLATFORMS } from '../data/streamingPlatforms';
import { useLanguage } from '../i18n/LanguageContext';
import type { StreamingPlatformSlug } from '../types/media';
import {
  PROTECTED_CONTAINER_PROPS,
  PROTECTED_IMAGE_PROPS,
} from '../utils/imageProtection';
import { CardSnowCap } from './CardSnowCap';
import {
  EdgeFadeHorizontalRail,
  type EdgeFadeHorizontalRailHandle,
} from './EdgeFadeHorizontalRail';

interface StreamingPlatformsRailProps {
  onSelectPlatform: (slug: StreamingPlatformSlug) => void;
}

export function StreamingPlatformsRail({
  onSelectPlatform,
}: StreamingPlatformsRailProps) {
  const { t } = useLanguage();
  const railRef = useRef<EdgeFadeHorizontalRailHandle>(null);
  const [loadedBanners, setLoadedBanners] = useState<Record<string, boolean>>({});

  return (
    <section aria-labelledby="platforms-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2
          id="platforms-heading"
          className="font-display text-[20px] font-bold tracking-tight text-[#1d1d1f] dark:text-[#f2f3f5] sm:text-2xl"
        >
          {t.platformsTitle}
        </h2>

        <div className="hidden items-center gap-1.5 sm:flex">
          <button
            type="button"
            onClick={() => railRef.current?.scrollByOffset(-1)}
            aria-label="Rolar plataformas para a esquerda"
            className="glass-panel apple-glass-interactive inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#1d1d1f] hover:bg-white/80 dark:text-[#f2f3f5] dark:hover:bg-white/[0.1]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => railRef.current?.scrollByOffset(1)}
            aria-label="Rolar plataformas para a direita"
            className="glass-panel apple-glass-interactive inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#1d1d1f] hover:bg-white/80 dark:text-[#f2f3f5] dark:hover:bg-white/[0.1]"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <EdgeFadeHorizontalRail
        railRef={railRef}
        ariaLabel="Plataformas de streaming"
        fadeMode="adaptive"
        scrollStepPx={420}
        trackClassName="gap-3 sm:gap-3.5"
      >
        {STREAMING_PLATFORMS.map((platform) => {
          const isLoaded = Boolean(loadedBanners[platform.slug]);
          return (
            <button
              key={platform.slug}
              type="button"
              onClick={() => onSelectPlatform(platform.slug)}
              aria-label={`Explorar catálogo exclusivo ${platform.name}`}
              data-platform-slug={platform.slug}
              {...PROTECTED_CONTAINER_PROPS}
              className="apple-glass-card group relative aspect-[16/9.8] w-[264px] shrink-0 snap-start select-none overflow-hidden rounded-[3px] bg-[#18191d] ring-1 ring-black/[0.08] hover:ring-black/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007aff] dark:ring-white/[0.08] dark:hover:ring-white/30 sm:w-[316px] lg:w-[356px]"
            >
              {!isLoaded && (
                <div
                  aria-hidden="true"
                  className="mirror-shimmer pointer-events-none absolute inset-0"
                />
              )}
              <img
                ref={(el) => {
                  if (el?.complete && el.naturalWidth > 0 && !loadedBanners[platform.slug]) {
                    setLoadedBanners((prev) =>
                      prev[platform.slug] ? prev : { ...prev, [platform.slug]: true }
                    );
                  }
                }}
                src={platform.bannerUrl}
                alt={platform.name}
                loading="lazy"
                {...PROTECTED_IMAGE_PROPS}
                onLoad={() =>
                  setLoadedBanners((prev) =>
                    prev[platform.slug] ? prev : { ...prev, [platform.slug]: true }
                  )
                }
                onError={() =>
                  setLoadedBanners((prev) =>
                    prev[platform.slug] ? prev : { ...prev, [platform.slug]: true }
                  )
                }
                className={`pointer-events-none h-full w-full select-none object-cover object-center transition-all duration-300 ease-out group-hover:scale-[1.035] ${
                  isLoaded ? 'opacity-100' : 'opacity-0'
                }`}
              />

              {/* Subtle top specular reflection + bottom edge depth */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-white/[0.04] transition-opacity duration-200 group-hover:opacity-75"
              />
              <CardSnowCap variant="wide" />
            </button>
          );
        })}
      </EdgeFadeHorizontalRail>
    </section>
  );
}
