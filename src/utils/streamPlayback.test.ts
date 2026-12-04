import assert from 'node:assert/strict';
import test from 'node:test';
import {
  inferMediaMimeType,
  isHlsStreamUrl,
  isM3u8Response,
  resolveSoloStremioPlaybackUrl,
  rewriteM3u8PlaylistUrls,
} from './streamPlayback';

test('inferMediaMimeType upgrades application/octet-stream based on extension', () => {
  assert.equal(
    inferMediaMimeType('https://cdn.example.com/movie.mkv?token=1', 'application/octet-stream'),
    'video/x-matroska'
  );
  assert.equal(
    inferMediaMimeType('https://cdn.example.com/movie.mp4', null),
    'video/mp4'
  );
  assert.equal(
    inferMediaMimeType('https://cdn.example.com/stream', 'video/webm; codecs="vp9"'),
    'video/webm; codecs="vp9"'
  );
});

test('rewriteM3u8PlaylistUrls resolves relative segments and EXT-X-KEY URIs through proxy', () => {
  const raw = [
    '#EXTM3U',
    '#EXT-X-VERSION:3',
    '#EXT-X-KEY:METHOD=AES-128,URI="keys/enc.key"',
    '#EXTINF:4.0,',
    'seg_001.ts?hd=1',
    '#EXTINF:4.0,',
    'https://edge.example.com/chunk/seg_002.ts',
    '#EXT-X-ENDLIST',
  ].join('\n');

  const out = rewriteM3u8PlaylistUrls(
    raw,
    'http://cdn.example.com/hls/master.m3u8?auth=abc',
    (target) => `/api/stremio/stream-proxy?token=t1&url=${encodeURIComponent(target)}`
  );

  assert.match(
    out,
    /URI="\/api\/stremio\/stream-proxy\?token=t1&url=http%3A%2F%2Fcdn\.example\.com%2Fhls%2Fkeys%2Fenc\.key"/
  );
  assert.match(
    out,
    /\/api\/stremio\/stream-proxy\?token=t1&url=http%3A%2F%2Fcdn\.example\.com%2Fhls%2Fseg_001\.ts%3Fhd%3D1/
  );
  assert.match(
    out,
    /\/api\/stremio\/stream-proxy\?token=t1&url=https%3A%2F%2Fedge\.example\.com%2Fchunk%2Fseg_002\.ts/
  );
});

test('resolveSoloStremioPlaybackUrl handles mixed http, proxy fallback, and local routes', () => {
  assert.equal(
    resolveSoloStremioPlaybackUrl({
      streamUrl: 'http://cdn.example.com/video.mp4',
      pageProtocol: 'https:',
      proxyAuthToken: 'solo.tok',
    }),
    '/api/stremio/stream-proxy?token=solo.tok&url=http%3A%2F%2Fcdn.example.com%2Fvideo.mp4'
  );
  assert.equal(
    resolveSoloStremioPlaybackUrl({
      streamUrl: '/api/stremio/torrent-stream/' + 'a'.repeat(40),
      pageProtocol: 'https:',
      forceProxy: true,
      proxyAuthToken: 'solo.tok',
    }),
    '/api/stremio/torrent-stream/' + 'a'.repeat(40)
  );
  assert.equal(isHlsStreamUrl('https://cdn.example.com/live/index.m3u8?k=1'), true);
  assert.equal(isM3u8Response('https://cdn.example.com/video', 'application/vnd.apple.mpegurl'), true);
});
