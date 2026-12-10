import type {
  MediaType,
  StremioAddon,
  StremioAddonStreamStatus,
  StremioStreamItem,
  StremioStreamsResponse,
} from '../types/media';
import {
  buildStremioVideoIds,
  filterPlaceholderNoticeStreams,
  isRateLimitNoticeStream,
  normalizeStremioStream,
  rankAndFilterStreams,
} from './stremio';

export interface ResilientStreamsQueryParams {
  mediaType: MediaType;
  tmdbId: number;
  imdbId?: string;
  title?: string;
  originalTitle?: string;
  releaseYear?: string;
  episodeRuntime?: number | null;
  season?: number;
  episode?: number;
  addons: readonly StremioAddon[];
  bypassCache?: boolean;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  pageProtocol?: string;
}

const FENIX_ROOT_BASE_URL = 'https://fenixflix.fenixhub.online';

function composeRequestSignal(
  timeoutMs: number,
  parentSignal?: AbortSignal
): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onParentAbort = () => controller.abort();

  if (parentSignal) {
    if (parentSignal.aborted) {
      controller.abort();
    } else {
      parentSignal.addEventListener('abort', onParentAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      if (parentSignal) {
        parentSignal.removeEventListener('abort', onParentAbort);
      }
    },
  };
}

export function isFenixFlixAddon(addon: { id?: string; baseUrl?: string }): boolean {
  return (
    addon.id === 'com.fenixflix' ||
    /fenixflix\.fenixhub\.online/i.test(String(addon.baseUrl || ''))
  );
}

export function canBrowserFetchAddonUrl(
  baseUrl: string,
  pageProtocol = typeof window !== 'undefined' ? window.location.protocol : 'https:'
): boolean {
  try {
    const parsed = new URL(baseUrl);
    if (parsed.protocol === 'https:') return true;
    if (parsed.protocol === 'http:' && pageProtocol === 'http:') return true;
    return false;
  } catch {
    return false;
  }
}

export function buildAddonsSignature(
  addons: readonly Pick<StremioAddon, 'id' | 'baseUrl' | 'enabled'>[]
): string {
  return addons
    .filter((a) => a.enabled)
    .map((a) => `${a.id}:${a.baseUrl}`)
    .join('|');
}

export function buildStreamCacheKey(params: {
  mediaType: MediaType;
  tmdbId: number;
  imdbId?: string;
  season?: number;
  episode?: number;
  addons: readonly Pick<StremioAddon, 'id' | 'baseUrl' | 'enabled'>[];
}): string {
  const addonSig = buildAddonsSignature(params.addons);
  const s = params.mediaType === 'tv' ? Math.max(1, params.season ?? 1) : 0;
  const e = params.mediaType === 'tv' ? Math.max(1, params.episode ?? 1) : 0;
  const imdb =
    typeof params.imdbId === 'string' && /^tt\d+$/i.test(params.imdbId.trim())
      ? params.imdbId.trim().toLowerCase()
      : '';
  return `${params.mediaType}:${params.tmdbId}:${imdb}:s${s}:e${e}:${addonSig}`;
}

export function hasStreamFetchFailure(
  statuses: readonly StremioAddonStreamStatus[]
): boolean {
  return statuses.some((s) => s.status === 'error' || Boolean(s.rateLimited));
}

export function computeStreamAutoRetryDelayMs(
  attemptIndex: number,
  statuses: readonly StremioAddonStreamStatus[]
): number {
  const hasRateLimit = statuses.some((s) => Boolean(s.rateLimited));
  if (attemptIndex <= 0) {
    return hasRateLimit ? 2400 : 1000;
  }
  return hasRateLimit ? 3800 : 1800;
}

