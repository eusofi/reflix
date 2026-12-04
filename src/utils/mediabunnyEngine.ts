import {
  ALL_FORMATS,
  AudioBufferSink,
  BlobSource,
  CanvasSink,
  Input,
  UrlSource,
  type WrappedAudioBuffer,
  type WrappedCanvas,
} from 'mediabunny';
import type { MediabunnyInspectionResult } from '../types/media';

export function formatMediabunnyTrackSummary(
  info: MediabunnyInspectionResult | null
): string | null {
  if (!info) return null;
  const parts: string[] = [info.formatName.toUpperCase()];
  if (info.video) {
    parts.push(`${info.video.width}×${info.video.height}`);
    if (info.video.codec) parts.push(info.video.codec.toUpperCase());
    if (info.video.fps) parts.push(`${info.video.fps} fps`);
  }
  if (info.audio) {
    if (info.audio.codec) parts.push(info.audio.codec.toUpperCase());
    parts.push(`${info.audio.channels}ch`);
  }
  return parts.join(' · ');
}

export async function inspectMediaWithMediabunny(
  sourceInput: string | File | Blob,
  signal?: AbortSignal
): Promise<MediabunnyInspectionResult> {
  const source =
    typeof sourceInput === 'string'
      ? new UrlSource(sourceInput)
      : new BlobSource(sourceInput);

  const input = new Input({
    formats: ALL_FORMATS,
    source,
  });

  try {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const [format, mimeType, duration, tags, videoTrack, audioTrack] =
      await Promise.all([
        input.getFormat(),
        input.getMimeType().catch(() => 'video/mp4'),
        input
          .getDurationFromMetadata(undefined, { skipLiveWait: true })
          .catch(() => null),
        input.getMetadataTags().catch(() => ({})),
        input.getPrimaryVideoTrack().catch(() => null),
        input.getPrimaryAudioTrack().catch(() => null),
      ]);

    let videoInfo: MediabunnyInspectionResult['video'];
    if (videoTrack) {
      const [codec, width, height, canDecode, fpsMetrics] = await Promise.all([
        videoTrack.getCodec().catch(() => null),
        videoTrack.getDisplayWidth().catch(() => 0),
        videoTrack.getDisplayHeight().catch(() => 0),
        videoTrack.canDecode().catch(() => false),
        videoTrack
          .computeFrameRateMetrics({ targetPacketCount: 64 })
          .catch(() => null),
      ]);
      const rawFps = fpsMetrics?.bestGuessFrameRate ?? null;
      videoInfo = {
        codec,
        width,
        height,
        fps:
          rawFps && Number.isFinite(rawFps) && rawFps > 0
            ? Number(rawFps.toFixed(2))
            : null,
        canDecode,
      };
    }

    let audioInfo: MediabunnyInspectionResult['audio'];
    if (audioTrack) {
      const [codec, channels, sampleRate, canDecode] = await Promise.all([
        audioTrack.getCodec().catch(() => null),
        audioTrack.getNumberOfChannels().catch(() => 0),
        audioTrack.getSampleRate().catch(() => 0),
        audioTrack.canDecode().catch(() => false),
      ]);
      audioInfo = {
        codec,
        channels,
        sampleRate,
        canDecode,
      };
    }

    const titleTag =
      tags && typeof tags === 'object' && 'title' in tags && typeof tags.title === 'string'
        ? tags.title
        : undefined;

    return {
      formatName: format.name,
      mimeType,
      duration:
        typeof duration === 'number' && Number.isFinite(duration)
          ? Number(duration.toFixed(2))
          : null,
      title: titleTag,
      video: videoInfo,
      audio: audioInfo,
    };
  } finally {
    input.dispose();
  }
}

export interface MediabunnyPlayerCallbacks {
  onReady: (info: {
    duration: number;
    width: number;
    height: number;
    inspection: MediabunnyInspectionResult;
  }) => void;
  onTimeUpdate: (currentTime: number, duration: number) => void;
  onPlayStateChange: (isPlaying: boolean) => void;
  onBufferingChange: (isBuffering: boolean) => void;
  onEnded: () => void;
  onError: (reason: string) => void;
  onAudioLockChange?: (locked: boolean) => void;
}

