import test from 'node:test';
import assert from 'node:assert/strict';
import { CURATED_CATALOG } from '../data/catalogSeed';
import type { MediaItem } from '../types/media';
import {
  buildSeedRecommendations,
  createEmptyTasteProfile,
  getDominantTasteGenreId,
  getTopTasteGenreIds,
  parseTasteProfile,
  recordTasteInteraction,
} from './tasteProfile';

const ROMANCE_FILM: MediaItem = {
  id: 11036,
  mediaType: 'movie',
  title: 'Diário de uma Paixão',
  overview: 'Um romance clássico.',
  posterUrl: null,
  backdropUrl: null,
  releaseYear: '2004',
  voteAverage: 7.9,
  genreIds: [10749, 18],
  genres: ['Romance', 'Drama'],
};

test('recordTasteInteraction elevates Romance (10749) and prioritizes more romance recommendations', () => {
  let profile = createEmptyTasteProfile();
  profile = recordTasteInteraction(profile, ROMANCE_FILM, 5);

  const dominant = getDominantTasteGenreId(profile);
  assert.equal(dominant, 10749);
  assert.deepEqual(getTopTasteGenreIds(profile, 2), [10749, 18]);

  const recs = buildSeedRecommendations(CURATED_CATALOG, profile, 'movie', 6);
  assert.ok(recs.length > 0);
  // Watched title should not top the list, and remaining Romance title should appear at top
  assert.notEqual(recs[0].id, ROMANCE_FILM.id);
  assert.ok(recs.slice(0, 3).some((item) => item.genreIds.includes(10749)));
});

test('parseTasteProfile handles invalid JSON safely and preserves valid scores', () => {
  assert.deepEqual(parseTasteProfile('not-json').genreScores, {});
  const valid = parseTasteProfile(
    JSON.stringify({
      genreScores: { '10749': 12, invalid: 5 },
      watchedKeys: ['movie:11036', 'bad'],
      lastWatchedTitle: 'La La Land',
    })
  );
  assert.deepEqual(valid.genreScores, { '10749': 12 });
  assert.deepEqual(valid.watchedKeys, ['movie:11036']);
  assert.equal(valid.lastWatchedTitle, 'La La Land');
});
