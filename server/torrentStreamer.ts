import fs from 'node:fs/promises';
import path from 'node:path';
import type express from 'express';
import torrentStream from 'torrent-stream';
import { isValidInfoHash, sanitizeTrackerUrl } from '../src/utils/stremio';

const DEFAULT_PUBLIC_TRACKERS = [
  'udp://tracker.opentrackr.org:1337/announce',
  'udp://open.stealth.si:80/announce',
  'udp://tracker.torrent.eu.org:451/announce',
  'udp://open.demonii.com:1337/announce',
  'udp://exodus.desync.com:6969/announce',
  'udp://open.tracker.cl:1337/announce',
  'http://tracker.qu.ax:6969/announce',
  'udp://tracker.tiny-vps.com:6969/announce',
  'udp://explodie.org:6969/announce',
];

const VIDEO_EXT_MIME: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.mov': 'video/quicktime',
  '.avi': 'video/x-msvideo',
  '.ts': 'video/mp2t',
  '.ogg': 'video/ogg',
  '.ogv': 'video/ogg',
};

const NON_VIDEO_EXT_RE = /\.(srt|vtt|ass|ssa|sub|idx|nfo|txt|jpg|jpeg|png|webp|gif|pdf|url|exe)$/i;

const MAX_ACTIVE_TORRENTS = 4;
const IDLE_TTL_MS = 5 * 60 * 1000;
const READY_TIMEOUT_MS = 25 * 1000;
const TEMP_ROOT_DIR = '/tmp/reflix-torrents';

interface TorrentSession {
  infoHash: string;
  engine: TorrentStream.TorrentEngine;
  tmpDir: string;
  ready: boolean;
  activeReaders: number;
  error: string | null;
  readyPromise: Promise<void>;
  lastAccessedAt: number;
  selectedFileIndex: number | null;
}

function getMimeTypeForFilename(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  return VIDEO_EXT_MIME[ext] ?? 'video/mp4';
}

function pickTargetTorrentFile(
  files: TorrentStream.TorrentFile[],
  preferredFileIdx?: number
): { file: TorrentStream.TorrentFile; index: number } | null {
  if (!Array.isArray(files) || files.length === 0) return null;

  if (
    typeof preferredFileIdx === 'number' &&
    Number.isInteger(preferredFileIdx) &&
    preferredFileIdx >= 0 &&
    preferredFileIdx < files.length
  ) {
    const candidate = files[preferredFileIdx];
    const isVideoExt = Boolean(VIDEO_EXT_MIME[path.extname(candidate.name).toLowerCase()]);
    if (isVideoExt || !NON_VIDEO_EXT_RE.test(candidate.name)) {
      return { file: candidate, index: preferredFileIdx };
    }
  }

  let bestIndex = -1;
  let bestSize = -1;
  for (let i = 0; i < files.length; i += 1) {
    const f = files[i];
    const ext = path.extname(f.name).toLowerCase();
    if (VIDEO_EXT_MIME[ext] && f.length > bestSize) {
      bestSize = f.length;
      bestIndex = i;
    }
  }
  if (bestIndex >= 0) {
    return { file: files[bestIndex], index: bestIndex };
  }

  let fallbackIndex = 0;
  for (let i = 1; i < files.length; i += 1) {
    if (files[i].length > files[fallbackIndex].length) {
      fallbackIndex = i;
    }
  }
  return { file: files[fallbackIndex], index: fallbackIndex };
}

function parseByteRange(
  rangeHeader: string | undefined,
  fileSize: number
): { start: number; end: number; isPartial: boolean } | 'unsatisfiable' {
  if (!rangeHeader || !rangeHeader.startsWith('bytes=')) {
    return { start: 0, end: Math.max(0, fileSize - 1), isPartial: false };
  }
  const spec = rangeHeader.slice('bytes='.length).split(',')[0].trim();
  const dashIdx = spec.indexOf('-');
  if (dashIdx === -1) return 'unsatisfiable';

  const startRaw = spec.slice(0, dashIdx).trim();
  const endRaw = spec.slice(dashIdx + 1).trim();

  if (!startRaw && !endRaw) return 'unsatisfiable';

  if (!startRaw) {
    const suffixLen = Number(endRaw);
    if (!Number.isFinite(suffixLen) || suffixLen <= 0) return 'unsatisfiable';
    const start = Math.max(0, fileSize - Math.floor(suffixLen));
    return { start, end: Math.max(0, fileSize - 1), isPartial: true };
  }

  const start = Number(startRaw);
  const end = endRaw ? Math.min(fileSize - 1, Number(endRaw)) : fileSize - 1;
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start < 0 ||
    start >= fileSize ||
    end < start
  ) {
    return 'unsatisfiable';
  }

  return { start: Math.floor(start), end: Math.floor(end), isPartial: true };
}