export class MediabunnyCanvasEngine {
  private sourceInput: string | File | Blob;
  private canvas: HTMLCanvasElement;
  private callbacks: MediabunnyPlayerCallbacks;

  private input: Input | null = null;
  private canvasSink: CanvasSink | null = null;
  private audioSink: AudioBufferSink | null = null;

  private audioCtx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private scheduledAudioSources = new Set<AudioBufferSourceNode>();

  private videoIterator: AsyncGenerator<WrappedCanvas, void, unknown> | null = null;
  private audioIterator: AsyncGenerator<WrappedAudioBuffer, void, unknown> | null = null;
  private nextFrame: WrappedCanvas | null = null;

  private rafId: number | null = null;
  private sessionId = 0;
  private disposed = false;

  private duration = 0;
  private currentTime = 0;
  private isPlaying = false;
  private playbackRate = 1;
  private volumePercent = 100;
  private isMuted = false;

  private anchorMediaTime = 0;
  private anchorPerfMs = 0;
  private lastUiEmitPerfMs = 0;
  private hasDrawnVideoFrame = false;
  private isSteppingFrame = false;

  constructor(
    sourceInput: string | File | Blob,
    canvas: HTMLCanvasElement,
    callbacks: MediabunnyPlayerCallbacks
  ) {
    this.sourceInput = sourceInput;
    this.canvas = canvas;
    this.callbacks = callbacks;
  }

  async init(initialTime = 0): Promise<void> {
    this.callbacks.onBufferingChange(true);
    try {
      const source =
        typeof this.sourceInput === 'string'
          ? new UrlSource(this.sourceInput)
          : new BlobSource(this.sourceInput);

      const input = new Input({
        formats: ALL_FORMATS,
        source,
      });
      this.input = input;

      const [format, mimeType, rawDuration, videoTrack, audioTrack] =
        await Promise.all([
          input.getFormat(),
          input.getMimeType().catch(() => 'video/mp4'),
          input
            .getDurationFromMetadata(undefined, { skipLiveWait: true })
            .catch(() => null),
          input.getPrimaryVideoTrack().catch(() => null),
          input.getPrimaryAudioTrack().catch(() => null),
        ]);

      if (this.disposed) return;

      if (!videoTrack) {
        throw new Error('Nenhuma trilha de vídeo encontrada pelo Mediabunny.');
      }

      const [videoCanDecode, vCodec, vWidth, vHeight, fpsMetrics] =
        await Promise.all([
          videoTrack.canDecode().catch(() => false),
          videoTrack.getCodec().catch(() => null),
          videoTrack.getDisplayWidth().catch(() => 1280),
          videoTrack.getDisplayHeight().catch(() => 720),
          videoTrack
            .computeFrameRateMetrics({ targetPacketCount: 64 })
            .catch(() => null),
        ]);

      if (!videoCanDecode) {
        throw new Error(
          `Codec de vídeo (${vCodec || 'desconhecido'}) não suportado pelo WebCodecs deste navegador.`
        );
      }

      let audioInfo: MediabunnyInspectionResult['audio'];
      if (audioTrack) {
        const [aCanDecode, aCodec, channels, sampleRate] = await Promise.all([
          audioTrack.canDecode().catch(() => false),
          audioTrack.getCodec().catch(() => null),
          audioTrack.getNumberOfChannels().catch(() => 2),
          audioTrack.getSampleRate().catch(() => 48000),
        ]);
        audioInfo = {
          codec: aCodec,
          channels,
          sampleRate,
          canDecode: aCanDecode,
        };
        if (aCanDecode) {
          this.audioSink = new AudioBufferSink(audioTrack);
        }
      }

      const computedDuration =
        typeof rawDuration === 'number' && Number.isFinite(rawDuration) && rawDuration > 0
          ? rawDuration
          : await videoTrack
              .computeDuration({ skipLiveWait: true })
              .catch(() => 0);

      this.duration = computedDuration || 0;
      const sourceW = vWidth || 1280;
      const sourceH = vHeight || 720;
      const renderScale = sourceW > 1920 ? 1920 / sourceW : 1;
      const renderW = Math.max(2, Math.round(sourceW * renderScale));
      const renderH = Math.max(2, Math.round(sourceH * renderScale));

      this.canvasSink = new CanvasSink(videoTrack, {
        width: renderW,
        height: renderH,
        fit: 'contain',
        poolSize: 2,
      });

      this.canvas.width = renderW;
      this.canvas.height = renderH;

      this.currentTime = Math.max(
        0,
        Math.min(this.duration || Infinity, initialTime)
      );

      await this.drawSingleFrame(this.currentTime);

      if (this.disposed) return;

      const rawFps = fpsMetrics?.bestGuessFrameRate ?? null;
      this.callbacks.onReady({
        duration: this.duration,
        width: vWidth || 1280,
        height: vHeight || 720,
        inspection: {
          formatName: format.name,
          mimeType,
          duration: this.duration || null,
          video: {
            codec: vCodec,
            width: vWidth,
            height: vHeight,
            fps:
              rawFps && Number.isFinite(rawFps) && rawFps > 0
                ? Number(rawFps.toFixed(2))
                : null,
            canDecode: videoCanDecode,
          },
          audio: audioInfo,
        },
      });
      this.callbacks.onBufferingChange(false);
    } catch (err) {
      if (!this.disposed) {
        this.callbacks.onBufferingChange(false);
        this.callbacks.onError(
          err instanceof Error
            ? err.message
            : 'Falha ao inicializar motor Mediabunny.'
        );
      }
    }
  }

