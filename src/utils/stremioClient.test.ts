import assert from 'node:assert/strict';
import test from 'node:test';
import type { StremioAddon } from '../types/media';
import {
  buildAddonsSignature,
  buildStreamCacheKey,
  canBrowserFetchAddonUrl,
  computeStreamAutoRetryDelayMs,
  describeUnavailableStreamsError,
  fetchStremioStreamsResilient,
  hasStreamFetchFailure,
} from './stremioClient';

const FENIX_ADDON: StremioAddon = {
  id: 'com.fenixflix',
  name: 'FenixFlix',
  version: '1.3.2',
  manifestUrl: 'https://fenixflix.fenixhub.online/manifest.json',
  baseUrl: 'https://fenixflix.fenixhub.online',
  resources: ['stream'],
  types: ['movie', 'series'],
  idPrefixes: ['tt', 'tmdb'],
  catalogs: [],
  enabled: true,
  installedAt: 1,
};

const TORRENTIO_ADDON: StremioAddon = {
  id: 'com.stremio.torrentio',
  name: 'Torrentio',
  version: '0.0.15',
  manifestUrl: 'https://torrentio.strem.fun/manifest.json',
  baseUrl: 'https://torrentio.strem.fun',
  resources: ['stream'],
  types: ['movie', 'series'],
  idPrefixes: ['tt'],
  catalogs: [],
  enabled: true,
  installedAt: 2,
};

test('canBrowserFetchAddonUrl enforces mixed-content safety on https pages', () => {
  assert.equal(
    canBrowserFetchAddonUrl('https://fenixflix.fenixhub.online', 'https:'),
    true
  );
  assert.equal(
    canBrowserFetchAddonUrl('http://insecure-addon.example.com', 'https:'),
    false
  );
  assert.equal(
    canBrowserFetchAddonUrl('http://insecure-addon.example.com', 'http:'),
    true
  );
});

