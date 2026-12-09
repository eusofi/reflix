import test from 'node:test';
import assert from 'node:assert/strict';
import { CURATED_CATALOG } from '../data/catalogSeed';
import {
  buildSeedCategoryShelves,
  deduplicateCategoryShelves,
  getCategoriesForScope,
  interleaveMediaLists,
  normalizeCategoryScope,
} from './categories';
import { getMediaKey } from './media';

test('normalizeCategoryScope maps home/trending to all and preserves movie/tv', () => {
  assert.equal(normalizeCategoryScope('movie'), 'movie');
  assert.equal(normalizeCategoryScope('tv'), 'tv');
  assert.equal(normalizeCategoryScope('home'), 'all');
  assert.equal(normalizeCategoryScope(undefined), 'all');
});

test('buildSeedCategoryShelves builds Portuguese category rows filtered by scope', () => {
  const movieShelves = buildSeedCategoryShelves('movie');
  assert.ok(movieShelves.length >= 6);
  assert.equal(movieShelves[0].title, 'Filmes de Natal');
  for (const shelf of movieShelves) {
    assert.ok(shelf.items.every((item) => item.mediaType === 'movie'));
  }

  const tvShelves = buildSeedCategoryShelves('tv');
  assert.ok(tvShelves.length >= 6);
  assert.equal(tvShelves[0].title, 'Espetáculos de Natal');
  for (const shelf of tvShelves) {
    assert.ok(shelf.items.every((item) => item.mediaType === 'tv'));
  }
});

test('interleaveMediaLists merges movies and series uniquely while respecting limit', () => {
  const movies = CURATED_CATALOG.filter((m) => m.mediaType === 'movie');
  const tv = CURATED_CATALOG.filter((m) => m.mediaType === 'tv');
  const mixed = interleaveMediaLists(movies, tv, 6);
  assert.equal(mixed.length, 6);
  assert.equal(mixed[0].mediaType, 'movie');
  assert.equal(mixed[1].mediaType, 'tv');
  const allCategories = getCategoriesForScope('all');
  assert.equal(allCategories[0].title, 'Filmes de Natal');
  assert.equal(allCategories[1].title, 'Espetáculos de Natal');
});

test('deduplicateCategoryShelves avoids repeating titles across adjacent category rows when alternatives exist', () => {
  const pool = CURATED_CATALOG.slice(0, 12);
  const result = deduplicateCategoryShelves(
    [
      { id: 'acao-aventura', title: 'Ação e Aventura', items: pool.slice(0, 6) },
      { id: 'ficcao-fantasia', title: 'Ficção Científica e Fantasia', items: pool.slice(0, 12) },
    ],
    6,
    4
  );

  const firstKeys = new Set(result[0].items.map((item) => getMediaKey(item)));
  const secondKeys = result[1].items.map((item) => getMediaKey(item));
  assert.equal(result[0].items.length, 6);
  assert.equal(result[1].items.length, 6);
  assert.ok(secondKeys.every((key) => !firstKeys.has(key)));
});

test('CURATED_CATALOG contains at least 73 unique movies and series', () => {
  const uniqueKeys = new Set(CURATED_CATALOG.map((item) => getMediaKey(item)));
  assert.ok(CURATED_CATALOG.length >= 73);
  assert.ok(uniqueKeys.size >= 73);
});