  getCurrentTime(): number {
    if (!this.isPlaying) return this.currentTime;
    const elapsedSec =
      ((performance.now() - this.anchorPerfMs) / 1000) * this.playbackRate;
    return Math.min(this.duration || Infinity, this.anchorMediaTime + elapsedSec);
  }

  getDuration(): number {
    return this.duration;
  }

  getIsPlaying(): boolean {
    return this.isPlaying;
  }

  setVolume(volumePercent: number, isMuted: boolean): void {
    this.volumePercent = volumePercent;
    this.isMuted = isMuted;
    if (this.gainNode && this.audioCtx) {
      const targetGain = isMuted
        ? 0
        : Math.max(0, Math.min(5, volumePercent / 100));
      this.gainNode.gain.setTargetAtTime(
        targetGain,
        this.audioCtx.currentTime,
        0.015
      );
    }
  }

  setPlaybackRate(rate: number): void {
    if (rate === this.playbackRate) return;
    const wasPlaying = this.isPlaying;
    const at = this.getCurrentTime();
    this.playbackRate = rate;
    if (wasPlaying) {
      void this.play(at);
    }
  }

  async play(fromTime?: number): Promise<void> {
    if (this.disposed || !this.canvasSink) return;
    const startAt =
      typeof fromTime === 'number' && Number.isFinite(fromTime)
        ? Math.max(0, Math.min(this.duration || Infinity, fromTime))
        : this.currentTime;

    await this.stopPipelinesOnly();
    this.sessionId += 1;
    const mySession = this.sessionId;

    this.ensureAudioContext();
    if (this.audioCtx?.state === 'suspended') {
      await this.audioCtx.resume().catch(() => {});
    }
    this.callbacks.onAudioLockChange?.(this.audioCtx?.state === 'suspended');

    this.currentTime = startAt;
    this.anchorMediaTime = startAt;
    this.anchorPerfMs = performance.now();
    this.isPlaying = true;
    this.callbacks.onPlayStateChange(true);
    this.callbacks.onBufferingChange(false);

    this.videoIterator = this.canvasSink.canvases(startAt);
    try {
      const first = await this.videoIterator.next();
      if (this.disposed || mySession !== this.sessionId) return;
      if (!first.done) {
        this.nextFrame = first.value;
        this.drawWrappedCanvas(first.value);
      } else if (!this.hasDrawnVideoFrame) {
        this.pause();
        this.callbacks.onError(
          'Nenhum quadro de vídeo pôde ser decodificado neste dispositivo.'
        );
        return;
      }
    } catch (err) {
      if (!this.disposed && mySession === this.sessionId && !this.hasDrawnVideoFrame) {
        this.pause();
        this.callbacks.onError(
          err instanceof Error
            ? err.message
            : 'Falha ao decodificar quadro de vídeo via Mediabunny.'
        );
        return;
      }
    }

    if (this.disposed || mySession !== this.sessionId) return;

    this.anchorPerfMs = performance.now();
    this.anchorMediaTime = startAt;

    if (this.audioSink && this.audioCtx && this.gainNode) {
      void this.runAudioLoop(startAt, mySession);
    }
    this.scheduleFrameLoop(mySession);
  }

