import crypto from 'node:crypto';
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import type express from 'express';

const HLS_ROOT_DIR = '/tmp/reflix-compat-hls';
const MAX_TRANSCODE_SESSIONS = 2;
const SESSION_IDLE_TTL_MS = 90 * 1000;
const PLAYLIST_WAIT_TIMEOUT_MS = 28 * 1000;
const PROBE_CACHE_TTL_MS = 10 * 60 * 1000;

export interface MediaProbeSummary {
  videoCodec: string | null;
  pixFmt: string | null;
  width: number;
  height: number;
  audioCodec: string | null;
  audioChannels: number;
  durationSec: number | null;
  canCopyVideo: boolean;
  canCopyAudio: boolean;
}

export interface CompatHlsStrategy {
  videoArgs: string[];
  audioArgs: string[];
  mode: 'remux' | 'transcode-h264';
}

export function pickCompatHlsStrategy(probe: MediaProbeSummary | null): CompatHlsStrategy {
  if (probe?.canCopyVideo) {
    return {
      mode: 'remux',
      videoArgs: ['-c:v', 'copy'],
      audioArgs: probe.canCopyAudio
        ? ['-c:a', 'copy']
        : ['-c:a', 'aac', '-ac', '2', '-b:a', '128k'],
    };
  }

  return {
    mode: 'transcode-h264',
    videoArgs: [
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast',
      '-tune',
      'zerolatency',
      '-pix_fmt',
      'yuv420p',
      '-profile:v',
      'main',
      '-level',
      '4.0',
      '-vf',
      "scale='min(1280,iw)':-2:flags=fast_bilinear",
      '-threads',
      '2',
      '-g',
      '48',
      '-keyint_min',
      '48',
      '-sc_threshold',
      '0',
      '-b:v',
      '2400k',
      '-maxrate',
      '3000k',
      '-bufsize',
      '4800k',
    ],
    audioArgs: ['-c:a', 'aac', '-ac', '2', '-b:a', '128k'],
  };
}

export function isProbeVideoH264Compatible(
  videoCodec: string | null | undefined,
  pixFmt: string | null | undefined,
  width: number
): boolean {
  const vc = (videoCodec || '').toLowerCase();
  const pf = (pixFmt || '').toLowerCase();
  const isH264 = vc === 'h264' || vc === 'avc1';
  const is8BitYuv420 = !pf || pf === 'yuv420p' || pf === 'yuvj420p' || pf === 'nv12';
  const reasonableRes = !width || width <= 1920;
  return isH264 && is8BitYuv420 && reasonableRes;
}

export function isProbeAudioAacStereo(
  audioCodec: string | null | undefined,
  channels: number
): boolean {
  const ac = (audioCodec || '').toLowerCase();
  return ac === 'aac' && channels > 0 && channels <= 2;
}

export function rewriteHlsPlaylistWithToken(
  playlistContent: string,
  token: string,
  basePath: string
): string {
  const cleanBase = basePath.replace(/\/+$/, '');
  return playlistContent
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) {
        return line;
      }
      const segmentName = path.basename(trimmed.split('?')[0]);
      return `${cleanBase}/${encodeURIComponent(segmentName)}?token=${encodeURIComponent(token)}`;
    })
    .join('\n');
}

interface ActiveHlsSession {
  id: string;
  key: string;
  scopeKey: string;
  sourceUrl: string;
  startSec: number;
  dir: string;
  playlistPath: string;
  process: ChildProcess | null;
  ready: boolean;
  failedReason: string | null;
  lastAccessedAt: number;
  readyPromise: Promise<void>;
  strategyMode: 'remux' | 'transcode-h264';
  stderrTail: string;
}

export class CompatHlsManager {
  private sessions = new Map<string, ActiveHlsSession>();
  private probeCache = new Map<string, { summary: MediaProbeSummary; expiresAt: number }>();
  private cleanupTimer: NodeJS.Timeout;

