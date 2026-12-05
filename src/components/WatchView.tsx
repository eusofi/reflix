import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Copy,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  Play,
  Puzzle,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type {
  EpisodeInfo,
  MediaItem,
  PreferredPlayerSource,
  ProfileDataUsageTier,
  SeasonEpisodesResponse,
  StremioAddon,
  StremioAddonStreamStatus,
  StremioStreamItem,
  StremioStreamsResponse,
} from '../types/media';
import { AwardLaurelBadge } from './AwardLaurelBadge';
import { StremioStreamPlayer } from './StremioStreamPlayer';
import { ProtectedTitleLogo } from './ProtectedTitleLogo';
import { useResolvedTitleLogo } from '../utils/titleLogoCache';
import {
  formatPlaybackTimestamp,
  parseVidriftMessage,
  pickNextVidriftServer,
  type VidriftServerInfo,
} from '../utils/continueWatching';
import {
  getPlayableStreamUrl,
  pickPreferredPlayableStream,
} from '../utils/stremio';
import { resolveSoloStremioPlaybackUrl } from '../utils/streamPlayback';
import {
  buildFallbackEpisodes,
  buildVidriftEmbedUrl,
  clampSeasonAndEpisode,
  formatRuntime,
  formatVoteAverage,
} from '../utils/media';

interface WatchViewProps {
  item: MediaItem;
  isSaved: boolean;
  initialSeason?: number;
  initialEpisode?: number;
  initialResumeTime?: number;
  addons: StremioAddon[];
  preferredSource: PreferredPlayerSource;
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
  onBack: () => void;
}

