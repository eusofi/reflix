import Hls from 'hls.js';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Bookmark, Check, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { MediaItem } from '../types/media';
import { filterKidsSafeItems } from '../utils/kidsFilter';
import {
  PROTECTED_IMAGE_PROPS,
  PROTECTED_MEDIA_STYLE,
  preventImageSaveEvent,
} from '../utils/imageProtection';
import { getMediaKey } from '../utils/media';
import { useResolvedTitleLogo } from '../utils/titleLogoCache';
import {
  upgradeTmdbBackdropToOriginal,
  type DirectTrailerStream,
} from '../utils/trailerStream';
import { ProtectedTitleLogo } from './ProtectedTitleLogo';

interface FeaturedSpotlightProps {
  items: MediaItem[];
  watchlistKeys: Set<string>;
  autoplayPreviews?: boolean;
  isKids?: boolean;
  onWatch: (item: MediaItem) => void;
  onToggleWatchlist: (item: MediaItem) => void;
}

function shuffleWithRandomSeed<T>(list: T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function FeaturedSpotlight({
  items,
  watchlistKeys,
  autoplayPreviews = true,
  isKids = false,
  onWatch,
  onToggleWatchlist,
}: FeaturedSpotlightProps) {
  const { language, t } = useLanguage();
  const safeSeedItems = useMemo(
    () => (isKids ? filterKidsSafeItems(items) : items),
    [items, isKids]
  );
  const [topCandidates, setTopCandidates] = useState<MediaItem[]>(() =>
    shuffleWithRandomSeed(
      (isKids ? filterKidsSafeItems(items) : items).slice(0, Math.min(items.length, 10))
    )
  );
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [trailerStream, setTrailerStream] = useState<DirectTrailerStream | null>(
    null
  );
  const [hasConfirmedPlayback, setHasConfirmedPlayback] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [backdropErrorKey, setBackdropErrorKey] = useState<string | null>(null);
  const [loadedBackdropKey, setLoadedBackdropKey] = useState<string | null>(null);
  const [logoErrorKey, setLogoErrorKey] = useState<string | null>(null);

  const clipId = useId();
  const backdropImgRef = useRef<HTMLImageElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const pickedSeedKeyRef = useRef<string | null>(null);
  const prevIsKidsRef = useRef<boolean>(isKids);

  useEffect(() => {
    if (prevIsKidsRef.current !== isKids) {
      prevIsKidsRef.current = isKids;
      pickedSeedKeyRef.current = null;
      const nextSeed = shuffleWithRandomSeed(
        safeSeedItems.slice(0, Math.min(safeSeedItems.length, 10))
      );
      if (nextSeed[0]) {
        pickedSeedKeyRef.current = getMediaKey(nextSeed[0]);
      }
      setTopCandidates(nextSeed);
      setCandidateIndex(0);
    }
  }, [isKids, safeSeedItems]);

  // Fetch Top 10 / Most Watched pool once per language & kids mode and seed a random order
  useEffect(() => {
    let active = true;

    fetch(`/api/top10?type=all&lang=${encodeURIComponent(language)}${isKids ? '&kids=1' : ''}`)
      .then((res) =>
        res.ok ? (res.json() as Promise<{ items?: MediaItem[] }>) : null
      )
      .then((data) => {
        if (!active) return;
        const rawPool = (data?.items ?? []).filter((entry) =>
          Boolean(entry?.id && (entry.backdropUrl || entry.posterUrl))
        );
        const pool = isKids ? filterKidsSafeItems(rawPool) : rawPool;
        if (pool.length === 0) return;

        // Preserve chosen primary item if already picked across language switches
        if (pickedSeedKeyRef.current) {
          const idx = pool.findIndex(
            (p) => getMediaKey(p) === pickedSeedKeyRef.current
          );
          if (idx >= 0) {
            const ordered = [
              pool[idx],
              ...pool.filter((_, i) => i !== idx),
            ];
            setTopCandidates(ordered);
            setCandidateIndex(0);
            return;
          }
        }

        const shuffled = shuffleWithRandomSeed(pool);
        pickedSeedKeyRef.current = getMediaKey(shuffled[0]);
        setTopCandidates(shuffled);
        setCandidateIndex(0);
      })
      .catch(() => {
        // Keep initial seed pool if Top 10 lookup fails
      });

    return () => {
      active = false;
    };
  }, [language, isKids]);

  // Populate initial pool if items arrived after mount
  useEffect(() => {
    if (topCandidates.length === 0 && safeSeedItems.length > 0) {
      const pool = shuffleWithRandomSeed(
        safeSeedItems.slice(0, Math.min(safeSeedItems.length, 10))
      );
      if (pool[0]) {
        pickedSeedKeyRef.current = getMediaKey(pool[0]);
      }
      setTopCandidates(pool);
      setCandidateIndex(0);
    }
  }, [topCandidates.length, safeSeedItems]);

  const current = topCandidates[candidateIndex] ?? topCandidates[0] ?? safeSeedItems[0] ?? null;
  const currentId = current?.id;
  const currentType = current?.mediaType;
  const currentTitle = current?.title;
  const currentOriginalTitle = current?.originalTitle;

  const advanceToNextCandidate = useCallback(() => {
    setCandidateIndex((prev) => {
      const maxTries = Math.min(topCandidates.length, 5);
      if (prev + 1 < maxTries) {
        return prev + 1;
      }
      return prev;
    });
  }, [topCandidates.length]);

  // Resolve a direct HD MP4/HLS trailer stream (never a YouTube iframe) when previews are enabled
  useEffect(() => {
    if (!currentId || !currentType || !autoplayPreviews) {
      setHasConfirmedPlayback(false);
      setTrailerStream(null);
      return;
    }
    let active = true;

    setHasConfirmedPlayback(false);
    setTrailerStream(null);
    setIsPaused(false);
    setIsMuted(true);

    const params = new URLSearchParams({ lang: language });
    if (currentTitle) params.set('title', currentTitle);
    if (currentOriginalTitle) params.set('originalTitle', currentOriginalTitle);

    fetch(`/api/trailer/${currentType}/${currentId}?${params.toString()}`)
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{
              streamUrl?: string | null;
              streamType?: 'mp4' | 'hls' | null;
              qualityLabel?: string | null;
              source?: 'apple' | 'adorocinema' | 'allocine' | null;
              matchedTitle?: string | null;
            }>)
          : null
      )
      .then((data) => {
        if (!active) return;
        if (data?.streamUrl && data.streamType && data.source) {
          setTrailerStream({
            streamUrl: data.streamUrl,
            streamType: data.streamType,
            qualityLabel: data.qualityLabel || 'HD',
            source: data.source,
            matchedTitle: data.matchedTitle ?? undefined,
          });
        } else {
          // Try next Top 10 title if this one has no direct HD trailer
          advanceToNextCandidate();
        }
      })
      .catch(() => {
        // Keep high-resolution backdrop visible if network fails
      });

    return () => {
      active = false;
    };
  }, [
    currentId,
    currentType,
    currentTitle,
    currentOriginalTitle,
    language,
    autoplayPreviews,
    advanceToNextCandidate,
  ]);

  // Attach native progressive MP4 or full-HD HLS stream cleanly to <video>
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !trailerStream) return;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    let cancelled = false;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;

    const startPlayback = () => {
      if (cancelled) return;
      video.muted = isMuted;
      if (!isPaused) {
        video.play().catch(() => {
          // Fallback silently to muted autoplay if browser blocks unmuted play
          video.muted = true;
          video.play().catch(() => {});
        });
      }
    };

    if (trailerStream.streamType === 'hls') {
      if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = trailerStream.streamUrl;
        video.load();
        startPlayback();
      } else if (Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          capLevelToPlayerSize: false,
          startLevel: -1,
          maxBufferLength: 20,
        });
        hlsRef.current = hls;
        hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
          if (cancelled) return;
          // Lock to highest available HD/1080p resolution tier so mobile never looks blurry
          if (data.levels && data.levels.length > 0) {
            let bestIdx = 0;
            let bestHeight = 0;
            data.levels.forEach((lvl, idx) => {
              const h = lvl.height || 0;
              if (h >= bestHeight) {
                bestHeight = h;
                bestIdx = idx;
              }
            });
            hls.currentLevel = bestIdx;
          }
          startPlayback();
        });
        hls.on(Hls.Events.ERROR, (_event, errData) => {
          if (errData.fatal && !cancelled) {
            setHasConfirmedPlayback(false);
            hls.destroy();
            hlsRef.current = null;
          }
        });
        hls.loadSource(trailerStream.streamUrl);
        hls.attachMedia(video);
      }
    } else {
      video.src = trailerStream.streamUrl;
      video.load();
      startPlayback();
    }

    return () => {
      cancelled = true;
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      video.removeAttribute('src');
      video.load();
    };
    // Intentionally only re-attach media source when trailerStream changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trailerStream]);

  // Keep native <video> muted & paused state in sync with glass control buttons
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !trailerStream) return;
    video.muted = isMuted;
    if (!isMuted) {
      video.volume = 1;
    }
  }, [isMuted, trailerStream]);

  const handleTogglePause = useCallback(() => {
    setIsPaused((prev) => {
      const next = !prev;
      const video = videoRef.current;
      if (video) {
        if (next) {
          video.pause();
        } else {
          video.play().catch(() => {});
        }
      }
      return next;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      const video = videoRef.current;
      if (video) {
        video.muted = next;
        if (!next) {
          video.volume = 1;
          if (!isPaused && video.paused) {
            video.play().catch(() => {});
          }
        }
      }
      return next;
    });
  }, [isPaused]);

  const backdrop = useMemo(
    () =>
      upgradeTmdbBackdropToOriginal(current?.backdropUrl) ||
      current?.posterUrl ||
      null,
    [current?.backdropUrl, current?.posterUrl]
  );

  const resolvedLogoUrl = useResolvedTitleLogo(current, language);
  const logoSrc = current?.logoUrl || resolvedLogoUrl;

  useEffect(() => {
    const el = backdropImgRef.current;
    const key = current ? getMediaKey(current) : null;
    if (key && backdrop && backdropErrorKey !== key && el && el.complete && el.naturalWidth > 0) {
      setLoadedBackdropKey(key);
    }
  }, [current, backdrop, backdropErrorKey]);

  if (!current) return null;

  const mediaKey = getMediaKey(current);
  const hasBackdrop = Boolean(backdrop) && backdropErrorKey !== mediaKey;
  const isBackdropLoaded = loadedBackdropKey === mediaKey;
  const hasLogo = Boolean(logoSrc) && logoErrorKey !== mediaKey;
  const isSaved = watchlistKeys.has(mediaKey);
  const primaryGenreId = current.genreIds[0];
  const primaryGenre =
    (primaryGenreId ? t.genres[primaryGenreId] : undefined) ||
    current.genres[0] ||
    (current.mediaType === 'tv' ? t.seriesLabel : t.movieLabel);

  const clipSvgId = `spotlight-concave-clip-${clipId.replace(/:/g, '')}`;
  const bottomBorderGradId = `spotlight-bottom-rim-${clipId.replace(/:/g, '')}`;

  return (
    <section
      data-testid="hero-trailer-spotlight"
      aria-label={`Destaque em trailer: ${current.title}`}
      className="relative mx-auto w-full"
    >
      {/* Hidden SVG clipPath defining the gentle concave upward bottom edge */}
      <svg className="pointer-events-none absolute h-0 w-0" aria-hidden="true">
        <defs>
          <clipPath id={clipSvgId} clipPathUnits="objectBoundingBox">
            <path d="M 0,0 L 1,0 L 1,0.955 C 1,0.988 0.986,0.996 0.96,0.992 Q 0.5,0.905 0.04,0.992 C 0.014,0.996 0,0.988 0,0.955 Z" />
          </clipPath>
        </defs>
      </svg>

      {/* Outer unclipped drop-shadow wrapper tracing both rounded top corners & concave bottom */}
      <div className="spotlight-banner-shadow relative">
        {/* Curved Top Cinema Trailer Frame (static Top 10 selection, native HD video, zero YouTube chrome) */}
        <div
          data-testid="spotlight-banner-frame"
          onContextMenu={preventImageSaveEvent}
          onDragStart={preventImageSaveEvent}
          className="relative aspect-[16/8.6] w-full select-none overflow-hidden rounded-t-2xl bg-[#161820] sm:aspect-[16/7.4] sm:rounded-t-3xl lg:aspect-[16/6.4] lg:max-h-[450px]"
          style={{ ...PROTECTED_MEDIA_STYLE, clipPath: `url(#${clipSvgId})` }}
        >
          {/* Native HTML5 HD Video Layer (overscan-cropped so 2.39:1 baked-in black letterbox bars never show) */}
          <video
            ref={videoRef}
            data-testid="spotlight-trailer-video"
            autoPlay
            muted={isMuted}
            loop
            playsInline
            preload="auto"
            disablePictureInPicture
            onContextMenu={preventImageSaveEvent}
            poster={hasBackdrop ? backdrop! : undefined}
            onPlaying={() => {
              if (videoRef.current && videoRef.current.videoWidth > 0) {
                setHasConfirmedPlayback(true);
              }
            }}
            onCanPlay={() => {
              if (
                videoRef.current &&
                videoRef.current.videoWidth > 0 &&
                !isPaused
              ) {
                setHasConfirmedPlayback(true);
              }
            }}
            onError={() => {
              setHasConfirmedPlayback(false);
            }}
            className={`pointer-events-none absolute inset-0 h-full w-full scale-[1.44] object-cover object-center transition-opacity duration-500 sm:scale-[1.28] lg:scale-[1.18] ${
              trailerStream && hasConfirmedPlayback
                ? 'z-[5] opacity-100'
                : 'z-0 opacity-0'
            }`}
          />

          {/* High-Resolution Cinema Backdrop Layer (mirror shimmer while loading, then cross-fade in) */}
          <div
            className={`absolute inset-0 transition-opacity duration-500 ${
              trailerStream && hasConfirmedPlayback
                ? 'z-0 opacity-0'
                : 'z-[2] opacity-100'
            }`}
          >
            {hasBackdrop && !isBackdropLoaded && (
              <div
                aria-hidden="true"
                data-testid="spotlight-mirror-shimmer"
                className="mirror-shimmer pointer-events-none absolute inset-0 z-[1]"
              />
            )}
            {hasBackdrop ? (
              <img
                ref={backdropImgRef}
                src={backdrop!}
                alt={`Cena de ${current.title}`}
                referrerPolicy="no-referrer"
                {...PROTECTED_IMAGE_PROPS}
                onLoad={() => setLoadedBackdropKey(mediaKey)}
                onError={() => setBackdropErrorKey(mediaKey)}
                className={`pointer-events-none relative z-[2] h-full w-full select-none object-cover object-center transition-opacity duration-500 ${
                  isBackdropLoaded ? 'opacity-100' : 'opacity-0'
                }`}
              />
            ) : (
              <div
                className="h-full w-full"
                style={{
                  background: `linear-gradient(135deg, ${
                    current.palette?.from ?? '#282a31'
                  } 0%, ${current.palette?.to ?? '#383b44'} 100%)`,
                }}
              />
            )}
          </div>

          {/* Moody cinema edge vignette matching atmospheric bottom shadow */}
          <div
            className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-b from-black/20 via-black/[0.08] to-black/75"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-r from-black/28 via-transparent to-black/28"
            aria-hidden="true"
          />

          {/* Translucent glass hairline border around rounded top corners, sides & concave bottom curve */}
          <div
            aria-hidden="true"
            data-testid="spotlight-glass-border"
            className="pointer-events-none absolute inset-0 z-30 rounded-t-2xl border-x border-t border-black/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:border-white/[0.22] dark:shadow-none sm:rounded-t-3xl"
            style={{
              maskImage:
                'linear-gradient(to bottom, #000 0%, #000 58%, rgba(0,0,0,0.42) 100%)',
              WebkitMaskImage:
                'linear-gradient(to bottom, #000 0%, #000 58%, rgba(0,0,0,0.42) 100%)',
            }}
          />
          <svg
            aria-hidden="true"
            viewBox="0 0 1000 1000"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 z-30 h-full w-full"
          >
            <defs>
              <linearGradient
                id={bottomBorderGradId}
                x1="0%"
                y1="0%"
                x2="100%"
                y2="0%"
              >
                <stop offset="0%" stopColor="rgba(255,255,255,0.16)" />
                <stop offset="15%" stopColor="rgba(255,255,255,0.10)" />
                <stop offset="50%" stopColor="rgba(255,255,255,0.08)" />
                <stop offset="85%" stopColor="rgba(255,255,255,0.10)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0.16)" />
              </linearGradient>
            </defs>
            <path
              d="M 0,955 C 0,988 14,996 40,992 Q 500,905 960,992 C 986,996 1000,988 1000,955"
              fill="none"
              stroke={`url(#${bottomBorderGradId})`}
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {/* Top-right circular glass controls: Pause/Play + Mute/Unmute */}
          <div className="absolute right-4 top-4 z-20 flex items-center gap-2.5 sm:right-6 sm:top-6">
            <button
              type="button"
              data-testid="spotlight-pause-btn"
              onClick={handleTogglePause}
              aria-label={isPaused ? 'Reproduzir trailer' : 'Pausar trailer'}
              aria-pressed={isPaused}
              className="apple-glass-interactive inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/45 bg-black/35 text-white backdrop-blur-md hover:bg-black/55 focus-visible:outline-2 focus-visible:outline-white sm:h-11 sm:w-11"
            >
              {isPaused ? (
                <Play
                  className="h-4 w-4 fill-current translate-x-[1px]"
                  aria-hidden="true"
                />
              ) : (
                <Pause className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              data-testid="spotlight-mute-btn"
              onClick={handleToggleMute}
              aria-label={
                isMuted ? 'Ativar som do trailer' : 'Silenciar trailer'
              }
              aria-pressed={!isMuted}
              className="apple-glass-interactive inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/35 bg-black/35 text-white backdrop-blur-md hover:bg-black/55 focus-visible:outline-2 focus-visible:outline-white sm:h-11 sm:w-11"
            >
              {isMuted ? (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          {/* Top-right circular glass controls closure + frame & shadow closure */}
          </div>
        </div>
      </div>

      {/* Centered Official Title Logo + Genre · Year + Actions below curved frame */}
      <div className="relative z-10 mt-1 flex flex-col items-center px-1 pt-2 pb-1 text-center sm:mt-0 sm:px-4">
        <div className="flex flex-col items-center">
          {hasLogo ? (
            <>
              <h1 className="sr-only">{current.title}</h1>
              <ProtectedTitleLogo
                src={logoSrc!}
                alt={current.title}
                onError={() => setLogoErrorKey(mediaKey)}
                className="spotlight-title-logo mx-auto max-h-14 w-auto max-w-[215px] sm:max-h-20 sm:max-w-[300px]"
                fallback={
                  <span className="font-display max-w-lg text-2xl font-bold uppercase tracking-[0.12em] text-[#1d1d1f] dark:text-[#eef1f6] sm:text-3xl">
                    {current.title}
                  </span>
                }
              />
            </>
          ) : (
            <h1
              className="font-display max-w-lg text-2xl font-bold uppercase tracking-[0.12em] text-[#1d1d1f] dark:text-[#eef1f6] sm:text-3xl"
              style={{ textWrap: 'balance' }}
            >
              {current.title}
            </h1>
          )}

          <div className="mt-3 flex items-center justify-center gap-2.5 text-sm font-medium text-[#6e6e73] tabular-nums dark:text-[#c0c3cc] sm:text-base">
            <span>{primaryGenre}</span>
            <span aria-hidden="true">·</span>
            <span>{current.releaseYear}</span>
          </div>
        </div>

        <div className="mt-4 flex w-full max-w-md items-center justify-center gap-2.5 sm:mt-5 sm:gap-3">
          <button
            type="button"
            onClick={() => onWatch(current)}
            className="apple-glass-interactive inline-flex h-10.5 flex-1 items-center justify-center gap-2 rounded-full bg-[#1d1d1f] px-4 text-sm font-semibold text-white hover:bg-[#323236] focus-visible:outline-2 focus-visible:outline-[#007aff] dark:border dark:border-white/20 dark:bg-white dark:text-[#111317] dark:hover:bg-white/90 whitespace-nowrap sm:h-11 sm:flex-initial sm:px-7 sm:text-[15px]"
          >
            <Play className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
            <span>{t.watchNowButton}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleWatchlist(current)}
            aria-pressed={isSaved}
            className="glass-panel apple-glass-interactive inline-flex h-10.5 flex-1 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold text-[#1d1d1f] hover:bg-white/80 focus-visible:outline-2 focus-visible:outline-[#007aff] dark:text-[#f2f3f5] dark:hover:bg-white/[0.1] whitespace-nowrap sm:h-11 sm:flex-initial sm:px-6 sm:text-[15px]"
          >
            {isSaved ? (
              <>
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.inMyListButton}</span>
              </>
            ) : (
              <>
                <Bookmark className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.addToListButton}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}

export function FeaturedSpotlightSkeleton() {
  const clipId = useId();
  const clipSvgId = `spotlight-skeleton-clip-${clipId.replace(/:/g, '')}`;

  return (
    <section
      aria-label="Carregando destaque"
      data-testid="hero-spotlight-skeleton"
      className="relative mx-auto w-full"
    >
      <svg className="pointer-events-none absolute h-0 w-0" aria-hidden="true">
        <defs>
          <clipPath id={clipSvgId} clipPathUnits="objectBoundingBox">
            <path d="M 0,0 L 1,0 L 1,0.955 C 1,0.988 0.986,0.996 0.96,0.992 Q 0.5,0.905 0.04,0.992 C 0.014,0.996 0,0.988 0,0.955 Z" />
          </clipPath>
        </defs>
      </svg>

      <div className="spotlight-banner-shadow relative">
        <div
          className="mirror-shimmer relative aspect-[16/8.6] w-full overflow-hidden rounded-t-2xl sm:aspect-[16/7.4] sm:rounded-t-3xl lg:aspect-[16/6.4] lg:max-h-[450px]"
          style={{ clipPath: `url(#${clipSvgId})` }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-t-2xl border-x border-t border-black/15 dark:border-white/[0.22] sm:rounded-t-3xl"
          />
        </div>
      </div>

      <div className="relative z-10 mt-1 flex flex-col items-center px-1 pt-2 pb-1 sm:mt-0 sm:px-4">
        <div className="mirror-shimmer h-10 w-52 rounded-xl sm:h-12 sm:w-72" />
        <div className="mirror-shimmer mt-3 h-4 w-32 rounded-full" />
        <div className="mt-4 flex w-full max-w-md items-center justify-center gap-2.5 sm:mt-5 sm:gap-3">
          <div className="mirror-shimmer h-10.5 flex-1 rounded-full sm:h-11 sm:w-36 sm:flex-initial" />
          <div className="mirror-shimmer h-10.5 flex-1 rounded-full sm:h-11 sm:w-40 sm:flex-initial" />
        </div>
      </div>
    </section>
  );
}
