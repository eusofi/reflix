import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import Hls from 'hls.js';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Check,
  Cpu,
  Expand,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  Puzzle,
  RotateCcw,
  RotateCw,
  Scan,
  Settings,
  Sparkles,
  Sun,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  MediabunnyInspectionResult,
  StremioAddon,
  StremioStreamItem,
} from '../types/media';
import { getPlayableStreamUrl } from '../utils/stremio';
import {
  computeLiquidFillState,
  NEXT_EPISODE_COUNTDOWN_MS,
  shouldShowNextEpisodePrompt,
  type NextEpisodeTarget,
} from '../utils/nextEpisode';
import {
  analyzeCreditsFrame,
  isInCreditsDetectionWindow,
  rgbaToLuma,
} from '../utils/creditsDetector';
import {
  MediabunnyCanvasEngine,
  formatMediabunnyTrackSummary,
  inspectMediaWithMediabunny,
} from '../utils/mediabunnyEngine';
import {
  BRIGHTNESS_PRESETS,
  DEFAULT_BRIGHTNESS_PERCENT,
  DEFAULT_VOLUME_PERCENT,
  MAX_BRIGHTNESS_PERCENT,
  MAX_VOLUME_PERCENT,
  MIN_BRIGHTNESS_PERCENT,
  MIN_VOLUME_PERCENT,
  PLAYER_PREFS_EVENT,
  VOLUME_BOOST_PRESETS,
  buildVideoFilterStyle,
  clampBrightnessPercent,
  clampVolumePercent,
  computeSeekPercent,
  formatPlayerTime,
  getFillModeClass,
  getFillModeLabel,
  isAudioBoostActive,
  isSameOriginOrMediaStreamUrl,
  loadPlayerPreferences,
  nextFillMode,
  nextPlaybackRate,
  resolvePlayerPopoverLayout,
  resolveSurfaceDoubleTapAction,
  resolveSurfaceSingleTapOutcome,
  savePlayerPreferences,
  shouldIgnoreMouseMoveAfterTouch,
  shouldIgnoreSurfaceToggleHide,
  volumePercentToGain,
  volumePercentToNativeVolume,
  type PlayerPreferences,
  type VideoFillMode,
} from '../utils/playerControls';
import { ProtectedTitleLogo } from './ProtectedTitleLogo';

interface StremioStreamPlayerProps {
  src: string;
  creditsProbeUrl?: string;
  isHls?: boolean;
  poster?: string | null;
  logoUrl?: string | null;
  mediaTitle?: string;
  title?: string;
  streamLabel?: string;
  addonName?: string;
  resumeTime?: number;
  localFile?: File | null;
  preferMediabunnyEngine?: boolean;
  streamIdentityKey?: string;
  isUsingProxy?: boolean;
  isUsingCompatHls?: boolean;
  hlsStartOffsetSec?: number;
  addons?: StremioAddon[];
  streams?: StremioStreamItem[];
  selectedStreamUid?: string | null;
  loadingStreams?: boolean;
  compatHlsLoading?: boolean;
  nextEpisode?: NextEpisodeTarget | null;
  autoplayNextEpisode?: boolean;
  onNextEpisode?: () => void;
  onSelectStream?: (stream: StremioStreamItem) => void;
  onRetryStreams?: () => void;
  onOpenManageAddons?: () => void;
  onTriggerCompatHls?: () => void;
  onRequestProxyFallback?: () => void;
  onRequestCompatHlsFallback?: (atSec: number, reason: string) => void;
  onCompatHlsSeekOutOfRange?: (targetSec: number) => void;
  onMediabunnyInspection?: (info: MediabunnyInspectionResult | null) => void;
  onProgress: (currentTime: number, duration: number) => void;
  onEnded: () => void;
}

type ActiveControlPanel = 'audio' | 'brightness' | 'mediabunny' | 'addons' | null;