  constructor() {
    this.cleanupTimer = setInterval(() => {
      void this.cleanupIdleSessions();
    }, 20_000);
    this.cleanupTimer.unref?.();
  }

  async destroyAll(): Promise<void> {
    clearInterval(this.cleanupTimer);
    const ids = Array.from(this.sessions.keys());
    await Promise.all(ids.map((id) => this.destroySession(id)));
  }

  private async cleanupIdleSessions(): Promise<void> {
    const now = Date.now();
    for (const [id, session] of this.sessions.entries()) {
      if (now - session.lastAccessedAt > SESSION_IDLE_TTL_MS) {
        await this.destroySession(id);
      }
    }
  }

  private async destroySession(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) return;
    this.sessions.delete(sessionId);
    if (session.process && !session.process.killed) {
      try {
        session.process.kill('SIGTERM');
        setTimeout(() => {
          if (session.process && !session.process.killed) {
            try {
              session.process.kill('SIGKILL');
            } catch {
              // Ignore
            }
          }
        }, 1500).unref?.();
      } catch {
        // Ignore kill error
      }
    }
    await fs.rm(session.dir, { recursive: true, force: true }).catch(() => {});
  }

  async probeSource(resolvedInputUrl: string): Promise<MediaProbeSummary | null> {
    const cached = this.probeCache.get(resolvedInputUrl);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.summary;
    }

    return new Promise((resolve) => {
      const args = [
        '-v',
        'error',
        '-probesize',
        '1500000',
        '-analyzeduration',
        '1500000',
        '-user_agent',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        '-show_entries',
        'format=duration:stream=codec_type,codec_name,pix_fmt,width,height,channels',
        '-of',
        'json',
        resolvedInputUrl,
      ];

      const proc = spawn('ffprobe', args, { stdio: ['ignore', 'pipe', 'pipe'] });
      let stdout = '';
      const timer = setTimeout(() => {
        try {
          proc.kill('SIGKILL');
        } catch {
          // Ignore
        }
        resolve(null);
      }, 6500);

      proc.stdout.on('data', (chunk: Buffer) => {
        if (stdout.length < 64_000) stdout += chunk.toString('utf8');
      });

      proc.on('error', () => {
        clearTimeout(timer);
        resolve(null);
      });

      proc.on('close', (code) => {
        clearTimeout(timer);
        if (code !== 0 || !stdout.trim()) {
          resolve(null);
          return;
        }
        try {
          const parsed = JSON.parse(stdout) as {
            format?: { duration?: string };
            streams?: {
              codec_type?: string;
              codec_name?: string;
              pix_fmt?: string;
              width?: number;
              height?: number;
              channels?: number;
            }[];
          };
          const vStream = parsed.streams?.find((s) => s.codec_type === 'video');
          const aStream = parsed.streams?.find((s) => s.codec_type === 'audio');
          const width = Number(vStream?.width || 0);
          const height = Number(vStream?.height || 0);
          const channels = Number(aStream?.channels || 0);
          const durRaw = Number(parsed.format?.duration);
          const summary: MediaProbeSummary = {
            videoCodec: vStream?.codec_name ?? null,
            pixFmt: vStream?.pix_fmt ?? null,
            width,
            height,
            audioCodec: aStream?.codec_name ?? null,
            audioChannels: channels,
            durationSec: Number.isFinite(durRaw) && durRaw > 0 ? durRaw : null,
            canCopyVideo: isProbeVideoH264Compatible(
              vStream?.codec_name,
              vStream?.pix_fmt,
              width
            ),
            canCopyAudio: isProbeAudioAacStereo(aStream?.codec_name, channels),
          };
          if (this.probeCache.size >= 80) {
            const firstKey = this.probeCache.keys().next().value;
            if (firstKey) this.probeCache.delete(firstKey);
          }
          this.probeCache.set(resolvedInputUrl, {
            summary,
            expiresAt: Date.now() + PROBE_CACHE_TTL_MS,
          });
          resolve(summary);
        } catch {
          resolve(null);
        }
      });
    });
  }

  async ensureSession(params: {
    scopeKey: string;
    resolvedInputUrl: string;
    startSec: number;
  }): Promise<ActiveHlsSession> {
    const safeStartSec = Math.max(0, Math.floor(params.startSec));
    const bucketedStart = Math.floor(safeStartSec / 10) * 10;
    const sessionKey = crypto
      .createHash('sha256')
      .update(`${params.scopeKey}|${params.resolvedInputUrl}|${bucketedStart}`)
      .digest('hex')
      .slice(0, 20);

    const existing = this.sessions.get(sessionKey);
    if (existing && !existing.failedReason) {
      existing.lastAccessedAt = Date.now();
      return existing;
    }
    if (existing && existing.failedReason) {
      await this.destroySession(sessionKey);
    }

    while (this.sessions.size >= MAX_TRANSCODE_SESSIONS) {
      let oldestId: string | null = null;
      let oldestAt = Infinity;
      for (const [id, s] of this.sessions.entries()) {
        if (s.lastAccessedAt < oldestAt) {
          oldestAt = s.lastAccessedAt;
          oldestId = id;
        }
      }
      if (!oldestId) break;
      await this.destroySession(oldestId);
    }

    const sessionDir = path.resolve(HLS_ROOT_DIR, sessionKey);
    if (!sessionDir.startsWith(`${path.resolve(HLS_ROOT_DIR)}${path.sep}`)) {
      throw new Error('Caminho HLS inválido.');
    }
    await fs.mkdir(sessionDir, { recursive: true });

    const playlistPath = path.join(sessionDir, 'index.m3u8');
    const segmentPattern = path.join(sessionDir, 'seg_%05d.ts');

    const probe = await this.probeSource(params.resolvedInputUrl);
    const strategy = pickCompatHlsStrategy(probe);

    const session: ActiveHlsSession = {
      id: sessionKey,
      key: sessionKey,
      scopeKey: params.scopeKey,
      sourceUrl: params.resolvedInputUrl,
      startSec: bucketedStart,
      dir: sessionDir,
      playlistPath,
      process: null,
      ready: false,
      failedReason: null,
      lastAccessedAt: Date.now(),
      readyPromise: Promise.resolve(),
      strategyMode: strategy.mode,
      stderrTail: '',
    };

    const args: string[] = [
      '-hide_banner',
      '-loglevel',
      'warning',
      '-y',
    ];

    if (
      /^https?:\/\//i.test(params.resolvedInputUrl) &&
      !params.resolvedInputUrl.startsWith('http://127.0.0.1')
    ) {
      args.push(
        '-user_agent',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        '-reconnect',
        '1',
        '-reconnect_streamed',
        '1',
        '-reconnect_delay_max',
        '4'
      );
    }

    if (bucketedStart > 0) {
      args.push('-ss', String(bucketedStart));
    }

    args.push(
      '-probesize',
      '2000000',
      '-analyzeduration',
      '2000000',
      '-fflags',
      '+genpts',
      '-i',
      params.resolvedInputUrl,
      '-map',
      '0:v:0',
      '-map',
      '0:a:0?',
      '-sn',
      ...strategy.videoArgs,
      ...strategy.audioArgs,
      '-f',
      'hls',
      '-hls_time',
      '2',
      '-hls_list_size',
      '0',
      '-hls_flags',
      'independent_segments',
      '-hls_segment_filename',
      segmentPattern,
      playlistPath
    );

    const proc = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    session.process = proc;

    proc.stderr?.on('data', (chunk: Buffer) => {
      session.stderrTail = (session.stderrTail + chunk.toString('utf8')).slice(-1200);
    });

    session.readyPromise = new Promise<void>((resolve, reject) => {
      let settled = false;
      const timeout = setTimeout(() => {
        if (settled) return;
        settled = true;
        session.failedReason = 'Tempo esgotado iniciando transcodificação compatível H.264.';
        reject(new Error(session.failedReason));
      }, PLAYLIST_WAIT_TIMEOUT_MS);

      const pollTimer = setInterval(async () => {
        if (settled) {
          clearInterval(pollTimer);
          return;
        }
        try {
          const content = await fs.readFile(playlistPath, 'utf8');
          if (/seg_\d+\.ts/.test(content)) {
            settled = true;
            clearTimeout(timeout);
            clearInterval(pollTimer);
            session.ready = true;
            resolve();
          }
        } catch {
          // Wait for first HLS segment
        }
      }, 220);

      proc.on('error', (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        clearInterval(pollTimer);
        session.failedReason = `FFmpeg indisponível: ${err.message}`;
        reject(new Error(session.failedReason));
      });

      proc.on('close', (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        clearInterval(pollTimer);
        if (session.ready) {
          resolve();
          return;
        }
        if (code === 0) {
          void fs
            .readFile(playlistPath, 'utf8')
            .then((content) => {
              if (/seg_\d+\.ts/.test(content)) {
                session.ready = true;
                resolve();
              } else {
                session.failedReason =
                  'Nenhum segmento HLS gerado pelo FFmpeg.';
                reject(new Error(session.failedReason));
              }
            })
            .catch(() => {
              session.failedReason = 'Playlist HLS não gerada pelo FFmpeg.';
              reject(new Error(session.failedReason));
            });
          return;
        }
        session.failedReason = `Não foi possível converter este stream (código ${code ?? 'n/d'}).`;
        reject(new Error(session.failedReason));
      });
    });

    session.readyPromise.catch(() => {});
    this.sessions.set(sessionKey, session);
    return session;
  }

  async servePlaylist(params: {
    sessionId: string;
    scopeKey: string;
    token: string;
    playlistBasePath?: string;
    res: express.Response;
  }): Promise<void> {
    const session = this.sessions.get(params.sessionId);
    if (!session || session.scopeKey !== params.scopeKey) {
      params.res.status(404).json({ error: 'Sessão HLS não encontrada.' });
      return;
    }
    session.lastAccessedAt = Date.now();

    try {
      await session.readyPromise;
      const raw = await fs.readFile(session.playlistPath, 'utf8');
      const rewritten = rewriteHlsPlaylistWithToken(
        raw,
        params.token,
        params.playlistBasePath ||
          `/api/stremio/compat-hls/${encodeURIComponent(session.id)}`
      );
      params.res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
      params.res.setHeader('Cache-Control', 'no-store');
      params.res.setHeader('X-Content-Type-Options', 'nosniff');
      params.res.send(rewritten);
    } catch (err) {
      params.res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : 'Falha ao gerar playlist compatível.',
      });
    }
  }

  async serveSegment(params: {
    sessionId: string;
    scopeKey: string;
    segmentName: string;
    res: express.Response;
  }): Promise<void> {
    const session = this.sessions.get(params.sessionId);
    if (!session || session.scopeKey !== params.scopeKey) {
      params.res.status(404).end();
      return;
    }
    if (!/^seg_\d{5}\.ts$/.test(params.segmentName)) {
      params.res.status(400).end();
      return;
    }
    session.lastAccessedAt = Date.now();
    const targetPath = path.resolve(session.dir, params.segmentName);
    if (!targetPath.startsWith(`${session.dir}${path.sep}`)) {
      params.res.status(403).end();
      return;
    }
    try {
      const stat = await fs.stat(targetPath);
      if (stat.size === 0) {
        params.res.status(404).end();
        return;
      }
      params.res.setHeader('Content-Type', 'video/mp2t');
      params.res.setHeader('Cache-Control', 'public, max-age=300');
      params.res.setHeader('X-Content-Type-Options', 'nosniff');
      params.res.sendFile(targetPath);
    } catch {
      params.res.status(404).end();
    }
  }
}
