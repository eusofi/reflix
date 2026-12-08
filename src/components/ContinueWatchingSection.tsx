import {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { ContinueWatchingItem } from '../types/media';
import { buildContinueCardCutoutPath } from '../utils/continueCutout';
import {
  computeProgressPercent,
  formatRemainingTime,
} from '../utils/continueWatching';
import {
  PROTECTED_CONTAINER_PROPS,
  PROTECTED_IMAGE_PROPS,
} from '../utils/imageProtection';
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

interface ContinueWatchingCardProps {
  entry: ContinueWatchingItem;
  resolvedLogoUrl: string | null;
  fallbackCaption: string;
  isArtworkLoaded: boolean;
  hasImageFailed: boolean;
  hasLogoFailed: boolean;
  onImageLoad: (key: string) => void;
  onImageError: (key: string) => void;
  onLogoError: (key: string) => void;
  onResume: (entry: ContinueWatchingItem) => void;
  onMarkCompleted: (mediaKey: string) => void;
  onDismiss: (mediaKey: string) => void;
}

function ContinueWatchingCard({
  entry,
  resolvedLogoUrl,
  fallbackCaption,
  isArtworkLoaded,
  hasImageFailed,
  hasLogoFailed,
  onImageLoad,
  onImageError,
  onLogoError,
  onResume,
  onMarkCompleted,
  onDismiss,
}: ContinueWatchingCardProps) {
  const { media, currentTime, duration, season, episode } = entry;
  const key = getMediaKey(media);
  const remainingLabel = formatRemainingTime(currentTime, duration);
  const progressPct = computeProgressPercent(currentTime, duration);
  const artwork = media.backdropUrl || media.posterUrl;
  const hasArtwork = Boolean(artwork) && !hasImageFailed;
  const hasLogo = Boolean(resolvedLogoUrl) && !hasLogoFailed;

  const reactId = useId();
  const clipSvgId = `cw-cutout-${reactId.replace(/:/g, '')}`;
  const cardRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  const [cardDims, setCardDims] = useState<{ w: number; h: number }>({
    w: 252,
    h: 142,
  });
  const [textDims, setTextDims] = useState<{ w: number; h: number }>({
    w: 72,
    h: 14,
  });

  useLayoutEffect(() => {
    const cardEl = cardRef.current;
    const labelEl = labelRef.current;
    if (!cardEl || !labelEl) return;

    const measure = () => {
      const cardRect = cardEl.getBoundingClientRect();
      const labelRect = labelEl.getBoundingClientRect();
      if (cardRect.width > 0 && cardRect.height > 0) {
        setCardDims((prev) =>
          Math.abs(prev.w - cardRect.width) < 1 &&
          Math.abs(prev.h - cardRect.height) < 1
            ? prev
            : { w: cardRect.width, h: cardRect.height }
        );
      }
      if (labelRect.width > 0 && labelRect.height > 0) {
        setTextDims((prev) =>
          Math.abs(prev.w - labelRect.width) < 1 &&
          Math.abs(prev.h - labelRect.height) < 1
            ? prev
            : { w: labelRect.width, h: labelRect.height }
        );
      }
    };

    measure();

    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(cardEl);
    ro.observe(labelEl);
    return () => ro.disconnect();
  }, [remainingLabel]);

  const cutoutGeom = useMemo(
    () =>
      buildContinueCardCutoutPath(
        cardDims.w,
        cardDims.h,
        textDims.w + 16,
        Math.round(textDims.h + 10),
        8,
        7
      ),
    [cardDims.w, cardDims.h, textDims.w, textDims.h]
  );

  return (
    <article
      data-testid={`continue-card-${key}`}
      {...PROTECTED_CONTAINER_PROPS}
      className="apple-glass-card group relative w-[252px] shrink-0 snap-start sm:w-[296px] md:w-[320px] lg:w-[340px]"
    >
      <div
        ref={cardRef}
        className="relative aspect-video w-full drop-shadow-[0_10px_22px_rgba(0,0,0,0.22)] dark:drop-shadow-[0_12px_28px_rgba(0,0,0,0.48)]"
      >
        <svg className="pointer-events-none absolute h-0 w-0" aria-hidden="true">
          <defs>
            <clipPath id={clipSvgId} clipPathUnits="userSpaceOnUse">
              <path d={cutoutGeom.clipPathD} />
            </clipPath>
          </defs>
        </svg>

        {/* Top-left remaining-time label sitting snugly inside the compact transparent corner cutout */}
        <div
          style={{
            width: `${cutoutGeom.safeTabW}px`,
            height: `${cutoutGeom.safeTabH}px`,
          }}
          className="pointer-events-none absolute left-0 top-0 z-20 flex select-none items-center justify-center px-1.5"
        >
          <span
            ref={labelRef}
            data-testid={`continue-card-remaining-${key}`}
            className="whitespace-nowrap text-[11px] font-bold leading-none tracking-tight text-[#1d1d1f] tabular-nums dark:text-[#f2f3f5] sm:text-xs"
          >
            {remainingLabel}
          </span>
        </div>

        {/* Clipped artwork surface */}
        <div
          data-testid={`continue-card-clipped-${key}`}
          style={{ clipPath: `url(#${clipSvgId})` }}
          className="relative h-full w-full overflow-hidden bg-[#1c1d22]"
        >
          <button
            type="button"
            onClick={() => onResume(entry)}
            {...PROTECTED_CONTAINER_PROPS}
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
                  if (el?.complete && el.naturalWidth > 0 && !isArtworkLoaded) {
                    onImageLoad(key);
                  }
                }}
                src={artwork!}
                alt={`Cena de ${media.title}`}
                {...PROTECTED_IMAGE_PROPS}
                referrerPolicy="no-referrer"
                onLoad={() => onImageLoad(key)}
                onError={() => onImageError(key)}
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
            <div className="pointer-events-none absolute inset-x-3 bottom-5.5 z-10 flex items-end">
              {hasLogo ? (
                <ProtectedTitleLogo
                  src={resolvedLogoUrl!}
                  alt={media.title}
                  align="left"
                  surface="dark"
                  interactiveParent
                  onError={() => onLogoError(key)}
                  className="max-h-10 max-w-[66%] drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] sm:max-h-11"
                  fallback={
                    <span className="font-display line-clamp-2 text-sm font-bold leading-tight tracking-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] sm:text-base">
                      {media.title}
                    </span>
                  }
                />
              ) : (
                <span className="font-display line-clamp-2 text-sm font-bold leading-tight tracking-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] sm:text-base">
                  {media.title}
                </span>
              )}
            </div>

            {/* Playback progress bar */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-3 bottom-2.5 z-10 h-1 overflow-hidden rounded-full bg-white/25"
            >
              <div
                className="h-full rounded-full bg-[#e50914] transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </button>

          {/* Top-edge snow cap aligned strictly to the right of the top-left cutout notch */}
          <CardSnowCap
            variant="wide"
            style={{
              left: `${cutoutGeom.snowLeftPx}px`,
              width: `calc(100% - ${cutoutGeom.snowLeftPx}px)`,
            }}
          />
        </div>

        {/* Hairline SVG border tracing the cut perimeter & fillets */}
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${Math.max(120, Math.round(cardDims.w))} ${Math.max(
            80,
            Math.round(cardDims.h)
          )}`}
          className="pointer-events-none absolute inset-0 z-20 h-full w-full"
        >
          <path
            d={cutoutGeom.outlinePathD}
            fill="none"
            className="stroke-black/[0.14] dark:stroke-white/[0.18]"
            strokeWidth="1"
          />
        </svg>

        {/* Top-right circular glass actions: mark watched / remove */}
        <div className="absolute right-2 top-2 z-30 flex items-center gap-1">
          <button
            type="button"
            onClick={() => onMarkCompleted(key)}
            aria-label={`Marcar ${media.title} como assistido`}
            title="Marcar como assistido"
            className="apple-glass-interactive inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white backdrop-blur-md hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-white"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onDismiss(key)}
            aria-label={`Remover ${media.title} de Continuar assistindo`}
            title="Remover da lista"
            className="apple-glass-interactive inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white backdrop-blur-md hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-white"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Caption below card matching reference layout */}
      <div className="mt-2 flex items-center gap-1.5 truncate px-0.5 text-xs font-medium text-[#6e6e73] tabular-nums dark:text-[#98989d] sm:text-sm">
        <span>
          {media.mediaType === 'tv' && season && episode
            ? `T${season} E${episode}`
            : fallbackCaption}
        </span>
        <span aria-hidden="true">·</span>
        <span>{remainingLabel}</span>
      </div>
    </article>
  );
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
          <div className="hidden items-center gap-1.5 sm:flex">
            <button
              type="button"
              onClick={() => scrollByOffset(-1)}
              aria-label="Rolar Continuar assistindo para a esquerda"
              className="glass-panel apple-glass-interactive inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#1d1d1f] hover:bg-white/80 dark:text-[#f2f3f5] dark:hover:bg-white/[0.1]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollByOffset(1)}
              aria-label="Rolar Continuar assistindo para a direita"
              className="glass-panel apple-glass-interactive inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#1d1d1f] hover:bg-white/80 dark:text-[#f2f3f5] dark:hover:bg-white/[0.1]"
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
          const key = getMediaKey(entry.media);
          const logoUrl =
            entry.media.logoUrl ||
            resolvedLogos[
              buildTitleLogoCacheKey(
                entry.media.mediaType,
                entry.media.id,
                language
              )
            ] ||
            null;

          return (
            <ContinueWatchingCard
              key={key}
              entry={entry}
              resolvedLogoUrl={logoUrl}
              fallbackCaption={t.continueWatchingFallback}
              isArtworkLoaded={Boolean(loadedImages[key])}
              hasImageFailed={Boolean(failedImages[key])}
              hasLogoFailed={Boolean(failedLogos[key])}
              onImageLoad={(k) =>
                setLoadedImages((prev) => (prev[k] ? prev : { ...prev, [k]: true }))
              }
              onImageError={(k) =>
                setFailedImages((prev) => ({ ...prev, [k]: true }))
              }
              onLogoError={(k) =>
                setFailedLogos((prev) => ({ ...prev, [k]: true }))
              }
              onResume={onResume}
              onMarkCompleted={onMarkCompleted}
              onDismiss={onDismiss}
            />
          );
        })}
      </div>
    </section>
  );
}
