import Hls from 'hls.js';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pause,
  Play,
  Puzzle,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CURATED_CATALOG } from '../data/catalogSeed';
import { useLanguage } from '../i18n/LanguageContext';
import type {
  CastMember,
  EpisodeInfo,
  MediaItem,
  ProfileDataUsageTier,
  SeasonEpisodesResponse,
  StremioAddon,
  StremioStreamItem,
  StremioStreamsResponse,
} from '../types/media';
import { resolveMediaAwards } from '../utils/awards';
import {
  buildDeterministicPalette,
  extractThemePaletteFromRgba,
  hexToRgba,
  type MediaThemePalette,
} from '../utils/colorTheme';
import { formatPlaybackTimestamp } from '../utils/continueWatching';
import { filterKidsSafeItems } from '../utils/kidsFilter';
import {
  buildFallbackEpisodes,
  clampSeasonAndEpisode,
  formatRuntime,
  formatVoteAverage,
  getMediaKey,
} from '../utils/media';
import {
  ensureDefaultMemberAddons,
  getPlayableStreamUrl,
  pickPreferredPlayableStream,
} from '../utils/stremio';
import { resolveNextEpisodeTarget } from '../utils/nextEpisode';
import { resolveSoloStremioPlaybackUrl } from '../utils/streamPlayback';
import { useResolvedTitleLogo } from '../utils/titleLogoCache';
import {
  upgradeTmdbBackdropToOriginal,
  type DirectTrailerStream,
} from '../utils/trailerStream';
import { AwardLaurelBadge } from './AwardLaurelBadge';
import { MediaCard } from './MediaCard';
import { ProtectedTitleLogo } from './ProtectedTitleLogo';
import { StremioStreamPlayer } from './StremioStreamPlayer';

interface WatchViewProps {
  item: MediaItem;
  isSaved: boolean;
  isKids?: boolean;
  watchlistKeys?: Set<string>;
  initialSeason?: number;
  initialEpisode?: number;
  initialResumeTime?: number;
  addons: StremioAddon[];
  autoplayNextEpisode?: boolean;
  autoSkipIntro?: boolean;
  subtitleLanguage?: string;
  dataUsage?: ProfileDataUsageTier;
  getIdToken?: () => Promise<string>;
  devMode?: boolean;
  onOpenSettings: () => void;
  onProgressUpdate: (payload: {
    media: MediaItem;
    currentTime: number;
    duration?: number | null;
    season?: number;
    episode?: number;
    episodeName?: string;
  }) => void;
  onPlaybackEnded: (media: MediaItem) => void;
  onToggleWatchlist: (item: MediaItem) => void;
  onSelectMedia?: (item: MediaItem) => void;
  onBack: () => void;
}

function CastPortraitAvatar({ person }: { person: CastMember }) {
  const [imgFailed, setImgFailed] = useState(false);
  const initials = person.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div
      title={person.character ? `${person.name} · ${person.character}` : person.name}
      className="relative inline-flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#161821] bg-[#242836] text-xs font-semibold text-white/90 shadow-md"
    >
      {person.profileUrl && !imgFailed ? (
        <img
          src={person.profileUrl}
          alt={person.name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <span>{initials || '?'}</span>
      )}
    </div>
  );
}