export class TorrentStreamManager {
  private sessions = new Map<string, TorrentSession>();
  private cleanupTimer: NodeJS.Timeout;

  constructor() {
    this.cleanupTimer = setInterval(() => {
      this.cleanupIdleSessions();
    }, 30_000);
    this.cleanupTimer.unref?.();
  }

  private cleanupIdleSessions() {
    const now = Date.now();
    for (const [hash, session] of this.sessions.entries()) {
      if (session.activeReaders === 0 && now - session.lastAccessedAt > IDLE_TTL_MS) {
        void this.destroySession(hash);
      }
    }
  }

  private async destroySession(infoHash: string): Promise<void> {
    const session = this.sessions.get(infoHash);
    if (!session) return;
    this.sessions.delete(infoHash);

    await new Promise<void>((resolve) => {
      try {
        session.engine.destroy(() => resolve());
      } catch {
        resolve();
      }
    });

    await fs.rm(session.tmpDir, { recursive: true, force: true }).catch(() => {});
  }

  async destroyAll(): Promise<void> {
    clearInterval(this.cleanupTimer);
    const hashes = Array.from(this.sessions.keys());
    await Promise.all(hashes.map((h) => this.destroySession(h)));
  }

  private getOrCreateSession(
    rawHash: string,
    extraTrackers: string[] = []
  ): TorrentSession {
    const infoHash = rawHash.trim().toLowerCase();
    if (!isValidInfoHash(infoHash)) {
      throw new Error('InfoHash inválido.');
    }

    const existing = this.sessions.get(infoHash);
    if (existing && !existing.error) {
      existing.lastAccessedAt = Date.now();
      return existing;
    }
    if (existing && existing.error) {
      void this.destroySession(infoHash);
    }

    if (this.sessions.size >= MAX_ACTIVE_TORRENTS) {
      let evictHash: string | null = null;
      let oldestTime = Infinity;
      for (const [h, s] of this.sessions.entries()) {
        if (s.activeReaders === 0 && s.lastAccessedAt < oldestTime) {
          oldestTime = s.lastAccessedAt;
          evictHash = h;
        }
      }
      if (!evictHash) {
        for (const [h, s] of this.sessions.entries()) {
          if (s.lastAccessedAt < oldestTime) {
            oldestTime = s.lastAccessedAt;
            evictHash = h;
          }
        }
      }
      if (evictHash) {
        void this.destroySession(evictHash);
      }
    }

    const safeTempDir = path.resolve(TEMP_ROOT_DIR, infoHash);
    if (!safeTempDir.startsWith(`${path.resolve(TEMP_ROOT_DIR)}${path.sep}`)) {
      throw new Error('Caminho temporário inválido.');
    }

    const trackers = Array.from(
      new Set([
        ...extraTrackers
          .map((t) => sanitizeTrackerUrl(t))
          .filter((t): t is string => Boolean(t)),
        ...DEFAULT_PUBLIC_TRACKERS,
      ])
    ).slice(0, 20);

    const trackerParams = trackers
      .map((t) => `&tr=${encodeURIComponent(t)}`)
      .join('');
    const magnetUri = `magnet:?xt=urn:btih:${infoHash}${trackerParams}`;

    const engine = torrentStream(magnetUri, {
      tmp: TEMP_ROOT_DIR,
      path: safeTempDir,
      connections: 80,
      uploads: 4,
      verify: false,
      dht: true,
      tracker: true,
      trackers,
    });

    const session: TorrentSession = {
      infoHash,
      engine,
      tmpDir: safeTempDir,
      ready: false,
      activeReaders: 0,
      error: null,
      readyPromise: Promise.resolve(),
      lastAccessedAt: Date.now(),
      selectedFileIndex: null,
    };

    session.readyPromise = new Promise<void>((resolve, reject) => {
      let settled = false;
      const timeout = setTimeout(() => {
        if (settled || session.ready) return;
        settled = true;
        session.error =
          'Tempo esgotado buscando peers para este torrent. Tente outra opção com mais seeders.';
        void this.destroySession(infoHash);
        reject(new Error(session.error));
      }, READY_TIMEOUT_MS);
      timeout.unref?.();

      engine.on('error', (err: Error) => {
        if (!settled && !session.ready) {
          settled = true;
          clearTimeout(timeout);
          session.error =
            err instanceof Error
              ? err.message
              : 'Erro na conexão com peers do torrent.';
          void this.destroySession(infoHash);
          reject(new Error(session.error));
        }
      });

      engine.on('ready', () => {
        if (settled || session.ready) return;
        settled = true;
        clearTimeout(timeout);
        session.ready = true;
        session.error = null;
        resolve();
      });
    });

    session.readyPromise.catch(() => {});

    this.sessions.set(infoHash, session);
    return session;
  }

