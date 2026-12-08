import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_FENIXFLIX_ADDON,
  DEFAULT_FENIXFLIX_MANIFEST_URL,
  buildStremioVideoIds,
  buildTorrentPlaybackUrl,
  ensureDefaultMemberAddons,
  filterPlaceholderNoticeStreams,
  getAddonBaseUrl,
  getPlayableStreamUrl,
  loadPreferredSource,
  normalizeStremioManifestUrl,
  normalizeStremioStream,
  parseSeasonEpisodeTag,
  parseStremioManifest,
  pickBestCinemetaMatch,
  pickPreferredPlayableStream,
  rankAndFilterStreams,
  sanitizeTrackerUrl,
} from './stremio';

test('normalizeStremioManifestUrl supports stremio://, /configure, bare hostnames, and blocks unsafe URLs', () => {
  assert.equal(
    normalizeStremioManifestUrl('stremio://v3-cinemeta.strem.io/manifest.json'),
    'https://v3-cinemeta.strem.io/manifest.json'
  );
  assert.equal(
    normalizeStremioManifestUrl('https://my-addon.example.com/cfg'),
    'https://my-addon.example.com/cfg/manifest.json'
  );
  assert.equal(
    normalizeStremioManifestUrl('https://torrentio.strem.fun/providers=yts/configure'),
    'https://torrentio.strem.fun/providers=yts/manifest.json'
  );
  assert.equal(
    normalizeStremioManifestUrl('torrentio.strem.fun/manifest.json'),
    'https://torrentio.strem.fun/manifest.json'
  );

  assert.throws(() => normalizeStremioManifestUrl('http://127.0.0.1:7000/manifest.json'));
  assert.throws(() => normalizeStremioManifestUrl('http://localhost:3000/manifest.json'));
  assert.throws(() => normalizeStremioManifestUrl('http://169.254.169.254/latest/meta-data'));
  assert.throws(() => normalizeStremioManifestUrl('javascript:alert(1)'));
});

test('parseStremioManifest extracts capabilities, baseUrl, and prefixes', () => {
  const manifestUrl = 'https://addon.example.com/subpath/manifest.json';
  const addon = parseStremioManifest(
    {
      id: 'com.example.streams',
      name: 'Exemplo Streams',
      version: '2.1.0',
      description: 'Addon de teste',
      resources: [
        'catalog',
        { name: 'stream', types: ['movie', 'series'], idPrefixes: ['tt', 'tmdb:'] },
      ],
      types: ['movie', 'series'],
      catalogs: [{ type: 'movie', id: 'top', name: 'Populares' }],
    },
    manifestUrl,
    12345
  );

  assert.equal(addon.id, 'com.example.streams');
  assert.equal(addon.baseUrl, 'https://addon.example.com/subpath');
  assert.equal(getAddonBaseUrl(manifestUrl), 'https://addon.example.com/subpath');
  assert.deepEqual(addon.resources, ['catalog', 'stream']);
  assert.deepEqual(addon.idPrefixes, ['tt', 'tmdb:']);
  assert.equal(addon.enabled, true);
});

test('buildStremioVideoIds builds tt and tmdb video IDs for movies and episodes', () => {
  assert.deepEqual(
    buildStremioVideoIds({
      mediaType: 'movie',
      tmdbId: 438631,
      imdbId: 'tt1160419',
      idPrefixes: ['tt', 'tmdb:'],
    }),
    ['tt1160419', 'tmdb:438631']
  );

  assert.deepEqual(
    buildStremioVideoIds({
      mediaType: 'tv',
      tmdbId: 1399,
      imdbId: 'tt0944947',
      season: 2,
      episode: 9,
      idPrefixes: ['tt'],
    }),
    ['tt0944947:2:9']
  );
});

