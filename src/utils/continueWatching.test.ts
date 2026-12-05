import assert from 'node:assert/strict';
import test from 'node:test';
import { CURATED_CATALOG } from '../data/catalogSeed';
import {
  computeProgressPercent,
  formatPlaybackTimestamp,
  formatRemainingTime,
  isPlaybackCompleted,
  removeContinueWatching,
  upsertContinueWatching,
} from './continueWatching';

const sampleMovie = CURATED_CATALOG[0];
const sampleSeries = CURATED_CATALOG.find((item) => item.mediaType === 'tv')!;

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
