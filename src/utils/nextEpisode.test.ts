import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLiquidFillState,
  getCreditsThresholdSeconds,
  NEXT_EPISODE_COUNTDOWN_MS,
  resolveNextEpisodeTarget,
  shouldShowNextEpisodePrompt,
} from './nextEpisode';

test('resolveNextEpisodeTarget advances within season and across seasons, returning null on finale or movie', () => {
  assert.equal(
    resolveNextEpisodeTarget({
      mediaType: 'movie',
      currentSeason: 1,
      currentEpisode: 1,
    }),
    null
  );

  const sameSeason = resolveNextEpisodeTarget({
    mediaType: 'tv',
    currentSeason: 1,
    currentEpisode: 2,
    seasons: [{ seasonNumber: 1, name: 'T1', episodeCount: 8 }],
    episodes: [
      {
        episodeNumber: 2,
        name: 'Ep 2',
        overview: '',
        stillUrl: null,
        runtime: 45,
        voteAverage: 8,
      },
      {
        episodeNumber: 3,
        name: 'O Plano',
        overview: '',
        stillUrl: null,
        runtime: 46,
        voteAverage: 8.5,
      },
    ],
  });
  assert.deepEqual(sameSeason, {
    season: 1,
    episode: 3,
    episodeName: 'O Plano',
    isNextSeason: false,
  });

  const nextSeason = resolveNextEpisodeTarget({
    mediaType: 'tv',
    currentSeason: 1,
    currentEpisode: 8,
    seasons: [
      { seasonNumber: 0, name: 'Especiais', episodeCount: 2 },
      { seasonNumber: 1, name: 'T1', episodeCount: 8 },
      { seasonNumber: 2, name: 'T2', episodeCount: 10 },
    ],
  });
  assert.deepEqual(nextSeason, {
    season: 2,
    episode: 1,
    isNextSeason: true,
  });

  const seriesFinale = resolveNextEpisodeTarget({
    mediaType: 'tv',
    currentSeason: 2,
    currentEpisode: 10,
    seasons: [
      { seasonNumber: 1, name: 'T1', episodeCount: 8 },
      { seasonNumber: 2, name: 'T2', episodeCount: 10 },
    ],
  });
  assert.equal(seriesFinale, null);
});

test('shouldShowNextEpisodePrompt triggers immediately on detected credits or fallback tail threshold', () => {
  const epDuration = 2700; // 45 min
  const threshold = getCreditsThresholdSeconds(epDuration);
  assert.equal(threshold, 176); // ~2m56s realistic drama fallback

  // Sitcom / anime (22 min = 1320s) -> 99s (~1m39s)
  assert.equal(getCreditsThresholdSeconds(1320), 99);

  assert.equal(
    shouldShowNextEpisodePrompt({
      hasNextEpisode: true,
      currentTime: 1200,
      duration: epDuration,
      hasEnded: false,
      dismissed: false,
    }),
    false
  );

  // Detected credits scene (chapter or visual detector) at 2450s (250s left) fires immediately
  assert.equal(
    shouldShowNextEpisodePrompt({
      hasNextEpisode: true,
      currentTime: 2452,
      duration: epDuration,
      hasEnded: false,
      dismissed: false,
      detectedCreditsAtSec: 2450,
    }),
    true
  );

  // Rewinding before detected credits hides prompt again
  assert.equal(
    shouldShowNextEpisodePrompt({
      hasNextEpisode: true,
      currentTime: 2300,
      duration: epDuration,
      hasEnded: false,
      dismissed: false,
      detectedCreditsAtSec: 2450,
    }),
    false
  );

  assert.equal(
    shouldShowNextEpisodePrompt({
      hasNextEpisode: true,
      currentTime: 2530, // 170s remaining -> inside 176s fallback window
      duration: epDuration,
      hasEnded: false,
      dismissed: false,
    }),
    true
  );

  assert.equal(
    shouldShowNextEpisodePrompt({
      hasNextEpisode: true,
      currentTime: 100,
      duration: epDuration,
      hasEnded: true,
      dismissed: false,
    }),
    true
  );

  assert.equal(
    shouldShowNextEpisodePrompt({
      hasNextEpisode: true,
      currentTime: 2680,
      duration: epDuration,
      hasEnded: true,
      dismissed: true,
    }),
    false
  );
});

test('computeLiquidFillState sweeps from 0% to 100% and marks complete', () => {
  assert.deepEqual(computeLiquidFillState(0, NEXT_EPISODE_COUNTDOWN_MS), {
    percent: 0,
    remainingSeconds: 10,
    complete: false,
  });

  assert.deepEqual(computeLiquidFillState(5000, NEXT_EPISODE_COUNTDOWN_MS), {
    percent: 50,
    remainingSeconds: 5,
    complete: false,
  });

  assert.deepEqual(computeLiquidFillState(10500, NEXT_EPISODE_COUNTDOWN_MS), {
    percent: 100,
    remainingSeconds: 0,
    complete: true,
  });
});