export function StremioStreamPlayer({
  src,
  creditsProbeUrl,
  isHls,
  poster,
  logoUrl = null,
  mediaTitle,
  title,
  streamLabel,
  addonName,
  resumeTime = 0,
  localFile = null,
  preferMediabunnyEngine = false,
  streamIdentityKey,
  isUsingProxy = false,
  isUsingCompatHls = false,
  hlsStartOffsetSec = 0,
  addons = [],
  streams = [],
  selectedStreamUid = null,
  loadingStreams = false,
  compatHlsLoading = false,
  nextEpisode = null,
  autoplayNextEpisode = true,
  onNextEpisode,
  onSelectStream,
  onRetryStreams,
  onOpenManageAddons,
  onTriggerCompatHls,
  onRequestProxyFallback,
  onRequestCompatHlsFallback,
  onCompatHlsSeekOutOfRange,
  onMediabunnyInspection,
  onProgress,
  onEnded,
}: StremioStreamPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediabunnyEngineRef = useRef<MediabunnyCanvasEngine | null>(null);
  const scrubberRef = useRef<HTMLDivElement>(null);

  // Playback & stream refs
  const lastSavedAtRef = useRef<number>(0);
  const resumeAppliedRef = useRef<boolean>(false);
  const metadataLoadedRef = useRef<boolean>(false);
  const userPausedRef = useRef<boolean>(false);
  const soloFallbackRef = useRef({
    isUsingProxy,
    isUsingCompatHls,
    hlsStartOffsetSec,
    onRequestProxyFallback,
    onRequestCompatHlsFallback,
    onCompatHlsSeekOutOfRange,
  });
  const onProgressRef = useRef(onProgress);
  const onEndedRef = useRef(onEnded);
  const onNextEpisodeRef = useRef(onNextEpisode);
  const onMediabunnyInspectionRef = useRef(onMediabunnyInspection);
  soloFallbackRef.current = {
    isUsingProxy,
    isUsingCompatHls,
    hlsStartOffsetSec,
    onRequestProxyFallback,
    onRequestCompatHlsFallback,
    onCompatHlsSeekOutOfRange,
  };
  onProgressRef.current = onProgress;
  onEndedRef.current = onEnded;
  onNextEpisodeRef.current = onNextEpisode;
  onMediabunnyInspectionRef.current = onMediabunnyInspection;

  // Web Audio API refs (500% gain boost + soft limiter)
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const compressorRef = useRef<DynamicsCompressorNode | null>(null);
  const wiredVideoRef = useRef<HTMLVideoElement | null>(null);

  // Timers & HUD visibility guards
  const hideTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastSurfaceTapRef = useRef<{ at: number; x: number } | null>(null);
  const controlsShownAtRef = useRef<number>(0);
  const lastTouchAtRef = useRef<number>(0);
  const lastMousePosRef = useRef<{ x: number; y: number } | null>(null);
  const pendingHideTapTimerRef = useRef<number | null>(null);

  const initialPrefs = useRef(loadPlayerPreferences());

  const [corsMode, setCorsMode] = useState<'anonymous' | 'none'>(() => {
    const sameOrigin = isSameOriginOrMediaStreamUrl(
      src,
      typeof window !== 'undefined' ? window.location.origin : undefined
    );
    if (sameOrigin) return 'none';
    return initialPrefs.current.volumePercent > 100 || preferMediabunnyEngine
      ? 'anonymous'
      : 'none';
  });
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isBuffering, setIsBuffering] = useState<boolean>(true);
  const [hasError, setHasError] = useState<boolean>(false);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [autoplayAudioLocked, setAutoplayAudioLocked] = useState<boolean>(false);
  const [autoplayPlayLocked, setAutoplayPlayLocked] = useState<boolean>(false);
  const [metadataReadyForInspect, setMetadataReadyForInspect] =
    useState<boolean>(false);
  const hasValidVideoTrackRef = useRef<boolean>(false);
  const zeroWidthTimerRef = useRef<number | null>(null);
  const lastStreamIdentityRef = useRef<string>('');
  const fallbackAttemptedRef = useRef<{
    proxy: boolean;
    mediabunny: boolean;
    compatHls: boolean;
  }>({
    proxy: false,
    mediabunny: false,
    compatHls: false,
  });

  const [currentTime, setCurrentTime] = useState<number>(0);
  const currentTimeRef = useRef<number>(0);
  currentTimeRef.current = currentTime;
  const [duration, setDuration] = useState<number>(0);
  const [bufferedEnd, setBufferedEnd] = useState<number>(0);
  const [isScrubbing, setIsScrubbing] = useState<boolean>(false);
  const [hoverSeek, setHoverSeek] = useState<{
    time: number;
    percent: number;
  } | null>(null);

  const [volumePercent, setVolumePercent] = useState<number>(
    initialPrefs.current.volumePercent
  );
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [brightnessPercent, setBrightnessPercent] = useState<number>(
    initialPrefs.current.brightnessPercent
  );
  const [fillMode, setFillMode] = useState<VideoFillMode>(
    initialPrefs.current.fillMode
  );
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [pipSupported, setPipSupported] = useState<boolean>(false);

  const [controlsVisible, setControlsVisible] = useState<boolean>(true);
  const controlsVisibleRef = useRef<boolean>(controlsVisible);
  controlsVisibleRef.current = controlsVisible;
  const [activePanel, setActivePanel] = useState<ActiveControlPanel>(null);
  const [logoErrorUrl, setLogoErrorUrl] = useState<string | null>(null);
  const [addonFilterInPlayer, setAddonFilterInPlayer] = useState<string>('all');
  const [containerSize, setContainerSize] = useState<{
    width: number;
    height: number;
  }>({ width: 0, height: 0 });
  const [hudToast, setHudToast] = useState<{
    label: string;
    value: string;
  } | null>(null);
  const [mediabunnyInfo, setMediabunnyInfo] =
    useState<MediabunnyInspectionResult | null>(null);
  const [userEnginePref, setUserEnginePref] = useState<boolean>(
    preferMediabunnyEngine
  );
  const [mediabunnyFailed, setMediabunnyFailed] = useState<boolean>(false);
  const [hasEnded, setHasEnded] = useState<boolean>(false);
  const [nextEpisodeDismissed, setNextEpisodeDismissed] =
    useState<boolean>(false);
  const [nextEpisodeElapsedMs, setNextEpisodeElapsedMs] = useState<number>(0);
  const [chapterCreditsStartSec, setChapterCreditsStartSec] = useState<
    number | null
  >(null);
  const [visualCreditsAtSec, setVisualCreditsAtSec] = useState<number | null>(
    null
  );
  const visualScanBlockedRef = useRef<boolean>(false);
  const visualScanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevCreditsRowActivityRef = useRef<Float32Array | null>(null);
  const visualCreditsHitsRef = useRef<number>(0);
  const nextEpisodeTriggeredRef = useRef<{ key: string; at: number } | null>(
    null
  );
  const nextEpisodeRef = useRef<NextEpisodeTarget | null>(nextEpisode);
  nextEpisodeRef.current = nextEpisode;

  const isTorrentStreamSrc = src.startsWith('/api/stremio/torrent-stream/');
  const isHlsSource = Boolean(isHls || /\.m3u8(\?|$)/i.test(src));
  const useMediabunnyCanvas =
    Boolean(localFile) ||
    ((userEnginePref || preferMediabunnyEngine) &&
      !isHlsSource &&
      !mediabunnyFailed &&
      Boolean(src));

  const boostSupported =
    useMediabunnyCanvas ||
    corsMode === 'anonymous' ||
    isSameOriginOrMediaStreamUrl(
      src,
      typeof window !== 'undefined' ? window.location.origin : undefined
    );
  const boostActive = isAudioBoostActive(volumePercent, isMuted);

  const showToast = useCallback((label: string, value: string) => {
    setHudToast({ label, value });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setHudToast(null);
    }, 1300);
  }, []);

  const scheduleHideControls = useCallback(() => {
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (!isPlaying || activePanel !== null || isScrubbing) return;
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 3200);
  }, [isPlaying, activePanel, isScrubbing]);

  const revealControls = useCallback(() => {
    if (pendingHideTapTimerRef.current) {
      window.clearTimeout(pendingHideTapTimerRef.current);
      pendingHideTapTimerRef.current = null;
    }
    if (!controlsVisibleRef.current) {
      controlsShownAtRef.current = Date.now();
    }
    setControlsVisible(true);
    scheduleHideControls();
  }, [scheduleHideControls]);

  const handleContainerMouseMove = useCallback(
    (e: ReactMouseEvent<HTMLDivElement>) => {
      const now = Date.now();
      if (shouldIgnoreMouseMoveAfterTouch(now, lastTouchAtRef.current)) {
        return;
      }
      const prev = lastMousePosRef.current;
      if (prev) {
        const dx = e.clientX - prev.x;
        const dy = e.clientY - prev.y;
        if (Math.hypot(dx, dy) < 6) {
          return;
        }
      }
      lastMousePosRef.current = { x: e.clientX, y: e.clientY };
      revealControls();
    },
    [revealControls]
  );

  const handleContainerTouchStart = useCallback(() => {
    lastTouchAtRef.current = Date.now();
    // Never flip hidden -> visible inside touchstart, so the trailing click won't toggle HUD right back off
    if (controlsVisibleRef.current) {
      scheduleHideControls();
    }
  }, [scheduleHideControls]);

  useEffect(() => {
    scheduleHideControls();
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [scheduleHideControls]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (pendingHideTapTimerRef.current) {
        window.clearTimeout(pendingHideTapTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const nextWidth = Math.round(rect.width);
      const nextHeight = Math.round(rect.height);
      setContainerSize((prev) =>
        prev.width === nextWidth && prev.height === nextHeight
          ? prev
          : { width: nextWidth, height: nextHeight }
      );
    };

    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateSize);
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  useEffect(() => {
    if (!activePanel) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActivePanel(null);
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [activePanel]);

  // Persist user player preferences (volume boost, brightness, fill mode)
  useEffect(() => {
    savePlayerPreferences({
      volumePercent,
      brightnessPercent,
      fillMode,
    });
  }, [volumePercent, brightnessPercent, fillMode]);

  // Listen for permanent defaults changes made inside SettingsModal
  useEffect(() => {
    const handleSettingsPrefsChanged = (event: Event) => {
      const detail = (event as CustomEvent<PlayerPreferences>).detail;
      if (!detail) return;
      setVolumePercent(clampVolumePercent(detail.volumePercent));
      setBrightnessPercent(clampBrightnessPercent(detail.brightnessPercent));
      setFillMode(detail.fillMode);
    };
    window.addEventListener(PLAYER_PREFS_EVENT, handleSettingsPrefsChanged);
    return () =>
      window.removeEventListener(PLAYER_PREFS_EVENT, handleSettingsPrefsChanged);
  }, []);

  // Reset corsMode and fallback state only when logical stream identity changes (preserve fallback state across proxy / compat-hls hops!)
  const logicalIdentity =
    streamIdentityKey || (localFile ? `local:${localFile.name}` : src);
  useEffect(() => {
    const sameOrigin = isSameOriginOrMediaStreamUrl(
      src,
      typeof window !== 'undefined' ? window.location.origin : undefined
    );
    setCorsMode(
      !sameOrigin && (volumePercent > 100 || preferMediabunnyEngine)
        ? 'anonymous'
        : 'none'
    );
    if (lastStreamIdentityRef.current !== logicalIdentity) {
      lastStreamIdentityRef.current = logicalIdentity;
      fallbackAttemptedRef.current = {
        proxy: false,
        mediabunny: false,
        compatHls: false,
      };
      setMediabunnyFailed(false);
    }
    userPausedRef.current = false;
    setMetadataReadyForInspect(false);
    setMediabunnyInfo(null);
    setHasError(false);
    setErrorDetail(null);
    setIsBuffering(true);
    setAutoplayAudioLocked(false);
    setAutoplayPlayLocked(false);
    hasValidVideoTrackRef.current = false;
    setCurrentTime(0);
    setDuration(0);
    setBufferedEnd(0);
    setHasEnded(false);
    setNextEpisodeDismissed(false);
    setNextEpisodeElapsedMs(0);
    setChapterCreditsStartSec(null);
    setVisualCreditsAtSec(null);
    visualScanBlockedRef.current = false;
    prevCreditsRowActivityRef.current = null;
    visualCreditsHitsRef.current = 0;
    nextEpisodeTriggeredRef.current = null;
  }, [src, localFile, logicalIdentity]); // eslint-disable-line react-hooks/exhaustive-deps

  // Background Mediabunny metadata inspection (deferred after video metadata loads so startup bandwidth stays 100% with the player)
  useEffect(() => {
    if (
      !metadataReadyForInspect ||
      hasError ||
      isTorrentStreamSrc ||
      useMediabunnyCanvas ||
      isHlsSource ||
      (!src && !localFile)
    ) {
      return;
    }
    const target: string | File | null = localFile ?? (src || null);
    if (!target) return;
    if (
      typeof target === 'string' &&
      !isSameOriginOrMediaStreamUrl(
        target,
        typeof window !== 'undefined' ? window.location.origin : undefined
      ) &&
      corsMode !== 'anonymous'
    ) {
      return;
    }

    const controller = new AbortController();
    const delayTimer = window.setTimeout(() => {
      if (controller.signal.aborted) return;
      inspectMediaWithMediabunny(target, controller.signal)
        .then((info) => {
          if (controller.signal.aborted) return;
          setMediabunnyInfo(info);
          onMediabunnyInspectionRef.current?.(info);
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            onMediabunnyInspectionRef.current?.(null);
          }
        });
    }, 1200);

    return () => {
      window.clearTimeout(delayTimer);
      controller.abort();
    };
  }, [
    metadataReadyForInspect,
    hasError,
    src,
    localFile,
    isTorrentStreamSrc,
    useMediabunnyCanvas,
    isHlsSource,
    corsMode,
  ]);

  // Check Picture-in-Picture support & fullscreen listener
  useEffect(() => {
    setPipSupported(
      typeof document !== 'undefined' && Boolean(document.pictureInPictureEnabled)
    );
    const onFsChange = () => {
      const fsEl = document.fullscreenElement;
      setIsFullscreen(Boolean(fsEl && fsEl === containerRef.current));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Ensure Web Audio Graph (Source -> GainNode (0..5.0) -> DynamicsCompressor -> Destination)
  const ensureAudioGraph = useCallback(
    (forceCreate = false) => {
      const video = videoRef.current;
      if (!video || !boostSupported) return false;
      if (!metadataLoadedRef.current && !forceCreate) return false;

      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtxCtor) return false;

      try {
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtxCtor();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }

        if (wiredVideoRef.current !== video) {
          if (sourceNodeRef.current) {
            try {
              sourceNodeRef.current.disconnect();
            } catch {
              // Ignore disconnect error
            }
          }
          if (gainNodeRef.current) {
            try {
              gainNodeRef.current.disconnect();
            } catch {
              // Ignore
            }
          }
          if (compressorRef.current) {
            try {
              compressorRef.current.disconnect();
            } catch {
              // Ignore
            }
          }

          const source = ctx.createMediaElementSource(video);
          const gain = ctx.createGain();
          const compressor = ctx.createDynamicsCompressor();
          compressor.threshold.setValueAtTime(-3, ctx.currentTime);
          compressor.knee.setValueAtTime(12, ctx.currentTime);
          compressor.ratio.setValueAtTime(6, ctx.currentTime);
          compressor.attack.setValueAtTime(0.003, ctx.currentTime);
          compressor.release.setValueAtTime(0.15, ctx.currentTime);

          source.connect(gain);
          gain.connect(compressor);
          compressor.connect(ctx.destination);

          sourceNodeRef.current = source;
          gainNodeRef.current = gain;
          compressorRef.current = compressor;
          wiredVideoRef.current = video;
        }
        return true;
      } catch {
        return false;
      }
    },
    [boostSupported]
  );

  // Sync volume / 500% boost to Mediabunny Engine OR GainNode / native HTMLVideoElement
  useEffect(() => {
    if (useMediabunnyCanvas && mediabunnyEngineRef.current) {
      mediabunnyEngineRef.current.setVolume(volumePercent, isMuted);
      return;
    }
    const video = videoRef.current;
    if (!video) return;

    // Attach Web Audio graph once metadata is ready & either user boosts >100% or graph already active
    const shouldWire =
      boostSupported &&
      metadataLoadedRef.current &&
      (wiredVideoRef.current === video || volumePercent > 100);

    if (shouldWire && ensureAudioGraph()) {
      const gainNode = gainNodeRef.current;
      const ctx = audioCtxRef.current;
      if (gainNode && ctx) {
        const gain = volumePercentToGain(volumePercent, isMuted);
        gainNode.gain.setTargetAtTime(gain, ctx.currentTime, 0.015);
        video.volume = 1;
        video.muted = isMuted;
        return;
      }
    }

    video.muted = isMuted;
    video.volume = volumePercentToNativeVolume(volumePercent, isMuted);
  }, [
    volumePercent,
    isMuted,
    boostSupported,
    ensureAudioGraph,
    corsMode,
    reloadNonce,
    useMediabunnyCanvas,
  ]);

  // Sync playback rate
  useEffect(() => {
    if (useMediabunnyCanvas && mediabunnyEngineRef.current) {
      mediabunnyEngineRef.current.setPlaybackRate(playbackRate);
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = playbackRate;
  }, [playbackRate, corsMode, reloadNonce, useMediabunnyCanvas]);

  const handleUnlockAutoplay = useCallback(async () => {
    userPausedRef.current = false;
    if (useMediabunnyCanvas && mediabunnyEngineRef.current) {
      const engine = mediabunnyEngineRef.current;
      const unlocked = await engine.unlockAudio();
      if (unlocked) {
        setAutoplayAudioLocked(false);
      }
      if (!engine.getIsPlaying()) {
        await engine.play();
      }
      setAutoplayPlayLocked(false);
      return;
    }

    const video = videoRef.current;
    if (!video) return;
    if (audioCtxRef.current?.state === 'suspended') {
      await audioCtxRef.current.resume().catch(() => {});
    }
    video.muted = false;
    setIsMuted(false);
    setAutoplayAudioLocked(false);
    try {
      await video.play();
      setAutoplayPlayLocked(false);
      setIsPlaying(true);
    } catch {
      try {
        video.muted = true;
        setIsMuted(true);
        await video.play();
        setAutoplayAudioLocked(true);
        setAutoplayPlayLocked(false);
      } catch {
        setAutoplayPlayLocked(true);
      }
    }
  }, [useMediabunnyCanvas]);

  // Cleanup AudioContext on unmount
  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  // Initialize Mediabunny WebCodecs CanvasSink + AudioBufferSink Engine when active
  useEffect(() => {
    if (!useMediabunnyCanvas) {
      if (mediabunnyEngineRef.current) {
        mediabunnyEngineRef.current.dispose();
        mediabunnyEngineRef.current = null;
      }
      return;
    }

    const canvas = canvasRef.current;
    const target: string | File | null = localFile ?? (src || null);
    if (!canvas || !target) return;

    metadataLoadedRef.current = false;
    setHasError(false);
    setErrorDetail(null);
    setIsBuffering(true);

    const engine = new MediabunnyCanvasEngine(target, canvas, {
      onReady: ({ duration: dur, inspection }) => {
        metadataLoadedRef.current = true;
        setDuration(dur);
        setMediabunnyInfo(inspection);
        onMediabunnyInspectionRef.current?.(inspection);
        engine.setVolume(volumePercent, isMuted);

        if (resumeTime >= 5 && dur > 0 && resumeTime < dur - 10) {
          void engine.seek(resumeTime);
        }
      },
      onTimeUpdate: (time, dur) => {
        setCurrentTime(time);
        setDuration(dur);
        const now = Date.now();
        if (now - lastSavedAtRef.current >= 4000 && time >= 5) {
          lastSavedAtRef.current = now;
          onProgressRef.current(time, dur);
        }
      },
      onPlayStateChange: (playing) => {
        setIsPlaying(playing);
        if (!playing) setControlsVisible(true);
      },
      onBufferingChange: (buffering) => {
        setIsBuffering(buffering);
      },
      onEnded: () => {
        setIsPlaying(false);
        setHasEnded(true);
        setControlsVisible(true);
        if (!nextEpisodeRef.current || !onNextEpisodeRef.current) {
          onEndedRef.current();
        }
      },
      onError: (reason) => {
        const proxyCb = soloFallbackRef.current.onRequestProxyFallback;
        const alreadyProxy = soloFallbackRef.current.isUsingProxy;
        const compatCb = soloFallbackRef.current.onRequestCompatHlsFallback;
        const alreadyCompat = soloFallbackRef.current.isUsingCompatHls;

        if (localFile) {
          setHasError(true);
          setErrorDetail(reason);
        } else if (
          proxyCb &&
          !alreadyProxy &&
          !fallbackAttemptedRef.current.proxy &&
          /^https?:\/\//i.test(src)
        ) {
          fallbackAttemptedRef.current.proxy = true;
          proxyCb();
          showToast('Proxy REFLIX', 'Reconectando stream via ponte segura');
        } else if (
          compatCb &&
          !alreadyCompat &&
          !fallbackAttemptedRef.current.compatHls &&
          src
        ) {
          fallbackAttemptedRef.current.compatHls = true;
          compatCb(resumeTime >= 5 ? resumeTime : 0, reason);
          showToast('Modo Compatível H.264', 'Convertendo stream para compatibilidade');
        } else {
          // Graceful fallback to standard HTML5 video player if WebCodecs/CORS cannot decode directly
          setMediabunnyFailed(true);
          setUserEnginePref(false);
          showToast('Player', 'Modo padrão ativado');
        }
      },
      onAudioLockChange: (locked) => {
        setAutoplayAudioLocked(locked);
      },
    });

    mediabunnyEngineRef.current = engine;
    const startAt = resumeTime >= 5 ? resumeTime : 0;
    void engine.init(startAt);

    return () => {
      engine.dispose();
      if (mediabunnyEngineRef.current === engine) {
        mediabunnyEngineRef.current = null;
      }
    };
  }, [useMediabunnyCanvas, src, localFile, reloadNonce]); // eslint-disable-line react-hooks/exhaustive-deps

  // Attach HLS, live WebRTC MediaStream, or direct source & listen to video events
  useEffect(() => {
    if (useMediabunnyCanvas) return;
    const video = videoRef.current;
    if (!video) return;

    resumeAppliedRef.current = false;
    lastSavedAtRef.current = 0;
    metadataLoadedRef.current = false;
    userPausedRef.current = false;
    setMetadataReadyForInspect(false);
    setHasError(false);
    setErrorDetail(null);
    setIsBuffering(true);

    let disposed = false;
    let hls: Hls | null = null;
    let hlsRetryTimer: number | null = null;
    let recoveredHlsMediaErrors = 0;
    let recoveredHlsNetworkErrors = 0;
    let lastHlsRecoveryMs = 0;
    let watchdogRetriedHlsStart = false;
    let fallbackTriggeredForEffect = false;
    const mountedAtMs = Date.now();
    let lastProgressTime = -1;
    let lastProgressAtMs = mountedAtMs;

    const getLogicalOffset = () => soloFallbackRef.current.hlsStartOffsetSec ?? 0;

    const triggerFallbackChain = (reason: string, compatMessage?: string) => {
      if (disposed || fallbackTriggeredForEffect) return;

      // Fallback 1: if CORS anonymous rejected before metadata, retry without crossOrigin
      if (corsMode === 'anonymous' && !metadataLoadedRef.current) {
        fallbackTriggeredForEffect = true;
        setCorsMode('none');
        return;
      }

      const proxyCb = soloFallbackRef.current.onRequestProxyFallback;
      const alreadyProxy = soloFallbackRef.current.isUsingProxy;

      // Fallback 2: route external stream through authenticated server proxy (CORS, mixed HTTP, MIME fix, M3U8 rewrite)
      if (
        proxyCb &&
        !alreadyProxy &&
        !fallbackAttemptedRef.current.proxy &&
        /^https?:\/\//i.test(src)
      ) {
        fallbackTriggeredForEffect = true;
        fallbackAttemptedRef.current.proxy = true;
        proxyCb();
        showToast('Proxy REFLIX', 'Carregando fluxo pela ponte segura');
        return;
      }

      const compatCb = soloFallbackRef.current.onRequestCompatHlsFallback;
      const alreadyCompat = soloFallbackRef.current.isUsingCompatHls;

      // Fallback 3: server-side H.264/AAC compat HLS remux/transcode
      if (
        compatCb &&
        !alreadyCompat &&
        !fallbackAttemptedRef.current.compatHls &&
        src
      ) {
        fallbackTriggeredForEffect = true;
        fallbackAttemptedRef.current.compatHls = true;
        const targetAt = Math.max(
          0,
          Math.floor(
            (Number.isFinite(video.currentTime) ? video.currentTime : 0) +
              getLogicalOffset() || resumeTime
          )
        );
        compatCb(targetAt, compatMessage || reason);
        showToast('Modo Compatível H.264', 'Convertendo stream para compatibilidade');
        return;
      }

      // Fallback 4: try Mediabunny WebCodecs engine for non-HLS / non-torrent streams
      if (
        !fallbackAttemptedRef.current.mediabunny &&
        !isTorrentStreamSrc &&
        !isHlsSource &&
        !useMediabunnyCanvas &&
        !mediabunnyFailed &&
        src
      ) {
        fallbackTriggeredForEffect = true;
        fallbackAttemptedRef.current.mediabunny = true;
        setUserEnginePref(true);
        showToast('Mediabunny', 'Decodificando container alternativo');
        return;
      }

      fallbackTriggeredForEffect = true;
      setIsBuffering(false);
      setControlsVisible(true);
      setHasError(true);
      const detail =
        compatMessage ||
        (isTorrentStreamSrc
          ? 'Não foi possível reproduzir este torrent no navegador (codec ou peers indisponíveis). Escolha outra opção ou ative o Modo Compatível.'
          : 'O navegador não conseguiu carregar ou decodificar este stream. Tente outro link ou ative o Modo Compatível H.264.');
      setErrorDetail(detail);
    };

    const shouldUseHls = Boolean(isHls || /\.m3u8(\?|$)/i.test(src));

    if (shouldUseHls && Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        maxBufferLength: 30,
        maxMaxBufferLength: 60,
        fragLoadingTimeOut: 20000,
        fragLoadingMaxRetry: 4,
        fragLoadingRetryDelay: 1000,
        manifestLoadingTimeOut: 15000,
        manifestLoadingMaxRetry: 3,
        manifestLoadingRetryDelay: 1000,
        levelLoadingTimeOut: 15000,
        levelLoadingMaxRetry: 3,
      });
      hls.loadSource(src);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (disposed || !data.fatal) return;
        const now = Date.now();
        if (
          data.type === Hls.ErrorTypes.NETWORK_ERROR &&
          recoveredHlsNetworkErrors < 3
        ) {
          recoveredHlsNetworkErrors++;
          hlsRetryTimer = window.setTimeout(() => {
            if (!disposed) {
              hls?.startLoad();
            }
          }, 700);
          return;
        }
        if (
          data.type === Hls.ErrorTypes.MEDIA_ERROR &&
          recoveredHlsMediaErrors < 2 &&
          now - lastHlsRecoveryMs > 1200
        ) {
          recoveredHlsMediaErrors++;
          lastHlsRecoveryMs = now;
          if (recoveredHlsMediaErrors === 2) {
            hls?.swapAudioCodec();
          }
          hls?.recoverMediaError();
          return;
        }
        triggerFallbackChain(
          'Falha ao reproduzir HLS original',
          'Falha ao carregar o fluxo HLS.'
        );
      });
    } else {
      video.srcObject = null;
      video.src = src;
    }

    const attemptSoloAutoplay = async () => {
      if (disposed || userPausedRef.current || !video.paused) {
        return;
      }
      try {
        await video.play();
        setAutoplayAudioLocked(false);
        setAutoplayPlayLocked(false);
      } catch {
        try {
          video.muted = true;
          setIsMuted(true);
          await video.play();
          setAutoplayAudioLocked(true);
          setAutoplayPlayLocked(false);
        } catch {
          setIsPlaying(false);
          setAutoplayPlayLocked(true);
          setControlsVisible(true);
        }
      }
    };

    const syncProgress = (force = false) => {
      const now = Date.now();
      if (!force && now - lastSavedAtRef.current < 4000) return;
      const offset = getLogicalOffset();
      const logicalCurrent = video.currentTime + offset;
      const logicalDur = Number.isFinite(video.duration)
        ? video.duration + offset
        : 0;
      if (Number.isFinite(logicalCurrent) && logicalCurrent >= 5) {
        lastSavedAtRef.current = now;
        onProgressRef.current(logicalCurrent, logicalDur);
      }
    };

    const clearZeroWidthTimer = () => {
      if (zeroWidthTimerRef.current) {
        window.clearTimeout(zeroWidthTimerRef.current);
        zeroWidthTimerRef.current = null;
      }
    };

    const evaluateVideoTrackRenderability = () => {
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        hasValidVideoTrackRef.current = true;
        clearZeroWidthTimer();
        return;
      }
      if (hasValidVideoTrackRef.current || zeroWidthTimerRef.current !== null) {
        return;
      }
      // If media is ready/playing yet videoWidth === 0 for > 1.8s, browser decoded audio only (e.g. 4K HEVC/10bit black screen)
      zeroWidthTimerRef.current = window.setTimeout(() => {
        zeroWidthTimerRef.current = null;
        if (
          disposed ||
          !video ||
          hasValidVideoTrackRef.current ||
          (video.videoWidth > 0 && video.videoHeight > 0)
        ) {
          hasValidVideoTrackRef.current = true;
          return;
        }
        if (video.readyState < 2 && video.paused) return;

        triggerFallbackChain(
          'Tela preta detectada (codec de vídeo incompatível neste navegador)',
          'Seu navegador recebeu o áudio, mas o vídeo ficou em tela preta (codec como HEVC / 4K 10-bit não suportado neste dispositivo). Ative o Modo Compatível H.264 ou escolha outro stream.'
        );
      }, 1800);
    };

    const handleLoadedMetadata = () => {
      metadataLoadedRef.current = true;
      lastProgressAtMs = Date.now();
      setIsBuffering(false);
      const offset = getLogicalOffset();
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        hasValidVideoTrackRef.current = true;
      }
      if (Number.isFinite(video.duration)) {
        setDuration(video.duration + offset);
      }
      if (
        !resumeAppliedRef.current &&
        resumeTime >= 5 &&
        Number.isFinite(video.duration)
      ) {
        if (resumeTime < video.duration - 10) {
          video.currentTime = resumeTime;
          setCurrentTime(resumeTime);
        }
        resumeAppliedRef.current = true;
      }
      // Apply audio boost immediately if > 100%
      if (volumePercent > 100 && boostSupported) {
        if (ensureAudioGraph(true) && gainNodeRef.current && audioCtxRef.current) {
          gainNodeRef.current.gain.setValueAtTime(
            volumePercentToGain(volumePercent, isMuted),
            audioCtxRef.current.currentTime
          );
          video.volume = 1;
        }
      }
      void attemptSoloAutoplay();
    };

    const handleLoadedData = () => {
      setIsBuffering(false);
      setMetadataReadyForInspect(true);
      lastProgressAtMs = Date.now();
      evaluateVideoTrackRenderability();
    };

    const handleProgress = () => {
      if (video.buffered.length > 0) {
        const offset = getLogicalOffset();
        setBufferedEnd(video.buffered.end(video.buffered.length - 1) + offset);
      }
    };

    const handleTimeUpdate = () => {
      const offset = getLogicalOffset();
      if (video.currentTime !== lastProgressTime) {
        lastProgressTime = video.currentTime;
        lastProgressAtMs = Date.now();
      }
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        hasValidVideoTrackRef.current = true;
        clearZeroWidthTimer();
      }
      if (Number.isFinite(video.currentTime)) {
        setCurrentTime(video.currentTime + offset);
      }
      if (Number.isFinite(video.duration)) {
        setDuration(video.duration + offset);
      }
      if (video.buffered.length > 0) {
        setBufferedEnd(video.buffered.end(video.buffered.length - 1) + offset);
      }
      syncProgress(false);
    };

    const handlePlay = () => {
      userPausedRef.current = false;
      setHasEnded(false);
      setIsPlaying(true);
      setIsBuffering(false);
      setAutoplayPlayLocked(false);
      lastProgressAtMs = Date.now();
      if (audioCtxRef.current?.state === 'suspended') {
        void audioCtxRef.current.resume();
      }
      evaluateVideoTrackRenderability();
    };

    const handlePlaying = () => {
      setIsPlaying(true);
      setIsBuffering(false);
      setAutoplayPlayLocked(false);
      lastProgressAtMs = Date.now();
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        hasValidVideoTrackRef.current = true;
        clearZeroWidthTimer();
      }
    };

    const handlePause = () => {
      setIsPlaying(false);
      setControlsVisible(true);
      clearZeroWidthTimer();
      syncProgress(true);
    };

    const handleWaiting = () => {
      setIsBuffering(true);
    };

    const handleStalled = () => {
      handleWaiting();
    };

    const handleCanPlay = () => {
      setIsBuffering(false);
      lastProgressAtMs = Date.now();
      evaluateVideoTrackRenderability();
      if (video.paused && !userPausedRef.current) {
        void attemptSoloAutoplay();
      }
    };

    const handleEnded = () => {
      setIsPlaying(false);
      setHasEnded(true);
      setControlsVisible(true);
      clearZeroWidthTimer();
      if (!nextEpisodeRef.current || !onNextEpisodeRef.current) {
        onEndedRef.current();
      }
    };

    const handleError = () => {
      clearZeroWidthTimer();
      triggerFallbackChain('Codec ou container incompatível no navegador');
    };

    const handleDurationChange = () => {
      if (Number.isFinite(video.duration)) {
        setDuration(video.duration + getLogicalOffset());
      }
    };

    // Load & stall watchdog so frozen addon/torrent streams never spin forever
    const stallWatchdogTimer = window.setInterval(() => {
      if (disposed || fallbackTriggeredForEffect) return;
      if (video.paused && metadataLoadedRef.current) {
        return;
      }
      const now = Date.now();

      // 1) Initial load timeout before metadata even resolves
      if (!metadataLoadedRef.current) {
        const initTimeoutMs = isTorrentStreamSrc ? 24000 : 12000;
        if (now - mountedAtMs > initTimeoutMs) {
          triggerFallbackChain(
            'Tempo limite ao carregar fluxo do addon',
            isTorrentStreamSrc
              ? 'O stream torrent demorou muito para responder. Tente outra fonte ou o Modo Compatível H.264.'
              : 'O servidor do addon não respondeu a tempo. Tentando alternativa compatível.'
          );
        }
        return;
      }

      // 2) Mid-playback frozen progress while waiting for network/decoder
      const shouldBePlaying = !userPausedRef.current && !video.paused;
      if (!shouldBePlaying || video.ended) {
        lastProgressAtMs = now;
        return;
      }

      if (video.readyState < 3 && video.currentTime === lastProgressTime) {
        const stalledForMs = now - lastProgressAtMs;
        if (hls && !watchdogRetriedHlsStart && stalledForMs > 5000) {
          watchdogRetriedHlsStart = true;
          hls.startLoad();
          return;
        }
        const stallLimitMs = isTorrentStreamSrc ? 20000 : 13000;
        if (stalledForMs > stallLimitMs) {
          triggerFallbackChain(
            'Fluxo travado durante a reprodução',
            'O stream travou durante a reprodução neste dispositivo. Tentando alternativa compatível.'
          );
        }
      } else if (video.readyState >= 3) {
        lastProgressAtMs = now;
      }
    }, 2500);

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('loadeddata', handleLoadedData);
    video.addEventListener('progress', handleProgress);
    video.addEventListener('durationchange', handleDurationChange);
    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('play', handlePlay);
    video.addEventListener('playing', handlePlaying);
    video.addEventListener('pause', handlePause);
    video.addEventListener('waiting', handleWaiting);
    video.addEventListener('stalled', handleStalled);
    video.addEventListener('canplay', handleCanPlay);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('error', handleError);

    return () => {
      disposed = true;
      window.clearInterval(stallWatchdogTimer);
      if (hlsRetryTimer) window.clearTimeout(hlsRetryTimer);
      clearZeroWidthTimer();
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('loadeddata', handleLoadedData);
      video.removeEventListener('progress', handleProgress);
      video.removeEventListener('durationchange', handleDurationChange);
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('playing', handlePlaying);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('waiting', handleWaiting);
      video.removeEventListener('stalled', handleStalled);
      video.removeEventListener('canplay', handleCanPlay);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('error', handleError);
      if (hls) {
        hls.destroy();
      }
    };
  }, [src, isHls, resumeTime, corsMode, reloadNonce, useMediabunnyCanvas]); // eslint-disable-line react-hooks/exhaustive-deps

  const togglePlayPause = useCallback(() => {
    if (hasError) return;
    revealControls();

    if (useMediabunnyCanvas && mediabunnyEngineRef.current) {
      const engine = mediabunnyEngineRef.current;
      const nowTime = engine.getCurrentTime();
      if (engine.getIsPlaying()) {
        userPausedRef.current = true;
        engine.pause();
      } else {
        userPausedRef.current = false;
        void engine.play(nowTime);
      }
      return;
    }

    const video = videoRef.current;
    if (!video) return;
    if (audioCtxRef.current?.state === 'suspended') {
      void audioCtxRef.current.resume();
    }
    if (video.paused || video.ended) {
      userPausedRef.current = false;
      void video.play().catch(() => {
        setIsPlaying(false);
      });
    } else {
      userPausedRef.current = true;
      video.pause();
    }
  }, [hasError, revealControls, useMediabunnyCanvas]);

  const seekBy = useCallback(
    (deltaSeconds: number) => {
      revealControls();
      showToast(
        deltaSeconds < 0 ? 'Retroceder' : 'Avançar',
        deltaSeconds < 0 ? `${deltaSeconds}s` : `+${deltaSeconds}s`
      );

      if (useMediabunnyCanvas && mediabunnyEngineRef.current) {
        const engine = mediabunnyEngineRef.current;
        const maxTime = engine.getDuration() || Infinity;
        const target = Math.max(
          0,
          Math.min(maxTime, engine.getCurrentTime() + deltaSeconds)
        );
        void engine.seek(target);
        return;
      }

      const video = videoRef.current;
      if (!video) return;
      const offset = soloFallbackRef.current.hlsStartOffsetSec ?? 0;
      const maxTime = Number.isFinite(video.duration)
        ? video.duration + offset
        : Infinity;
      const target = Math.max(
        0,
        Math.min(maxTime, video.currentTime + offset + deltaSeconds)
      );
      if (
        offset > 0 &&
        (target < offset - 1 ||
          (Number.isFinite(video.duration) && target > offset + video.duration + 12))
      ) {
        soloFallbackRef.current.onCompatHlsSeekOutOfRange?.(target);
        return;
      }
      video.currentTime = Math.max(0, target - offset);
      setCurrentTime(target);
    },
    [revealControls, showToast, useMediabunnyCanvas]
  );

  const seekToRatio = useCallback(
    (ratio: number) => {
      const clamped = Math.min(1, Math.max(0, ratio));

      if (useMediabunnyCanvas && mediabunnyEngineRef.current) {
        const engine = mediabunnyEngineRef.current;
        const dur = engine.getDuration();
        if (!dur || dur <= 0) return;
        void engine.seek(clamped * dur);
        return;
      }

      const video = videoRef.current;
      if (!video || !Number.isFinite(video.duration) || video.duration <= 0) {
        return;
      }
      const offset = soloFallbackRef.current.hlsStartOffsetSec ?? 0;
      const logicalDur = video.duration + offset;
      const target = clamped * logicalDur;
      if (
        offset > 0 &&
        (target < offset - 1 || target > offset + video.duration + 12)
      ) {
        soloFallbackRef.current.onCompatHlsSeekOutOfRange?.(target);
        return;
      }
      video.currentTime = Math.max(0, target - offset);
      setCurrentTime(target);
    },
    [useMediabunnyCanvas]
  );

  const handleVolumeChange = useCallback(
    (nextValue: number) => {
      const clamped = clampVolumePercent(nextValue);
      setVolumePercent(clamped);
      if (clamped > 0 && isMuted) {
        setIsMuted(false);
      }
      if (clamped > 100 && boostSupported && !useMediabunnyCanvas) {
        ensureAudioGraph(true);
      }
      revealControls();
      showToast(clamped > 100 ? 'Audio Boost' : 'Volume', `${clamped}%`);
    },
    [
      isMuted,
      boostSupported,
      useMediabunnyCanvas,
      ensureAudioGraph,
      revealControls,
      showToast,
    ]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      showToast('Áudio', next ? 'Mudo' : `${volumePercent}%`);
      return next;
    });
    revealControls();
  }, [volumePercent, revealControls, showToast]);

  const handleBrightnessChange = useCallback(
    (nextValue: number) => {
      const clamped = clampBrightnessPercent(nextValue);
      setBrightnessPercent(clamped);
      revealControls();
      showToast('Brilho', `${clamped}%`);
    },
    [revealControls, showToast]
  );

  const handleCycleFillMode = useCallback(() => {
    setFillMode((prev) => {
      const next = nextFillMode(prev);
      showToast('Tela', getFillModeLabel(next));
      return next;
    });
    revealControls();
  }, [revealControls, showToast]);

  const handleCyclePlaybackRate = useCallback(() => {
    setPlaybackRate((prev) => {
      const next = nextPlaybackRate(prev);
      showToast('Velocidade', `${next}x`);
      return next;
    });
    revealControls();
  }, [revealControls, showToast]);

  const toggleFullscreen = useCallback(async () => {
    const container = containerRef.current;
    if (!container) return;
    revealControls();
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await container.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen denial
    }
  }, [revealControls]);

  const handleSurfaceTap = useCallback(
    (clientX: number, targetEl: HTMLElement) => {
      if (pendingHideTapTimerRef.current) {
        window.clearTimeout(pendingHideTapTimerRef.current);
        pendingHideTapTimerRef.current = null;
      }
      if (
        resolveSurfaceSingleTapOutcome({
          hasActivePanel: activePanel !== null,
        }) === 'close-panel'
      ) {
        lastSurfaceTapRef.current = null;
        setActivePanel(null);
        return;
      }

      const now = Date.now();
      const prev = lastSurfaceTapRef.current;
      if (prev && now - prev.at < 290 && Math.abs(clientX - prev.x) <= 120) {
        const rect = targetEl.getBoundingClientRect();
        const action = resolveSurfaceDoubleTapAction(
          clientX - rect.left,
          rect.width
        );
        if (action === 'seek-backward') {
          lastSurfaceTapRef.current = { at: now, x: clientX };
          seekBy(-10);
          return;
        }
        if (action === 'seek-forward') {
          lastSurfaceTapRef.current = { at: now, x: clientX };
          seekBy(10);
          return;
        }
        lastSurfaceTapRef.current = null;
        void toggleFullscreen();
        return;
      }

      lastSurfaceTapRef.current = { at: now, x: clientX };
      // Tapping/clicking the video surface reveals or toggles HUD visibility without pausing playback
      if (!isPlaying || !controlsVisibleRef.current) {
        revealControls();
        return;
      }

      if (shouldIgnoreSurfaceToggleHide(now, controlsShownAtRef.current)) {
        revealControls();
        return;
      }

      pendingHideTapTimerRef.current = window.setTimeout(() => {
        pendingHideTapTimerRef.current = null;
        if (activePanel === null && !isScrubbing) {
          setControlsVisible(false);
        }
      }, 260);
    },
    [
      activePanel,
      isPlaying,
      isScrubbing,
      revealControls,
      seekBy,
      toggleFullscreen,
    ]
  );

  const togglePiP = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !pipSupported) return;
    revealControls();
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await video.requestPictureInPicture();
      }
    } catch {
      // Ignore PiP error
    }
  }, [pipSupported, revealControls]);

  // Scrubber pointer drag & click
  const computeScrubberRatio = (clientX: number): number => {
    const track = scrubberRef.current;
    if (!track) return 0;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  };

  const handleScrubberPointerDown = (
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    e.stopPropagation();
    setIsScrubbing(true);
    const ratio = computeScrubberRatio(e.clientX);
    seekToRatio(ratio);

    const onMove = (moveEvent: PointerEvent) => {
      seekToRatio(computeScrubberRatio(moveEvent.clientX));
    };
    const onUp = (upEvent: PointerEvent) => {
      setIsScrubbing(false);
      seekToRatio(computeScrubberRatio(upEvent.clientX));
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleScrubberMouseMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (duration <= 0) return;
    const ratio = computeScrubberRatio(e.clientX);
    setHoverSeek({
      time: ratio * duration,
      percent: ratio * 100,
    });
  };

  // Keyboard shortcuts when player container is focused
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement
    ) {
      return;
    }

    switch (e.key) {
      case ' ':
      case 'k':
      case 'K':
        e.preventDefault();
        togglePlayPause();
        break;
      case 'ArrowLeft':
      case 'j':
      case 'J':
        e.preventDefault();
        seekBy(-10);
        break;
      case 'ArrowRight':
      case 'l':
      case 'L':
        e.preventDefault();
        seekBy(10);
        break;
      case 'ArrowUp':
        e.preventDefault();
        handleVolumeChange(volumePercent + 25);
        break;
      case 'ArrowDown':
        e.preventDefault();
        handleVolumeChange(volumePercent - 25);
        break;
      case 'm':
      case 'M':
        e.preventDefault();
        toggleMute();
        break;
      case 'f':
      case 'F':
        e.preventDefault();
        void toggleFullscreen();
        break;
      case 'z':
      case 'Z':
        e.preventDefault();
        handleCycleFillMode();
        break;
      case 'Escape':
        if (activePanel) {
          e.stopPropagation();
          setActivePanel(null);
        }
        break;
    }
  };

  const hasNextEpisodeTarget = Boolean(nextEpisode && onNextEpisode);
  const nextEpisodeKey = nextEpisode
    ? `${nextEpisode.season}:${nextEpisode.episode}`
    : '';

  // Reset dismissed/trigger tracking when moving to a new episode target
  useEffect(() => {
    setNextEpisodeDismissed(false);
    setNextEpisodeElapsedMs(0);
    nextEpisodeTriggeredRef.current = null;
  }, [nextEpisodeKey]);

  // Background FFprobe chapter inspection for embedded credits/outro markers
  useEffect(() => {
    if (!hasNextEpisodeTarget || !metadataReadyForInspect || hasError) {
      return;
    }

    let rawProbeTarget = '';
    if (creditsProbeUrl && /^https?:\/\//i.test(creditsProbeUrl)) {
      rawProbeTarget = creditsProbeUrl;
    } else if (src.startsWith('/api/stremio/stream-proxy?')) {
      try {
        const parsed = new URL(src, window.location.origin);
        const inner = parsed.searchParams.get('url');
        if (inner && /^https?:\/\//i.test(inner)) {
          rawProbeTarget = inner;
        }
      } catch {
        // Ignore URL parse error
      }
    } else if (/^https?:\/\//i.test(src) && !isHlsSource) {
      rawProbeTarget = src;
    }

    if (!rawProbeTarget) return;

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      if (controller.signal.aborted) return;
      fetch(
        `/api/stremio/credits-markers?url=${encodeURIComponent(rawProbeTarget)}`,
        { signal: controller.signal }
      )
        .then((res) => (res.ok ? res.json() : null))
        .then(
          (
            data: { creditsStartSec?: number | null; durationSec?: number | null } | null
          ) => {
            if (controller.signal.aborted || !data) return;
            if (
              typeof data.creditsStartSec === 'number' &&
              Number.isFinite(data.creditsStartSec) &&
              data.creditsStartSec > 0
            ) {
              setChapterCreditsStartSec(data.creditsStartSec);
            }
          }
        )
        .catch(() => {
          // Graceful fallback to live visual + duration threshold detection
        });
    }, 850);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    hasNextEpisodeTarget,
    metadataReadyForInspect,
    hasError,
    creditsProbeUrl,
    src,
    isHlsSource,
  ]);

  // Real-time visual end-credits scene detection in the tail candidate window
  useEffect(() => {
    if (
      !hasNextEpisodeTarget ||
      hasError ||
      !isPlaying ||
      nextEpisodeDismissed ||
      chapterCreditsStartSec !== null ||
      duration <= 0
    ) {
      return;
    }

    const sampleCurrentFrame = () => {
      const videoEl = videoRef.current;
      const canvasEl = canvasRef.current;
      const curTime = useMediabunnyCanvas
        ? mediabunnyEngineRef.current?.getCurrentTime() ?? currentTimeRef.current
        : videoEl?.currentTime ?? currentTimeRef.current;
      const curDur = useMediabunnyCanvas
        ? mediabunnyEngineRef.current?.getDuration() ?? duration
        : Number.isFinite(videoEl?.duration) && (videoEl?.duration ?? 0) > 0
          ? (videoEl?.duration as number)
          : duration;

      if (curDur <= 0) return;

      if (!isInCreditsDetectionWindow(curTime, curDur)) {
        visualCreditsHitsRef.current = 0;
        prevCreditsRowActivityRef.current = null;
        setVisualCreditsAtSec((prev) =>
          prev !== null && curTime < prev - 5 ? null : prev
        );
        return;
      }

      if (visualCreditsAtSec !== null) {
        if (curTime < visualCreditsAtSec - 5) {
          visualCreditsHitsRef.current = 0;
          setVisualCreditsAtSec(null);
        }
        return;
      }

      if (visualScanBlockedRef.current) return;

      const sourceEl: HTMLVideoElement | HTMLCanvasElement | null =
        useMediabunnyCanvas ? canvasEl : videoEl;
      if (!sourceEl) return;

      if (
        !useMediabunnyCanvas &&
        videoEl &&
        (videoEl.readyState < 2 || videoEl.videoWidth === 0)
      ) {
        return;
      }

      try {
        if (!visualScanCanvasRef.current) {
          const c = document.createElement('canvas');
          c.width = 48;
          c.height = 27;
          visualScanCanvasRef.current = c;
        }
        const offCanvas = visualScanCanvasRef.current;
        const ctx = offCanvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        ctx.drawImage(sourceEl, 0, 0, 48, 27);
        const imgData = ctx.getImageData(0, 0, 48, 27);
        const luma = rgbaToLuma(imgData.data);
        const analysis = analyzeCreditsFrame(
          luma,
          48,
          27,
          prevCreditsRowActivityRef.current
        );
        prevCreditsRowActivityRef.current = analysis.rowActivity;

        if (analysis.isCreditsLike) {
          visualCreditsHitsRef.current += 1;
          if (visualCreditsHitsRef.current >= 2) {
            setVisualCreditsAtSec(Math.max(0.5, Number((curTime - 0.9).toFixed(2))));
          }
        } else {
          visualCreditsHitsRef.current = Math.max(
            0,
            visualCreditsHitsRef.current - 1
          );
        }
      } catch {
        // External stream without CORS headers cannot be read via getImageData;
        // stop sampling quietly so console stays clean and fall back cleanly.
        visualScanBlockedRef.current = true;
      }
    };

    const initialTimer = window.setTimeout(sampleCurrentFrame, 250);
    const intervalId = window.setInterval(sampleCurrentFrame, 850);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
    };
  }, [
    hasNextEpisodeTarget,
    hasError,
    isPlaying,
    nextEpisodeDismissed,
    chapterCreditsStartSec,
    duration,
    useMediabunnyCanvas,
    visualCreditsAtSec,
  ]);

  const activeCreditsDetectedAtSec = chapterCreditsStartSec ?? visualCreditsAtSec;
  const creditsTriggerSource: 'ended' | 'chapter' | 'visual' | 'timer' = hasEnded
    ? 'ended'
    : chapterCreditsStartSec !== null &&
        chapterCreditsStartSec > 0 &&
        currentTime >= chapterCreditsStartSec
      ? 'chapter'
      : visualCreditsAtSec !== null &&
          visualCreditsAtSec > 0 &&
          currentTime >= visualCreditsAtSec
        ? 'visual'
        : 'timer';

  const showNextEpisodeButton =
    !hasError &&
    shouldShowNextEpisodePrompt({
      hasNextEpisode: hasNextEpisodeTarget,
      currentTime,
      duration,
      hasEnded,
      dismissed: nextEpisodeDismissed,
      detectedCreditsAtSec: activeCreditsDetectedAtSec,
    });
  const liquidFillState = computeLiquidFillState(
    nextEpisodeElapsedMs,
    NEXT_EPISODE_COUNTDOWN_MS
  );

  const triggerNextEpisodeOnce = useCallback(() => {
    const target = nextEpisodeRef.current;
    if (!target) return;
    const key = `${target.season}:${target.episode}`;
    const now = Date.now();
    if (
      nextEpisodeTriggeredRef.current &&
      nextEpisodeTriggeredRef.current.key === key &&
      now - nextEpisodeTriggeredRef.current.at < 1500
    ) {
      return;
    }
    nextEpisodeTriggeredRef.current = { key, at: now };
    onNextEpisodeRef.current?.();
  }, []);

  // Reset liquid progress if the user rewinds out of the credits window
  useEffect(() => {
    if (!showNextEpisodeButton && !nextEpisodeDismissed) {
      setNextEpisodeElapsedMs(0);
      nextEpisodeTriggeredRef.current = null;
    }
  }, [showNextEpisodeButton, nextEpisodeDismissed]);

  // Trigger autoplay transition once white liquid reaches 100% (outside state updater)
  useEffect(() => {
    if (
      showNextEpisodeButton &&
      autoplayNextEpisode &&
      hasNextEpisodeTarget &&
      liquidFillState.complete
    ) {
      triggerNextEpisodeOnce();
    }
  }, [
    showNextEpisodeButton,
    autoplayNextEpisode,
    hasNextEpisodeTarget,
    liquidFillState.complete,
    triggerNextEpisodeOnce,
  ]);

  // Smoothly fill the white liquid across the Next Episode button
  useEffect(() => {
    if (
      !showNextEpisodeButton ||
      !autoplayNextEpisode ||
      !hasNextEpisodeTarget ||
      liquidFillState.complete
    ) {
      return;
    }
    if (activePanel !== null || isScrubbing || (!isPlaying && !hasEnded)) {
      return;
    }

    let rafId = 0;
    let lastTick = performance.now();

    const tick = (now: number) => {
      const delta = Math.max(0, Math.min(250, now - lastTick));
      lastTick = now;
      let filled = false;
      setNextEpisodeElapsedMs((prev) => {
        const next = Math.min(NEXT_EPISODE_COUNTDOWN_MS, prev + delta);
        filled = next >= NEXT_EPISODE_COUNTDOWN_MS;
        return next;
      });
      if (!filled) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    showNextEpisodeButton,
    autoplayNextEpisode,
    hasNextEpisodeTarget,
    liquidFillState.complete,
    activePanel,
    isScrubbing,
    isPlaying,
    hasEnded,
  ]);

  const handleManualNextEpisode = useCallback(
    (e: ReactMouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      triggerNextEpisodeOnce();
    },
    [triggerNextEpisodeOnce]
  );

  const handleDismissNextEpisode = useCallback(
    (e: ReactMouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setNextEpisodeDismissed(true);
      if (hasEnded) {
        onEndedRef.current();
      }
    },
    [hasEnded]
  );

  const progressPct = computeSeekPercent(currentTime, duration);
  const bufferedPct = computeSeekPercent(bufferedEnd, duration);
  const fillModeLabel = getFillModeLabel(fillMode);

  const VolumeIcon =
    isMuted || volumePercent === 0
      ? VolumeX
      : volumePercent <= 60
        ? Volume1
        : Volume2;

  const popoverLayout = resolvePlayerPopoverLayout({
    containerWidth: containerSize.width,
    containerHeight: containerSize.height,
    viewportWidth: typeof window !== 'undefined' ? window.innerWidth : 1024,
    isFullscreen,
  });

  const renderControlPopover = (panelNode: ReactNode) => {
    if (popoverLayout.mode === 'portal-sheet' && typeof document !== 'undefined') {
      return createPortal(
        <div
          data-testid="player-popover-backdrop"
          onClick={(e) => {
            e.stopPropagation();
            setActivePanel(null);
          }}
          onTouchStart={(e) => e.stopPropagation()}
          className="fixed inset-0 z-[95] flex items-end justify-center bg-black/65 p-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur-sm sm:items-center"
        >
          {panelNode}
        </div>,
        document.body
      );
    }

    if (popoverLayout.mode === 'fullscreen-centered') {
      return (
        <div
          data-testid="player-popover-backdrop"
          onClick={(e) => {
            e.stopPropagation();
            setActivePanel(null);
          }}
          onTouchStart={(e) => e.stopPropagation()}
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-sm"
        >
          {panelNode}
        </div>
      );
    }

    return panelNode;
  };

  const compactPopoverWidthClass =
    popoverLayout.mode === 'anchored'
      ? 'absolute bottom-24 right-5 z-40 w-[min(320px,calc(100%-40px))]'
      : 'w-[min(380px,calc(100vw-24px))]';
  const addonsPopoverContainerClass =
    popoverLayout.mode === 'anchored'
      ? 'absolute bottom-24 right-5 z-40 flex w-[min(392px,calc(100%-40px))] flex-col overflow-hidden rounded-2xl border border-white/20 bg-[#14171f]/94 p-3.5 text-white shadow-[0_22px_54px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-2xl'
      : popoverLayout.mode === 'fullscreen-centered'
        ? 'flex w-[min(420px,calc(100%-24px))] flex-col overflow-hidden rounded-2xl border border-white/20 bg-[#14171f]/95 p-3.5 text-white shadow-[0_24px_60px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-2xl'
        : 'flex max-h-[min(78dvh,520px)] w-[min(420px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-white/20 bg-[#14171f]/95 p-3.5 text-white shadow-[0_24px_60px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-2xl';
  const boundedPopoverStyle =
    popoverLayout.maxHeightPx !== null
      ? { maxHeight: `${popoverLayout.maxHeightPx}px` }
      : undefined;

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      role="region"
      aria-label={`Player de vídeo${title ? `: ${title}` : ''}`}
      data-testid="addon-video-player"
      data-fill-mode={fillMode}
      data-volume-percent={volumePercent}
      data-brightness-percent={brightnessPercent}
      onKeyDown={handleKeyDown}
      onMouseMove={handleContainerMouseMove}
      onTouchStart={handleContainerTouchStart}
      onMouseLeave={() => {
        if (isPlaying && activePanel === null && !isScrubbing) {
          setControlsVisible(false);
        }
      }}
      className={`group/player relative h-full w-full overflow-hidden bg-black text-white outline-none select-none ${
        isFullscreen ? 'rounded-none' : 'rounded-xl'
      } ${!controlsVisible && isPlaying ? 'cursor-none' : ''}`}
    >
      {/* Core Video / Mediabunny WebCodecs Canvas Layer (brightness + fill mode applied exclusively to media layer) */}
      {useMediabunnyCanvas ? (
        <canvas
          ref={canvasRef}
          data-testid="mediabunny-canvas-surface"
          onClick={(e) => {
            e.stopPropagation();
            handleSurfaceTap(e.clientX, e.currentTarget);
          }}
          style={{ filter: buildVideoFilterStyle(brightnessPercent) }}
          className={`h-full w-full bg-black transition-[filter] duration-150 ${getFillModeClass(
            fillMode
          )}`}
        />
      ) : (
        <video
          key={`${src}-${corsMode}-${reloadNonce}`}
          ref={videoRef}
          autoPlay
          playsInline
          crossOrigin={corsMode === 'anonymous' ? 'anonymous' : undefined}
          poster={poster || undefined}
          onClick={(e) => {
            e.stopPropagation();
            handleSurfaceTap(e.clientX, e.currentTarget);
          }}
          style={{ filter: buildVideoFilterStyle(brightnessPercent) }}
          className={`h-full w-full bg-black transition-[filter] duration-150 ${getFillModeClass(
            fillMode
          )}`}
        />
      )}

      {/* Top Apple Glass Gradient Bar (Stream Title & Live Adjustments Summary) */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-3 bg-gradient-to-b from-black/80 via-black/35 to-transparent px-4 pt-3.5 pb-10 transition-opacity duration-200 ${
          controlsVisible || !isPlaying ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="min-w-0">
          {title && (
            <p className="truncate font-display text-sm font-semibold tracking-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] sm:text-base">
              {title}
            </p>
          )}
          {(streamLabel || addonName) && (
            <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-white/75 drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]">
              {streamLabel && <span className="truncate">{streamLabel}</span>}
              {streamLabel && addonName && <span aria-hidden="true">·</span>}
              {addonName && (
                <span className="font-mono text-[11px] text-white/70 shrink-0">
                  {addonName}
                </span>
              )}
            </p>
          )}
        </div>

        {/* Interactive Quick Status Readouts when customized (desktop/tablet) */}
        <div className="pointer-events-auto hidden items-center gap-2 shrink-0 sm:flex">
          {(mediabunnyInfo || useMediabunnyCanvas) && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActivePanel((p) => (p === 'mediabunny' ? null : 'mediabunny'));
              }}
              className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 font-mono text-[11px] font-medium backdrop-blur-xl transition-colors ${
                useMediabunnyCanvas
                  ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                  : 'border-white/20 bg-white/12 text-white/90 hover:bg-white/22'
              }`}
            >
              <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {mediabunnyInfo?.video
                  ? `${mediabunnyInfo.video.width}×${mediabunnyInfo.video.height}`
                  : 'Mediabunny'}
              </span>
            </button>
          )}

          {boostActive && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActivePanel((p) => (p === 'audio' ? null : 'audio'));
              }}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/20 px-2.5 font-mono text-[11px] font-medium text-sky-200 backdrop-blur-xl transition-colors hover:bg-sky-500/30 tabular-nums"
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{volumePercent}%</span>
            </button>
          )}

          {brightnessPercent !== DEFAULT_BRIGHTNESS_PERCENT && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActivePanel((p) => (p === 'brightness' ? null : 'brightness'));
              }}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-amber-300/35 bg-amber-400/18 px-2.5 font-mono text-[11px] font-medium text-amber-100 backdrop-blur-xl transition-colors hover:bg-amber-400/28 tabular-nums"
            >
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{brightnessPercent}%</span>
            </button>
          )}

          {fillMode !== 'contain' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleCycleFillMode();
              }}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/20 bg-white/12 px-2.5 text-[11px] font-medium text-white backdrop-blur-xl transition-colors hover:bg-white/22"
            >
              <Scan className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{fillModeLabel}</span>
            </button>
          )}
        </div>
      </div>

      {/* Transient Frosted HUD Feedback Toast */}
      {hudToast && (
        <div
          aria-live="polite"
          className="pointer-events-none absolute left-1/2 top-14 z-40 -translate-x-1/2 rounded-xl border border-white/20 bg-black/65 px-3.5 py-1.5 text-xs font-medium text-white shadow-[0_10px_28px_rgba(0,0,0,0.5)] backdrop-blur-2xl"
        >
          <span className="text-white/75">{hudToast.label}</span>
          <span className="mx-1.5 text-white/40" aria-hidden="true">
            ·
          </span>
          <span className="font-mono font-semibold tabular-nums text-white">
            {hudToast.value}
          </span>
        </div>
      )}

      {/* Autoplay Audio Unlock Banner */}
      {autoplayAudioLocked && isPlaying && !hasError && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void handleUnlockAutoplay();
          }}
          data-testid="unlock-autoplay-audio-button"
          className="absolute left-1/2 top-3.5 z-40 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#0a84ff]/50 bg-[#0a84ff]/90 px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_8px_24px_rgba(0,0,0,0.5)] backdrop-blur-xl transition-transform hover:scale-[1.03]"
        >
          <VolumeX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">
            Som silenciado pelo navegador · Toque para ativar som
          </span>
        </button>
      )}

      {/* Center Stage: Buffering / Error / Guest Autoplay Unlock / Paused Frosted Play Overlay */}
      {hasError ? (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80 px-4 text-center backdrop-blur-md">
          <div className="max-w-sm rounded-2xl border border-white/15 bg-white/[0.08] p-5 shadow-2xl backdrop-blur-2xl">
            <AlertCircle
              className="mx-auto h-7 w-7 text-red-400"
              aria-hidden="true"
            />
            <p className="mt-2.5 font-display text-sm font-semibold text-white">
              Erro na reprodução do stream
            </p>
            <p className="mt-1 text-xs leading-relaxed text-white/75">
              {errorDetail ||
                'Tente recarregar ou escolha outro stream compatível (MP4 / H.264).'}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  hasValidVideoTrackRef.current = false;
                  setHasError(false);
                  setReloadNonce((n) => n + 1);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#0a84ff] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#0070e0]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tentar novamente</span>
              </button>

              {onRequestCompatHlsFallback && !isUsingCompatHls && src && (
                <button
                  type="button"
                  onClick={() => {
                    hasValidVideoTrackRef.current = false;
                    setHasError(false);
                    const at = Math.max(
                      0,
                      Math.floor(currentTime || hlsStartOffsetSec || resumeTime)
                    );
                    onRequestCompatHlsFallback(at, 'Solicitado manualmente');
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-3.5 text-xs font-medium text-emerald-100 transition-colors hover:bg-emerald-500/30"
                >
                  <span>Modo Compatível H.264</span>
                </button>
              )}

              {onRequestProxyFallback &&
                !isUsingProxy &&
                /^https?:\/\//i.test(src) && (
                  <button
                    type="button"
                    onClick={() => {
                      hasValidVideoTrackRef.current = false;
                      setHasError(false);
                      onRequestProxyFallback();
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-3.5 text-xs font-medium text-white transition-colors hover:bg-white/25"
                  >
                    <span>Abrir via Proxy REFLIX</span>
                  </button>
                )}

              {!isHlsSource && !isTorrentStreamSrc && !useMediabunnyCanvas && (
                <button
                  type="button"
                  onClick={() => {
                    hasValidVideoTrackRef.current = false;
                    setHasError(false);
                    setMediabunnyFailed(false);
                    setUserEnginePref(true);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-3.5 text-xs font-medium text-white transition-colors hover:bg-white/25"
                >
                  <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Usar motor Mediabunny</span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : isBuffering ? (
        <div
          data-testid="player-title-buffering-loader"
          aria-label="Carregando vídeo"
          className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/45 px-6 text-center backdrop-blur-[2px]"
        >
          <motion.div
            animate={{
              opacity: [0.32, 1, 0.32],
              scale: [0.985, 1.015, 0.985],
            }}
            transition={{
              duration: 1.75,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className="flex items-center justify-center"
          >
            {logoUrl && logoErrorUrl !== logoUrl ? (
              <ProtectedTitleLogo
                src={logoUrl}
                alt={mediaTitle || title || 'Carregando'}
                surface="dark"
                onError={() => setLogoErrorUrl(logoUrl)}
                className="max-h-14 max-w-[min(70vw,280px)] object-contain drop-shadow-[0_10px_28px_rgba(0,0,0,0.88)] sm:max-h-20 sm:max-w-[340px]"
                fallback={
                  <span className="font-display text-xl font-extrabold tracking-tight text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.9)] sm:text-3xl">
                    {mediaTitle || title || 'REFLIX'}
                  </span>
                }
              />
            ) : (
              <span className="font-display text-xl font-extrabold tracking-tight text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.9)] sm:text-3xl">
                {mediaTitle || title || 'REFLIX'}
              </span>
            )}
          </motion.div>
        </div>
      ) : !isPlaying && autoplayPlayLocked ? (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/55 px-4 text-center backdrop-blur-sm">
          <button
            type="button"
            data-testid="unlock-autoplay-play-button"
            onClick={(e) => {
              e.stopPropagation();
              void handleUnlockAutoplay();
            }}
            className="inline-flex items-center gap-2.5 rounded-full border border-white/30 bg-[#007aff] px-5 py-3 text-sm font-semibold text-white shadow-[0_14px_38px_rgba(0,0,0,0.55)] transition-transform hover:scale-[1.03] hover:bg-[#0062cc]"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>Toque para iniciar o vídeo</span>
          </button>
        </div>
      ) : (!isPlaying || controlsVisible) && activePanel === null ? (
        <div
          data-testid="player-center-transport"
          className={`pointer-events-none absolute inset-0 z-10 -translate-y-5 items-center justify-center gap-5 sm:translate-y-0 sm:gap-8 ${
            showNextEpisodeButton ? 'hidden sm:flex' : 'flex'
          }`}
        >
          <button
            type="button"
            data-testid="player-center-seek-back"
            onClick={(e) => {
              e.stopPropagation();
              seekBy(-10);
            }}
            aria-label="Retroceder 10 segundos"
            className="pointer-events-auto inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white shadow-lg backdrop-blur-xl transition-transform hover:scale-105 hover:bg-black/65 sm:h-12 sm:w-12"
          >
            <RotateCcw className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="player-center-play-pause"
            onClick={(e) => {
              e.stopPropagation();
              togglePlayPause();
            }}
            aria-label={isPlaying ? 'Pausar vídeo' : 'Reproduzir vídeo'}
            className="pointer-events-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-white/30 bg-white/15 text-white shadow-[0_14px_38px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.35)] backdrop-blur-2xl transition-all duration-150 hover:scale-105 hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white sm:h-16 sm:w-16"
          >
            {isPlaying ? (
              <Pause
                className="h-5 w-5 fill-current sm:h-7 sm:w-7"
                aria-hidden="true"
              />
            ) : (
              <Play
                className="h-5 w-5 translate-x-[1px] fill-current sm:h-7 sm:w-7 sm:translate-x-[1.5px]"
                aria-hidden="true"
              />
            )}
          </button>

          <button
            type="button"
            data-testid="player-center-seek-forward"
            onClick={(e) => {
              e.stopPropagation();
              seekBy(10);
            }}
            aria-label="Avançar 10 segundos"
            className="pointer-events-auto inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white shadow-lg backdrop-blur-xl transition-transform hover:scale-105 hover:bg-black/65 sm:h-12 sm:w-12"
          >
            <RotateCw className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Floating Apple Glass Popovers: Audio Boost (0–500%) & Brightness (40–200%) */}
      {activePanel === 'audio' &&
        renderControlPopover(
          <div
            role="dialog"
            aria-label="Ajuste de volume e Audio Boost até 500%"
            onClick={(e) => e.stopPropagation()}
            style={boundedPopoverStyle}
            className={`${compactPopoverWidthClass} max-h-[min(78dvh,420px)] overflow-y-auto rounded-2xl border border-white/20 bg-[#14171f]/92 p-4 text-white shadow-[0_22px_54px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-2xl`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Volume2
                  className={`h-4 w-4 ${
                    boostActive ? 'text-sky-400' : 'text-white/85'
                  }`}
                  aria-hidden="true"
                />
                <span className="font-display text-xs font-semibold tracking-tight text-white">
                  Volume & Audio Boost
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    boostActive ? 'text-sky-300' : 'text-white'
                  }`}
                >
                  {isMuted ? 'Mudo' : `${volumePercent}%`}
                </span>
                {volumePercent !== DEFAULT_VOLUME_PERCENT && (
                  <button
                    type="button"
                    onClick={() => handleVolumeChange(DEFAULT_VOLUME_PERCENT)}
                    className="rounded-lg border border-white/15 bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white/85 transition-colors hover:bg-white/20"
                  >
                    100%
                  </button>
                )}
                {popoverLayout.mode !== 'anchored' && (
                  <button
                    type="button"
                    onClick={() => setActivePanel(null)}
                    aria-label="Fechar painel de volume"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <div className="mt-3.5 space-y-2">
              <div className="relative flex items-center">
                <input
                  type="range"
                  min={MIN_VOLUME_PERCENT}
                  max={MAX_VOLUME_PERCENT}
                  step={5}
                  value={isMuted ? 0 : volumePercent}
                  aria-label="Controle de volume e boost até 500%"
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  style={{
                    background: `linear-gradient(to right, #0a84ff 0%, #38bdf8 ${((isMuted ? 0 : volumePercent) / MAX_VOLUME_PERCENT) * 100}%, rgba(255,255,255,0.2) ${((isMuted ? 0 : volumePercent) / MAX_VOLUME_PERCENT) * 100}%, rgba(255,255,255,0.2) 100%)`,
                  }}
                  className="h-2 w-full cursor-pointer appearance-none rounded-full [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-white/80 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-[0_2px_8px_rgba(0,0,0,0.45)]"
                />
              </div>
              <div className="flex items-center justify-between font-mono text-[10px] text-white/55 tabular-nums">
                <span>0%</span>
                <span className="text-white/80">100% padrão</span>
                <span className="text-sky-300">500% máx</span>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-4 gap-1.5">
              {VOLUME_BOOST_PRESETS.map((preset) => {
                const active = !isMuted && volumePercent === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleVolumeChange(preset)}
                    className={`h-8 rounded-xl border font-mono text-xs font-medium tabular-nums transition-colors duration-75 ${
                      active
                        ? 'border-[#0a84ff]/70 bg-[#0a84ff]/35 text-white'
                        : 'border-white/12 bg-white/[0.07] text-white/80 hover:bg-white/[0.15]'
                    }`}
                  >
                    {preset}%
                  </button>
                );
              })}
            </div>

            {!boostSupported && (
              <p className="mt-2.5 text-[11px] leading-snug text-amber-200/85">
                Este servidor não libera cabeçalhos CORS; o boost acima de 100% fica
                limitado ao volume nativo do navegador.
              </p>
            )}
          </div>
        )}

      {activePanel === 'brightness' &&
        renderControlPopover(
          <div
            role="dialog"
            aria-label="Ajuste de brilho da imagem"
            onClick={(e) => e.stopPropagation()}
            style={boundedPopoverStyle}
            className={`${compactPopoverWidthClass} max-h-[min(78dvh,420px)] overflow-y-auto rounded-2xl border border-white/20 bg-[#14171f]/92 p-4 text-white shadow-[0_22px_54px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-2xl`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sun className="h-4 w-4 text-amber-300" aria-hidden="true" />
                <span className="font-display text-xs font-semibold tracking-tight text-white">
                  Brilho da tela
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-xs font-semibold tabular-nums text-amber-200">
                  {brightnessPercent}%
                </span>
                {brightnessPercent !== DEFAULT_BRIGHTNESS_PERCENT && (
                  <button
                    type="button"
                    onClick={() =>
                      handleBrightnessChange(DEFAULT_BRIGHTNESS_PERCENT)
                    }
                    className="rounded-lg border border-white/15 bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white/85 transition-colors hover:bg-white/20"
                  >
                    Resetar
                  </button>
                )}
                {popoverLayout.mode !== 'anchored' && (
                  <button
                    type="button"
                    onClick={() => setActivePanel(null)}
                    aria-label="Fechar painel de brilho"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <div className="mt-3.5 space-y-2">
              <input
                type="range"
                min={MIN_BRIGHTNESS_PERCENT}
                max={MAX_BRIGHTNESS_PERCENT}
                step={5}
                value={brightnessPercent}
                aria-label="Controle de brilho do vídeo"
                onChange={(e) => handleBrightnessChange(Number(e.target.value))}
                style={{
                  background: `linear-gradient(to right, #fbbf24 0%, #f59e0b ${((brightnessPercent - MIN_BRIGHTNESS_PERCENT) / (MAX_BRIGHTNESS_PERCENT - MIN_BRIGHTNESS_PERCENT)) * 100}%, rgba(255,255,255,0.2) ${((brightnessPercent - MIN_BRIGHTNESS_PERCENT) / (MAX_BRIGHTNESS_PERCENT - MIN_BRIGHTNESS_PERCENT)) * 100}%, rgba(255,255,255,0.2) 100%)`,
                }}
                className="h-2 w-full cursor-pointer appearance-none rounded-full [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-white/80 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-[0_2px_8px_rgba(0,0,0,0.45)]"
              />
              <div className="flex items-center justify-between font-mono text-[10px] text-white/55 tabular-nums">
                <span>40%</span>
                <span className="text-white/80">100%</span>
                <span>200%</span>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-4 gap-1.5">
              {BRIGHTNESS_PRESETS.map((preset) => {
                const active = brightnessPercent === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleBrightnessChange(preset)}
                    className={`h-8 rounded-xl border font-mono text-xs font-medium tabular-nums transition-colors ${
                      active
                        ? 'border-amber-400/70 bg-amber-400/25 text-amber-100'
                        : 'border-white/12 bg-white/[0.07] text-white/80 hover:bg-white/[0.15]'
                    }`}
                  >
                    {preset}%
                  </button>
                );
              })}
            </div>
          </div>
        )}

      {activePanel === 'mediabunny' &&
        renderControlPopover(
          <div
            role="dialog"
            aria-label="Inspeção e motor Mediabunny"
            onClick={(e) => e.stopPropagation()}
            style={boundedPopoverStyle}
            className={`${compactPopoverWidthClass} max-h-[min(78dvh,420px)] overflow-y-auto rounded-2xl border border-white/20 bg-[#14171f]/94 p-4 text-white shadow-[0_22px_54px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-2xl`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span className="font-display text-xs font-semibold tracking-tight text-white">
                  Mediabunny API
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[11px] text-white/70">
                  {useMediabunnyCanvas ? 'WebCodecs CanvasSink' : 'HTML5 Stream'}
                </span>
                {popoverLayout.mode !== 'anchored' && (
                  <button
                    type="button"
                    onClick={() => setActivePanel(null)}
                    aria-label="Fechar painel Mediabunny"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {mediabunnyInfo ? (
              <div className="mt-3 space-y-1.5 rounded-xl border border-white/10 bg-white/[0.05] p-2.5 text-[11px] text-white/80">
                <p className="font-mono text-white/95">
                  {formatMediabunnyTrackSummary(mediabunnyInfo)}
                </p>
                {mediabunnyInfo.video && (
                  <p>
                    Vídeo: {mediabunnyInfo.video.codec || 'n/d'} ·{' '}
                    {mediabunnyInfo.video.canDecode ? 'Decodificável' : 'Limitado'}
                  </p>
                )}
                {mediabunnyInfo.audio && (
                  <p>
                    Áudio: {mediabunnyInfo.audio.codec || 'n/d'} ·{' '}
                    {mediabunnyInfo.audio.sampleRate} Hz
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-2.5 text-[11px] text-white/65">
                Analisando cabeçalhos do stream via Mediabunny...
              </p>
            )}

            {!isHlsSource && !localFile && src && (
              <button
                type="button"
                onClick={() => {
                  setMediabunnyFailed(false);
                  setUserEnginePref((prev) => !prev);
                  setActivePanel(null);
                }}
                className="mt-3 flex h-8 w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 text-xs font-medium text-white transition-colors hover:bg-white/20"
              >
                <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {useMediabunnyCanvas
                    ? 'Usar player HTML5 padrão'
                    : 'Ativar motor Mediabunny (WebCodecs)'}
                </span>
              </button>
            )}
          </div>
        )}

      {activePanel === 'addons' &&
        renderControlPopover(
          <div
            role="dialog"
            aria-label="Addons instalados e fontes de stream"
            data-testid="player-addons-popover"
            onClick={(e) => e.stopPropagation()}
            style={boundedPopoverStyle}
            className={addonsPopoverContainerClass}
          >
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-white/10 pb-2.5">
              <div className="flex min-w-0 items-center gap-1.5">
                <Settings className="h-4 w-4 shrink-0 text-[#38bdf8]" aria-hidden="true" />
                <span className="whitespace-nowrap font-display text-xs font-semibold tracking-tight text-white">
                  Addons e Fontes
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {onRetryStreams && (
                  <button
                    type="button"
                    disabled={loadingStreams}
                    onClick={() => {
                      onRetryStreams();
                      showToast('Fontes', 'Recarregando addons...');
                    }}
                    title="Recarregar fontes"
                    className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2 text-[11px] font-medium text-white/90 transition-colors hover:bg-white/20 disabled:opacity-50"
                  >
                    <RotateCcw
                      className={`h-3 w-3 ${loadingStreams ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>Recarregar</span>
                  </button>
                )}
                {onOpenManageAddons && (
                  <button
                    type="button"
                    onClick={() => {
                      setActivePanel(null);
                      onOpenManageAddons();
                    }}
                    className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2 text-[11px] font-medium text-white/90 transition-colors hover:bg-white/20"
                  >
                    <Puzzle className="h-3 w-3" aria-hidden="true" />
                    <span>Gerenciar</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="close-player-addons-popover"
                  onClick={() => setActivePanel(null)}
                  aria-label="Fechar addons e fontes"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-2.5 min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
              {addons.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-white/55">
                    Addons instalados ({addons.filter((a) => a.enabled).length})
                  </p>
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => setAddonFilterInPlayer('all')}
                      className={`flex w-full items-center justify-between rounded-xl border px-2.5 py-2 text-left text-xs transition-colors ${
                        addonFilterInPlayer === 'all'
                          ? 'border-[#0a84ff]/60 bg-[#0a84ff]/20 text-white'
                          : 'border-white/10 bg-white/[0.04] text-white/80 hover:bg-white/[0.09]'
                      }`}
                    >
                      <span className="font-medium">Todos os addons ativos</span>
                      <span className="font-mono text-[10px] text-white/65 tabular-nums">
                        {streams.length} {streams.length === 1 ? 'opção' : 'opções'}
                      </span>
                    </button>

                    {addons
                      .filter((a) => a.enabled)
                      .map((addon) => {
                        const count = streams.filter(
                          (s) => s.addonId === addon.id || s.addonName === addon.name
                        ).length;
                        const isActiveFilter = addonFilterInPlayer === addon.name;
                        const isDefaultAddon = addon.id === 'com.fenixflix';
                        return (
                          <button
                            key={addon.id}
                            type="button"
                            onClick={() => {
                              setAddonFilterInPlayer((prev) =>
                                prev === addon.name ? 'all' : addon.name
                              );
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left text-xs transition-colors ${
                              isActiveFilter
                                ? 'border-[#0a84ff]/60 bg-[#0a84ff]/22 text-white'
                                : 'border-white/10 bg-white/[0.05] text-white/85 hover:bg-white/[0.1]'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="truncate font-medium">{addon.name}</span>
                              {isDefaultAddon && (
                                <span className="shrink-0 rounded-md border border-emerald-400/35 bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-emerald-200">
                                  Padrão
                                </span>
                              )}
                            </div>
                            <span className="shrink-0 font-mono text-[10px] text-white/65 tabular-nums">
                              {loadingStreams
                                ? '...'
                                : `${count} ${count === 1 ? 'stream' : 'streams'}`}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}

              <div>
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-white/55">
                  Fontes disponíveis neste título
                </p>
                {loadingStreams ? (
                  <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs text-white/75">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Buscando streams...</span>
                  </div>
                ) : (() => {
                    const selectedAddonObj = addons.find(
                      (a) => a.name === addonFilterInPlayer || a.id === addonFilterInPlayer
                    );
                    const filtered =
                      addonFilterInPlayer === 'all'
                        ? streams
                        : streams.filter(
                            (s) =>
                              s.addonName === addonFilterInPlayer ||
                              (selectedAddonObj ? s.addonId === selectedAddonObj.id : false)
                          );
                    const playableList = filtered
                      .filter((s) => Boolean(getPlayableStreamUrl(s)))
                      .slice(0, 30);

                    if (playableList.length === 0) {
                      return (
                        <p className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-[11px] text-white/65">
                          {streams.length === 0
                            ? 'Nenhuma fonte alternativa carregada no momento.'
                            : 'Nenhuma fonte reproduzível encontrada para este addon.'}
                        </p>
                      );
                    }

                    return (
                      <div className="space-y-1.5">
                        {playableList.map((stream) => {
                          const isSelected = selectedStreamUid === stream.uid;
                          return (
                            <button
                              key={stream.uid}
                              type="button"
                              onClick={() => {
                                onSelectStream?.(stream);
                                showToast('Fonte', `${stream.addonName} · ${stream.label}`);
                                setActivePanel(null);
                              }}
                              className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left text-xs transition-colors ${
                                isSelected
                                  ? 'border-[#0a84ff]/70 bg-[#0a84ff]/28 text-white'
                                  : 'border-white/10 bg-white/[0.05] text-white/85 hover:bg-white/[0.12]'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate font-semibold">
                                    {stream.label}
                                  </span>
                                  <span className="shrink-0 font-mono text-[10px] text-white/60">
                                    · {stream.addonName}
                                  </span>
                                </div>
                                {stream.description && (
                                  <p className="mt-0.5 line-clamp-1 text-[10px] text-white/60">
                                    {stream.description}
                                  </p>
                                )}
                              </div>
                              {isSelected && (
                                <Check
                                  className="h-3.5 w-3.5 shrink-0 text-sky-300"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}
              </div>

              {onTriggerCompatHls && !isUsingCompatHls && (
                <button
                  type="button"
                  disabled={compatHlsLoading}
                  onClick={() => {
                    onTriggerCompatHls();
                    setActivePanel(null);
                  }}
                  className="flex h-8 w-full items-center justify-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/18 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-500/28 disabled:opacity-50"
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
        )}

      {/* Netflix-style Next Episode Overlay (appears during credits or episode end) */}
      {showNextEpisodeButton && nextEpisode && activePanel === null && (
        <div
          data-testid="next-episode-overlay"
          data-credits-source={creditsTriggerSource}
          onClick={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          className={`pointer-events-auto absolute right-3 z-40 flex flex-col items-end gap-1 transition-all duration-200 sm:right-6 sm:gap-1.5 ${
            controlsVisible || !isPlaying || activePanel !== null
              ? 'bottom-[78px] sm:bottom-[108px]'
              : 'bottom-4 sm:bottom-7'
          }`}
        >
          <p className="max-w-[240px] truncate text-right text-[10px] font-medium leading-none text-white/85 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] sm:max-w-[290px] sm:text-xs sm:leading-normal">
            A seguir · T{nextEpisode.season} E{nextEpisode.episode}
            {nextEpisode.episodeName ? ` — ${nextEpisode.episodeName}` : ''}
          </p>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              data-testid="dismiss-next-episode-button"
              onTouchStart={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleDismissNextEpisode}
              className="inline-flex h-8 cursor-pointer touch-manipulation select-none items-center justify-center rounded-lg border border-white/25 bg-black/70 px-2.5 text-[11px] font-medium text-white/90 shadow-[0_10px_28px_rgba(0,0,0,0.55)] backdrop-blur-md transition-colors hover:bg-black/88 hover:text-white sm:h-11 sm:px-3.5 sm:text-xs"
            >
              Assistir créditos
            </button>

            <button
              type="button"
              data-testid="next-episode-liquid-button"
              data-fill-percent={Math.round(liquidFillState.percent)}
              aria-label={`Próximo episódio: Temporada ${nextEpisode.season} Episódio ${nextEpisode.episode}`}
              onTouchStart={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleManualNextEpisode}
              className="relative inline-flex h-8 cursor-pointer touch-manipulation select-none items-center justify-center overflow-hidden rounded-lg border border-white/35 bg-[#16181f]/85 px-3 text-[11px] font-semibold text-white shadow-[0_14px_34px_rgba(0,0,0,0.68)] backdrop-blur-md transition-transform hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-white sm:h-11 sm:px-5 sm:text-sm"
            >
              {/* Unfilled dark layer text */}
              <span className="pointer-events-none relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap sm:gap-2">
                <Play className="h-3.5 w-3.5 fill-current sm:h-4 sm:w-4" aria-hidden="true" />
                <span>Próximo episódio</span>
              </span>

              {/* Pure white liquid fill layer with subtle animated meniscus wave */}
              {autoplayNextEpisode && (
                <>
                  <span
                    aria-hidden="true"
                    style={{ width: `${liquidFillState.percent}%` }}
                    className="pointer-events-none absolute inset-y-0 left-0 z-10 bg-white"
                  >
                    {liquidFillState.percent > 1 && liquidFillState.percent < 99.5 && (
                      <svg
                        viewBox="0 0 12 44"
                        preserveAspectRatio="none"
                        className="next-ep-liquid-wave pointer-events-none absolute top-0 left-full h-full w-2 -translate-x-1/2 text-white"
                      >
                        <path
                          d="M0,0 C5,9 2,22 6,33 C9,38 5,44 0,44 L0,0 Z"
                          fill="currentColor"
                        />
                      </svg>
                    )}
                  </span>

                  <span
                    aria-hidden="true"
                    style={{
                      clipPath: `inset(0 ${Math.max(0, 100 - liquidFillState.percent)}% 0 0)`,
                    }}
                    className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-3 text-[#0b0d12] sm:px-5"
                  >
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#0b0d12] sm:gap-2">
                      <Play className="h-3.5 w-3.5 fill-current sm:h-4 sm:w-4" aria-hidden="true" />
                      <span>Próximo episódio</span>
                    </span>
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Bottom Apple Liquid Glass Control Dock */}
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/88 via-black/45 to-transparent px-1.5 pt-5 pb-1.5 transition-all duration-200 sm:px-4 sm:pt-10 sm:pb-3.5 ${
          controlsVisible || !isPlaying || activePanel !== null
            ? 'translate-y-0 opacity-100'
            : 'translate-y-2 opacity-0'
        }`}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className={`rounded-2xl border border-white/15 bg-[#12141a]/70 px-1.5 py-1.5 shadow-[0_14px_34px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-2xl sm:px-3.5 sm:py-2.5 ${
            controlsVisible || !isPlaying || activePanel !== null
              ? 'pointer-events-auto'
              : 'pointer-events-none'
          }`}
        >
          {/* Interactive Progress Timeline */}
          <div className="relative mb-1 flex items-center gap-2.5 sm:mb-2">
            {hoverSeek && duration > 0 && (
              <div
                style={{ left: `${hoverSeek.percent}%` }}
                className="pointer-events-none absolute -top-8 -translate-x-1/2 rounded-lg border border-white/20 bg-black/80 px-2 py-0.5 font-mono text-[11px] font-medium text-white shadow-md backdrop-blur-md tabular-nums"
              >
                {formatPlayerTime(hoverSeek.time)}
              </div>
            )}

            <div
              ref={scrubberRef}
              role="slider"
              tabIndex={0}
              aria-label="Linha do tempo do vídeo"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration || 0)}
              aria-valuenow={Math.round(currentTime)}
              aria-valuetext={`${formatPlayerTime(currentTime)} de ${formatPlayerTime(duration)}`}
              onPointerDown={handleScrubberPointerDown}
              onMouseMove={handleScrubberMouseMove}
              onMouseLeave={() => setHoverSeek(null)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') {
                  e.stopPropagation();
                  e.preventDefault();
                  seekBy(-5);
                } else if (e.key === 'ArrowRight') {
                  e.stopPropagation();
                  e.preventDefault();
                  seekBy(5);
                }
              }}
              className="group/track relative flex h-4 flex-1 cursor-pointer items-center sm:h-5"
            >
              <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/20 transition-all duration-150 group-hover/track:h-2">
                <div
                  style={{ width: `${bufferedPct}%` }}
                  className="absolute inset-y-0 left-0 rounded-full bg-white/25"
                />
                <div
                  style={{ width: `${progressPct}%` }}
                  className="absolute inset-y-0 left-0 rounded-full bg-[#0a84ff]"
                />
              </div>
              <div
                style={{ left: `${progressPct}%` }}
                className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/80 bg-white shadow-[0_0_10px_rgba(10,132,255,0.65)] transition-transform duration-150 group-hover/track:scale-110"
              />
            </div>

            <span className="shrink-0 font-mono text-[10px] text-white/80 tabular-nums sm:hidden">
              {formatPlayerTime(currentTime)} / {formatPlayerTime(duration)}
            </span>
          </div>

          {/* Primary Transport & Feature Controls */}
          <div className="no-scrollbar flex items-center justify-between gap-1 overflow-x-auto sm:gap-2">
            {/* Left Group: Play/Pause, Skip, Audio + 500% Boost, Timecode */}
            <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
              <button
                type="button"
                onClick={togglePlayPause}
                aria-label={isPlaying ? 'Pausar' : 'Reproduzir'}
                title={isPlaying ? 'Pausar' : 'Reproduzir'}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white sm:h-9 sm:w-9"
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                ) : (
                  <Play
                    className="h-4 w-4 translate-x-[0.5px] fill-current"
                    aria-hidden="true"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => seekBy(-10)}
                aria-label="Retroceder 10 segundos"
                title="Retroceder 10s"
                className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-white sm:inline-flex"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => seekBy(10)}
                aria-label="Avançar 10 segundos"
                title="Avançar 10s"
                className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-white sm:inline-flex"
              >
                <RotateCw className="h-4 w-4" aria-hidden="true" />
              </button>

              {/* Volume Mute + Boost Popover Trigger + Desktop Inline Slider */}
              <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={isMuted ? 'Ativar som' : 'Silenciar'}
                  title={isMuted ? 'Ativar som' : 'Silenciar'}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-white sm:h-9 sm:w-9"
                >
                  <VolumeIcon
                    className={`h-4 w-4 ${
                      boostActive ? 'text-sky-400' : 'text-white'
                    }`}
                    aria-hidden="true"
                  />
                </button>

                <div className="hidden items-center gap-1.5 lg:flex">
                  <input
                    type="range"
                    min={MIN_VOLUME_PERCENT}
                    max={MAX_VOLUME_PERCENT}
                    step={5}
                    value={isMuted ? 0 : volumePercent}
                    aria-label="Volume rápido até 500%"
                    onChange={(e) => handleVolumeChange(Number(e.target.value))}
                    style={{
                      background: `linear-gradient(to right, #0a84ff 0%, #38bdf8 ${((isMuted ? 0 : volumePercent) / MAX_VOLUME_PERCENT) * 100}%, rgba(255,255,255,0.25) ${((isMuted ? 0 : volumePercent) / MAX_VOLUME_PERCENT) * 100}%, rgba(255,255,255,0.25) 100%)`,
                    }}
                    className="h-1.5 w-20 cursor-pointer appearance-none rounded-full [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-sm"
                  />
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setActivePanel((prev) => (prev === 'audio' ? null : 'audio'))
                  }
                  aria-expanded={activePanel === 'audio'}
                  aria-label={`Abrir Audio Boost (${volumePercent}%)`}
                  title="Volume e Audio Boost até 500%"
                  className={`inline-flex h-8 shrink-0 items-center justify-center rounded-xl px-1.5 font-mono text-[10px] font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-white sm:h-9 sm:px-2 sm:text-[11px] ${
                    activePanel === 'audio'
                      ? 'bg-[#0a84ff]/35 text-white'
                      : boostActive
                        ? 'bg-sky-500/20 text-sky-300 hover:bg-sky-500/30'
                        : 'text-white/85 hover:bg-white/15 hover:text-white'
                  }`}
                >
                  <span>{isMuted ? '0%' : `${volumePercent}%`}</span>
                </button>
              </div>

              <span className="ml-1 hidden truncate font-mono text-xs text-white/80 tabular-nums sm:inline">
                {formatPlayerTime(currentTime)}
                <span className="mx-1 text-white/40">/</span>
                {formatPlayerTime(duration)}
              </span>
            </div>

            {/* Right Group: Brightness, Fill Screen, Speed, PiP, Fullscreen */}
            <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
              {/* Brightness Control */}
              <button
                type="button"
                onClick={() =>
                  setActivePanel((prev) =>
                    prev === 'brightness' ? null : 'brightness'
                  )
                }
                aria-expanded={activePanel === 'brightness'}
                aria-label={`Ajustar brilho (${brightnessPercent}%)`}
                title="Brilho da tela"
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1 rounded-xl text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-white sm:h-9 sm:w-auto sm:px-2 ${
                  activePanel === 'brightness'
                    ? 'bg-amber-400/25 text-amber-200'
                    : brightnessPercent !== DEFAULT_BRIGHTNESS_PERCENT
                      ? 'bg-amber-400/18 text-amber-200 hover:bg-amber-400/28'
                      : 'text-white/90 hover:bg-white/15 hover:text-white'
                }`}
              >
                <Sun className="h-4 w-4" aria-hidden="true" />
                {brightnessPercent !== DEFAULT_BRIGHTNESS_PERCENT && (
                  <span className="hidden font-mono text-[11px] tabular-nums sm:inline">
                    {brightnessPercent}%
                  </span>
                )}
              </button>

              {/* Fill Screen Mode (Ajustar / Preencher / Esticar) */}
              <button
                type="button"
                onClick={handleCycleFillMode}
                aria-label={`Modo de tela: ${fillModeLabel}. Clique para alternar para preencher a tela`}
                title={`Tela: ${fillModeLabel} (Z)`}
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-white sm:h-9 sm:w-auto sm:px-2.5 ${
                  fillMode !== 'contain'
                    ? 'bg-white/20 text-white'
                    : 'text-white/90 hover:bg-white/15 hover:text-white'
                }`}
              >
                <Expand className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{fillModeLabel}</span>
              </button>

              {/* Playback Speed */}
              <button
                type="button"
                onClick={handleCyclePlaybackRate}
                aria-label={`Velocidade de reprodução: ${playbackRate}x`}
                title="Alterar velocidade"
                className="inline-flex h-8 min-w-[28px] shrink-0 items-center justify-center rounded-xl px-1.5 font-mono text-[10px] font-semibold text-white/90 tabular-nums transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-white sm:h-9 sm:min-w-[36px] sm:px-2 sm:text-[11px]"
              >
                {playbackRate}x
              </button>

              {/* Settings Gear: Installed Addons & Stream Switcher */}
              <button
                type="button"
                data-testid="player-settings-gear-button"
                onClick={() =>
                  setActivePanel((prev) => (prev === 'addons' ? null : 'addons'))
                }
                aria-expanded={activePanel === 'addons'}
                aria-label="Configurações de addons e fontes"
                title="Addons instalados e fontes"
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-white sm:h-9 sm:w-9 ${
                  activePanel === 'addons'
                    ? 'bg-[#0a84ff]/35 text-white'
                    : 'text-white/90 hover:bg-white/15 hover:text-white'
                }`}
              >
                <Settings className="h-4 w-4" aria-hidden="true" />
              </button>

              {/* Picture-in-Picture */}
              {pipSupported && !useMediabunnyCanvas && (
                <button
                  type="button"
                  onClick={() => void togglePiP()}
                  aria-label="Picture-in-Picture"
                  title="Picture-in-Picture"
                  className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-white sm:inline-flex"
                >
                  <PictureInPicture2 className="h-4 w-4" aria-hidden="true" />
                </button>
              )}

              {/* Fullscreen */}
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                aria-label={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
                title={isFullscreen ? 'Sair da tela cheia (F)' : 'Tela cheia (F)'}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-white sm:h-9 sm:w-9"
              >
                {isFullscreen ? (
                  <Minimize className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Maximize className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