export async function fetchAddonStreamsDirectly(params: {
  addon: StremioAddon;
  mediaType: MediaType;
  tmdbId: number;
  imdbId?: string;
  season: number;
  episode: number;
  fetchImpl: typeof fetch;
  timeoutMs?: number;
  signal?: AbortSignal;
}): Promise<{
  streams: StremioStreamItem[];
  status: StremioAddonStreamStatus;
}> {
  const {
    addon,
    mediaType,
    tmdbId,
    imdbId,
    season,
    episode,
    fetchImpl,
    timeoutMs = 13500,
    signal,
  } = params;
  const primaryBaseUrl = addon.baseUrl.replace(/\/+$/, '');
  const isFenix = isFenixFlixAddon(addon);
  const baseUrlsToTry =
    isFenix && primaryBaseUrl !== FENIX_ROOT_BASE_URL
      ? [primaryBaseUrl, FENIX_ROOT_BASE_URL]
      : [primaryBaseUrl];

  const idPrefixes = isFenix
    ? Array.from(new Set(['tt', 'tmdb', ...(addon.idPrefixes ?? [])]))
    : addon.idPrefixes?.length
      ? addon.idPrefixes
      : ['tt'];

  const candidateIds = buildStremioVideoIds({
    mediaType,
    tmdbId,
    imdbId,
    season,
    episode,
    idPrefixes,
  });

  if (candidateIds.length === 0) {
    return {
      streams: [],
      status: {
        addonId: addon.id,
        addonName: addon.name,
        status: 'empty',
        count: 0,
        error: 'IMDb ID indisponível para este título',
      },
    };
  }

  const stremioType = mediaType === 'tv' ? 'series' : 'movie';
  let lastError: string | undefined;
  let rateLimited = false;

  for (const baseUrl of baseUrlsToTry) {
    if (signal?.aborted) break;
    for (const videoId of candidateIds) {
      if (signal?.aborted) break;
      const streamUrl = `${baseUrl}/stream/${stremioType}/${encodeURIComponent(
        videoId
      )}.json`;
      const { signal: reqSignal, cleanup } = composeRequestSignal(timeoutMs, signal);
      try {
        const res = await fetchImpl(streamUrl, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: reqSignal,
        });
        if (res.status === 429) {
          rateLimited = true;
          lastError = `HTTP ${res.status}`;
          break;
        }
        if (res.status === 403) {
          lastError = `HTTP ${res.status}`;
          continue;
        }
        if (!res.ok) {
          lastError = `HTTP ${res.status}`;
          continue;
        }
        const payload = (await res.json()) as { streams?: unknown[] };
        const rawList = Array.isArray(payload.streams) ? payload.streams : [];
        const mapped = rawList
          .map((entry, idx) =>
            normalizeStremioStream(entry, { id: addon.id, name: addon.name }, idx)
          )
          .filter((s): s is StremioStreamItem => Boolean(s));

        if (mapped.some((s) => isRateLimitNoticeStream(s))) {
          rateLimited = true;
        }

        const clean = filterPlaceholderNoticeStreams(mapped);
        if (clean.length > 0) {
          return {
            streams: clean,
            status: {
              addonId: addon.id,
              addonName: addon.name,
              status: 'ok',
              count: clean.length,
            },
          };
        }
        if (rateLimited) break;
      } catch (err) {
        if (signal?.aborted) break;
        lastError = err instanceof Error ? err.message : 'Falha na consulta direta';
      } finally {
        cleanup();
      }
    }
    if (rateLimited || signal?.aborted) break;
  }

  if (rateLimited) {
    return {
      streams: [],
      status: {
        addonId: addon.id,
        addonName: addon.name,
        status: 'error',
        count: 0,
        rateLimited: true,
        error: `A addon ${addon.name} atingiu o limite temporário de requisições.`,
      },
    };
  }

  if (lastError) {
    return {
      streams: [],
      status: {
        addonId: addon.id,
        addonName: addon.name,
        status: 'error',
        count: 0,
        error: lastError,
      },
    };
  }

  return {
    streams: [],
    status: {
      addonId: addon.id,
      addonName: addon.name,
      status: 'empty',
      count: 0,
    },
  };
}

