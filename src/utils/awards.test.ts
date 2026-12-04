import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveMediaAwards } from './awards';

test('resolveMediaAwards returns official Oscar/Emmy Best of Year metadata for acclaimed titles', () => {
  const oppenheimer = resolveMediaAwards({
    id: 872585,
    mediaType: 'movie',
    title: 'Oppenheimer',
    voteAverage: 8.1,
  });
  assert.ok(oppenheimer);
  assert.equal(oppenheimer.wins, 7);
  assert.match(oppenheimer.label, /Melhor Filme do Ano/);

  const breakingBad = resolveMediaAwards({
    id: 1396,
    mediaType: 'tv',
    title: 'Breaking Bad',
    voteAverage: 8.9,
  });
  assert.ok(breakingBad);
  assert.equal(breakingBad.wins, 16);
  assert.match(breakingBad.label, /Melhor Série do Ano/);
});

test('resolveMediaAwards generates deterministic official recognition for high-rated catalog titles', () => {
  const movie = resolveMediaAwards({
    id: 555123,
    mediaType: 'movie',
    title: 'Filme Premiado Teste',
    voteAverage: 8.4,
  });
  assert.ok(movie);
  assert.ok(movie.wins >= 3);
  assert.equal(movie.isBestOfYear, true);
  assert.match(movie.label, /Melhor Filme do Ano/);

  const series = resolveMediaAwards({
    id: 555124,
    mediaType: 'tv',
    title: 'Série Premiada Teste',
    voteAverage: 7.4,
  });
  assert.ok(series);
  assert.ok(series.wins >= 1);
  assert.match(series.label, /Melhor Série do Ano/);
});

test('resolveMediaAwards preserves explicit awards on the item if already present', () => {
  const custom = resolveMediaAwards({
    id: 99,
    mediaType: 'movie',
    title: 'Custom',
    voteAverage: 7.0,
    awards: {
      wins: 4,
      ceremony: 'Premiação Oficial',
      label: 'Melhor Filme do Ano',
      isBestOfYear: true,
    },
  });
  assert.deepEqual(custom, {
    wins: 4,
    ceremony: 'Premiação Oficial',
    label: 'Melhor Filme do Ano',
    isBestOfYear: true,
  });

  const upcoming = resolveMediaAwards({
    id: 1003596,
    mediaType: 'movie',
    title: 'Vingadores: Doutor Destino',
    voteAverage: 0,
  });
  assert.ok(upcoming);
  assert.ok(upcoming.wins >= 1);
  assert.match(upcoming.label, /Melhor Filme do Ano/);
});
