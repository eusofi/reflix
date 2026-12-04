import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeAcObfuscatedUrl,
  extractAcstaMp4Urls,
  pickHighestQualityMp4Url,
  rankAcstaVideoCandidates,
  scoreAutocompleteMatch,
  upgradeTmdbBackdropToOriginal,
} from './trailerStream';

test('decodeAcObfuscatedUrl decodes Webedia AC base64 URLs safely', () => {
  const encoded =
    'ACraHRACr0cHM6Ly93d3cuYWRvcm9jaW5lbWEuY29tL2ZpbG1lcy9maWxtZS0yNzg3NDIvdHJhaWxlci0xOTU2ODE3NC8=';
  assert.equal(
    decodeAcObfuscatedUrl(encoded),
    'https://www.adorocinema.com/filmes/filme-278742/trailer-19568174/'
  );
  assert.equal(decodeAcObfuscatedUrl('not-encoded'), null);
  assert.equal(decodeAcObfuscatedUrl(null), null);
});

test('scoreAutocompleteMatch distinguishes movie vs tv and ranks exact titles highest', () => {
  const scoreMovie = scoreAutocompleteMatch(
    {
      entity_type: 'movie',
      entity_id: '278742',
      label: 'Duna: Parte 2',
      original_label: 'Dune: Part Two',
    },
    { title: 'Duna: Parte Dois', originalTitle: 'Dune: Part Two', mediaType: 'movie' }
  );
  const scoreWrongType = scoreAutocompleteMatch(
    {
      entity_type: 'series',
      entity_id: '999',
      label: 'Dune: Part Two',
      original_label: 'Dune: Part Two',
    },
    { title: 'Duna: Parte Dois', originalTitle: 'Dune: Part Two', mediaType: 'movie' }
  );
  assert.equal(scoreMovie, 100);
  assert.equal(scoreWrongType, -1);
});

test('rankAcstaVideoCandidates prioritizes official trailers over clips and interviews', () => {
  const ranked = rankAcstaVideoCandidates([
    { id: 1, file_type: 'CLIP', title: 'Entrevista exclusiva' },
    { id: 2, file_type: 'TEASER', title: 'Teaser Oficial' },
    { id: 3, file_type: 'TRAILER', title: 'Trailer Oficial' },
  ]);
  assert.deepEqual(
    ranked.map((v) => v.id),
    [3, 2, 1]
  );
});

test('extractAcstaMp4Urls and pickHighestQualityMp4Url prefer FHD/HD over SD streams', () => {
  const html = `
    <script type="application/ld+json">
      {"contentUrl":"https:\\/\\/br.vid.web.acsta.net\\/uk\\/medias\\/19568174_m_013.mp4?source=www&amp;platform=graphql"}
    </script>
    <meta property="og:video" content="https://br.vid.web.acsta.net/uk/medias/19568174_hd_013.mp4?source=www&platform=graphql" />
  `;
  const urls = extractAcstaMp4Urls(html);
  assert.equal(urls.length, 2);
  const picked = pickHighestQualityMp4Url(urls);
  assert.ok(picked);
  assert.equal(picked.qualityLabel, '720p HD');
  assert.ok(picked.url.includes('_hd_013.mp4'));
});

test('upgradeTmdbBackdropToOriginal upgrades w1280 TMDB backdrops to original', () => {
  assert.equal(
    upgradeTmdbBackdropToOriginal('https://image.tmdb.org/t/p/w1280/abc123.jpg'),
    'https://image.tmdb.org/t/p/original/abc123.jpg'
  );
  assert.equal(upgradeTmdbBackdropToOriginal(null), null);
});
