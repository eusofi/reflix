import assert from 'node:assert/strict';
import test from 'node:test';
import { CURATED_CATALOG } from '../data/catalogSeed';
import type { MediaItem } from '../types/media';
import {
  filterKidsCategoryShelves,
  filterKidsSafeItems,
  isKidsSafeMedia,
} from './kidsFilter';

test('isKidsSafeMedia allows family and kids classics while blocking mature titles', () => {
  const insideOut = CURATED_CATALOG.find((item) => item.id === 1022789);
  const breakingBad = CURATED_CATALOG.find((item) => item.id === 1396);
  const smile2 = CURATED_CATALOG.find((item) => item.id === 1100782);
  const attackOnTitan = CURATED_CATALOG.find((item) => item.id === 1429);

  assert.ok(insideOut);
  assert.ok(breakingBad);
  assert.ok(smile2);
  assert.ok(attackOnTitan);

  assert.equal(isKidsSafeMedia(insideOut), true);
  assert.equal(isKidsSafeMedia(breakingBad), false);
  assert.equal(isKidsSafeMedia(smile2), false);
  assert.equal(isKidsSafeMedia(attackOnTitan), false);
});

test('isKidsSafeMedia rejects adult flags and mature certifications even with Family genre', () => {
  const matureFlagged: MediaItem = {
    id: 999991,
    mediaType: 'movie',
    title: 'Mature Test',
    overview: '',
    posterUrl: null,
    backdropUrl: null,
    releaseYear: '2024',
    voteAverage: 7.0,
    genreIds: [10751, 35],
    genres: ['Família'],
    certification: 'R',
  };
  assert.equal(isKidsSafeMedia(matureFlagged), false);

  const tvMaItem: MediaItem = {
    ...matureFlagged,
    id: 999992,
    mediaType: 'tv',
    certification: 'TV-MA',
  };
  assert.equal(isKidsSafeMedia(tvMaItem), false);

  const pgAnimated: MediaItem = {
    ...matureFlagged,
    id: 999993,
    certification: 'PG',
  };
  assert.equal(isKidsSafeMedia(pgAnimated), true);
});

test('filterKidsSafeItems leaves both kids movies and kids TV shows from catalog', () => {
  const safe = filterKidsSafeItems(CURATED_CATALOG);
  assert.ok(safe.length > 0);
  assert.ok(safe.some((item) => item.mediaType === 'movie'));
  assert.ok(safe.some((item) => item.mediaType === 'tv'));
  assert.equal(
    safe.some((item) => item.genreIds.includes(27) || item.genreIds.includes(80)),
    false
  );
});

test('filterKidsCategoryShelves removes mature shelves and keeps family/kids shelves safe', () => {
  const safeCatalog = filterKidsSafeItems(CURATED_CATALOG);
  const filtered = filterKidsCategoryShelves(
    [
      { id: 'terror-misterio', title: 'Terror e Mistério', items: CURATED_CATALOG },
      { id: 'crime-suspense', title: 'Crime e Suspense', items: CURATED_CATALOG },
      { id: 'familia', title: 'Família', items: CURATED_CATALOG },
      { id: 'animacao', title: 'Animação', items: CURATED_CATALOG },
    ],
    CURATED_CATALOG
  );

  assert.equal(
    filtered.some((s) => s.id === 'terror-misterio' || s.id === 'crime-suspense'),
    false
  );
  assert.ok(filtered.some((s) => s.id === 'familia'));
  for (const shelf of filtered) {
    for (const item of shelf.items) {
      assert.equal(
        isKidsSafeMedia(item),
        true,
        `Expected ${item.title} in ${shelf.id} to be kids safe`
      );
    }
  }
  assert.ok(safeCatalog.length >= 6);
});