  async unlockAudio(): Promise<boolean> {
    this.ensureAudioContext();
    if (!this.audioCtx) return false;
    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume().catch(() => {});
    }
    const unlocked = this.audioCtx.state === 'running';
    this.callbacks.onAudioLockChange?.(!unlocked);
    return unlocked;
  }

  pause(): void {
    if (this.disposed) return;
    this.currentTime = this.getCurrentTime();
    this.isPlaying = false;
    this.sessionId += 1;
    void this.stopPipelinesOnly();
    this.callbacks.onPlayStateChange(false);
    this.callbacks.onTimeUpdate(this.currentTime, this.duration);
  }

  async seek(targetTime: number): Promise<void> {
    if (this.disposed) return;
    const clamped = Math.max(0, Math.min(this.duration || Infinity, targetTime));
    const wasPlaying = this.isPlaying;
    this.currentTime = clamped;
    this.callbacks.onTimeUpdate(clamped, this.duration);
    if (wasPlaying) {
      await this.play(clamped);
    } else {
      this.sessionId += 1;
      await this.stopPipelinesOnly();
      await this.drawSingleFrame(clamped);
    }
  }

  dispose(): void {
    this.disposed = true;
    this.isPlaying = false;
    this.sessionId += 1;
    void this.stopPipelinesOnly();
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    if (this.input) {
      this.input.dispose();
      this.input = null;
    }
  }

  private ensureAudioContext(): void {
    if (this.audioCtx) return;
    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtxCtor) return;

    const ctx = new AudioCtxCtor();
    const gain = ctx.createGain();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-3, ctx.currentTime);
    compressor.knee.setValueAtTime(12, ctx.currentTime);
    compressor.ratio.setValueAtTime(6, ctx.currentTime);

    gain.gain.setValueAtTime(
      this.isMuted ? 0 : Math.max(0, Math.min(5, this.volumePercent / 100)),
      ctx.currentTime
    );

    gain.connect(compressor);
    compressor.connect(ctx.destination);

    this.audioCtx = ctx;
    this.gainNode = gain;
  }

  private async drawSingleFrame(atTime: number): Promise<void> {
    if (!this.canvasSink || this.disposed) return;
    try {
      const wrapped = await this.canvasSink.getCanvas(atTime);
      if (wrapped && !this.disposed) {
        this.drawWrappedCanvas(wrapped);
      }
    } catch {
      // Ignore single frame seek error
    }
  }

  private drawWrappedCanvas(wrapped: WrappedCanvas): void {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    this.hasDrawnVideoFrame = true;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(
      wrapped.canvas,
      0,
      0,
      this.canvas.width,
      this.canvas.height
    );
  }

  private scheduleFrameLoop(mySession: number): void {
    const step = async () => {
      if (
        this.isSteppingFrame ||
        this.disposed ||
        !this.isPlaying ||
        mySession !== this.sessionId
      ) {
        return;
      }

      this.isSteppingFrame = true;
      try {
        const nowTime = this.getCurrentTime();
        this.currentTime = nowTime;

        const perfNow = performance.now();
        if (perfNow - this.lastUiEmitPerfMs >= 200) {
          this.lastUiEmitPerfMs = perfNow;
          this.callbacks.onTimeUpdate(nowTime, this.duration);
        }

        if (this.duration > 0 && nowTime >= this.duration - 0.05) {
          this.pause();
          this.callbacks.onEnded();
          return;
        }

        if (this.nextFrame && this.nextFrame.timestamp <= nowTime) {
          this.drawWrappedCanvas(this.nextFrame);
          this.nextFrame = null;

          if (this.videoIterator) {
            try {
              const fetchStartMs = performance.now();
              let next = await this.videoIterator.next();
              const firstFetchMs = performance.now() - fetchStartMs;

              if (
                firstFetchMs > 80 &&
                !this.disposed &&
                this.isPlaying &&
                mySession === this.sessionId
              ) {
                this.anchorPerfMs += firstFetchMs;
              }

              let skippedFrames = 0;
              while (
                !next.done &&
                !this.disposed &&
                mySession === this.sessionId &&
                next.value.timestamp + next.value.duration <
                  this.getCurrentTime() &&
                skippedFrames < 12
              ) {
                skippedFrames++;
                this.drawWrappedCanvas(next.value);
                const subStartMs = performance.now();
                next = await this.videoIterator.next();
                const subWaitMs = performance.now() - subStartMs;
                if (subWaitMs > 80 && this.isPlaying) {
                  this.anchorPerfMs += subWaitMs;
                }
              }

              if (
                !next.done &&
                skippedFrames >= 12 &&
                !this.disposed &&
                this.isPlaying &&
                mySession === this.sessionId
              ) {
                // Re-anchor clock to actual decoded frame if network decode lagged > 12 frames
                this.anchorMediaTime = next.value.timestamp;
                this.anchorPerfMs = performance.now();
                this.currentTime = next.value.timestamp;
              }

              if (!next.done && mySession === this.sessionId) {
                this.nextFrame = next.value;
              }
            } catch {
              // Iterator canceled
            }
          }
        }
      } finally {
        this.isSteppingFrame = false;
        if (!this.disposed && this.isPlaying && mySession === this.sessionId) {
          this.rafId = window.requestAnimationFrame(() => {
            void step();
          });
        }
      }
    };

    this.rafId = window.requestAnimationFrame(() => {
      void step();
    });
  }

  private async runAudioLoop(startAt: number, mySession: number): Promise<void> {
    if (!this.audioSink || !this.audioCtx || !this.gainNode) return;
    const ctx = this.audioCtx;
    const gain = this.gainNode;
    const iterator = this.audioSink.buffers(startAt);
    this.audioIterator = iterator;

    const audioStartCtxTime = ctx.currentTime;

    try {
      for await (const wrapped of iterator) {
        if (this.disposed || !this.isPlaying || mySession !== this.sessionId) {
          break;
        }
        const offsetFromPlayStart =
          (wrapped.timestamp - startAt) / this.playbackRate;
        const targetCtxTime = audioStartCtxTime + offsetFromPlayStart;

        if (targetCtxTime - ctx.currentTime > 1.2) {
          await new Promise<void>((resolve) =>
            window.setTimeout(resolve, 250)
          );
          if (this.disposed || !this.isPlaying || mySession !== this.sessionId) {
            break;
          }
        }

        const node = ctx.createBufferSource();
        node.buffer = wrapped.buffer;
        node.playbackRate.value = this.playbackRate;
        node.connect(gain);

        const playAt = Math.max(ctx.currentTime, targetCtxTime);
        node.start(playAt);
        this.scheduledAudioSources.add(node);
        node.onended = () => {
          this.scheduledAudioSources.delete(node);
          node.disconnect();
        };
      }
    } catch {
      // Iterator aborted on seek/pause/dispose
    }
  }

  private async stopPipelinesOnly(): Promise<void> {
    this.isSteppingFrame = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.nextFrame = null;

    for (const node of this.scheduledAudioSources) {
      try {
        node.stop();
        node.disconnect();
      } catch {
        // Ignore stop errors
      }
    }
    this.scheduledAudioSources.clear();

    if (this.videoIterator) {
      const it = this.videoIterator;
      this.videoIterator = null;
      await it.return().catch(() => {});
    }
    if (this.audioIterator) {
      const it = this.audioIterator;
      this.audioIterator = null;
      await it.return().catch(() => {});
    }
  }
}
