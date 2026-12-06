import { useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { ContinueWatchingItem } from '../types/media';
import {
  computeProgressPercent,
  formatRemainingTime,
} from '../utils/continueWatching';
import { getMediaKey } from '../utils/media';
import {
  buildTitleLogoCacheKey,
  useResolvedTitleLogos,
} from '../utils/titleLogoCache';
import { CardSnowCap } from './CardSnowCap';
import { ProtectedTitleLogo } from './ProtectedTitleLogo';

interface ContinueWatchingSectionProps {
  items: ContinueWatchingItem[];
  onResume: (entry: ContinueWatchingItem) => void;
  onMarkCompleted: (mediaKey: string) => void;
  onDismiss: (mediaKey: string) => void;
}

export function ContinueWatchingSection({
  items,
  onResume,
  onMarkCompleted,
  onDismiss,
}: ContinueWatchingSectionProps) {
  const { language, t } = useLanguage();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [loadedImages, setLoadedImages] = useState<Record<string, boolean>>({});
  const [failedLogos, setFailedLogos] = useState<Record<string, boolean>>({});
  const mediaList = useMemo(() => items.map((entry) => entry.media), [items]);
  const resolvedLogos = useResolvedTitleLogos(mediaList, language);

  if (items.length === 0) return null;

  const scrollByOffset = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * 460, behavior: 'smooth' });
  };

  return (
    <section aria-labelledby="continue-watching-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2
          id="continue-watching-heading"
          className="font-display text-[20px] font-bold tracking-tight text-[#1d1d1f] dark:text-[#f2f3f5] sm:text-2xl"
        >
          {t.continueWatchingTitle}
        </h2>

        {items.length > 2 && (
          <div className="hidden sm:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollByOffset(-1)}
              aria-label="Rolar Continuar assistindo para a esquerda"
              className="glass-panel inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#1d1d1f] transition-colors hover:bg-white/80 dark:text-[#f2f3f5] dark:hover:bg-white/[0.1]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollByOffset(1)}
              aria-label="Rolar Continuar assistindo para a direita"
              className="glass-panel inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#1d1d1f] transition-colors hover:bg-white/80 dark:text-[#f2f3f5] dark:hover:bg-white/[0.1]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div
        ref={scrollerRef}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 pt-0.5"
      >
        {items.map((entry) => {
          const { media, currentTime, duration, season, episode } = entry;
          const key = getMediaKey(media);
          const remainingLabel = formatRemainingTime(currentTime, duration);
          const progressPct = computeProgressPercent(currentTime, duration);
          const artwork = media.backdropUrl || media.posterUrl;
          const hasArtwork = Boolean(artwork) && !failedImages[key];
          const isArtworkLoaded = Boolean(loadedImages[key]);
          const logoUrl =
            media.logoUrl ||
            resolvedLogos[buildTitleLogoCacheKey(media.mediaType, media.id, language)] ||
            null;
          const hasLogo = Boolean(logoUrl) && !failedLogos[key];

          return (
            <article
              key={key}
              className="group relative w-[294px] shrink-0 snap-start sm:w-[376px] md:w-[412px] lg:w-[448px]"
            >
              <div className="relative aspect-[16/11] w-full overflow-hidden rounded-[2px] bg-[#1c1d22] shadow-[0_12px_28px_rgba(0,0,0,0.2)] ring-1 ring-black/[0.08] dark:shadow-[0_14px_34px_rgba(0,0,0,0.48)] dark:ring-white/[0.12]">
                {/* Top-left remaining-time tab */}
                <div className="pointer-events-none absolute left-0 top-0 z-30 rounded-br-lg bg-[#eef2f7]/95 px-3 py-1 text-xs font-semibold tracking-tight text-[#1d1d1f] dark:bg-[#1c1d22]/95 dark:text-[#f2f3f5]">
                  {remainingLabel}
                </div>

                {/* Top-right circular glass actions: mark watched / remove */}
                <div className="absolute right-2.5 top-2.5 z-30 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onMarkCompleted(key)}
                    aria-label={`Marcar ${media.title} como assistido`}
                    title="Marcar como assistido"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismiss(key)}
                    aria-label={`Remover ${media.title} de Continuar assistindo`}
                    title="Remover da lista"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Clickable Resume Card Area */}
                <button
                  type="button"
                  onClick={() => onResume(entry)}
                  onContextMenu={(e) => e.preventDefault()}
                  style={{ WebkitTouchCallout: 'none' }}
                  aria-label={`Continuar assistindo ${media.title}, ${remainingLabel}`}
                  className="relative block h-full w-full select-none text-left focus-visible:outline-2 focus-visible:outline-[#007aff]"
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
                      alt={`Cena de ${media.title}`}
                      draggable={false}
                      referrerPolicy="no-referrer"
                      onLoad={() =>
                        setLoadedImages((prev) =>
                          prev[key] ? prev : { ...prev, [key]: true }
                        )
                      }
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [key]: true }))
                      }
                      className={`pointer-events-none h-full w-full select-none object-cover object-center transition-all duration-300 ease-out group-hover:scale-[1.02] ${
                        isArtworkLoaded ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  ) : (
                    <div
                      className="h-full w-full"
                      style={{
                        background: `linear-gradient(135deg, ${
                          media.palette?.from ?? '#1a1d24'
                        } 0%, ${media.palette?.to ?? '#2e3440'} 100%)`,
                      }}
                    />
                  )}

                  {/* Scrim for logo & progress legibility */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/15"
                  />

                  {/* Title Logo or Title Text */}
                  <div className="pointer-events-none absolute inset-x-3.5 bottom-7 z-10 flex items-end">
                    {hasLogo ? (
                      <ProtectedTitleLogo
                        src={logoUrl!}
                        alt={media.title}
                        align="left"
                        surface="dark"
                        interactiveParent
                        onError={() =>
                          setFailedLogos((prev) => ({ ...prev, [key]: true }))
                        }
                        className="max-h-12 max-w-[70%] drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]"
                        fallback={
                          <span className="font-display line-clamp-2 text-base font-bold leading-tight tracking-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] sm:text-lg">
                            {media.title}
                          </span>
                        }
                      />
                    ) : (
                      <span className="font-display line-clamp-2 text-base font-bold leading-tight tracking-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] sm:text-lg">
                        {media.title}
                      </span>
                    )}
                  </div>

                  {/* Playback progress bar */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-3.5 bottom-3 z-10 h-1.5 overflow-hidden rounded-full bg-white/25"
                  >
                    <div
                      className="h-full rounded-full bg-[#e50914] transition-all duration-200"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </button>
                <CardSnowCap variant="wide" />
              </div>

              {/* Caption below card matching reference layout */}
              <div className="mt-2 flex items-center gap-1.5 truncate px-0.5 text-xs font-medium text-[#6e6e73] tabular-nums dark:text-[#98989d] sm:text-sm">
                <span>
                  {media.mediaType === 'tv' && season && episode
                    ? `T${season} E${episode}`
                    : t.continueWatchingFallback}
                </span>
                <span aria-hidden="true">·</span>
                <span>{remainingLabel}</span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