test('fetchStremioStreamsResilient falls back to direct browser HTTPS fetch when server addon hits rate limit', async () => {
  const calledUrls: string[] = [];
  const fakeFetch: typeof fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calledUrls.push(url);
    if (url === '/api/stremio/streams') {
      return new Response(
        JSON.stringify({
          imdbId: 'tt22898462',
          streams: [
            {
              uid: 'tor-1',
              addonId: 'com.stremio.torrentio',
              addonName: 'Torrentio',
              kind: 'torrent',
              label: 'Torrentio 1080p',
              infoHash: '0123456789abcdef0123456789abcdef01234567',
            },
          ],
          statuses: [
            {
              addonId: 'com.fenixflix',
              addonName: 'FenixFlix',
              status: 'error',
              count: 0,
              rateLimited: true,
              error: 'Rate limited',
            },
            {
              addonId: 'com.stremio.torrentio',
              addonName: 'Torrentio',
              status: 'ok',
              count: 1,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url === 'https://fenixflix.fenixhub.online/stream/movie/tt22898462.json') {
      return new Response(
        JSON.stringify({
          streams: [
            {
              name: 'FenixFlix 1080p',
              title: 'Invocação do Mal 4 Dublado',
              url: 'https://cdn.example.com/conjuring4.mp4',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    throw new Error(`Unexpected URL: ${url}`);
  }) as typeof fetch;

  const result = await fetchStremioStreamsResilient({
    mediaType: 'movie',
    tmdbId: 1038392,
    title: 'Invocação do Mal 4',
    addons: [FENIX_ADDON, TORRENTIO_ADDON],
    fetchImpl: fakeFetch,
    pageProtocol: 'https:',
  });

  // Only FenixFlix (which failed on server) was queried directly from browser; Torrentio was NOT re-queried
  assert.deepEqual(calledUrls, [
    '/api/stremio/streams',
    'https://fenixflix.fenixhub.online/stream/movie/tt22898462.json',
  ]);
  assert.equal(result.streams.length, 2);
  assert.equal(result.streams[0].addonId, 'com.fenixflix');
  assert.equal(result.streams[1].addonId, 'com.stremio.torrentio');
  assert.equal(result.statuses.every((s) => s.status === 'ok'), true);
});

test('fetchStremioStreamsResilient filters rate-limit notices in browser fallback and falls back if backend fails completely', async () => {
  const fakeFetch: typeof fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url === '/api/stremio/streams') {
      return new Response(JSON.stringify({ error: 'Server error' }), {
        status: 502,
      });
    }
    if (url.includes('fenixflix')) {
      return new Response(
        JSON.stringify({
          streams: [
            {
              name: '⏳ Muitas Requisições',
              title: 'Clique aqui para abrir o site',
              externalUrl: 'https://fenixflix.fenixhub.online/configure',
            },
          ],
        }),
        { status: 200 }
      );
    }
    if (url.includes('torrentio')) {
      return new Response(
        JSON.stringify({
          streams: [
            {
              name: 'Torrentio 4K',
              title: 'Movie 4K',
              infoHash: 'abcdef0123456789abcdef0123456789abcdef01',
            },
          ],
        }),
        { status: 200 }
      );
    }
    throw new Error(`Unexpected URL: ${url}`);
  }) as typeof fetch;

  const result = await fetchStremioStreamsResilient({
    mediaType: 'movie',
    tmdbId: 550,
    imdbId: 'tt0137523',
    addons: [FENIX_ADDON, TORRENTIO_ADDON],
    fetchImpl: fakeFetch,
    pageProtocol: 'https:',
  });

  assert.equal(result.streams.length, 1);
  assert.equal(result.streams[0].addonId, 'com.stremio.torrentio');
});

test('buildStreamCacheKey distinguishes episodes and active addon set', () => {
  const k1 = buildStreamCacheKey({
    mediaType: 'tv',
    tmdbId: 1399,
    season: 1,
    episode: 1,
    addons: [FENIX_ADDON],
  });
  const k2 = buildStreamCacheKey({
    mediaType: 'tv',
    tmdbId: 1399,
    season: 1,
    episode: 2,
    addons: [FENIX_ADDON],
  });
  assert.notEqual(k1, k2);
});

test('describeUnavailableStreamsError returns neutral messages across all installed addons', () => {
  assert.match(
    describeUnavailableStreamsError([
      { addonId: 'a', addonName: 'A', status: 'error', count: 0, rateLimited: true },
    ]),
    /addons instaladas atingiram o limite/i
  );
  assert.match(
    describeUnavailableStreamsError([
      { addonId: 'a', addonName: 'A', status: 'empty', count: 0 },
    ]),
    /addons instaladas/i
  );
});

test('fetchStremioStreamsResilient retries FenixFlix via browser and root URL even when server returned Torrentio streams and FenixFlix empty', async () => {
  const configuredFenix: StremioAddon = {
    ...FENIX_ADDON,
    baseUrl: 'https://fenixflix.fenixhub.online/qualities=4k/fallback=1',
  };
  const seenUrls: string[] = [];
  const fakeFetch: typeof fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    seenUrls.push(url);
    if (url === '/api/stremio/streams') {
      return new Response(
        JSON.stringify({
          imdbId: 'tt11540908',
          streams: [
            {
              uid: 'tor-carrie',
              addonId: 'com.stremio.torrentio',
              addonName: 'Torrentio',
              kind: 'torrent',
              label: 'Torrentio 1080p',
              infoHash: '99ed36314cd09b141e1dd8d55e0548237d203e29',
              fileIdx: 0,
            },
          ],
          statuses: [
            { addonId: 'com.fenixflix', addonName: 'FenixFlix', status: 'empty', count: 0 },
            { addonId: 'com.stremio.torrentio', addonName: 'Torrentio', status: 'ok', count: 1 },
          ],
        }),
        { status: 200 }
      );
    }
    if (url.includes('/qualities=4k/fallback=1/stream/series/tt11540908')) {
      return new Response(JSON.stringify({ streams: [] }), { status: 200 });
    }
    if (url.includes('/qualities=4k/fallback=1/stream/series/tmdb')) {
      return new Response(JSON.stringify({ streams: [] }), { status: 200 });
    }
    if (url === 'https://fenixflix.fenixhub.online/stream/series/tt11540908%3A1%3A1.json') {
      return new Response(
        JSON.stringify({
          streams: [
            {
              name: 'FenixFlix 1080p',
              title: 'Carrie, a Estranha · T01 EP01 · Dublado',
              url: 'https://stream.fenixhub.online/ff/r/carrie-ep1',
            },
          ],
        }),
        { status: 200 }
      );
    }
    throw new Error(`Unexpected URL: ${url}`);
  }) as typeof fetch;

  const res = await fetchStremioStreamsResilient({
    mediaType: 'tv',
    tmdbId: 288673,
    season: 1,
    episode: 1,
    title: 'Carrie, a Estranha',
    addons: [configuredFenix, TORRENTIO_ADDON],
    fetchImpl: fakeFetch,
    pageProtocol: 'https:',
  });

  assert.equal(
    res.streams.some((s) => s.addonId === 'com.fenixflix'),
    true
  );
  assert.equal(
    seenUrls.some((u) => u === 'https://fenixflix.fenixhub.online/stream/series/tt11540908%3A1%3A1.json'),
    true
  );
});

test('buildStreamCacheKey isolates missing imdbId from resolved imdbId', () => {
  const withoutImdb = buildStreamCacheKey({
    mediaType: 'tv',
    tmdbId: 288673,
    season: 1,
    episode: 1,
    addons: [FENIX_ADDON],
  });
  const withImdb = buildStreamCacheKey({
    mediaType: 'tv',
    tmdbId: 288673,
    imdbId: 'tt11540908',
    season: 1,
    episode: 1,
    addons: [FENIX_ADDON],
  });
  assert.notEqual(withoutImdb, withImdb);
});

test('hasStreamFetchFailure and computeStreamAutoRetryDelayMs distinguish rate-limits from empty results', () => {
  assert.equal(
    hasStreamFetchFailure([
      { addonId: 'a', addonName: 'A', status: 'empty', count: 0 },
    ]),
    false
  );
  assert.equal(
    hasStreamFetchFailure([
      { addonId: 'a', addonName: 'A', status: 'error', count: 0, rateLimited: true },
    ]),
    true
  );

  const rlDelay1 = computeStreamAutoRetryDelayMs(0, [
    { addonId: 'a', addonName: 'A', status: 'error', count: 0, rateLimited: true },
  ]);
  const rlDelay2 = computeStreamAutoRetryDelayMs(1, [
    { addonId: 'a', addonName: 'A', status: 'error', count: 0, rateLimited: true },
  ]);
  const emptyDelay = computeStreamAutoRetryDelayMs(0, [
    { addonId: 'a', addonName: 'A', status: 'empty', count: 0 },
  ]);
  assert.ok(rlDelay1 >= 2000);
  assert.ok(rlDelay2 > rlDelay1);
  assert.ok(emptyDelay < rlDelay1);
});

test('buildAddonsSignature ignores array reference changes when enabled addons match', () => {
  const sigA = buildAddonsSignature([FENIX_ADDON, TORRENTIO_ADDON]);
  const sigB = buildAddonsSignature([
    { ...FENIX_ADDON },
    { ...TORRENTIO_ADDON },
  ]);
  assert.equal(sigA, sigB);
});

test('fetchStremioStreamsResilient aborts cleanly before issuing browser fallback calls', async () => {
  const controller = new AbortController();
  const seenUrls: string[] = [];
  const fakeFetch: typeof fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    seenUrls.push(url);
    controller.abort();
    return new Response(JSON.stringify({ error: 'aborted' }), { status: 500 });
  }) as typeof fetch;

  const res = await fetchStremioStreamsResilient({
    mediaType: 'tv',
    tmdbId: 90260,
    season: 1,
    episode: 1,
    addons: [FENIX_ADDON, TORRENTIO_ADDON],
    signal: controller.signal,
    fetchImpl: fakeFetch,
    pageProtocol: 'https:',
  });

  assert.deepEqual(seenUrls, ['/api/stremio/streams']);
  assert.equal(res.streams.length, 0);
});

test('fetchStremioStreamsResilient retries empty direct-capable custom addons when server only returned torrents', async () => {
  const customDirectAddon: StremioAddon = {
    ...FENIX_ADDON,
    id: 'org.custom.direct',
    name: 'CustomDirect',
    baseUrl: 'https://custom-addon.example.com',
  };
  const seenUrls: string[] = [];
  const fakeFetch: typeof fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    seenUrls.push(url);
    if (url === '/api/stremio/streams') {
      return new Response(
        JSON.stringify({
          imdbId: 'tt9446688',
          streams: [
            {
              uid: 'tor-1',
              addonId: 'com.stremio.torrentio',
              addonName: 'Torrentio',
              kind: 'torrent',
              label: 'Torrentio 1080p',
              infoHash: '0123456789abcdef0123456789abcdef01234567',
            },
          ],
          statuses: [
            { addonId: 'org.custom.direct', addonName: 'CustomDirect', status: 'empty', count: 0 },
            { addonId: 'com.stremio.torrentio', addonName: 'Torrentio', status: 'ok', count: 1 },
          ],
        }),
        { status: 200 }
      );
    }
    if (url === 'https://custom-addon.example.com/stream/series/tt9446688%3A1%3A1.json') {
      return new Response(
        JSON.stringify({
          streams: [
            {
              name: 'CustomDirect 1080p',
              title: 'I Am Not Okay with This S01E01',
              url: 'https://cdn.example.com/ep1.mp4',
            },
          ],
        }),
        { status: 200 }
      );
    }
    throw new Error(`Unexpected URL: ${url}`);
  }) as typeof fetch;

  const res = await fetchStremioStreamsResilient({
    mediaType: 'tv',
    tmdbId: 90260,
    season: 1,
    episode: 1,
    addons: [customDirectAddon, TORRENTIO_ADDON],
    fetchImpl: fakeFetch,
    pageProtocol: 'https:',
  });

  assert.equal(
    seenUrls.includes('https://custom-addon.example.com/stream/series/tt9446688%3A1%3A1.json'),
    true
  );
  assert.equal(res.streams.some((s) => s.addonId === 'org.custom.direct'), true);
});

