import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isProbeAudioAacStereo,
  isProbeVideoH264Compatible,
  pickCompatHlsStrategy,
  rewriteHlsPlaylistWithToken,
} from './compatHlsTranscoder';

test('isProbeVideoH264Compatible accepts 8-bit H.264 up to 1080p and rejects HEVC/4K/10-bit', () => {
  assert.equal(isProbeVideoH264Compatible('h264', 'yuv420p', 1920), true);
  assert.equal(isProbeVideoH264Compatible('hevc', 'yuv420p', 1920), false);
  assert.equal(isProbeVideoH264Compatible('h264', 'yuv420p10le', 1920), false);
  assert.equal(isProbeVideoH264Compatible('h264', 'yuv420p', 3840), false);
});

test('isProbeAudioAacStereo checks AAC <= 2 channels', () => {
  assert.equal(isProbeAudioAacStereo('aac', 2), true);
  assert.equal(isProbeAudioAacStereo('aac', 6), false);
  assert.equal(isProbeAudioAacStereo('ac3', 6), false);
});

test('pickCompatHlsStrategy selects remux when compatible H.264 and transcode-h264 for HEVC/6ch', () => {
  const remuxAudioTranscode = pickCompatHlsStrategy({
    videoCodec: 'h264',
    pixFmt: 'yuv420p',
    width: 1920,
    height: 1080,
    audioCodec: 'ac3',
    audioChannels: 6,
    durationSec: 5400,
    canCopyVideo: true,
    canCopyAudio: false,
  });
  assert.equal(remuxAudioTranscode.mode, 'remux');
  assert.deepEqual(remuxAudioTranscode.videoArgs, ['-c:v', 'copy']);
  assert.ok(remuxAudioTranscode.audioArgs.includes('aac'));

  const fullTranscode = pickCompatHlsStrategy({
    videoCodec: 'hevc',
    pixFmt: 'yuv420p10le',
    width: 3840,
    height: 1608,
    audioCodec: 'aac',
    audioChannels: 6,
    durationSec: 6000,
    canCopyVideo: false,
    canCopyAudio: false,
  });
  assert.equal(fullTranscode.mode, 'transcode-h264');
  assert.ok(fullTranscode.videoArgs.includes('libx264'));
  assert.ok(fullTranscode.audioArgs.includes('2'));
});

test('rewriteHlsPlaylistWithToken appends authenticated token query to every segment line', () => {
  const raw = [
    '#EXTM3U',
    '#EXT-X-VERSION:3',
    '#EXTINF:2.000000,',
    'seg_00000.ts',
    '#EXTINF:2.000000,',
    'seg_00001.ts',
    '#EXT-X-ENDLIST',
  ].join('\n');

  const rewritten = rewriteHlsPlaylistWithToken(
    raw,
    'tok.xyz',
    '/api/stremio/compat-hls/sess1'
  );
  assert.match(
    rewritten,
    /\/api\/stremio\/compat-hls\/sess1\/seg_00000\.ts\?token=tok\.xyz/
  );
  assert.match(
    rewritten,
    /\/api\/stremio\/compat-hls\/sess1\/seg_00001\.ts\?token=tok\.xyz/
  );
  assert.match(rewritten, /#EXTM3U/);
});
