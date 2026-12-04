import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFallbackEpisodes,
  buildVidriftEmbedUrl,
  buildYouTubeTrailerEmbedUrl,
  clampSeasonAndEpisode,
  filterMediaCatalog,
  formatRuntime,
  formatVoteAverage,
  getMediaKey,
  pickBestTmdbLogo,
  pickBestTmdbTrailer,
} from './media';
import { resolveTmdbAuthConfig } from './tmdbAuth';
import type { MediaItem } from '../types/media';

const SAMPLE_ITEMS: MediaItem[] = [
  {
    id: 693134,
    mediaType: 'movie',
    title: 'Duna: Parte Dois',
    originalTitle: 'Dune: Part Two',
    overview: 'Paul Atreides se une a Chani e aos Fremen.',
    posterUrl: null,
    backdropUrl: null,
    releaseYear: '2024',
    voteAverage: 8.2,
    genreIds: [878, 12],
    genres: ['Ficção Científica', 'Aventura'],
  },
  {
    id: 1396,
    mediaType: 'tv',
    title: 'Breaking Bad',
    originalTitle: 'Breaking Bad',
    overview: 'Um professor de química começa a produzir metanfetamina.',
    posterUrl: null,
    backdropUrl: null,
    releaseYear: '2008',
    voteAverage: 8.9,
    genreIds: [18, 80],
    genres: ['Drama', 'Crime'],
  },
];

test('buildVidriftEmbedUrl builds movie embed URL with brand customization', () => {
  const url = buildVidriftEmbedUrl({
    mediaType: 'movie',
    tmdbId: 693134,
    title: 'Duna: Parte Dois',
    brandColor: '#0b57d0',
  });
  assert.ok(url.startsWith('https://embed.vidrift.net/embed/movie/693134?'));
  assert.ok(url.includes('brand=REFLIX'));
  assert.ok(url.includes('brandColor=0b57d0'));
  assert.ok(url.includes('title=Duna'));
});

test('buildVidriftEmbedUrl builds tv embed URL with season and episode', () => {
  const url = buildVidriftEmbedUrl({
    mediaType: 'tv',
    tmdbId: 1399,
    season: 2,
    episode: 9,
  });
  assert.ok(url.startsWith('https://embed.vidrift.net/embed/tv/1399/2/9?'));
});

test('buildVidriftEmbedUrl throws on invalid tmdbId', () => {
  assert.throws(() =>
    buildVidriftEmbedUrl({ mediaType: 'movie', tmdbId: 0 })
  );
  assert.throws(() =>
    buildVidriftEmbedUrl({ mediaType: 'tv', tmdbId: -5 })
  );
});

test('filterMediaCatalog filters by type, genre, query (accent-insensitive), and watchlist', () => {
  assert.equal(filterMediaCatalog(SAMPLE_ITEMS, { mediaType: 'tv' }).length, 1);
  assert.equal(filterMediaCatalog(SAMPLE_ITEMS, { genreId: 878 }).length, 1);
  assert.equal(
    filterMediaCatalog(SAMPLE_ITEMS, { query: 'Ficcao' }).length,
    1
  );
  assert.equal(
    filterMediaCatalog(SAMPLE_ITEMS, { query: 'quimica' }).length,
    1
  );

  const watchlist = new Set([getMediaKey(SAMPLE_ITEMS[1])]);
  const saved = filterMediaCatalog(SAMPLE_ITEMS, {
    onlyWatchlist: true,
    watchlistIds: watchlist,
  });
  assert.equal(saved.length, 1);
  assert.equal(saved[0].id, 1396);
});

test('formatRuntime and formatVoteAverage format cleanly', () => {
  assert.equal(formatRuntime(166), '2h 46min');
  assert.equal(formatRuntime(120), '2h');
  assert.equal(formatRuntime(45), '45min');
  assert.equal(formatRuntime(0), null);
  assert.equal(formatVoteAverage(8.24), '8.2');
  assert.equal(formatVoteAverage(0), '—');
});