  async handleHttpStream(
    req: express.Request,
    res: express.Response
  ): Promise<void> {
    const rawHash =
      typeof req.params.infoHash === 'string' ? req.params.infoHash : '';
    if (!isValidInfoHash(rawHash)) {
      res.status(400).json({ error: 'InfoHash de torrent inválido.' });
      return;
    }

    const rawFileIdx = req.query.fileIdx;
    const preferredFileIdx =
      typeof rawFileIdx === 'string' && /^\d+$/.test(rawFileIdx)
        ? Number(rawFileIdx)
        : undefined;

    const rawTr = req.query.tr;
    const extraTrackers = Array.isArray(rawTr)
      ? rawTr.filter((v): v is string => typeof v === 'string')
      : typeof rawTr === 'string'
        ? [rawTr]
        : [];

    let session: TorrentSession;
    try {
      session = this.getOrCreateSession(rawHash, extraTrackers);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Torrent inválido.',
      });
      return;
    }

    try {
      await session.readyPromise;
    } catch (err) {
      if (!res.headersSent) {
        res.status(504).json({
          error:
            err instanceof Error
              ? err.message
              : 'Falha ao conectar aos peers do torrent.',
        });
      }
      return;
    }

    if (req.destroyed || res.destroyed) return;

    session.lastAccessedAt = Date.now();
    const picked = pickTargetTorrentFile(session.engine.files, preferredFileIdx);
    if (!picked) {
      res.status(404).json({ error: 'Nenhum arquivo de vídeo encontrado no torrent.' });
      return;
    }

    const { file, index } = picked;
    if (session.selectedFileIndex !== index) {
      session.engine.files.forEach((f, idx) => {
        if (idx !== index) {
          try {
            f.deselect();
          } catch {
            // Ignore deselect failure
          }
        }
      });
      file.select();
      session.selectedFileIndex = index;
    }

    const fileSize = file.length;
    const mimeType = getMimeTypeForFilename(file.name);
    const parsedRange = parseByteRange(req.headers.range, fileSize);

    if (parsedRange === 'unsatisfiable') {
      res.status(416);
      res.setHeader('Content-Range', `bytes */${fileSize}`);
      res.end();
      return;
    }

    const { start, end, isPartial } = parsedRange;
    const contentLength = Math.max(0, end - start + 1);

    res.status(isPartial ? 206 : 200);
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Length', String(contentLength));
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (isPartial) {
      res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
    }

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    if (fileSize === 0) {
      res.end();
      return;
    }

    session.activeReaders += 1;
    const stream = file.createReadStream({ start, end });
    let lastChunkAt = Date.now();
    let cleaned = false;

    const cleanupStream = () => {
      if (cleaned) return;
      cleaned = true;
      clearInterval(touchInterval);
      session.activeReaders = Math.max(0, session.activeReaders - 1);
      if (typeof (stream as unknown as { destroy?: () => void }).destroy === 'function') {
        try {
          (stream as unknown as { destroy: () => void }).destroy();
        } catch {
          // Ignore destroy failure
        }
      }
    };

    const touchInterval = setInterval(() => {
      const now = Date.now();
      session.lastAccessedAt = now;
      if (now - lastChunkAt > 22_000) {
        cleanupStream();
        if (!res.destroyed) {
          res.end();
        }
      }
    }, 5000);
    touchInterval.unref?.();

    stream.on('data', () => {
      lastChunkAt = Date.now();
    });

    req.once('close', cleanupStream);
    res.once('close', cleanupStream);

    stream.on('error', () => {
      cleanupStream();
      if (!res.headersSent) {
        res.status(502).end();
      } else {
        res.end();
      }
    });

    stream.pipe(res);
  }
}