export function WatchView({
  item: initialItem,
  isSaved,
  initialSeason = 1,
  initialEpisode = 1,
  initialResumeTime = 0,
  addons,
  preferredSource,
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
  onBack,
}: WatchViewProps) {
  const { language, t } = useLanguage();
  const enabledStreamAddons = useMemo(
    () =>
      addons.filter(
        (a) =>
          a.enabled &&
          (a.resources.length === 0 || a.resources.includes('stream'))
      ),
    [addons]
  );

  const hasEnabledCatalogOnlyAddons = useMemo(
    () =>
      enabledStreamAddons.length === 0 &&
      addons.some(
        (a) =>
          a.enabled &&
          a.resources.length > 0 &&
          !a.resources.includes('stream')
      ),
    [addons, enabledStreamAddons.length]
  );

  const [details, setDetails] = useState<MediaItem>(initialItem);
  const [season, setSeason] = useState<number>(initialSeason);
  const [episode, setEpisode] = useState<number>(initialEpisode);
  const [episodes, setEpisodes] = useState<EpisodeInfo[]>([]);
  const [loadingEpisodes, setLoadingEpisodes] = useState<boolean>(false);
  const [logoFailed, setLogoFailed] = useState<boolean>(false);
  const resolvedTitleLogo = useResolvedTitleLogo(details, language);
  const effectiveLogoUrl = details.logoUrl || resolvedTitleLogo;
  const [activeSource, setActiveSource] = useState<PreferredPlayerSource>(() =>
    preferredSource === 'stremio' && enabledStreamAddons.length > 0
      ? 'stremio'
      : 'vidrift'
  );
  const [stremioStreams, setStremioStreams] = useState<StremioStreamItem[]>([]);
  const [stremioStatuses, setStremioStatuses] = useState<
    StremioAddonStreamStatus[]
  >([]);
  const [loadingStreams, setLoadingStreams] = useState<boolean>(false);
  const [selectedStream, setSelectedStream] =
    useState<StremioStreamItem | null>(null);
  const [addonStreamFilter, setAddonStreamFilter] = useState<string>('all');
  const [visibleStreamLimit, setVisibleStreamLimit] = useState<number>(60);
  const [copiedUid, setCopiedUid] = useState<string | null>(null);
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
  const [resumeBannerTime, setResumeBannerTime] = useState<number | null>(
    initialResumeTime >= 5 ? Math.floor(initialResumeTime) : null
  );
  const [vidriftServers, setVidriftServers] = useState<VidriftServerInfo[]>([]);
  const [activeVidriftServer, setActiveVidriftServer] = useState<string | null>(
    null
  );
  const [vidriftPlaybackReady, setVidriftPlaybackReady] = useState<boolean>(false);
  const [vidriftIframeLoaded, setVidriftIframeLoaded] = useState<boolean>(false);
  const [vidriftStallMessage, setVidriftStallMessage] = useState<string | null>(
    null
  );
  const [vidriftReloadNonce, setVidriftReloadNonce] = useState<number>(0);

  const playerBoxRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const vidriftSnapshotRef = useRef<{
    key: string;
    title: string;
    posterUrl?: string;
  } | null>(null);
  const triedVidriftServersRef = useRef<Set<string>>(new Set());
  const vidriftReadyRef = useRef<boolean>(false);
  const vidriftServersRef = useRef<VidriftServerInfo[]>([]);
  const activeVidriftServerRef = useRef<string | null>(null);
  const pendingResumeRef = useRef<number | null>(
    initialResumeTime >= 5 ? Math.floor(initialResumeTime) : null
  );
  const resumeAttemptsRef = useRef<number>(0);
  const lastSkipAttemptAtRef = useRef<number>(0);
  const latestDurationRef = useRef<number>(
    initialItem.runtime ? initialItem.runtime * 60 : 0
  );
  const lastPlayerTimeRef = useRef<number>(0);

  const compatRequestInFlightRef = useRef<boolean>(false);
  const compatLastOffsetRef = useRef<number>(-1);

  const latestDetailsRef = useRef<MediaItem>(initialItem);
  const latestSeasonRef = useRef<number>(initialSeason);
  const latestEpisodeRef = useRef<number>(initialEpisode);
  const latestEpisodeNameRef = useRef<string | undefined>(undefined);
  const onProgressUpdateRef = useRef(onProgressUpdate);
  const onPlaybackEndedRef = useRef(onPlaybackEnded);
  const autoplayNextRef = useRef<boolean>(autoplayNextEpisode);
  const autoSkipIntroRef = useRef<boolean>(autoSkipIntro);
  const subtitleLangRef = useRef<string>(subtitleLanguage);
  const maxEpisodesRef = useRef<number>(1);

  onProgressUpdateRef.current = onProgressUpdate;
  onPlaybackEndedRef.current = onPlaybackEnded;
  autoplayNextRef.current = autoplayNextEpisode;
  autoSkipIntroRef.current = autoSkipIntro;
  subtitleLangRef.current = subtitleLanguage;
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
      // Ignore token prefetch failures cleanly
    }
    return null;
  }, [soloProxyToken, buildAuthHeaders]);

  // Pre-fetch solo stream proxy token whenever Stremio addons source is active
  useEffect(() => {
    if (activeSource !== 'stremio' || soloProxyToken) return;
    void ensureSoloProxyToken();
  }, [activeSource, soloProxyToken, ensureSoloProxyToken]);

  // Fetch full TMDB details (cast, runtime, seasons) when opening watch view
  useEffect(() => {
    let active = true;
    setDetails(initialItem);
    latestDetailsRef.current = initialItem;
    setLogoFailed(false);
    setSeason(initialSeason);
    setEpisode(initialEpisode);
    latestSeasonRef.current = initialSeason;
    latestEpisodeRef.current = initialEpisode;
    latestDurationRef.current = initialItem.runtime
      ? initialItem.runtime * 60
      : 0;
    lastPlayerTimeRef.current = 0;

    const resumeTarget =
      initialResumeTime >= 5 ? Math.floor(initialResumeTime) : null;
    pendingResumeRef.current = resumeTarget;
    resumeAttemptsRef.current = 0;
    lastSkipAttemptAtRef.current = 0;
    setResumeBannerTime(resumeTarget);

    fetch(
      `/api/details/${initialItem.mediaType}/${initialItem.id}?lang=${encodeURIComponent(language)}`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { item?: MediaItem } | null) => {
        if (!active || !data?.item) return;
        const merged = {
          ...data.item,
          logoUrl: data.item.logoUrl ?? initialItem.logoUrl,
        };
        setDetails(merged);
        latestDetailsRef.current = merged;
        if (data.item.runtime && latestDurationRef.current <= 0) {
          latestDurationRef.current = data.item.runtime * 60;
        }
        if (data.item.mediaType === 'tv' && data.item.seasons?.length) {
          const clamped = clampSeasonAndEpisode(
            data.item.seasons,
            initialSeason,
            initialEpisode
          );
          setSeason((prev) => (prev === clamped.season ? prev : clamped.season));
          setEpisode((prev) =>
            prev === clamped.episode ? prev : clamped.episode
          );
        }
      })
      .catch(() => {
        // Keep initialItem seamlessly on failure
      });

    return () => {
      active = false;
    };
  }, [initialItem, initialSeason, initialEpisode, initialResumeTime, language]);

  // Fetch episodes for the active season when watching a TV series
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
          setEpisodes(buildFallbackEpisodes(season, fallbackCount));
        }
      })
      .catch(() => {
        if (!active) return;
        setEpisodes(buildFallbackEpisodes(season, fallbackCount));
      })
      .finally(() => {
        if (active) setLoadingEpisodes(false);
      });

    return () => {
      active = false;
    };
  }, [details.id, details.mediaType, details.seasons, season, language]);

  // Query enabled Stremio stream addons whenever Stremio source is active
  useEffect(() => {
    if (activeSource !== 'stremio') return;
    if (enabledStreamAddons.length === 0) {
      setStremioStreams([]);
      setStremioStatuses([]);
      setSelectedStream(null);
      setLoadingStreams(false);
      return;
    }

    let cancelled = false;
    setLoadingStreams(true);
    setStremioStreams([]);
    setStremioStatuses([]);
    setSelectedStream(null);
    setAddonStreamFilter('all');
    setVisibleStreamLimit(60);

    fetch('/api/stremio/streams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mediaType: details.mediaType,
        tmdbId: details.id,
        imdbId: details.imdbId,
        title: details.title,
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
        setStremioStatuses(data.statuses ?? []);
        setSelectedStream(
          pickPreferredPlayableStream(list, { includeTorrents: false })
        );
      })
      .catch(() => {
        if (cancelled) return;
        setStremioStreams([]);
        setStremioStatuses([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingStreams(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeSource,
    details.id,
    details.mediaType,
    details.imdbId,
    details.title,
    season,
    episode,
    enabledStreamAddons,
  ]);

  const seasonsList = useMemo(() => {
    if (details.seasons && details.seasons.length > 0) {
      return details.seasons;
    }
    return [{ seasonNumber: 1, name: 'Temporada 1', episodeCount: 10 }];
  }, [details.seasons]);

  // Freeze VidRift title & poster per media item so resolving /api/details never remounts the iframe mid-stream load
  const currentMediaKey = `${initialItem.mediaType}:${initialItem.id}`;
  if (!vidriftSnapshotRef.current || vidriftSnapshotRef.current.key !== currentMediaKey) {
    const posterHttps =
      initialItem.backdropUrl?.startsWith('https://')
        ? initialItem.backdropUrl
        : initialItem.posterUrl?.startsWith('https://')
          ? initialItem.posterUrl
          : undefined;
    vidriftSnapshotRef.current = {
      key: currentMediaKey,
      title: initialItem.title,
      posterUrl: posterHttps,
    };
  }
  const vidriftTitleSnapshot = vidriftSnapshotRef.current.title;
  const vidriftPosterSnapshot = vidriftSnapshotRef.current.posterUrl;

  const embedUrl = useMemo(() => {
    return buildVidriftEmbedUrl({
      mediaType: initialItem.mediaType,
      tmdbId: initialItem.id,
      season,
      episode,
      title: vidriftTitleSnapshot,
      brandColor: '007aff',
      posterUrl: vidriftPosterSnapshot,
    });
  }, [
    initialItem.mediaType,
    initialItem.id,
    season,
    episode,
    vidriftTitleSnapshot,
    vidriftPosterSnapshot,
  ]);

  const activeEpisodeInfo = episodes.find(
    (ep) => ep.episodeNumber === episode
  );
  latestDetailsRef.current = details;
  latestSeasonRef.current = season;
  latestEpisodeRef.current = episode;
  latestEpisodeNameRef.current = activeEpisodeInfo?.name;

  // Reset VidRift server tracking cleanly whenever media, episode, source, or manual reload changes
  useEffect(() => {
    setVidriftServers([]);
    vidriftServersRef.current = [];
    setActiveVidriftServer(null);
    activeVidriftServerRef.current = null;
    triedVidriftServersRef.current = new Set();
    vidriftReadyRef.current = false;
    setVidriftPlaybackReady(false);
    setVidriftIframeLoaded(false);
    setVidriftStallMessage(null);
  }, [
    initialItem.id,
    initialItem.mediaType,
    season,
    episode,
    activeSource,
    vidriftReloadNonce,
  ]);

  // Auto-failover watchdog if the active official server hangs in loading state
  useEffect(() => {
    if (
      activeSource !== 'vidrift' ||
      !vidriftIframeLoaded ||
      vidriftPlaybackReady
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      if (vidriftReadyRef.current) return;
      const next = pickNextVidriftServer(
        vidriftServersRef.current,
        triedVidriftServersRef.current,
        activeVidriftServerRef.current
      );
      if (next) {
        triedVidriftServersRef.current.add(next.value.toLowerCase());
        activeVidriftServerRef.current = next.value;
        setActiveVidriftServer(next.value);
        setVidriftStallMessage(
          `Servidor atual demorando para carregar. Alternando para ${next.label}...`
        );
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'vidrift:set', server: next.value },
          'https://embed.vidrift.net'
        );
      } else {
        setVidriftStallMessage(
          'Os servidores oficiais estão lentos para este título no momento. Troque de servidor abaixo, recarregue ou tente os Addons Stremio.'
        );
      }
    }, 10_000);

    return () => window.clearTimeout(timer);
  }, [
    activeSource,
    vidriftIframeLoaded,
    vidriftPlaybackReady,
    activeVidriftServer,
    vidriftServers.length,
    vidriftReloadNonce,
  ]);

  // Listen for real VidRift postMessage playback telemetry & commands
  useEffect(() => {
    const sendToPlayer = (msg: Record<string, unknown>) => {
      iframeRef.current?.contentWindow?.postMessage(
        msg,
        'https://embed.vidrift.net'
      );
    };

    const handleFullscreenChange = () => {
      const box = playerBoxRef.current;
      if (!box) return;
      sendToPlayer({
        type: 'vidrift:fullscreen-state',
        fullscreen: document.fullscreenElement === box,
      });
    };

    const handleMessage = (event: MessageEvent) => {
      const parsed = parseVidriftMessage(event.origin, event.data);
      if (!parsed) return;

      const currentMedia = latestDetailsRef.current;
      if (parsed.tmdbId && parsed.tmdbId !== currentMedia.id) {
        return;
      }

      if (parsed.duration && parsed.duration > 0) {
        latestDurationRef.current = parsed.duration;
      }

      if (parsed.type === 'vidrift:providers') {
        if (parsed.servers) {
          vidriftServersRef.current = parsed.servers;
          setVidriftServers(parsed.servers);
        }
        if (parsed.currentServer) {
          triedVidriftServersRef.current.add(parsed.currentServer.toLowerCase());
          activeVidriftServerRef.current = parsed.currentServer;
          setActiveVidriftServer(parsed.currentServer);
        }
        return;
      }

      if (parsed.type === 'vidrift:provider-picked') {
        if (parsed.currentServer) {
          triedVidriftServersRef.current.add(parsed.currentServer.toLowerCase());
          activeVidriftServerRef.current = parsed.currentServer;
          setActiveVidriftServer(parsed.currentServer);
        }
        return;
      }

      if (parsed.type === 'vidrift:error') {
        const next = pickNextVidriftServer(
          vidriftServersRef.current,
          triedVidriftServersRef.current,
          activeVidriftServerRef.current
        );
        if (next) {
          triedVidriftServersRef.current.add(next.value.toLowerCase());
          activeVidriftServerRef.current = next.value;
          setActiveVidriftServer(next.value);
          setVidriftStallMessage(
            `Servidor indisponível. Alternando para ${next.label}...`
          );
          sendToPlayer({ type: 'vidrift:set', server: next.value });
        } else {
          setVidriftStallMessage(
            parsed.reason ||
              'Não foi possível iniciar este servidor oficial. Tente outro servidor abaixo ou recarregue.'
          );
        }
        return;
      }

      if (parsed.type === 'vidrift:fullscreen') {
        const box = playerBoxRef.current;
        if (!box) return;
        const isFs = document.fullscreenElement === box;
        if (!isFs && typeof box.requestFullscreen === 'function') {
          void box
            .requestFullscreen()
            .then(() => {
              sendToPlayer({ type: 'vidrift:fullscreen-state', fullscreen: true });
            })
            .catch(() => {});
        } else if (isFs && typeof document.exitFullscreen === 'function') {
          void document
            .exitFullscreen()
            .then(() => {
              sendToPlayer({
                type: 'vidrift:fullscreen-state',
                fullscreen: false,
              });
            })
            .catch(() => {});
        }
        return;
      }

      if (parsed.type === 'vidrift:ended') {
        pendingResumeRef.current = null;
        setResumeBannerTime(null);
        if (
          currentMedia.mediaType === 'tv' &&
          autoplayNextRef.current &&
          latestEpisodeRef.current < maxEpisodesRef.current
        ) {
          setEpisode(latestEpisodeRef.current + 1);
        } else {
          onPlaybackEndedRef.current(currentMedia);
        }
        return;
      }

      if (parsed.type === 'vidrift:episode' && parsed.season && parsed.episode) {
        pendingResumeRef.current = null;
        setResumeBannerTime(null);
        setSeason(parsed.season);
        setEpisode(parsed.episode);
        return;
      }

      if (
        parsed.type === 'vidrift:command-error' &&
        parsed.command === 'vidrift:skip' &&
        parsed.reason === 'not-ready'
      ) {
        // Stream not ready yet; allow retry on next progress/unpaused event
        return;
      }

      if (
        parsed.type === 'vidrift:progress' ||
        parsed.type === 'vidrift:state' ||
        parsed.type === 'vidrift:paused' ||
        parsed.type === 'vidrift:unpaused'
      ) {
        const streamLoaded =
          parsed.type === 'vidrift:unpaused' ||
          (parsed.currentTime ?? 0) > 0 ||
          (parsed.duration ?? 0) > 0;
        if (streamLoaded && !vidriftReadyRef.current) {
          vidriftReadyRef.current = true;
          setVidriftPlaybackReady(true);
          setVidriftStallMessage(null);
        }

        const playerTime = parsed.currentTime ?? lastPlayerTimeRef.current;
        if (parsed.currentTime !== undefined) {
          lastPlayerTimeRef.current = parsed.currentTime;
        }

        // Attempt real resume seek once the stream is ready
        const pendingTarget = pendingResumeRef.current;
        if (pendingTarget !== null && pendingTarget >= 5) {
          const streamReady =
            parsed.type === 'vidrift:progress' ||
            parsed.type === 'vidrift:unpaused' ||
            (parsed.type === 'vidrift:state' && (parsed.duration ?? 0) > 0);

          if (streamReady) {
            if (Math.abs(pendingTarget - playerTime) <= 15) {
              pendingResumeRef.current = null;
              setResumeBannerTime(null);
            } else if (
              resumeAttemptsRef.current < 3 &&
              Date.now() - lastSkipAttemptAtRef.current > 1500
            ) {
              const delta = Math.round(pendingTarget - playerTime);
              if (Math.abs(delta) > 5) {
                sendToPlayer({ type: 'vidrift:skip', seconds: delta });
                resumeAttemptsRef.current += 1;
                lastSkipAttemptAtRef.current = Date.now();
              }
            } else if (resumeAttemptsRef.current >= 3) {
              pendingResumeRef.current = null;
            }
          }
          return;
        }

        // Persist real playback timestamp to Continue Watching
        if (parsed.currentTime !== undefined) {
          onProgressUpdateRef.current({
            media: currentMedia,
            currentTime: parsed.currentTime,
            duration: latestDurationRef.current || parsed.duration,
            season: latestSeasonRef.current,
            episode: latestEpisodeRef.current,
            episodeName: latestEpisodeNameRef.current,
          });
        }
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('message', handleMessage);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('message', handleMessage);
    };
  }, []);

  const maxEpisodesInSeason = Math.max(
    1,
    episodes.length ||
      seasonsList.find((s) => s.seasonNumber === season)?.episodeCount ||
      1
  );
  maxEpisodesRef.current = maxEpisodesInSeason;

  const handleSeasonChange = (newSeason: number) => {
    pendingResumeRef.current = null;
    setResumeBannerTime(null);
    setSeason(newSeason);
    setEpisode(1);
  };

  const handleEpisodeSelect = (newEpisode: number) => {
    pendingResumeRef.current = null;
    setResumeBannerTime(null);
    setEpisode(newEpisode);
  };

  const handleManualJumpToResume = () => {
    if (!resumeBannerTime) return;
    const delta = Math.round(resumeBannerTime - lastPlayerTimeRef.current);
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'vidrift:skip', seconds: delta },
      'https://embed.vidrift.net'
    );
    pendingResumeRef.current = null;
    setResumeBannerTime(null);
  };

  const handleRestartFromBeginning = () => {
    pendingResumeRef.current = null;
    setResumeBannerTime(null);
    if (lastPlayerTimeRef.current > 5) {
      iframeRef.current?.contentWindow?.postMessage(
        { type: 'vidrift:skip', seconds: -Math.floor(lastPlayerTimeRef.current) },
        'https://embed.vidrift.net'
      );
    }
  };

  const runtimeText = formatRuntime(details.runtime);
  const selectedStreamPlayableUrl = getPlayableStreamUrl(selectedStream);

  // Reset solo proxy/compat fallbacks when user switches to a different Stremio stream
  useEffect(() => {
    setUseProxyFallback(false);
    setCompatHlsState(null);
    setCompatHlsError(null);
    compatLastOffsetRef.current = -1;
  }, [selectedStream?.uid]);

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
  const streamAddonTabs = useMemo(() => {
    const seen = new Map<string, number>();
    for (const s of stremioStreams) {
      seen.set(s.addonName, (seen.get(s.addonName) ?? 0) + 1);
    }
    return Array.from(seen.entries()).map(([name, count]) => ({ name, count }));
  }, [stremioStreams]);
  const filteredStremioStreams = useMemo(
    () =>
      addonStreamFilter === 'all'
        ? stremioStreams
        : stremioStreams.filter((s) => s.addonName === addonStreamFilter),
    [stremioStreams, addonStreamFilter]
  );
  const displayedStremioStreams = useMemo(
    () => filteredStremioStreams.slice(0, visibleStreamLimit),
    [filteredStremioStreams, visibleStreamLimit]
  );

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="glass-panel inline-flex h-9 items-center gap-2 rounded-xl px-3.5 text-sm font-medium text-[#1d1d1f] transition-colors hover:bg-white/85 focus-visible:outline-2 focus-visible:outline-[#007aff] dark:text-[#f5f5f7] dark:hover:bg-white/[0.12] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t.backToCatalog}</span>
        </button>

        <div className="flex items-center gap-3">
          <span className="font-mono text-xs text-[#6e6e73] tabular-nums dark:text-[#98989d]">
            TMDB #{details.id}
          </span>
          <button
            type="button"
            onClick={() => onToggleWatchlist(details)}
            aria-pressed={isSaved}
            className={`inline-flex h-9 items-center gap-2 rounded-xl border px-3.5 text-sm font-medium backdrop-blur-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#007aff] ${
              isSaved
                ? 'border-[#007aff]/30 bg-[#007aff]/15 text-[#0066cc] dark:border-[#0a84ff]/35 dark:bg-[#0a84ff]/25 dark:text-[#70b5ff]'
                : 'border-black/[0.08] bg-white/60 text-[#3a3a3c] hover:bg-white/85 dark:border-white/[0.12] dark:bg-white/[0.08] dark:text-[#d1d1d6] dark:hover:bg-white/[0.14]'
            }`}
          >
            {isSaved ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>{t.inMyListButton}</span>
              </>
            ) : (
              <>
                <Bookmark className="h-4 w-4" aria-hidden="true" />
                <span>{t.addToListButton}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Source / Addon Switcher */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#6e6e73] dark:text-[#98989d]">
            {t.sourceLabel}:
          </span>
          <div
            role="group"
            aria-label={t.sourceLabel}
            className="flex items-center gap-1 rounded-xl border border-black/[0.06] bg-black/[0.03] p-1 dark:border-white/[0.08] dark:bg-white/[0.04]"
          >
            <button
              type="button"
              onClick={() => setActiveSource('vidrift')}
              className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeSource === 'vidrift'
                  ? 'glass-active-pill text-[#1d1d1f] dark:text-[#f2f3f5]'
                  : 'text-[#6e6e73] hover:text-[#1d1d1f] dark:text-[#98989d] dark:hover:text-[#f2f3f5]'
              }`}
            >
              VidRift
            </button>
            <button
              type="button"
              onClick={() => setActiveSource('stremio')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeSource === 'stremio'
                  ? 'glass-active-pill text-[#1d1d1f] dark:text-[#f2f3f5]'
                  : 'text-[#6e6e73] hover:text-[#1d1d1f] dark:text-[#98989d] dark:hover:text-[#f2f3f5]'
              }`}
            >
              <span>Addons Stremio</span>
              <span className="font-mono text-[11px] opacity-75 tabular-nums">
                {enabledStreamAddons.length}
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeSource === 'stremio' &&
            selectedStream &&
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
                className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/12 px-3 text-xs font-medium text-amber-700 transition-colors hover:bg-amber-500/20 disabled:opacity-50 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-300 whitespace-nowrap shrink-0"
              >
                {compatHlsLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Modo Compatível H.264</span>
              </button>
            )}

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-black/[0.08] bg-white/55 px-3 text-xs font-medium text-[#1d1d1f] transition-colors hover:bg-white/85 dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#d1d1d6] dark:hover:bg-white/[0.12] whitespace-nowrap shrink-0"
          >
            <Puzzle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.manageAddons}</span>
          </button>
        </div>
      </div>

      {compatHlsError && (
        <div
          role="status"
          className="rounded-2xl border border-amber-500/30 bg-amber-500/12 px-4 py-2 text-xs font-medium text-amber-700 dark:text-amber-300"
        >
          {compatHlsError}
        </div>
      )}

      {/* Player Container */}
      <div className="glass-panel overflow-hidden rounded-2xl p-1.5">
        <div
          ref={playerBoxRef}
          className="relative min-h-[260px] aspect-video sm:min-h-0 w-full overflow-hidden rounded-xl bg-black"
        >
          {activeSource === 'vidrift' ? (
            <iframe
              ref={iframeRef}
              key={`${embedUrl}#r${vidriftReloadNonce}`}
              src={embedUrl}
              title={`Player de ${vidriftTitleSnapshot}`}
              onLoad={() => {
                setVidriftIframeLoaded(true);
                const win = iframeRef.current?.contentWindow;
                win?.postMessage(
                  { type: 'vidrift:init' },
                  'https://embed.vidrift.net'
                );
                win?.postMessage(
                  { type: 'vidrift:get-state' },
                  'https://embed.vidrift.net'
                );
              }}
              className="absolute inset-0 h-full w-full border-0"
              allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          ) : selectedStream && selectedStreamPlayableUrl ? (
            <>
              <StremioStreamPlayer
                key={selectedStream.uid}
                streamIdentityKey={selectedStream.uid}
                src={effectiveStremioUrl}
                isHls={isUsingSoloCompatHls ? true : selectedStream.isHls}
                poster={details.backdropUrl || details.posterUrl}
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
                resumeTime={initialResumeTime}
                isUsingProxy={isUsingSoloProxy}
                isUsingCompatHls={isUsingSoloCompatHls}
                hlsStartOffsetSec={activeCompatHls?.startOffsetSec ?? 0}
                onRequestProxyFallback={handleRequestSoloProxyFallback}
                onRequestCompatHlsFallback={handleRequestSoloCompatHlsFallback}
                onCompatHlsSeekOutOfRange={handleSoloCompatHlsSeekOutOfRange}
                onProgress={(currentTime, duration) => {
                  lastPlayerTimeRef.current = currentTime;
                  onProgressUpdateRef.current({
                    media: details,
                    currentTime,
                    duration: duration > 0 ? duration : latestDurationRef.current,
                    season,
                    episode,
                    episodeName: activeEpisodeInfo?.name,
                  });
                }}
                onEnded={() => {
                  if (
                    details.mediaType === 'tv' &&
                    autoplayNextEpisode &&
                    episode < maxEpisodesInSeason
                  ) {
                    handleEpisodeSelect(episode + 1);
                  } else {
                    onPlaybackEndedRef.current(details);
                  }
                }}
                aria-label={subtitleLangRef.current || undefined}
              />
              {compatHlsLoading && (
                <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/70 px-4 text-center text-white backdrop-blur-sm">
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
                  <Loader2 className="h-7 w-7 animate-spin text-white/80" />
                  <p className="mt-3 text-sm font-medium">
                    Buscando streams nos addons Stremio instalados...
                  </p>
                </>
              ) : enabledStreamAddons.length === 0 ? (
                <>
                  <Puzzle className="h-8 w-8 text-white/70" />
                  <p className="mt-3 font-display text-base font-semibold">
                    Nenhum addon de stream ativo
                  </p>
                  <p className="mt-1 max-w-md text-xs text-white/70">
                    {hasEnabledCatalogOnlyAddons
                      ? 'Os addons ativos fornecem apenas catálogo/metadados. Instale um addon com suporte a streams nas configurações.'
                      : 'Instale qualquer addon de stream compatível com Stremio nas configurações para reproduzir por fontes alternativas.'}
                  </p>
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="mt-4 inline-flex h-9 items-center gap-2 rounded-xl bg-[#007aff] px-4 text-xs font-medium text-white hover:bg-[#0062cc]"
                  >
                    <Puzzle className="h-3.5 w-3.5" />
                    <span>Instalar addon Stremio</span>
                  </button>
                </>
              ) : (
                <>
                  <p className="font-display text-base font-semibold">
                    {stremioStreams.length > 0
                      ? 'Selecione uma opção na lista abaixo'
                      : 'Nenhum stream encontrado nos addons ativos'}
                  </p>
                  <p className="mt-1 max-w-md text-xs text-white/70">
                    {recommendedStream
                      ? 'Clique em Assistir em qualquer opção abaixo (inclusive Torrentio) ou inicie a opção recomendada.'
                      : stremioStreams.length > 0
                        ? 'Este título retornou apenas links externos. Escolha abaixo ou volte para o VidRift.'
                        : 'Verifique os addons instalados ou alterne para o player VidRift acima.'}
                  </p>
                  {recommendedStream && (
                    <button
                      type="button"
                      onClick={() => setSelectedStream(recommendedStream)}
                      className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-xs font-semibold text-[#111317] shadow-lg transition-transform hover:scale-[1.02] hover:bg-white/90"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      <span>Reproduzir opção recomendada</span>
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {activeSource === 'vidrift' && (
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded-xl px-2.5 py-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-medium text-[#6e6e73] dark:text-[#98989d]">
                Servidores oficiais:
              </span>
              {vidriftServers.length > 0 ? (
                vidriftServers.map((srv) => {
                  const isActive =
                    activeVidriftServer?.toLowerCase() ===
                    srv.value.toLowerCase();
                  const isFailed =
                    srv.state === 'failed' || srv.state === 'unavailable';
                  return (
                    <button
                      key={srv.value}
                      type="button"
                      onClick={() => {
                        triedVidriftServersRef.current.add(
                          srv.value.toLowerCase()
                        );
                        activeVidriftServerRef.current = srv.value;
                        setActiveVidriftServer(srv.value);
                        vidriftReadyRef.current = false;
                        setVidriftPlaybackReady(false);
                        setVidriftStallMessage(null);
                        iframeRef.current?.contentWindow?.postMessage(
                          { type: 'vidrift:set', server: srv.value },
                          'https://embed.vidrift.net'
                        );
                      }}
                      className={`inline-flex h-7 items-center rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-[#007aff] text-white'
                          : isFailed
                            ? 'bg-black/[0.04] text-[#8e8e93] line-through dark:bg-white/[0.04] dark:text-[#636366]'
                            : 'bg-black/[0.06] text-[#3a3a3c] hover:bg-black/[0.11] dark:bg-white/[0.08] dark:text-[#d1d1d6] dark:hover:bg-white/[0.14]'
                      }`}
                    >
                      {srv.label}
                    </button>
                  );
                })
              ) : (
                <span className="text-[11px] text-[#6e6e73] dark:text-[#98989d]">
                  Carregando servidores...
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setVidriftReloadNonce((n) => n + 1)}
              className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-black/[0.08] bg-white/55 px-2.5 text-xs font-medium text-[#1d1d1f] transition-colors hover:bg-white/85 dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#d1d1d6] dark:hover:bg-white/[0.12] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Recarregar</span>
            </button>
          </div>
        )}
      </div>

      {activeSource === 'vidrift' && vidriftStallMessage && (
        <div
          role="status"
          className="rounded-2xl border border-amber-500/30 bg-amber-500/12 px-4 py-2 text-xs font-medium text-amber-700 dark:text-amber-300"
        >
          {vidriftStallMessage}
        </div>
      )}

      {/* Stremio Addons Stream Picker List */}
      {activeSource === 'stremio' && enabledStreamAddons.length > 0 && (
        <section
          aria-label="Streams dos addons Stremio"
          className="glass-panel space-y-3 rounded-2xl p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-[#1d1d1f] dark:text-[#f2f3f5]">
              Streams encontrados via Stremio
            </h2>
            {stremioStatuses.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6e6e73] dark:text-[#98989d]">
                {stremioStatuses.map((st) => (
                  <span key={st.addonId}>
                    {st.addonName}:{' '}
                    {st.status === 'ok'
                      ? `${st.count} ${st.count === 1 ? 'stream' : 'streams'}`
                      : st.status === 'error'
                        ? st.error || 'erro'
                        : '0'}
                  </span>
                ))}
              </div>
            )}
          </div>

          {!loadingStreams && streamAddonTabs.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setAddonStreamFilter('all');
                  setVisibleStreamLimit(60);
                }}
                className={`h-7 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                  addonStreamFilter === 'all'
                    ? 'bg-[#007aff] text-white'
                    : 'bg-black/[0.06] text-[#3a3a3c] hover:bg-black/[0.1] dark:bg-white/[0.08] dark:text-[#d1d1d6]'
                }`}
              >
                Todos ({stremioStreams.length})
              </button>
              {streamAddonTabs.map((tab) => (
                <button
                  key={tab.name}
                  type="button"
                  onClick={() => {
                    setAddonStreamFilter(tab.name);
                    setVisibleStreamLimit(60);
                  }}
                  className={`h-7 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                    addonStreamFilter === tab.name
                      ? 'bg-[#007aff] text-white'
                      : 'bg-black/[0.06] text-[#3a3a3c] hover:bg-black/[0.1] dark:bg-white/[0.08] dark:text-[#d1d1d6]'
                  }`}
                >
                  {tab.name} ({tab.count})
                </button>
              ))}
            </div>
          )}

          {loadingStreams ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-12 animate-pulse rounded-xl bg-black/[0.06] dark:bg-white/[0.06]"
                />
              ))}
            </div>
          ) : stremioStreams.length === 0 ? (
            <p className="text-xs text-[#6e6e73] dark:text-[#98989d]">
              Nenhum stream retornado para este título pelos addons ativos.
            </p>
          ) : (
            <div className="space-y-2.5">
              <div className="grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {displayedStremioStreams.map((stream) => {
                  const isSelected = selectedStream?.uid === stream.uid;
                  const playable = Boolean(getPlayableStreamUrl(stream));
                  return (
                    <div
                      key={stream.uid}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors ${
                        isSelected
                          ? 'border-[#007aff]/45 bg-[#007aff]/12 dark:border-[#0a84ff]/50 dark:bg-[#0a84ff]/20'
                          : 'border-black/[0.07] bg-white/45 dark:border-white/[0.08] dark:bg-white/[0.03]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-semibold text-[#1d1d1f] dark:text-[#f2f3f5]">
                            {stream.label}
                          </span>
                          <span className="font-mono text-[10px] text-[#6e6e73] dark:text-[#98989d] shrink-0">
                            · {stream.addonName}
                          </span>
                        </div>
                        {stream.description && (
                          <p className="mt-0.5 line-clamp-2 whitespace-pre-line text-[11px] text-[#6e6e73] dark:text-[#98989d]">
                            {stream.description}
                          </p>
                        )}
                      </div>

                      {playable ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {stream.kind === 'torrent' && stream.magnetUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(stream.magnetUrl!);
                                setCopiedUid(stream.uid);
                                window.setTimeout(() => setCopiedUid(null), 2000);
                              }}
                              aria-label={`Copiar magnet de ${stream.label}`}
                              title={
                                copiedUid === stream.uid
                                  ? 'Magnet copiado'
                                  : 'Copiar link magnet'
                              }
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-black/[0.08] bg-white/55 text-[#3a3a3c] transition-colors hover:bg-white/85 dark:border-white/[0.1] dark:bg-white/[0.07] dark:text-[#d1d1d6] dark:hover:bg-white/[0.14]"
                            >
                              {copiedUid === stream.uid ? (
                                <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedStream(stream)}
                            aria-label={`Assistir ${stream.label} (${stream.addonName})`}
                            className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium shrink-0 transition-colors ${
                              isSelected
                                ? 'bg-[#007aff] text-white'
                                : 'bg-black/[0.07] text-[#1d1d1f] hover:bg-black/[0.12] dark:bg-white/[0.1] dark:text-[#f2f3f5] dark:hover:bg-white/[0.18]'
                            }`}
                          >
                            <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                            <span>{isSelected ? 'Tocando' : 'Assistir'}</span>
                          </button>
                        </div>
                      ) : stream.externalUrl ? (
                        <a
                          href={stream.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#007aff] px-2.5 text-xs font-medium text-white hover:bg-[#0062cc] shrink-0"
                        >
                          <span>Abrir</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {filteredStremioStreams.length > displayedStremioStreams.length && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setVisibleStreamLimit((n) => n + 60)}
                    className="inline-flex h-8 items-center rounded-lg border border-black/[0.08] bg-white/55 px-3 text-xs font-medium text-[#1d1d1f] transition-colors hover:bg-white/85 dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#f2f3f5]"
                  >
                    Mostrar mais opções ({filteredStremioStreams.length - displayedStremioStreams.length} restantes)
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {activeSource === 'vidrift' && resumeBannerTime !== null && resumeBannerTime >= 5 && (
        <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-xs">
          <span className="text-[#3a3a3c] dark:text-[#d1d1d6]">
            Progresso salvo em{' '}
            <strong className="font-mono font-medium text-[#1d1d1f] dark:text-white">
              {formatPlaybackTimestamp(resumeBannerTime)}
            </strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleManualJumpToResume}
              className="inline-flex h-7 items-center rounded-lg bg-[#007aff] px-3 font-medium text-white transition-colors hover:bg-[#0062cc]"
            >
              Retomar de {formatPlaybackTimestamp(resumeBannerTime)}
            </button>
            <button
              type="button"
              onClick={handleRestartFromBeginning}
              aria-label="Começar do início"
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-black/[0.08] bg-white/55 px-2.5 font-medium text-[#1d1d1f] transition-colors hover:bg-white/80 dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#d1d1d6] dark:hover:bg-white/[0.12]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Do início</span>
            </button>
          </div>
        </div>
      )}

      {details.mediaType === 'tv' && (
        <section
          aria-label="Seleção de temporada e episódio"
          className="glass-panel rounded-2xl p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.07] pb-4 dark:border-white/[0.08]">
            <div className="flex flex-wrap items-center gap-3">
              <label
                htmlFor="season-select"
                className="text-xs font-medium text-[#6e6e73] dark:text-[#98989d]"
              >
                {t.seasonLabel}
              </label>
              <select
                id="season-select"
                value={season}
                onChange={(e) => handleSeasonChange(Number(e.target.value))}
                className="h-9 rounded-xl border border-black/[0.08] bg-white/75 px-3 text-sm font-medium text-[#1d1d1f] backdrop-blur-md focus:border-[#007aff] focus:outline-none dark:border-white/[0.12] dark:bg-white/[0.08] dark:text-[#f5f5f7] dark:focus:border-[#0a84ff]"
              >
                {seasonsList.map((s) => (
                  <option
                    key={s.seasonNumber}
                    value={s.seasonNumber}
                    className="bg-white text-[#1d1d1f] dark:bg-[#1c1e24] dark:text-[#f5f5f7]"
                  >
                    {s.name} ({s.episodeCount} ep.)
                  </option>
                ))}
              </select>

              <span className="font-mono text-xs text-[#6e6e73] tabular-nums dark:text-[#98989d]">
                T{String(season).padStart(2, '0')} · E
                {String(episode).padStart(2, '0')}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={episode <= 1}
                onClick={() => handleEpisodeSelect(Math.max(1, episode - 1))}
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-black/[0.08] bg-white/65 px-3 text-xs font-medium text-[#1d1d1f] transition-colors hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[0.12] dark:bg-white/[0.08] dark:text-[#f5f5f7] dark:hover:bg-white/[0.14] whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.previousLabel}</span>
              </button>
              <button
                type="button"
                disabled={episode >= maxEpisodesInSeason}
                onClick={() =>
                  handleEpisodeSelect(Math.min(maxEpisodesInSeason, episode + 1))
                }
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-black/[0.08] bg-white/65 px-3 text-xs font-medium text-[#1d1d1f] transition-colors hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[0.12] dark:bg-white/[0.08] dark:text-[#f5f5f7] dark:hover:bg-white/[0.14] whitespace-nowrap shrink-0"
              >
                <span>{t.nextLabel}</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {activeEpisodeInfo && (
            <div className="mt-3 text-sm text-[#3a3a3c] dark:text-[#d1d1d6]">
              <span className="font-medium text-[#1d1d1f] dark:text-[#f5f5f7]">
                {activeEpisodeInfo.episodeNumber}. {activeEpisodeInfo.name}
              </span>
              {activeEpisodeInfo.overview && (
                <p className="mt-1 max-w-[75ch] text-xs leading-relaxed text-[#6e6e73] dark:text-[#98989d]">
                  {activeEpisodeInfo.overview}
                </p>
              )}
            </div>
          )}

          <div className="mt-4">
            {loadingEpisodes ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-11 animate-pulse rounded-xl bg-black/[0.06] dark:bg-white/[0.08]"
                  />
                ))}
              </div>
            ) : (
              <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {episodes.map((ep) => {
                  const isCurrent = ep.episodeNumber === episode;
                  return (
                    <button
                      key={ep.episodeNumber}
                      type="button"
                      onClick={() => handleEpisodeSelect(ep.episodeNumber)}
                      aria-current={isCurrent ? 'true' : undefined}
                      className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-[#007aff] ${
                        isCurrent
                          ? 'border-[#007aff]/40 bg-[#007aff]/15 font-medium text-[#0066cc] dark:border-[#0a84ff]/45 dark:bg-[#0a84ff]/25 dark:text-[#70b5ff]'
                          : 'border-black/[0.07] bg-white/50 text-[#3a3a3c] hover:bg-white/80 dark:border-white/[0.09] dark:bg-white/[0.04] dark:text-[#d1d1d6] dark:hover:bg-white/[0.09]'
                      }`}
                    >
                      <span className="font-mono text-[11px] font-medium tabular-nums opacity-75 shrink-0">
                        E{String(ep.episodeNumber).padStart(2, '0')}
                      </span>
                      <span className="truncate">{ep.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      <section
        aria-label={details.title}
        className="glass-panel rounded-2xl p-6"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:justify-between">
          <div className="max-w-3xl space-y-3">
            {effectiveLogoUrl && !logoFailed ? (
              <div className="py-1">
                <h1 className="sr-only">{details.title}</h1>
                <ProtectedTitleLogo
                  src={effectiveLogoUrl}
                  alt={details.title}
                  align="left"
                  onError={() => setLogoFailed(true)}
                  className="max-h-14 w-auto max-w-[280px] drop-shadow-[0_2px_10px_rgba(15,23,42,0.4)] dark:drop-shadow-[0_4px_14px_rgba(0,0,0,0.55)] sm:max-h-16 sm:max-w-[340px]"
                  fallback={
                    <span className="font-display text-2xl font-semibold tracking-tight text-[#1d1d1f] dark:text-[#f5f5f7] sm:text-3xl">
                      {details.title}
                    </span>
                  }
                />
              </div>
            ) : (
              <h1
                className="font-display text-2xl font-semibold tracking-tight text-[#1d1d1f] dark:text-[#f5f5f7] sm:text-3xl"
                style={{ textWrap: 'balance' }}
              >
                {details.title}
              </h1>
            )}

            <div className="flex flex-wrap items-center gap-2 text-sm text-[#6e6e73] tabular-nums dark:text-[#98989d]">
              <span>
                {details.mediaType === 'tv' ? t.seriesLabel : t.movieLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span>{details.releaseYear}</span>
              {runtimeText && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{runtimeText}</span>
                </>
              )}
              {details.mediaType === 'tv' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {seasonsList.length}{' '}
                    {seasonsList.length === 1
                      ? t.seasonLabel.toLowerCase()
                      : t.seasonsLabel}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>
                {t.ratingLabel} {formatVoteAverage(details.voteAverage)}
              </span>
              {details.genres.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {details.genreIds
                      .map((gid) => t.genres[gid])
                      .filter(Boolean)
                      .join(', ') || details.genres.join(', ')}
                  </span>
                </>
              )}
            </div>

            {details.tagline && (
              <p className="text-sm italic text-[#6e6e73] dark:text-[#a2a6b0]">
                {details.tagline}
              </p>
            )}

            <AwardLaurelBadge media={details} />

            <p className="max-w-[70ch] text-sm leading-relaxed text-[#3a3a3c] dark:text-[#d1d1d6] sm:text-base">
              {details.overview}
            </p>
          </div>

          {(details.directorOrCreator || (details.cast && details.cast.length > 0)) && (
            <div className="min-w-[220px] shrink-0 space-y-4 border-t border-black/[0.07] pt-4 dark:border-white/[0.08] lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
              {details.directorOrCreator && (
                <div>
                  <h2 className="text-xs font-medium text-[#6e6e73] dark:text-[#98989d]">
                    {details.mediaType === 'tv'
                      ? t.creationLabel
                      : t.directionLabel}
                  </h2>
                  <p className="mt-1 text-sm font-medium text-[#1d1d1f] dark:text-[#f5f5f7]">
                    {details.directorOrCreator}
                  </p>
                </div>
              )}

              {details.cast && details.cast.length > 0 && (
                <div>
                  <h2 className="text-xs font-medium text-[#6e6e73] dark:text-[#98989d]">
                    {t.mainCastLabel}
                  </h2>
                  <ul className="mt-1.5 space-y-1 text-sm text-[#3a3a3c] dark:text-[#d1d1d6]">
                    {details.cast.slice(0, 4).map((person) => (
                      <li key={person.id} className="truncate">
                        {person.name}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