test('normalizeStremioStream preserves Torrentio fileIdx, trackers, filename, and builds unique hashed UIDs', () => {
  const addon = { id: 'com.stremio.torrentio.addon', name: 'Torrentio' };

  const hls = normalizeStremioStream(
    { name: '1080p Dublado', url: 'https://cdn.example.com/video/master.m3u8' },
    addon,
    0
  );
  const hlsEp2 = normalizeStremioStream(
    { name: '1080p Dublado', url: 'https://cdn.example.com/video/ep2/master.m3u8' },
    addon,
    0
  );
  assert.equal(hls?.kind, 'direct');
  assert.equal(hls?.isHls, true);
  assert.notEqual(hls?.uid, hlsEp2?.uid);
  assert.equal(getPlayableStreamUrl(hls), 'https://cdn.example.com/video/master.m3u8');

  const torrent = normalizeStremioStream(
    {
      name: 'Torrentio\n1080p',
      title: 'Interstellar 2014 1080p WEB-DL x264 AAC\n👤 120 💾 2.1 GB',
      infoHash: '0123456789ABCDEF0123456789abcdef01234567',
      fileIdx: 2,
      sources: [
        'tracker:udp://tracker.opentrackr.org:1337/announce',
        'tracker:http://127.0.0.1:6969/announce',
        'dht:0123456789abcdef0123456789abcdef01234567',
      ],
      behaviorHints: {
        filename: 'Interstellar.2014.1080p.mp4',
      },
    },
    addon,
    1
  );
  assert.equal(torrent?.kind, 'torrent');
  assert.equal(torrent?.infoHash, '0123456789abcdef0123456789abcdef01234567');
  assert.equal(torrent?.fileIdx, 2);
  assert.equal(torrent?.filename, 'Interstellar.2014.1080p.mp4');
  assert.deepEqual(torrent?.trackers, ['udp://tracker.opentrackr.org:1337/announce']);
  assert.match(torrent?.magnetUrl ?? '', /^magnet:\?xt=urn:btih:012345/);
  assert.match(torrent?.magnetUrl ?? '', /tr=udp/);

  const playable = getPlayableStreamUrl(torrent);
  assert.ok(playable);
  assert.match(
    playable,
    /^\/api\/stremio\/torrent-stream\/0123456789abcdef0123456789abcdef01234567\/Interstellar\.2014\.1080p\.mp4\?fileIdx=2/
  );

  // Tracker sanitizer blocks private hosts and unsafe schemes
  assert.equal(sanitizeTrackerUrl('tracker:http://localhost:8080/ann'), undefined);
  assert.equal(sanitizeTrackerUrl('javascript:alert(1)'), undefined);
  assert.equal(buildTorrentPlaybackUrl({ infoHash: '../etc/passwd' }), undefined);

  // Unsafe javascript URL must be rejected
  const unsafe = normalizeStremioStream(
    { name: 'Bad', url: 'javascript:alert(1)' },
    addon,
    2
  );
  assert.equal(unsafe, null);
});

test('pickPreferredPlayableStream prioritizes direct streams and falls back to torrent streams when enabled', () => {
  const addon = { id: 'com.stremio.torrentio.addon', name: 'Torrentio' };
  const torrentOnly = normalizeStremioStream(
    {
      name: 'Torrentio 1080p',
      title: 'Movie 1080p WEB-DL x264 AAC',
      infoHash: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      behaviorHints: { filename: 'movie.1080p.mp4' },
    },
    addon,
    0
  )!;
  const direct = normalizeStremioStream(
    {
      name: 'Fênix 1080p',
      url: 'https://cdn.example.com/movie.mp4',
    },
    { id: 'fenix', name: 'Fênix' },
    1
  )!;

  assert.equal(pickPreferredPlayableStream([torrentOnly], { includeTorrents: false }), null);
  assert.equal(
    pickPreferredPlayableStream([torrentOnly], { includeTorrents: true })?.infoHash,
    'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'
  );
  assert.equal(
    pickPreferredPlayableStream([torrentOnly, direct], { includeTorrents: true })?.kind,
    'direct'
  );
});

test('ensureDefaultMemberAddons auto-installs FenixFlix, heals prefixes/resources, and strips legacy Omegatech test providers', () => {
  const initial = ensureDefaultMemberAddons([]);
  assert.equal(initial.length, 1);
  assert.equal(initial[0].id, 'com.fenixflix');
  assert.equal(initial[0].manifestUrl, DEFAULT_FENIXFLIX_MANIFEST_URL);
  assert.equal(initial[0].enabled, true);
  assert.ok(initial[0].idPrefixes.includes('tt'));
  assert.ok(initial[0].idPrefixes.includes('tmdb'));
  assert.ok(initial[0].resources.includes('stream'));

  const customAddon = parseStremioManifest(
    { id: 'com.custom.addon', name: 'Meu Addon', version: '1.0.0', resources: ['stream'], types: ['movie'] },
    'https://custom.example.com/manifest.json',
    5000
  );

  const legacyYts = {
    ...customAddon,
    id: 'app.omegatech.yts4k',
    name: 'YTS 4K (Teste)',
    baseUrl: 'https://api.omegatech.app/api/movie/Yts',
    manifestUrl: 'https://api.omegatech.app/api/movie/Yts/manifest.json',
  };
  const legacyMoviebox = {
    ...customAddon,
    id: 'app.omegatech.moviebox4k',
    name: 'MovieBox 4K (Teste)',
    baseUrl: 'https://api.omegatech.app/api/movie/Moviebox_off',
  };

  const damagedFenix = {
    ...DEFAULT_FENIXFLIX_ADDON,
    idPrefixes: ['tt'],
    resources: ['catalog'],
    enabled: false,
  };

  const merged = ensureDefaultMemberAddons([
    legacyYts,
    legacyMoviebox,
    damagedFenix,
    customAddon,
  ]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'com.fenixflix');
  assert.equal(merged[0].enabled, false);
  assert.ok(merged[0].idPrefixes.includes('tmdb'));
  assert.ok(merged[0].resources.includes('stream'));
  assert.equal(merged[1].id, 'com.custom.addon');
  assert.equal(merged.some((a) => /omegatech/i.test(a.id) || /omegatech/i.test(a.baseUrl)), false);
  assert.equal(loadPreferredSource(), 'stremio');
});

