import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTitleLogoCacheKey } from './titleLogoCache';

test('buildTitleLogoCacheKey normalizes regional language codes to base language buckets', () => {
  assert.equal(buildTitleLogoCacheKey('movie', 155, 'pt-BR'), 'movie:155:pt');
  assert.equal(buildTitleLogoCacheKey('movie', 155, 'pt-PT'), 'movie:155:pt');
  assert.equal(buildTitleLogoCacheKey('tv', 1396, 'en-US'), 'tv:1396:en');
  assert.equal(buildTitleLogoCacheKey('movie', 969681, ''), 'movie:969681:pt');
});