test('clampSeasonAndEpisode clamps out-of-range seasons and episodes', () => {
  const seasons = [
    { seasonNumber: 1, name: 'Temporada 1', episodeCount: 7 },
    { seasonNumber: 2, name: 'Temporada 2', episodeCount: 13 },
  ];
  assert.deepEqual(clampSeasonAndEpisode(seasons, 2, 20), {
    season: 2,
    episode: 13,
  });
  assert.deepEqual(clampSeasonAndEpisode(seasons, 99, 5), {
    season: 1,
    episode: 5,
  });
});

test('buildFallbackEpisodes generates ordered episode list', () => {
  const eps = buildFallbackEpisodes(2, 4);
  assert.equal(eps.length, 4);
  assert.equal(eps[0].episodeNumber, 1);
  assert.equal(eps[3].name, 'Episódio 4');
});

test('resolveTmdbAuthConfig detects v3 api key and v4 JWT tokens automatically', () => {
  assert.deepEqual(resolveTmdbAuthConfig({}), { mode: 'none' });

  const v3 = resolveTmdbAuthConfig({
    TMDB_API_KEY: '"a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4"',
  });
  assert.equal(v3.mode, 'v3_key');
  assert.equal(v3.token, 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4');

  const v4InApiKey = resolveTmdbAuthConfig({
    TMDB_API_KEY: 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiIxMjMifQ.signature123456',
  });
  assert.equal(v4InApiKey.mode, 'v4_bearer');
  assert.ok(v4InApiKey.token?.startsWith('eyJ'));
});

test('pickBestTmdbLogo prioritizes Portuguese, then English PNG logos', () => {
  assert.equal(pickBestTmdbLogo([]), null);

  const logo = pickBestTmdbLogo([
    { file_path: '/en.png', iso_639_1: 'en', vote_average: 5.5, width: 500 },
    { file_path: '/pt.png', iso_639_1: 'pt', vote_average: 4.0, width: 400 },
    { file_path: '/pt_vec.svg', iso_639_1: 'pt', vote_average: 9.0, width: 800 },
  ]);
  assert.equal(logo, 'https://image.tmdb.org/t/p/w500/pt.png');

  const fallbackEn = pickBestTmdbLogo([
    { file_path: '/ja.png', iso_639_1: 'ja', vote_average: 8.0 },
    { file_path: '/en_best.png', iso_639_1: 'en', vote_average: 6.0 },
  ]);
  assert.equal(fallbackEn, 'https://image.tmdb.org/t/p/w500/en_best.png');

  const preferEn = pickBestTmdbLogo(
    [
      { file_path: '/en.png', iso_639_1: 'en', vote_average: 5.0 },
      { file_path: '/pt.png', iso_639_1: 'pt', vote_average: 6.0 },
    ],
    'en'
  );
  assert.equal(preferEn, 'https://image.tmdb.org/t/p/w500/en.png');
});

test('pickBestTmdbTrailer selects official YouTube Trailer in preferred language', () => {
  assert.equal(pickBestTmdbTrailer([]), null);
  assert.equal(
    pickBestTmdbTrailer([
      { key: 'vimeo123', site: 'Vimeo', type: 'Trailer', official: true },
    ]),
    null
  );

  const key = pickBestTmdbTrailer(
    [
      { key: 'clip1', site: 'YouTube', type: 'Clip', official: true, iso_639_1: 'pt' },
      { key: 'teaser_en', site: 'YouTube', type: 'Teaser', official: true, iso_639_1: 'en' },
      { key: 'trailer_en', site: 'YouTube', type: 'Trailer', official: true, iso_639_1: 'en' },
      { key: 'trailer_pt', site: 'YouTube', type: 'Trailer', official: true, iso_639_1: 'pt' },
    ],
    'pt'
  );
  assert.equal(key, 'trailer_pt');

  const embedUrl = buildYouTubeTrailerEmbedUrl('trailer_pt');
  assert.ok(embedUrl.includes('/embed/trailer_pt?'));
  assert.ok(embedUrl.includes('autoplay=1'));
  assert.ok(embedUrl.includes('mute=1'));
  assert.ok(embedUrl.includes('enablejsapi=1'));
});