test('filterPlaceholderNoticeStreams strips unavailable addon notice dummy streams while preserving real playable streams', () => {
  const addon = { id: 'com.fenixflix', name: 'FenixFlix' };
  const dummyNotice = normalizeStremioStream(
    {
      name: 'FenixFlix ⚠️',
      title: 'Addon não está disponível no momento',
      url: 'https://stream.fenixhub.online/notice.mp4',
    },
    addon,
    0
  )!;
  const realStream = normalizeStremioStream(
    {
      name: 'FenixFlix 1080p',
      title: 'Interestelar · Dublado',
      url: 'https://stream.fenixhub.online/ff/r/real123',
    },
    addon,
    1
  )!;

  const filtered = filterPlaceholderNoticeStreams([dummyNotice, realStream]);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].uid, realStream.uid);
});

test('pickBestCinemetaMatch selects exact title and release year over homonyms', () => {
  const matched = pickBestCinemetaMatch(
    [
      { id: 'tt2056366', name: 'The Carrie Diaries', releaseInfo: '2013-2014' },
      { id: 'tt11540908', name: 'Carrie', releaseInfo: '2026-' },
    ],
    {
      title: 'Carrie, a Estranha',
      originalTitle: 'Carrie',
      releaseYear: '2026',
    }
  );
  assert.equal(matched, 'tt11540908');
});

test('parseSeasonEpisodeTag extracts SxxExx and folder paths cleanly', () => {
  assert.deepEqual(
    parseSeasonEpisodeTag('https://vods06.trendtopbr.org/series/Carrie%20a%20Estranha/S01/S01E02.mp4'),
    { season: 1, episode: 2 }
  );
  assert.deepEqual(parseSeasonEpisodeTag('Show.2x11.1080p.mkv'), {
    season: 2,
    episode: 11,
  });
  assert.equal(parseSeasonEpisodeTag('https://cdn.example.com/movies/carrie-2026.mp4'), null);
});

test('rankAndFilterStreams demotes Black / wrong-runtime / wrong-episode streams and prioritizes Farah & Hypex', () => {
  const addon = { id: 'com.fenixflix', name: 'FenixFlix' };
  const wrongBlack = normalizeStremioStream(
    {
      name: 'FenixFlix · Black',
      title: 'Black · Dublado · 1080p',
      url: 'https://fenixflix.fenixhub.online/stream/black-1',
    },
    addon,
    0
  )!;
  const wrongEpisode = normalizeStremioStream(
    {
      name: 'FenixFlix · Mirror',
      title: 'Mirror · 1080p',
      url: 'https://cdn.example.com/Carrie/S01/S01E01.mp4',
    },
    addon,
    1
  )!;
  const realFarah = normalizeStremioStream(
    {
      name: 'FenixFlix · Farah',
      title: 'Farah · Dublado · 1080p',
      url: 'https://fenixflix.fenixhub.online/stream/farah-2',
    },
    addon,
    2
  )!;

  const ranked = rankAndFilterStreams([wrongBlack, wrongEpisode, realFarah], {
    mediaType: 'tv',
    title: 'Carrie, a Estranha',
    originalTitle: 'Carrie',
    releaseYear: '2026',
    season: 1,
    episode: 2,
    expectedRuntimeMinutes: 56,
    resolvedUrlsByUid: {
      [wrongBlack.uid]: 'https://vellocecdn.click/series/abc123.mp4',
      [realFarah.uid]:
        'https://vods06.trendtopbr.org/Carrie%20a%20Estranha/S01/S01E02.mp4',
    },
    probedDurationSecByUid: {
      [wrongBlack.uid]: 2490, // ~41.5m (The Carrie Diaries)
      [realFarah.uid]: 3311, // ~55.2m (Carrie 2026)
    },
  });

  assert.equal(ranked[0]?.uid, realFarah.uid);
  assert.equal(ranked[ranked.length - 1]?.uid, wrongEpisode.uid);
});
