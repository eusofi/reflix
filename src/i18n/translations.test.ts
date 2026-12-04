import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SUPPORTED_LANGUAGES,
  getTranslations,
  normalizeLanguageCode,
} from './translations';

test('normalizeLanguageCode resolves exact codes, prefixes, and falls back to pt-BR', () => {
  assert.equal(normalizeLanguageCode('en-US'), 'en-US');
  assert.equal(normalizeLanguageCode('en'), 'en-US');
  assert.equal(normalizeLanguageCode('ja_JP'), 'ja-JP');
  assert.equal(normalizeLanguageCode('xx-XX'), 'pt-BR');
  assert.equal(normalizeLanguageCode(undefined), 'pt-BR');
});

test('all 10 supported country languages expose complete translations and romance genre labels', () => {
  assert.equal(SUPPORTED_LANGUAGES.length, 10);
  for (const entry of SUPPORTED_LANGUAGES) {
    const t = getTranslations(entry.code);
    assert.ok(t.suggestionsPrimaryTitle.length > 0);
    assert.ok(t.categories['romance'].length > 0);
    assert.ok(t.genres[10749].length > 0);
    assert.ok(t.screenModeContain.length > 0);
    assert.ok(t.screenModeCover.length > 0);
    assert.ok(t.screenModeFill.length > 0);
    assert.ok(t.screenModeZoom.length > 0);
  }
});
