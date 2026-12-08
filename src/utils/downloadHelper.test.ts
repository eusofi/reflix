import assert from 'node:assert/strict';
import test from 'node:test';
import type { StremioAddon, StremioStreamItem } from '../types/media';
import {
  buildMediaDownloadFilename,
  buildServerDownloadUrl,
  getDownloadableStreams,
  isFenixDownloadSource,
  pickDownloadSourceAddons,
  sanitizeDownloadFilename,
} from './downloadHelper';

test('sanitizeDownloadFilename strips unsafe path characters and preserves video extensions', () => {
  assert.equal(
    sanitizeDownloadFilename('../../Duna: Parte 2\r\n"Test".mkv'),
    'Duna_Parte_2_Test.mkv'
  );
  assert.equal(sanitizeDownloadFilename(''), 'reflix_video.mp4');
  assert.equal(sanitizeDownloadFilename('Stranger Things S01E01'), 'Stranger_Things_S01E01.mp4');
});

test('buildMediaDownloadFilename formats movie and TV episode filenames with quality tags', () => {
  assert.equal(
    buildMediaDownloadFilename({
      title: 'Duna: Parte Dois',
      mediaType: 'movie',
      releaseYear: '2024',
      stream: {
        label: 'FenixFlix · 4K Dublado',
        url: 'https://cdn.example.com/dune.mp4',
      },
    }),
    'Duna_Parte_Dois_2024_4K.mp4'
  );

  assert.equal(
    buildMediaDownloadFilename({
      title: 'Stranger Things',
      mediaType: 'tv',
      season: 2,
      episode: 9,
      stream: {
        label: 'FenixFlix · 1080p Dublado',
        filename: 'Stranger.Things.S02E09.1080p.mkv',
      },
    }),
    'Stranger_Things_T02E09_1080p.mkv'
  );

  // HLS playlists convert to MP4 when downloaded
  assert.equal(
    buildMediaDownloadFilename({
      title: 'Fallout',
      mediaType: 'tv',
      season: 1,
      episode: 1,
      stream: {
        label: 'FenixFlix · 720p',
        url: 'https://cdn.example.com/playlist.m3u8',
        isHls: true,
      },
    }),
    'Fallout_T01E01_720p.mp4'
  );
});

test('getDownloadableStreams accepts playable streams from any installed addon, ignores placeholders, and ranks direct MP4 -> HLS -> torrent', () => {
  const streams: StremioStreamItem[] = [
    {
      uid: 'ext',
      addonId: 'com.fenixflix',
      addonName: 'FenixFlix',
      kind: 'external',
      label: '⏳ Muitas Requisições',
      description: 'Muitas requisições em pouco tempo. Clique aqui para abrir o site.',
      externalUrl: 'https://fenixflix.fenixhub.online/configure',
    },
    {
      uid: 'hls',
      addonId: 'com.skyflix',
      addonName: 'SkyFlix',
      kind: 'direct',
      label: 'SkyFlix HLS 1080p',
      url: 'https://cdn.example.com/master.m3u8',
      isHls: true,
    },
    {
      uid: 'tor',
      addonId: 'com.stremio.torrentio',
      addonName: 'Torrentio',
      kind: 'torrent',
      label: 'Torrentio 1080p',
      infoHash: '0123456789abcdef0123456789abcdef01234567',
    },
    {
      uid: 'mp4',
      addonId: 'com.fenixflix',
      addonName: 'FenixFlix',
      kind: 'direct',
      label: 'FenixFlix 1080p Dublado',
      url: 'https://cdn.example.com/movie.mp4',
      isHls: false,
    },
  ];

  const ranked = getDownloadableStreams(streams);
  assert.deepEqual(
    ranked.map((s) => s.uid),
    ['mp4', 'hls', 'tor']
  );
  assert.equal(isFenixDownloadSource(ranked[0]), true);
});

test('pickDownloadSourceAddons returns all enabled stream addons installed by the user', () => {
  const customAddons: StremioAddon[] = [
    {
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
    },
    {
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
    },
    {
      id: 'com.disabled.addon',
      name: 'Disabled Addon',
      version: '1.0.0',
      manifestUrl: 'https://disabled.example.com/manifest.json',
      baseUrl: 'https://disabled.example.com',
      resources: ['stream'],
      types: ['movie'],
      idPrefixes: ['tt'],
      catalogs: [],
      enabled: false,
      installedAt: 3,
    },
  ];
  const resolved = pickDownloadSourceAddons(customAddons);
  assert.deepEqual(
    resolved.map((a) => a.id),
    ['com.fenixflix', 'com.stremio.torrentio']
  );
  assert.equal(pickDownloadSourceAddons([]).length, 1);
});

test('buildServerDownloadUrl encodes token, url, and safe filename cleanly', () => {
  const url = buildServerDownloadUrl({
    streamUrl: 'https://cdn.example.com/video.mp4?token=abc',
    filename: 'Filme Teste.mp4',
    token: 'tok123',
  });
  assert.match(url, /^\/api\/stremio\/download\?/);
  assert.match(url, /token=tok123/);
  assert.match(url, /filename=Filme_Teste\.mp4/);
  assert.match(url, /url=https%3A%2F%2Fcdn\.example\.com%2Fvideo\.mp4%3Ftoken%3Dabc/);
});