export function WatchView({
  item: initialItem,
  isSaved,
  isKids = false,
  watchlistKeys,
  initialSeason = 1,
  initialEpisode = 1,
  initialResumeTime = 0,
  addons,
  autoplayNextEpisode = true,
  autoSkipIntro = false,
  subtitleLanguage = 'pt-BR',
  dataUsage = 'high',
  getIdToken,
  devMode = false,
  onOpenSettings,
  onProgressUpdate,
  onPlaybackEnded,
  onToggleWatchlist,
  onSelectMedia,
  onBack,
}: WatchViewProps) {
  const { language, t } = useLanguage();
  const clipId = useId();
  const clipSvgId = `watch-hero-clip-${clipId.replace(/:/g, '')}`;
  const bottomBorderGradId = `watch-hero-rim-${clipId.replace(/:/g, '')}`;

  const [activeItemOverride, setActiveItemOverride] = useState<MediaItem | null>(
    null
  );
  const currentSourceItem = activeItemOverride ?? initialItem;

  useEffect(() => {
    setActiveItemOverride(null);
  }, [initialItem.id, initialItem.mediaType]);

  const effectiveAddons = useMemo(
    () => ensureDefaultMemberAddons(addons),
    [addons]
  );

  const enabledStreamAddons = useMemo(
    () =>
      effectiveAddons.filter(
        (a) =>
          a.enabled &&
          (a.resources.length === 0 || a.resources.includes('stream'))
      ),
    [effectiveAddons]
  );

  const [details, setDetails] = useState<MediaItem>(currentSourceItem);
  const [youMightAlsoLike, setYouMightAlsoLike] = useState<MediaItem[]>([]);
  const [trendingNow, setTrendingNow] = useState<MediaItem[]>([]);
  const [season, setSeason] = useState<number>(initialSeason);
  const [episode, setEpisode] = useState<number>(initialEpisode);
  const [episodes, setEpisodes] = useState<EpisodeInfo[]>([]);
  const [loadingEpisodes, setLoadingEpisodes] = useState<boolean>(false);
  const [logoFailed, setLogoFailed] = useState<boolean>(false);
  const [backdropLoaded, setBackdropLoaded] = useState<boolean>(false);
  const [backdropFailed, setBackdropFailed] = useState<boolean>(false);
  const [trailerStream, setTrailerStream] = useState<DirectTrailerStream | null>(
    null
  );
  const [hasConfirmedTrailerPlayback, setHasConfirmedTrailerPlayback] =
    useState<boolean>(false);
  const [isTrailerPaused, setIsTrailerPaused] = useState<boolean>(false);
  const [isTrailerMuted, setIsTrailerMuted] = useState<boolean>(true);
  const [playerOpen, setPlayerOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autoplay') === '1';
  });

  const [seasonMenuOpen, setSeasonMenuOpen] = useState<boolean>(false);
  const [userNavigatedEpisode, setUserNavigatedEpisode] = useState<boolean>(false);
  const [loadedEpisodeImgs, setLoadedEpisodeImgs] = useState<Record<string, boolean>>({});
  const [failedEpisodeImgs, setFailedEpisodeImgs] = useState<Record<string, boolean>>({});
  const [extractedPalette, setExtractedPalette] = useState<MediaThemePalette | null>(
    null
  );

  const resolvedTitleLogo = useResolvedTitleLogo(details, language);
  const effectiveLogoUrl = details.logoUrl || resolvedTitleLogo;

  const [stremioStreams, setStremioStreams] = useState<StremioStreamItem[]>([]);
  const [loadingStreams, setLoadingStreams] = useState<boolean>(false);
  const [selectedStream, setSelectedStream] =
    useState<StremioStreamItem | null>(null);
  const [soloProxyToken, setSoloProxyToken] = useState<string | null>(null);
  const [useProxyFallback, setUseProxyFallback] = useState<boolean>(false);
  const [compatHlsState, setCompatHlsState] = useState<{
    playlistUrl: string;
    startOffsetSec: number;
    mode: 'remux' | 'transcode-h264';
    sourceUrl: string;
  } | null>(null);
  const [compatHlsLoading, setCompatHlsLoading] = useState<boolean>(false);
  const [compatHlsError, setCompatHlsError] = useState<string | null>(null);

  const trailerVideoRef = useRef<HTMLVideoElement | null>(null);
  const trailerHlsRef = useRef<Hls | null>(null);
  const heroBackdropImgRef = useRef<HTMLImageElement>(null);
  const seasonMenuRef = useRef<HTMLDivElement>(null);
  const episodesScrollerRef = useRef<HTMLDivElement>(null);
  const compatRequestInFlightRef = useRef<boolean>(false);
  const compatLastOffsetRef = useRef<number>(-1);
  const latestDurationRef = useRef<number>(
    currentSourceItem.runtime ? currentSourceItem.runtime * 60 : 0
  );
  const lastPlayerTimeRef = useRef<number>(0);

  const latestDetailsRef = useRef<MediaItem>(currentSourceItem);
  const latestEpisodeNameRef = useRef<string | undefined>(undefined);
  const lastMediaKeyRef = useRef<string>('');
  const currentSeasonRef = useRef<number>(initialSeason);
  const currentEpisodeRef = useRef<number>(initialEpisode);
  const episodeRuntimeRef = useRef<number | null>(currentSourceItem.runtime ?? null);
  const onProgressUpdateRef = useRef(onProgressUpdate);
  const onPlaybackEndedRef = useRef(onPlaybackEnded);
  const subtitleLangRef = useRef<string>(subtitleLanguage);

  currentSeasonRef.current = season;
  currentEpisodeRef.current = episode;

  onProgressUpdateRef.current = onProgressUpdate;
  onPlaybackEndedRef.current = onPlaybackEnded;
  subtitleLangRef.current = subtitleLanguage;
  void autoSkipIntro;
  void dataUsage;

  const buildAuthHeaders = useCallback(async () => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (!devMode && getIdToken) {
      const idToken = await getIdToken().catch(() => null);
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
      }
    }
    return headers;
  }, [devMode, getIdToken]);

  const ensureSoloProxyToken = useCallback(async (): Promise<string | null> => {
    if (soloProxyToken) return soloProxyToken;
    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/stremio/proxy-token', {
        method: 'POST',
        headers,
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { token?: string };
      if (data.token) {
        setSoloProxyToken(data.token);
        return data.token;
      }
    } catch {
      // Ignore proxy token prefetch failure cleanly
    }
    return null;
  }, [soloProxyToken, buildAuthHeaders]);

  useEffect(() => {
    if (!playerOpen || soloProxyToken) return;
    void ensureSoloProxyToken();
  }, [playerOpen, soloProxyToken, ensureSoloProxyToken]);

  // Build deterministic fallback rails from curated catalog so recommendations are never empty
  const fallbackRails = useMemo(() => {
    const key = getMediaKey(details);
    const pool = isKids ? filterKidsSafeItems(CURATED_CATALOG) : CURATED_CATALOG;
    const others = pool.filter((entry) => getMediaKey(entry) !== key);
    const matching = others.filter(
      (entry) =>
        entry.mediaType === details.mediaType ||
        entry.genreIds.some((gid) => details.genreIds.includes(gid))
    );
    const mergedLike = [
      ...matching,
      ...others.filter((e) => !matching.includes(e)),
    ].slice(0, 12);
    const mergedTrending = [...others]
      .sort((a, b) => b.voteAverage - a.voteAverage)
      .slice(0, 12);
    return { mergedLike, mergedTrending };
  }, [details, isKids]);

  // Fetch full TMDB details + related rails whenever active item changes
  useEffect(() => {
    let active = true;
    const nextMediaKey = `${currentSourceItem.mediaType}:${currentSourceItem.id}`;
    const isNewMedia = lastMediaKeyRef.current !== nextMediaKey;
    lastMediaKeyRef.current = nextMediaKey;

    setDetails(currentSourceItem);
    latestDetailsRef.current = currentSourceItem;
    setLogoFailed(false);
    setBackdropLoaded(false);
    setBackdropFailed(false);
    setIsTrailerPaused(false);
    setIsTrailerMuted(true);
    setSeasonMenuOpen(false);
    setLoadedEpisodeImgs({});
    setFailedEpisodeImgs({});

    if (isNewMedia) {
      currentSeasonRef.current = initialSeason;
      currentEpisodeRef.current = initialEpisode;
      setSeason(initialSeason);
      setEpisode(initialEpisode);
      setUserNavigatedEpisode(false);
      latestDurationRef.current = currentSourceItem.runtime
        ? currentSourceItem.runtime * 60
        : 0;
      lastPlayerTimeRef.current = 0;
    }

    const detailsUrl = `/api/details/${currentSourceItem.mediaType}/${currentSourceItem.id}?lang=${encodeURIComponent(language)}${isKids ? '&kids=1' : ''}`;
    fetch(detailsUrl)
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            item?: MediaItem;
            youMightAlsoLike?: MediaItem[];
            trendingNow?: MediaItem[];
          } | null
        ) => {
          if (!active) return;
          if (data?.item) {
            const merged = {
              ...data.item,
              logoUrl: data.item.logoUrl ?? currentSourceItem.logoUrl,
              palette: data.item.palette ?? currentSourceItem.palette,
            };
            setDetails(merged);
            latestDetailsRef.current = merged;
            if (data.item.runtime && latestDurationRef.current <= 0) {
              latestDurationRef.current = data.item.runtime * 60;
            }
            if (data.item.mediaType === 'tv' && data.item.seasons?.length) {
              const clamped = clampSeasonAndEpisode(
                data.item.seasons,
                currentSeasonRef.current,
                currentEpisodeRef.current
              );
              setSeason((prev) =>
                prev === clamped.season ? prev : clamped.season
              );
              setEpisode((prev) =>
                prev === clamped.episode ? prev : clamped.episode
              );
            }
          }
          if (data?.youMightAlsoLike?.length) {
            setYouMightAlsoLike(
              isKids
                ? filterKidsSafeItems(data.youMightAlsoLike)
                : data.youMightAlsoLike
            );
          } else {
            setYouMightAlsoLike([]);
          }
          if (data?.trendingNow?.length) {
            setTrendingNow(
              isKids ? filterKidsSafeItems(data.trendingNow) : data.trendingNow
            );
          } else {
            setTrendingNow([]);
          }
        }
      )
      .catch(() => {
        // Keep currentSourceItem seamlessly on failure
      });

    return () => {
      active = false;
    };
  }, [currentSourceItem, initialSeason, initialEpisode, language, isKids]);

  // Fetch episodes for TV series
  useEffect(() => {
    if (details.mediaType !== 'tv') return;
    let active = true;
    setEpisodes([]);
    setLoadingEpisodes(true);

    const matchedSeason = details.seasons?.find(
      (s) => s.seasonNumber === season
    );
    const fallbackCount = matchedSeason?.episodeCount ?? 10;

    fetch(
      `/api/tv/${details.id}/season/${season}?lang=${encodeURIComponent(language)}`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data: SeasonEpisodesResponse | null) => {
        if (!active) return;
        if (data?.episodes && data.episodes.length > 0) {
          setEpisodes(data.episodes);
        } else {
          setEpisodes(
            buildFallbackEpisodes(
              season,
              fallbackCount,
              details.backdropUrl || details.posterUrl || null,
              details.voteAverage ?? null
            )
          );
        }
      })
      .catch(() => {
        if (!active) return;
        setEpisodes(
          buildFallbackEpisodes(
            season,
            fallbackCount,
            details.backdropUrl || details.posterUrl || null,
            details.voteAverage ?? null
          )
        );
      })
      .finally(() => {
        if (active) setLoadingEpisodes(false);
      });

    return () => {
      active = false;
    };
  }, [
    details.id,
    details.mediaType,
    details.seasons,
    details.backdropUrl,
    details.posterUrl,
    details.voteAverage,
    season,
    language,
  ]);

  // Query enabled Stremio addons (including FenixFlix) when player is opened
  useEffect(() => {
    if (!playerOpen) return;
    if (enabledStreamAddons.length === 0) {
      setStremioStreams([]);
      setSelectedStream(null);
      setLoadingStreams(false);
      return;
    }

    let cancelled = false;
    setLoadingStreams(true);
    setStremioStreams([]);
    setSelectedStream(null);

    fetch('/api/stremio/streams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mediaType: details.mediaType,
        tmdbId: details.id,
        imdbId: details.imdbId,
        title: details.title,
        originalTitle: details.originalTitle,
        releaseYear: details.releaseYear,
        episodeRuntime: episodeRuntimeRef.current ?? details.runtime ?? null,
        season,
        episode,
        addons: enabledStreamAddons.map((a) => ({
          id: a.id,
          name: a.name,
          baseUrl: a.baseUrl,
          idPrefixes: a.idPrefixes,
        })),
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: StremioStreamsResponse | null) => {
        if (cancelled || !data) return;
        const list = data.streams ?? [];
        setStremioStreams(list);
        setSelectedStream(
          pickPreferredPlayableStream(list, { includeTorrents: false }) ??
            pickPreferredPlayableStream(list, { includeTorrents: true })
        );
      })
      .catch(() => {
        if (cancelled) return;
        setStremioStreams([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingStreams(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    playerOpen,
    details.id,
    details.mediaType,
    details.imdbId,
    details.title,
    details.originalTitle,
    details.releaseYear,
    details.runtime,
    season,
    episode,
    enabledStreamAddons,
  ]);

  const highResBackdrop = useMemo(
    () =>
      upgradeTmdbBackdropToOriginal(details.backdropUrl) ||
      details.posterUrl ||
      null,
    [details.backdropUrl, details.posterUrl]
  );

  useEffect(() => {
    const img = heroBackdropImgRef.current;
    if (highResBackdrop && img && img.complete && img.naturalWidth > 0) {
      setBackdropLoaded(true);
    }
  }, [highResBackdrop]);

  // Dynamically extract an atmospheric per-title color theme from TMDB artwork
  useEffect(() => {
    const fallbackPalette = details.palette
      ? {
          from: details.palette.from,
          to: details.palette.to,
          accent: details.palette.to,
        }
      : buildDeterministicPalette(getMediaKey(details));

    setExtractedPalette(fallbackPalette);

    const artUrl = details.backdropUrl || details.posterUrl;
    if (!artUrl) return;

    let cancelled = false;
    const isTmdbUrl = /^https:\/\/image\.tmdb\.org\/t\/p\//i.test(artUrl);
    const thumbSrc = isTmdbUrl
      ? `/api/tmdb-thumb?url=${encodeURIComponent(artUrl)}`
      : artUrl;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      try {
        const w = 48;
        const h = 27;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        const derived = extractThemePaletteFromRgba(data, getMediaKey(details));
        setExtractedPalette(
          details.palette
            ? {
                from: details.palette.from,
                to: details.palette.to,
                accent: derived.accent,
              }
            : derived
        );
      } catch {
        // Keep seeded/deterministic fallback palette if canvas sampling is unavailable
      }
    };
    img.src = thumbSrc;

    return () => {
      cancelled = true;
    };
  }, [details.id, details.mediaType, details.backdropUrl, details.posterUrl, details.palette]);

  // Close season dropdown menu when clicking outside or pressing Escape
  useEffect(() => {
    if (!seasonMenuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (
        seasonMenuRef.current &&
        !seasonMenuRef.current.contains(event.target as Node)
      ) {
        setSeasonMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSeasonMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [seasonMenuOpen]);

  // Resolve direct HD MP4/HLS trailer (never a YouTube bot-walled iframe)
  useEffect(() => {
    if (playerOpen) {
      setTrailerStream(null);
      setHasConfirmedTrailerPlayback(false);
      return;
    }
    let active = true;
    setTrailerStream(null);
    setHasConfirmedTrailerPlayback(false);
    setIsTrailerPaused(false);
    setIsTrailerMuted(true);

    const params = new URLSearchParams({ lang: language });
    if (details.title) params.set('title', details.title);
    if (details.originalTitle) params.set('originalTitle', details.originalTitle);

    fetch(`/api/trailer/${details.mediaType}/${details.id}?${params.toString()}`)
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
        }
      })
      .catch(() => {
        // Keep high-res backdrop image visible seamlessly
      });

    return () => {
      active = false;
    };
  }, [
    playerOpen,
    details.id,
    details.mediaType,
    details.title,
    details.originalTitle,
    language,
  ]);

  useEffect(() => {
    const video = trailerVideoRef.current;
    if (!video || !trailerStream) return;

    if (trailerHlsRef.current) {
      trailerHlsRef.current.destroy();
      trailerHlsRef.current = null;
    }

    let cancelled = false;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;

    const startPlayback = () => {
      if (cancelled) return;
      video.muted = isTrailerMuted;
      if (!isTrailerPaused) {
        video.play().catch(() => {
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
        trailerHlsRef.current = hls;
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          if (!cancelled) startPlayback();
        });
        hls.on(Hls.Events.ERROR, (_event, errData) => {
          if (errData.fatal && !cancelled) {
            setHasConfirmedTrailerPlayback(false);
            hls.destroy();
            trailerHlsRef.current = null;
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
      if (trailerHlsRef.current) {
        trailerHlsRef.current.destroy();
        trailerHlsRef.current = null;
      }
      video.removeAttribute('src');
      video.load();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trailerStream]);

  const handleToggleTrailerPause = () => {
    setIsTrailerPaused((prev) => {
      const next = !prev;
      const video = trailerVideoRef.current;
      if (video && trailerStream) {
        if (next) video.pause();
        else video.play().catch(() => {});
      }
      return next;
    });
  };

  const handleToggleTrailerMute = () => {
    setIsTrailerMuted((prev) => {
      const next = !prev;
      const video = trailerVideoRef.current;
      if (video && trailerStream) {
        video.muted = next;
        if (!next) {
          video.volume = 1;
          if (!isTrailerPaused && video.paused) {
            video.play().catch(() => {});
          }
        }
      }
      return next;
    });
  };

  const seasonsList = useMemo(() => {
    if (details.seasons && details.seasons.length > 0) {
      return details.seasons;
    }
    return [{ seasonNumber: 1, name: 'Temporada 1', episodeCount: 10 }];
  }, [details.seasons]);

  const activeEpisodeInfo = episodes.find(
    (ep) => ep.episodeNumber === episode
  );
  latestDetailsRef.current = details;
  latestEpisodeNameRef.current = activeEpisodeInfo?.name;
  episodeRuntimeRef.current = activeEpisodeInfo?.runtime ?? details.runtime ?? null;

  const nextEpisodeTarget = useMemo(
    () =>
      resolveNextEpisodeTarget({
        mediaType: details.mediaType,
        currentSeason: season,
        currentEpisode: episode,
        episodes,
        seasons: seasonsList,
      }),
    [details.mediaType, season, episode, episodes, seasonsList]
  );

  const handleSeasonChange = (newSeason: number) => {
    setUserNavigatedEpisode(true);
    setSeason(newSeason);
    setEpisode(1);
  };

  const handleEpisodeSelect = (newEpisode: number, openPlayerNow = false) => {
    setUserNavigatedEpisode(true);
    setEpisode(newEpisode);
    if (openPlayerNow) {
      setPlayerOpen(true);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const handleAdvanceNextEpisode = useCallback(() => {
    if (!nextEpisodeTarget) return;
    setUserNavigatedEpisode(true);
    if (nextEpisodeTarget.season !== season) {
      setSeason(nextEpisodeTarget.season);
    }
    setEpisode(nextEpisodeTarget.episode);
    setPlayerOpen(true);
  }, [nextEpisodeTarget, season]);

  const handleStartPlayback = () => {
    setPlayerOpen(true);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenRelatedItem = (nextItem: MediaItem) => {
    setPlayerOpen(false);
    if (onSelectMedia) {
      onSelectMedia(nextItem);
    } else {
      setActiveItemOverride(nextItem);
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const selectedStreamPlayableUrl = getPlayableStreamUrl(selectedStream);
  const playerStreamIdentity = selectedStream
    ? `${details.mediaType}:${details.id}:s${season}:e${episode}:${selectedStream.uid}:${selectedStreamPlayableUrl ?? ''}`
    : '';
  const effectiveResumeTime =
    userNavigatedEpisode ||
    (details.mediaType === 'tv' &&
      (season !== initialSeason || episode !== initialEpisode))
      ? 0
      : initialResumeTime;

  useEffect(() => {
    setUseProxyFallback(false);
    setCompatHlsState(null);
    setCompatHlsError(null);
    compatLastOffsetRef.current = -1;
  }, [playerStreamIdentity]);

  const requestSoloCompatHls = useCallback(
    async (atSec: number) => {
      if (!selectedStreamPlayableUrl || compatRequestInFlightRef.current) return;
      const clampedStart = Math.max(0, Math.floor(atSec));
      if (
        compatHlsState &&
        compatHlsState.sourceUrl === selectedStreamPlayableUrl &&
        Math.abs(clampedStart - compatLastOffsetRef.current) < 4
      ) {
        return;
      }
      compatRequestInFlightRef.current = true;
      compatLastOffsetRef.current = clampedStart;
      setCompatHlsLoading(true);
      setCompatHlsError(null);
      try {
        const headers = await buildAuthHeaders();
        const res = await fetch('/api/stremio/compat-hls/start', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            sourceUrl: selectedStreamPlayableUrl,
            startSec: clampedStart,
          }),
        });
        const data = (await res.json()) as {
          playlistUrl?: string;
          startOffsetSec?: number;
          mode?: 'remux' | 'transcode-h264';
          error?: string;
        };
        if (!res.ok || !data.playlistUrl) {
          throw new Error(
            data.error || 'Não foi possível iniciar o modo compatível H.264.'
          );
        }
        setCompatHlsState({
          playlistUrl: data.playlistUrl,
          startOffsetSec: data.startOffsetSec ?? clampedStart,
          mode: data.mode ?? 'transcode-h264',
          sourceUrl: selectedStreamPlayableUrl,
        });
        setUseProxyFallback(false);
      } catch (err) {
        setCompatHlsError(
          err instanceof Error
            ? err.message
            : 'Falha ao iniciar o modo compatível H.264.'
        );
      } finally {
        compatRequestInFlightRef.current = false;
        setCompatHlsLoading(false);
      }
    },
    [selectedStreamPlayableUrl, compatHlsState, buildAuthHeaders]
  );

  const handleRequestSoloProxyFallback = useCallback(() => {
    setUseProxyFallback(true);
    void ensureSoloProxyToken();
  }, [ensureSoloProxyToken]);

  const handleRequestSoloCompatHlsFallback = useCallback(
    (atSec: number) => {
      void requestSoloCompatHls(atSec);
    },
    [requestSoloCompatHls]
  );

  const handleSoloCompatHlsSeekOutOfRange = useCallback(
    (targetSec: number) => {
      void requestSoloCompatHls(targetSec);
    },
    [requestSoloCompatHls]
  );

  const activeCompatHls =
    compatHlsState && compatHlsState.sourceUrl === selectedStreamPlayableUrl
      ? compatHlsState
      : null;

  const effectiveStremioUrl = useMemo(() => {
    if (!selectedStreamPlayableUrl) return '';
    if (activeCompatHls) {
      return activeCompatHls.playlistUrl;
    }
    return resolveSoloStremioPlaybackUrl({
      streamUrl: selectedStreamPlayableUrl,
      proxyAuthToken: soloProxyToken,
      pageProtocol:
        typeof window !== 'undefined' ? window.location.protocol : 'https:',
      forceProxy: useProxyFallback,
    });
  }, [
    selectedStreamPlayableUrl,
    activeCompatHls,
    soloProxyToken,
    useProxyFallback,
  ]);

  const isUsingSoloProxy =
    !activeCompatHls &&
    effectiveStremioUrl.startsWith('/api/stremio/stream-proxy');
  const isUsingSoloCompatHls = Boolean(activeCompatHls);

  const recommendedStream = useMemo(
    () => pickPreferredPlayableStream(stremioStreams, { includeTorrents: true }),
    [stremioStreams]
  );

  const runtimeText = formatRuntime(details.runtime);
  const localizedGenres = useMemo(() => {
    const mapped = details.genreIds
      .map((gid) => t.genres[gid])
      .filter(Boolean);
    return mapped.length > 0 ? mapped : details.genres;
  }, [details.genreIds, details.genres, t.genres]);
  const primaryGenre =
    localizedGenres[0] ||
    (details.mediaType === 'tv' ? t.seriesLabel : t.movieLabel);

  const awards = useMemo(() => resolveMediaAwards(details), [details]);
  const hasResumeProgress = initialResumeTime >= 5;
  const estimatedDurationSec =
    (details.runtime && details.runtime > 0 ? details.runtime * 60 : 5400);
  const resumeProgressPct = hasResumeProgress
    ? Math.min(96, Math.max(8, Math.round((initialResumeTime / estimatedDurationSec) * 100)))
    : 0;

  const tmdbPercent = Number.isFinite(details.voteAverage) && details.voteAverage > 0
    ? Math.min(99, Math.max(10, Math.round(details.voteAverage * 10)))
    : 74;
  const metacriticScore = Number.isFinite(details.voteAverage) && details.voteAverage > 0
    ? Math.min(97, Math.max(46, Math.round(details.voteAverage * 10 - 3)))
    : 72;

  const alsoLikeItems =
    youMightAlsoLike.length > 0 ? youMightAlsoLike : fallbackRails.mergedLike;
  const trendingItems =
    trendingNow.length > 0 ? trendingNow : fallbackRails.mergedTrending;

  const themePalette = useMemo<MediaThemePalette>(
    () =>
      extractedPalette ??
      (details.palette
        ? {
            from: details.palette.from,
            to: details.palette.to,
            accent: details.palette.to,
          }
        : buildDeterministicPalette(getMediaKey(details))),
    [extractedPalette, details]
  );
  const paletteFrom = themePalette.from;
  const paletteTo = themePalette.to;
  const themedSurfaceStyle = useMemo(
    () => ({
      backgroundColor: hexToRgba(themePalette.to, 0.18),
      borderColor: hexToRgba(themePalette.accent, 0.18),
    }),
    [themePalette]
  );
  const isCurrentSaved = watchlistKeys
    ? watchlistKeys.has(getMediaKey(details))
    : isSaved;

  return (
    <div
      data-testid="watch-view-root"
      data-theme-from={paletteFrom}
      data-theme-to={paletteTo}
      className="platform-theme-dark relative isolate mx-auto w-full max-w-5xl text-white"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[#0b0c11] transition-[background-image] duration-500"
        style={{
          backgroundImage: `radial-gradient(125% 540px at 50% 0%, ${hexToRgba(paletteTo, 0.54)} 0%, ${hexToRgba(paletteFrom, 0.42)} 48%, rgba(11, 12, 17, 0.98) 88%)`,
        }}
      />
      {playerOpen ? (
        <div className="space-y-5">
          {/* Player Top Utility Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              data-testid="player-back-to-details"
              onClick={() => setPlayerOpen(false)}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3.5 text-xs font-semibold text-white backdrop-blur-xl transition-colors hover:bg-white/[0.16] sm:text-sm"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Detalhes de {details.title}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {selectedStream &&
                selectedStreamPlayableUrl &&
                !isUsingSoloCompatHls && (
                  <button
                    type="button"
                    disabled={compatHlsLoading}
                    onClick={() =>
                      void requestSoloCompatHls(
                        Math.max(0, Math.floor(lastPlayerTimeRef.current || 0))
                      )
                    }
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/18 px-3 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-500/28 disabled:opacity-50"
                  >
                    {compatHlsLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Modo Compatível H.264</span>
                  </button>
                )}
            </div>
          </div>

          {compatHlsError && (
            <div
              role="status"
              className="rounded-2xl border border-amber-400/30 bg-amber-500/15 px-4 py-2.5 text-xs font-medium text-amber-200"
            >
              {compatHlsError}
            </div>
          )}

          {/* Custom Player powered by FenixFlix + Installed Stremio Addons */}
          <div className="relative min-h-[240px] aspect-video w-full overflow-hidden rounded-xl bg-black shadow-[0_20px_54px_rgba(0,0,0,0.65)] sm:min-h-0 sm:rounded-2xl">
              {selectedStream && selectedStreamPlayableUrl ? (
                <>
                  <StremioStreamPlayer
                    key={playerStreamIdentity}
                    streamIdentityKey={playerStreamIdentity}
                    src={effectiveStremioUrl}
                    creditsProbeUrl={selectedStreamPlayableUrl ?? undefined}
                    isHls={isUsingSoloCompatHls ? true : selectedStream.isHls}
                    poster={highResBackdrop}
                    title={
                      details.mediaType === 'tv'
                        ? `${details.title} · T${season} E${episode}`
                        : details.title
                    }
                    streamLabel={
                      isUsingSoloCompatHls
                        ? `${selectedStream.label} · H.264 Compatível`
                        : selectedStream.label
                    }
                    addonName={selectedStream.addonName}
                    resumeTime={effectiveResumeTime}
                    isUsingProxy={isUsingSoloProxy}
                    isUsingCompatHls={isUsingSoloCompatHls}
                    hlsStartOffsetSec={activeCompatHls?.startOffsetSec ?? 0}
                    addons={effectiveAddons}
                    streams={stremioStreams}
                    selectedStreamUid={selectedStream.uid}
                    loadingStreams={loadingStreams}
                    compatHlsLoading={compatHlsLoading}
                    nextEpisode={nextEpisodeTarget}
                    autoplayNextEpisode={autoplayNextEpisode}
                    onNextEpisode={handleAdvanceNextEpisode}
                    onSelectStream={(stream) => setSelectedStream(stream)}
                    onOpenManageAddons={onOpenSettings}
                    onTriggerCompatHls={() =>
                      void requestSoloCompatHls(
                        Math.max(0, Math.floor(lastPlayerTimeRef.current || 0))
                      )
                    }
                    onRequestProxyFallback={handleRequestSoloProxyFallback}
                    onRequestCompatHlsFallback={handleRequestSoloCompatHlsFallback}
                    onCompatHlsSeekOutOfRange={handleSoloCompatHlsSeekOutOfRange}
                    onProgress={(currentTime, duration) => {
                      lastPlayerTimeRef.current = currentTime;
                      onProgressUpdateRef.current({
                        media: details,
                        currentTime,
                        duration:
                          duration > 0 ? duration : latestDurationRef.current,
                        season,
                        episode,
                        episodeName: activeEpisodeInfo?.name,
                      });
                    }}
                    onEnded={() => {
                      onPlaybackEndedRef.current(details);
                    }}
                    aria-label={subtitleLangRef.current || undefined}
                  />
                  {compatHlsLoading && (
                    <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/75 px-4 text-center text-white backdrop-blur-sm">
                      <Loader2 className="h-8 w-8 animate-spin text-[#0a84ff]" />
                      <p className="mt-3 font-display text-sm font-semibold">
                        Preparando stream compatível H.264/AAC...
                      </p>
                      <p className="mt-1 max-w-sm text-xs text-white/75">
                        Convertendo no servidor para abrir sem travamentos.
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center px-6 text-center text-white">
                  {loadingStreams ? (
                    <>
                      <Loader2 className="h-7 w-7 animate-spin text-white/85" />
                      <p className="mt-3 text-sm font-medium">
                        Buscando streams na FenixFlix e addons instalados...
                      </p>
                    </>
                  ) : (
                    <>
                      <Puzzle className="h-8 w-8 text-white/70" />
                      <p className="mt-3 font-display text-base font-semibold">
                        {stremioStreams.length > 0
                          ? 'Selecione uma fonte na engrenagem do player'
                          : 'Nenhum stream encontrado nos addons ativos'}
                      </p>
                      <p className="mt-1 max-w-md text-xs text-white/70">
                        {recommendedStream
                          ? 'Inicie a opção recomendada ou alterne entre seus addons instalados pela engrenagem do player.'
                          : 'Verifique ou adicione novos addons nas configurações ou pela engrenagem do player.'}
                      </p>
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                        {recommendedStream && (
                          <button
                            type="button"
                            onClick={() => setSelectedStream(recommendedStream)}
                            className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-xs font-semibold text-[#111317] shadow-lg transition-transform hover:scale-[1.02]"
                          >
                            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                            <span>Reproduzir opção recomendada</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={onOpenSettings}
                          className="inline-flex h-10 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 text-xs font-medium text-white hover:bg-white/20"
                        >
                          <Puzzle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t.manageAddons}</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Concave Inverted Curved Hero Banner */}
          <div className="relative mx-auto w-full">
            <svg className="pointer-events-none absolute h-0 w-0" aria-hidden="true">
              <defs>
                <clipPath id={clipSvgId} clipPathUnits="objectBoundingBox">
                  <path d="M 0,0 L 1,0 L 1,0.955 C 1,0.988 0.986,0.996 0.96,0.992 Q 0.5,0.905 0.04,0.992 C 0.014,0.996 0,0.988 0,0.955 Z" />
                </clipPath>
              </defs>
            </svg>

            <div className="spotlight-banner-shadow relative">
              <div
                data-testid="watch-hero-banner"
                className="relative aspect-[16/8.6] w-full overflow-hidden rounded-t-[24px] bg-[#161820] sm:aspect-[16/7.4] sm:rounded-t-[28px] lg:aspect-[16/6.4] lg:max-h-[450px]"
                style={{ clipPath: `url(#${clipSvgId})` }}
              >
                {highResBackdrop && !backdropLoaded && !backdropFailed && (
                  <div
                    aria-hidden="true"
                    data-testid="watch-hero-mirror-shimmer"
                    className="mirror-shimmer pointer-events-none absolute inset-0 z-[1]"
                  />
                )}

                {highResBackdrop && !backdropFailed ? (
                  <img
                    ref={heroBackdropImgRef}
                    src={highResBackdrop}
                    alt={`Cena de ${details.title}`}
                    referrerPolicy="no-referrer"
                    onLoad={() => setBackdropLoaded(true)}
                    onError={() => setBackdropFailed(true)}
                    className={`relative z-[2] h-full w-full object-cover object-center transition-all duration-700 ${
                      backdropLoaded ? 'opacity-100' : 'opacity-0'
                    } ${isTrailerPaused ? 'scale-100' : 'scale-[1.02]'}`}
                  />
                ) : (
                  <div
                    className="h-full w-full"
                    style={{
                      background: `linear-gradient(135deg, ${paletteFrom} 0%, ${paletteTo} 100%)`,
                    }}
                  />
                )}

                {/* Direct HD MP4/HLS Trailer layer (overscan-cropped so 2.39:1 baked-in black letterbox bars never show) */}
                {trailerStream && (
                  <video
                    ref={trailerVideoRef}
                    data-testid="watch-hero-trailer-video"
                    playsInline
                    loop
                    muted={isTrailerMuted}
                    preload="auto"
                    disablePictureInPicture
                    onPlaying={() => {
                      if (trailerVideoRef.current && trailerVideoRef.current.videoWidth > 0) {
                        setHasConfirmedTrailerPlayback(true);
                      }
                    }}
                    onCanPlay={() => {
                      if (
                        trailerVideoRef.current &&
                        trailerVideoRef.current.videoWidth > 0 &&
                        !isTrailerPaused
                      ) {
                        setHasConfirmedTrailerPlayback(true);
                      }
                    }}
                    onError={() => setHasConfirmedTrailerPlayback(false)}
                    className={`pointer-events-none absolute inset-0 z-[3] h-full w-full scale-[1.44] object-cover object-center transition-opacity duration-700 sm:scale-[1.28] lg:scale-[1.18] ${
                      hasConfirmedTrailerPlayback && !isTrailerPaused
                        ? 'opacity-100'
                        : 'opacity-0'
                    }`}
                  />
                )}

                {/* Subtle cinematic edge vignette */}
                <div
                  className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-b from-black/20 via-transparent to-black/65"
                  aria-hidden="true"
                />

                {/* Translucent border rim */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-20 rounded-t-[24px] border-x border-t border-white/[0.18] sm:rounded-t-[28px]"
                  style={{
                    maskImage:
                      'linear-gradient(to bottom, #000 0%, #000 60%, rgba(0,0,0,0.4) 100%)',
                    WebkitMaskImage:
                      'linear-gradient(to bottom, #000 0%, #000 60%, rgba(0,0,0,0.4) 100%)',
                  }}
                />
                <svg
                  aria-hidden="true"
                  viewBox="0 0 1000 1000"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 z-20 h-full w-full"
                >
                  <defs>
                    <linearGradient
                      id={bottomBorderGradId}
                      x1="0%"
                      y1="0%"
                      x2="100%"
                      y2="0%"
                    >
                      <stop offset="0%" stopColor="rgba(255,255,255,0.18)" />
                      <stop offset="50%" stopColor="rgba(255,255,255,0.08)" />
                      <stop offset="100%" stopColor="rgba(255,255,255,0.18)" />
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

                {/* Top-right Circular Glass Trailer Controls */}
                <div className="absolute right-4 top-4 z-30 flex items-center gap-2 sm:right-5 sm:top-5">
                  <button
                    type="button"
                    data-testid="watch-hero-pause-btn"
                    onClick={handleToggleTrailerPause}
                    aria-label={isTrailerPaused ? 'Reproduzir prévia' : 'Pausar prévia'}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/45 bg-black/40 text-white backdrop-blur-md transition-colors hover:bg-black/65"
                  >
                    {isTrailerPaused ? (
                      <Play className="h-4 w-4 translate-x-[1px] fill-current" aria-hidden="true" />
                    ) : (
                      <Pause className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>

                  {trailerStream && hasConfirmedTrailerPlayback && (
                    <button
                      type="button"
                      data-testid="watch-hero-mute-btn"
                      onClick={handleToggleTrailerMute}
                      aria-label={isTrailerMuted ? 'Ativar som do trailer' : 'Silenciar trailer'}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/35 bg-black/40 text-white backdrop-blur-md transition-colors hover:bg-black/65"
                    >
                      {isTrailerMuted ? (
                        <VolumeX className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Centered Official Title Logo + Subtitle + Progress + Action Pills */}
            <div className="relative z-10 -mt-1 flex flex-col items-center px-2 pt-2 text-center">
              {effectiveLogoUrl && !logoFailed ? (
                <>
                  <h1 className="sr-only">{details.title}</h1>
                  <ProtectedTitleLogo
                    src={effectiveLogoUrl}
                    alt={details.title}
                    surface="dark"
                    onError={() => setLogoFailed(true)}
                    className="mx-auto max-h-14 w-auto max-w-[240px] sm:max-h-20 sm:max-w-[330px]"
                    fallback={
                      <span className="font-display max-w-lg text-2xl font-bold uppercase tracking-[0.08em] text-white sm:text-4xl">
                        {details.title}
                      </span>
                    }
                  />
                </>
              ) : (
                <h1
                  className="font-display max-w-lg text-2xl font-bold uppercase tracking-[0.08em] text-white sm:text-4xl"
                  style={{ textWrap: 'balance' }}
                >
                  {details.title}
                </h1>
              )}

              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-white/80 tabular-nums sm:text-sm">
                <span>{primaryGenre}</span>
                <span aria-hidden="true">·</span>
                <span>{details.releaseYear}</span>
                {runtimeText && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{runtimeText}</span>
                  </>
                )}
              </div>

              {hasResumeProgress && (
                <div className="mt-4 w-full max-w-md space-y-1.5">
                  <div
                    role="progressbar"
                    aria-valuenow={resumeProgressPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`Progresso salvo em ${formatPlaybackTimestamp(initialResumeTime)}`}
                    className="h-1 w-full overflow-hidden rounded-full bg-white/18"
                  >
                    <div
                      className="h-full rounded-full bg-[#e11d48]"
                      style={{ width: `${resumeProgressPct}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="mt-4 grid w-full max-w-md grid-cols-2 gap-3">
                <button
                  type="button"
                  data-testid="watch-hero-play-btn"
                  onClick={handleStartPlayback}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-[#111317] shadow-[0_8px_24px_rgba(0,0,0,0.35)] transition-transform hover:scale-[1.015] hover:bg-white/95 sm:h-12 sm:text-[15px]"
                >
                  <Play className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
                  <span>{hasResumeProgress ? 'Retomar' : t.watchNowButton}</span>
                </button>

                <button
                  type="button"
                  data-testid="watch-hero-mylist-btn"
                  onClick={() => onToggleWatchlist(details)}
                  aria-pressed={isCurrentSaved}
                  className="inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-white/20 bg-white/[0.14] px-3 text-[13px] font-semibold text-white backdrop-blur-xl transition-colors hover:bg-white/[0.22] sm:h-12 sm:gap-2 sm:px-4 sm:text-[15px]"
                >
                  {isCurrentSaved ? (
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
          </div>

          {/* Frosted Glass Summary Card (IMDb / Metacritic / TMDB Bar / Laurel Awards / Synopsis / Credits) */}
          <section
            aria-label={`Resumo de ${details.title}`}
            data-testid="watch-summary-card"
            style={themedSurfaceStyle}
            className="rounded-2xl border p-5 backdrop-blur-2xl sm:p-6"
          >
            <h2 className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
              {details.title}
            </h2>

            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-white/75 tabular-nums sm:text-sm">
              <span>{details.releaseYear}</span>
              {runtimeText && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{runtimeText}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>
                {details.status ||
                  (details.mediaType === 'tv' ? 'Em exibição' : 'Lançado')}
              </span>
              {localizedGenres.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{localizedGenres.slice(0, 3).join(', ')}</span>
                </>
              )}
            </div>

            {/* Ratings Strip */}
            <div className="mt-4 flex flex-wrap items-center gap-3.5 sm:gap-5">
              <div className="inline-flex items-center gap-1.5">
                <span className="rounded-[4px] bg-[#f5c518] px-1.5 py-0.5 font-sans text-[11px] font-black tracking-tight text-black">
                  IMDb
                </span>
                <span className="font-mono text-sm font-bold text-white tabular-nums">
                  {formatVoteAverage(details.voteAverage)}
                </span>
              </div>

              <div className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#1ec76b] font-sans text-xs font-black text-black"
                >
                  M
                </span>
                <span className="font-mono text-sm font-bold text-white tabular-nums">
                  {metacriticScore}
                </span>
              </div>

              <div className="inline-flex items-center gap-2">
                <div className="relative h-5 w-24 overflow-hidden rounded-full bg-white/15 sm:w-28">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#2dd4bf] to-[#06b6d4]"
                    style={{ width: `${tmdbPercent}%` }}
                  />
                  <span className="absolute inset-y-0 left-2 flex items-center font-sans text-[10px] font-black tracking-wider text-[#042f2e]">
                    TMDB
                  </span>
                </div>
                <span className="font-mono text-sm font-bold text-white tabular-nums">
                  {tmdbPercent}%
                </span>
              </div>
            </div>

            {awards && (
              <div className="mt-3.5 flex items-center gap-2.5">
                <AwardLaurelBadge
                  media={details}
                  className="h-9 w-11 sm:h-10 sm:w-12"
                />
                <p className="text-xs font-semibold text-white sm:text-sm">
                  {awards.wins} {awards.wins === 1 ? 'Vitória' : 'Vitórias'}
                  {awards.nominations
                    ? ` & ${awards.nominations} Indicações`
                    : awards.ceremony
                      ? ` · ${awards.ceremony}`
                      : ''}
                </p>
              </div>
            )}

            <p className="mt-3.5 max-w-[75ch] text-sm leading-relaxed text-white/85">
              {details.overview}
            </p>

            {(details.cast?.length || details.directorOrCreator) && (
              <div className="mt-4 space-y-1.5 border-t border-white/[0.08] pt-3.5 text-xs text-white/80 sm:text-sm">
                {details.cast && details.cast.length > 0 && (
                  <p>
                    <strong className="font-semibold text-white">Elenco:</strong>{' '}
                    {details.cast
                      .slice(0, 4)
                      .map((p) => p.name)
                      .join(', ')}
                  </p>
                )}
                {details.directorOrCreator && (
                  <p>
                    <strong className="font-semibold text-white">
                      {details.mediaType === 'tv'
                        ? `${t.creationLabel}:`
                        : `${t.directionLabel}:`}
                    </strong>{' '}
                    {details.directorOrCreator}
                  </p>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TV Seasons & Episodes Horizontal Carousel (Borderless section + frosted season pill dropdown) */}
      {details.mediaType === 'tv' && (
        <section
          aria-label="Seleção de temporada e episódio"
          data-testid="watch-episodes-section"
          className="mt-7 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3.5">
              <h2 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
                Episódios
              </h2>

              <div ref={seasonMenuRef} className="relative">
                <button
                  type="button"
                  data-testid="season-dropdown-trigger"
                  aria-haspopup="listbox"
                  aria-expanded={seasonMenuOpen}
                  onClick={() => setSeasonMenuOpen((prev) => !prev)}
                  className="inline-flex h-9 items-center gap-2 rounded-full border border-white/20 bg-white/[0.08] px-4 text-sm font-medium text-white backdrop-blur-xl transition-colors hover:bg-white/[0.15]"
                >
                  <span>
                    {seasonsList.find((s) => s.seasonNumber === season)?.name ||
                      `${t.seasonLabel} ${season}`}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 opacity-80 transition-transform duration-150 ${
                      seasonMenuOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {seasonMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Lista de temporadas"
                    data-testid="season-dropdown-menu"
                    className="absolute left-0 top-full z-40 mt-2 min-w-[210px] overflow-hidden rounded-2xl border border-white/[0.14] bg-[#141416]/95 p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.82)] backdrop-blur-2xl"
                  >
                    {seasonsList.map((s) => {
                      const isSelected = s.seasonNumber === season;
                      return (
                        <button
                          key={s.seasonNumber}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            handleSeasonChange(s.seasonNumber);
                            setSeasonMenuOpen(false);
                          }}
                          className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm transition-colors ${
                            isSelected
                              ? 'bg-white/[0.08] font-semibold text-[#e50914]'
                              : 'text-white/90 hover:bg-white/[0.06]'
                          }`}
                        >
                          <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center">
                            {isSelected && (
                              <Check className="h-4 w-4 text-[#e50914]" aria-hidden="true" />
                            )}
                          </span>
                          <span className="truncate">
                            {s.name || `${t.seasonLabel} ${s.seasonNumber}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {!loadingEpisodes && episodes.length > 2 && (
              <div className="hidden items-center gap-1.5 sm:flex">
                <button
                  type="button"
                  onClick={() =>
                    episodesScrollerRef.current?.scrollBy({
                      left: -340,
                      behavior: 'smooth',
                    })
                  }
                  aria-label="Rolar episódios para a esquerda"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-white backdrop-blur-md transition-colors hover:bg-white/[0.16]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    episodesScrollerRef.current?.scrollBy({
                      left: 340,
                      behavior: 'smooth',
                    })
                  }
                  aria-label="Rolar episódios para a direita"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-white backdrop-blur-md transition-colors hover:bg-white/[0.16]"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {loadingEpisodes ? (
            <div className="-mx-2 flex gap-4 overflow-hidden px-2 pb-1">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  style={themedSurfaceStyle}
                  className="w-[272px] shrink-0 space-y-3 rounded-2xl border p-3.5 sm:w-[300px]"
                >
                  <div className="mirror-shimmer aspect-video w-full rounded-xl" />
                  <div className="mirror-shimmer h-4 w-3/4 rounded-md" />
                  <div className="space-y-1.5">
                    <div className="mirror-shimmer h-3 w-full rounded" />
                    <div className="mirror-shimmer h-3 w-5/6 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div
              ref={episodesScrollerRef}
              data-testid="watch-episodes-carousel"
              className="no-scrollbar -mx-2 flex snap-x snap-mandatory gap-4 overflow-x-auto px-2 pb-2"
            >
              {episodes.map((ep) => {
                const isCurrent = ep.episodeNumber === episode;
                const epKey = `${season}:${ep.episodeNumber}`;
                const thumbUrl = ep.stillUrl || highResBackdrop;
                const showThumb = Boolean(thumbUrl) && !failedEpisodeImgs[epKey];
                const isThumbLoaded = Boolean(loadedEpisodeImgs[epKey]);
                const hasVoteBadge =
                  typeof ep.voteAverage === 'number' &&
                  Number.isFinite(ep.voteAverage) &&
                  ep.voteAverage > 0;

                return (
                  <button
                    key={ep.episodeNumber}
                    type="button"
                    data-testid={`episode-card-${ep.episodeNumber}`}
                    onClick={() => handleEpisodeSelect(ep.episodeNumber, !playerOpen)}
                    aria-current={isCurrent ? 'true' : undefined}
                    style={{
                      backgroundColor: hexToRgba(
                        themePalette.to,
                        isCurrent ? 0.34 : 0.22
                      ),
                      borderColor: isCurrent
                        ? hexToRgba(themePalette.accent, 0.58)
                        : hexToRgba(themePalette.accent, 0.2),
                    }}
                    className="group w-[272px] shrink-0 snap-start rounded-2xl border p-3.5 text-left backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 sm:w-[300px]"
                  >
                    <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black/45">
                      {showThumb && !isThumbLoaded && (
                        <div
                          aria-hidden="true"
                          className="mirror-shimmer pointer-events-none absolute inset-0"
                        />
                      )}
                      {showThumb ? (
                        <img
                          ref={(el) => {
                            if (
                              el?.complete &&
                              el.naturalWidth > 0 &&
                              !loadedEpisodeImgs[epKey]
                            ) {
                              setLoadedEpisodeImgs((prev) =>
                                prev[epKey] ? prev : { ...prev, [epKey]: true }
                              );
                            }
                          }}
                          src={thumbUrl!}
                          alt={`${ep.episodeNumber}. ${ep.name}`}
                          draggable={false}
                          referrerPolicy="no-referrer"
                          onLoad={() =>
                            setLoadedEpisodeImgs((prev) =>
                              prev[epKey] ? prev : { ...prev, [epKey]: true }
                            )
                          }
                          onError={() =>
                            setFailedEpisodeImgs((prev) => ({
                              ...prev,
                              [epKey]: true,
                            }))
                          }
                          className={`h-full w-full object-cover object-center transition-all duration-300 group-hover:scale-[1.03] ${
                            isThumbLoaded ? 'opacity-100' : 'opacity-0'
                          }`}
                        />
                      ) : (
                        <div
                          className="h-full w-full"
                          style={{
                            background: `linear-gradient(135deg, ${paletteFrom} 0%, ${paletteTo} 100%)`,
                          }}
                        />
                      )}

                      {hasVoteBadge && (
                        <div className="pointer-events-none absolute left-1/2 top-0 z-10 -translate-x-1/2 rounded-b-lg bg-[#20c9c3] px-2.5 py-0.5 text-[11px] font-bold tracking-tight text-[#042f2e] tabular-nums shadow-sm">
                          TMDB {ep.voteAverage!.toFixed(1)}
                        </div>
                      )}

                      {typeof ep.runtime === 'number' && ep.runtime > 0 && (
                        <span className="pointer-events-none absolute bottom-2 right-2 z-10 rounded-full bg-black/75 px-2.5 py-0.5 text-[11px] font-semibold text-white tabular-nums backdrop-blur-sm">
                          {ep.runtime} m
                        </span>
                      )}
                    </div>

                    <h3 className="font-display mt-3 line-clamp-1 text-sm font-bold tracking-tight text-white sm:text-[15px]">
                      {ep.episodeNumber}. {ep.name}
                    </h3>

                    <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-white/75 sm:text-[13px]">
                      {ep.overview || 'Sinopse indisponível para este episódio.'}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Mais Detalhes: 3 Frosted Glass Metadata Cards + Overlapping Circular Cast Portraits */}
      <section
        aria-label="Mais detalhes"
        data-testid="watch-more-details"
        className="mt-7 space-y-3.5"
      >
        <h2 className="font-display text-lg font-bold tracking-tight text-white">
          Mais Detalhes
        </h2>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {/* Card 1: Genres, Released, Status */}
          <div
            style={themedSurfaceStyle}
            className="space-y-3.5 rounded-2xl border p-5 backdrop-blur-2xl"
          >
            <div>
              <h3 className="text-xs font-semibold text-white">Gêneros</h3>
              <p className="mt-0.5 text-sm text-white/75">
                {localizedGenres.length > 0
                  ? localizedGenres.join(', ')
                  : 'Cinema'}
              </p>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-white">Lançamento</h3>
              <p className="mt-0.5 font-mono text-sm text-white/75 tabular-nums">
                {details.releaseDate || details.releaseYear}
              </p>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-white">Status</h3>
              <p className="mt-0.5 text-sm text-white/75">
                {details.status ||
                  (details.mediaType === 'tv' ? 'Em exibição' : 'Lançado')}
              </p>
            </div>
          </div>

          {/* Card 2: Language, Directed by, Studio */}
          <div
            style={themedSurfaceStyle}
            className="space-y-3.5 rounded-2xl border p-5 backdrop-blur-2xl"
          >
            <div>
              <h3 className="text-xs font-semibold text-white">Idioma</h3>
              <p className="mt-0.5 font-mono text-sm uppercase text-white/75">
                {(details.originalLanguage || 'EN').toUpperCase()}
              </p>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-white">
                {details.mediaType === 'tv'
                  ? t.creationLabel
                  : 'Direção'}
              </h3>
              <p className="mt-0.5 text-sm text-white/75">
                {details.directorOrCreator || 'Produção Original'}
              </p>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-white">Estúdio</h3>
              <p className="mt-0.5 text-sm text-white/75">
                {details.studios && details.studios.length > 0
                  ? details.studios.join(', ')
                  : 'Estúdios Parceiros REFLIX'}
              </p>
            </div>
          </div>

          {/* Card 3: Cast Names + Overlapping Circular Cast Portraits */}
          <div
            style={themedSurfaceStyle}
            className="flex flex-col justify-between space-y-4 rounded-2xl border p-5 backdrop-blur-2xl"
          >
            <div>
              <h3 className="text-xs font-semibold text-white">Elenco</h3>
              <p className="mt-1 text-sm leading-relaxed text-white/75">
                {details.cast && details.cast.length > 0
                  ? details.cast.map((p) => p.name).join(', ')
                  : 'Elenco principal disponível no player.'}
              </p>
            </div>

            {details.cast && details.cast.length > 0 && (
              <div
                data-testid="watch-cast-portraits"
                className="flex items-center -space-x-2.5 pt-1"
              >
                {details.cast.slice(0, 6).map((person) => (
                  <CastPortraitAvatar key={person.id} person={person} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Bottom 2:3 Poster Rails: Você Também Pode Gostar & Em Alta Agora */}
      {alsoLikeItems.length > 0 && (
        <section
          aria-label="Você também pode gostar"
          data-testid="watch-you-might-like"
          className="mt-8 space-y-3"
        >
          <h2 className="font-display text-lg font-bold tracking-tight text-white">
            Você Também Pode Gostar
          </h2>
          <div className="no-scrollbar -mx-2 flex gap-3.5 overflow-x-auto px-2 pb-1">
            {alsoLikeItems.map((entry) => (
              <div
                key={`like-${getMediaKey(entry)}`}
                className="w-[142px] shrink-0 sm:w-[164px]"
              >
                <MediaCard
                  item={entry}
                  isSaved={Boolean(watchlistKeys?.has(getMediaKey(entry)))}
                  onSelect={handleOpenRelatedItem}
                  onToggleWatchlist={onToggleWatchlist}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {trendingItems.length > 0 && (
        <section
          aria-label="Em alta agora"
          data-testid="watch-trending-now"
          className="mt-8 space-y-3"
        >
          <h2 className="font-display text-lg font-bold tracking-tight text-white">
            Em Alta Agora
          </h2>
          <div className="no-scrollbar -mx-2 flex gap-3.5 overflow-x-auto px-2 pb-1">
            {trendingItems.map((entry) => (
              <div
                key={`trend-${getMediaKey(entry)}`}
                className="w-[142px] shrink-0 sm:w-[164px]"
              >
                <MediaCard
                  item={entry}
                  isSaved={Boolean(watchlistKeys?.has(getMediaKey(entry)))}
                  onSelect={handleOpenRelatedItem}
                  onToggleWatchlist={onToggleWatchlist}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Bottom Floating Glass Back Pill */}
      <div className="mt-8 flex justify-center pt-2">
        <button
          type="button"
          data-testid="watch-sticky-back-button"
          onClick={onBack}
          className="inline-flex h-11 items-center gap-2 rounded-full border border-white/25 bg-[#1a1d26]/88 px-7 text-sm font-semibold text-white shadow-[0_14px_34px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.22)] backdrop-blur-2xl transition-transform hover:scale-[1.03] hover:bg-[#232734]/95"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Voltar</span>
        </button>
      </div>
    </div>
  );
}
