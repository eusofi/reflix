import assert from 'node:assert/strict';
import test from 'node:test';
import { CURATED_CATALOG } from '../data/catalogSeed';
import {
  computeProgressPercent,
  formatPlaybackTimestamp,
  formatRemainingTime,
  isPlaybackCompleted,
  parseVidriftMessage,
  pickNextVidriftServer,
  removeContinueWatching,
  upsertContinueWatching,
} from './continueWatching';

const sampleMovie = CURATED_CATALOG[0];
const sampleSeries = CURATED_CATALOG.find((item) => item.mediaType === 'tv')!;

test('parseVidriftMessage validates origin and parses real player events including string tmdbId and providers', () => {
  assert.equal(
    parseVidriftMessage('https://evil.example.com', {
      type: 'vidrift:progress',
      currentTime: 120,
      duration: 3600,
    }),
    null
  );

  const parsed = parseVidriftMessage('https://embed.vidrift.net', {
    type: 'vidrift:progress',
    tmdbId: String(sampleMovie.id),
    mediaType: 'movie',
    currentTime: 1845.6,
    duration: 6600,
  });

  assert.equal(parsed?.type, 'vidrift:progress');
  assert.equal(parsed?.tmdbId, sampleMovie.id);
  assert.equal(parsed?.currentTime, 1845.6);
  assert.equal(parsed?.duration, 6600);

  const providersEvt = parseVidriftMessage('https://embed.vidrift.net', {
    type: 'vidrift:providers',
    current: 'orion',
    providers: [
      { value: 'orion', label: 'Orion', state: '' },
      { value: 'vela', label: 'Vela', state: 'failed' },
      { value: 'atlas', label: 'Atlas', state: 'ready' },
    ],
  });
  assert.equal(providersEvt?.type, 'vidrift:providers');
  assert.equal(providersEvt?.currentServer, 'orion');
  assert.equal(providersEvt?.servers?.length, 3);
});

test('pickNextVidriftServer skips failed and already-tried servers and prefers ready servers', () => {
  const servers = [
    { value: 'orion', label: 'Orion', state: '' },
    { value: 'vela', label: 'Vela', state: 'failed' },
    { value: 'titan', label: 'Titan', state: '' },
    { value: 'atlas', label: 'Atlas', state: 'ready' },
  ];
  const next = pickNextVidriftServer(servers, new Set(['orion']), 'orion');
  assert.equal(next?.value, 'atlas');

  const fallback = pickNextVidriftServer(
    servers,
    new Set(['orion', 'atlas']),
    'atlas'
  );
  assert.equal(fallback?.value, 'titan');

  const exhausted = pickNextVidriftServer(
    servers,
    new Set(['orion', 'atlas', 'titan']),
    'titan'
  );
  assert.equal(exhausted, null);
});

test('upsertContinueWatching ignores <5s initial loads, saves real progress, and removes on completion', () => {
  // Below 5s should not create a fake entry
  const initial = upsertContinueWatching([], {
    media: sampleMovie,
    currentTime: 2,
    duration: 6000,
    now: 1000,
  });
  assert.equal(initial.length, 0);

  // Real progress at 2400s / 7200s -> saves with Restam 1h 20m
  const saved = upsertContinueWatching(initial, {
    media: sampleMovie,
    currentTime: 2400,
    duration: 7200,
    now: 2000,
  });
  assert.equal(saved.length, 1);
  assert.equal(saved[0].currentTime, 2400);
  assert.equal(formatRemainingTime(saved[0].currentTime, saved[0].duration), 'Restam 1h 20m');
  assert.equal(computeProgressPercent(saved[0].currentTime, saved[0].duration), 33);

  // Completing >= 95% removes automatically
  const completed = upsertContinueWatching(saved, {
    media: sampleMovie,
    currentTime: 6900,
    duration: 7200,
    now: 3000,
  });
  assert.equal(completed.length, 0);
  assert.equal(isPlaybackCompleted(6900, 7200), true);
});

test('upsertContinueWatching tracks TV season and episode and sorts by most recent', () => {
  const afterMovie = upsertContinueWatching([], {
    media: sampleMovie,
    currentTime: 600,
    duration: 6000,
    now: 1000,
  });

  const afterSeries = upsertContinueWatching(afterMovie, {
    media: sampleSeries,
    currentTime: 900,
    duration: 3000,
    season: 2,
    episode: 4,
    episodeName: 'O Retorno',
    now: 5000,
  });

  assert.equal(afterSeries.length, 2);
  assert.equal(afterSeries[0].media.id, sampleSeries.id);
  assert.equal(afterSeries[0].season, 2);
  assert.equal(afterSeries[0].episode, 4);
  assert.equal(formatPlaybackTimestamp(900), '15m 00s');

  const removed = removeContinueWatching(
    afterSeries,
    `tv:${sampleSeries.id}`
  );
  assert.equal(removed.length, 1);
  assert.equal(removed[0].media.id, sampleMovie.id);
});