export async function fetchStremioStreamsResilient(
  params: ResilientStreamsQueryParams
): Promise<StremioStreamsResponse> {
  const {
    mediaType,
    tmdbId,
    imdbId,
    title,
    originalTitle,
    releaseYear,
    episodeRuntime = null,
    season = 1,
    episode = 1,
    addons,
    bypassCache = false,
    signal,
    fetchImpl = fetch,
    pageProtocol,
  } = params;

  if (addons.length === 0 || signal?.aborted) {
    return { streams: [], statuses: [], imdbId };
  }

  let serverData: StremioStreamsResponse | null = null;
  const { signal: serverSignal, cleanup: cleanupServerSignal } =
    composeRequestSignal(14000, signal);
  try {
    const res = await fetchImpl('/api/stremio/streams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: serverSignal,
      body: JSON.stringify({
        mediaType,
        tmdbId,
        imdbId,
        title,
        originalTitle,
        releaseYear,
        episodeRuntime,
        season,
        episode,
        bypassCache,
        addons: addons.map((a) => ({
          id: a.id,
          name: a.name,
          baseUrl: a.baseUrl,
          idPrefixes: a.idPrefixes,
        })),
      }),
    });
    if (res.ok) {
      serverData = (await res.json()) as StremioStreamsResponse;
    }
  } catch {
    serverData = null;
  } finally {
    cleanupServerSignal();
  }

  if (signal?.aborted) {
    return { streams: [], statuses: [], imdbId: serverData?.imdbId ?? imdbId };
  }

  const resolvedImdbId = serverData?.imdbId ?? imdbId;
  const serverStreams = Array.isArray(serverData?.streams) ? serverData.streams : [];
  const serverStatuses = Array.isArray(serverData?.statuses) ? serverData.statuses : [];
  const hasDirectServerStream = serverStreams.some(
    (s) => s.kind === 'direct' && Boolean(s.url)
  );

  const statusByAddonId = new Map<string, StremioAddonStreamStatus>(
    serverStatuses.map((s) => [s.addonId, s])
  );

  const addonsNeedingBrowserFallback = addons.filter((addon) => {
    if (!canBrowserFetchAddonUrl(addon.baseUrl, pageProtocol)) return false;
    if (!serverData) return true;
    const status = statusByAddonId.get(addon.id);
    if (!status) return true;
    if (status.status === 'error' || status.rateLimited) return true;
    if (isFenixFlixAddon(addon) && status.status !== 'ok') return true;
    if (status.status === 'empty' && !hasDirectServerStream) return true;
    return false;
  });

  let mergedStreams = [...serverStreams];
  const mergedStatuses = [...serverStatuses];

  if (addonsNeedingBrowserFallback.length > 0 && !signal?.aborted) {
    const directResults = await Promise.all(
      addonsNeedingBrowserFallback.map((addon) =>
        fetchAddonStreamsDirectly({
          addon,
          mediaType,
          tmdbId,
          imdbId: resolvedImdbId,
          season,
          episode,
          fetchImpl,
          signal,
        })
      )
    );

    for (let i = 0; i < addonsNeedingBrowserFallback.length; i += 1) {
      const addon = addonsNeedingBrowserFallback[i];
      const result = directResults[i];
      if (result.streams.length > 0) {
        mergedStreams.push(...result.streams);
      }

      const existingIdx = mergedStatuses.findIndex((s) => s.addonId === addon.id);
      if (existingIdx >= 0) {
        const prev = mergedStatuses[existingIdx];
        if (result.streams.length > 0 || prev.status !== 'ok') {
          mergedStatuses[existingIdx] = result.status;
        }
      } else {
        mergedStatuses.push(result.status);
      }
    }
  }

  const rankedStreams = rankAndFilterStreams(mergedStreams, {
    mediaType,
    title,
    originalTitle,
    releaseYear,
    season,
    episode,
    expectedRuntimeMinutes: episodeRuntime,
  });

  return {
    streams: rankedStreams,
    statuses: mergedStatuses,
    imdbId: resolvedImdbId,
  };
}

export function describeUnavailableStreamsError(
  statuses: readonly StremioAddonStreamStatus[]
): string {
  if (statuses.length === 0) {
    return 'Nenhuma addon de streaming está ativa nas configurações.';
  }
  const allRateLimited = statuses.every((s) => s.rateLimited);
  if (allRateLimited) {
    return 'As addons instaladas atingiram o limite temporário de requisições. Aguarde alguns segundos e tente novamente.';
  }
  const anyErrored = statuses.some((s) => s.status === 'error');
  if (anyErrored) {
    return 'Não foi possível obter fontes de download das addons instaladas no momento. Tente novamente em instantes.';
  }
  return 'Nenhuma fonte compatível para download foi encontrada nas addons instaladas para este título ou episódio.';
}
