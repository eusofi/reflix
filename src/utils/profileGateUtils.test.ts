import assert from 'node:assert/strict';
import test from 'node:test';
import {
  collectUniqueGateBackdrops,
  getPinCellStates,
  nextCarouselIndex,
  sanitizePinDigits,
  shouldShowProfileLockBadge,
  shouldTriggerPinCompletionAnimation,
} from './profileGateUtils';

test('sanitizePinDigits strips non-numeric characters and caps at 4 digits', () => {
  assert.equal(sanitizePinDigits('1a2b3c4d5e'), '1234');
  assert.equal(sanitizePinDigits('abc'), '');
  assert.equal(sanitizePinDigits('098'), '098');
});

test('getPinCellStates reflects filled dots and active box cursor across empty, partial, and complete PIN', () => {
  const empty = getPinCellStates('');
  assert.equal(empty.length, 4);
  assert.deepEqual(empty[0], { index: 0, filled: false, isActive: true, hasError: false });
  assert.deepEqual(empty[1], { index: 1, filled: false, isActive: false, hasError: false });

  const oneDigit = getPinCellStates('7');
  assert.equal(oneDigit[0].filled, true);
  assert.equal(oneDigit[0].isActive, false);
  assert.equal(oneDigit[1].filled, false);
  assert.equal(oneDigit[1].isActive, true);

  const fourDigits = getPinCellStates('1234', { hasError: true });
  assert.equal(fourDigits.every((c) => c.filled && c.hasError), true);
  assert.equal(fourDigits[3].isActive, true);
});

test('shouldTriggerPinCompletionAnimation triggers only on transition to 4 digits', () => {
  assert.equal(shouldTriggerPinCompletionAnimation('123', '1234'), true);
  assert.equal(shouldTriggerPinCompletionAnimation('12', '123'), false);
  assert.equal(shouldTriggerPinCompletionAnimation('1234', '1234'), false);
});

test('collectUniqueGateBackdrops deduplicates and upgrades TMDB backdrops cleanly', () => {
  const urls = collectUniqueGateBackdrops([
    { backdropUrl: 'https://image.tmdb.org/t/p/w780/abc.jpg' },
    { backdropUrl: 'https://image.tmdb.org/t/p/original/abc.jpg' },
    { backdropUrl: null },
    { backdropUrl: 'https://image.tmdb.org/t/p/w1280/def.jpg' },
  ]);

  assert.deepEqual(urls, [
    'https://image.tmdb.org/t/p/original/abc.jpg',
    'https://image.tmdb.org/t/p/original/def.jpg',
  ]);
});

test('nextCarouselIndex cycles cleanly across backdrop counts', () => {
  assert.equal(nextCarouselIndex(0, 0), 0);
  assert.equal(nextCarouselIndex(0, 1), 0);
  assert.equal(nextCarouselIndex(0, 4), 1);
  assert.equal(nextCarouselIndex(3, 4), 0);
});

test('shouldShowProfileLockBadge hides padlock on profile selection grid and shows it only on PIN prompt', () => {
  assert.equal(shouldShowProfileLockBadge('grid', true), false);
  assert.equal(shouldShowProfileLockBadge('grid', false), false);
  assert.equal(shouldShowProfileLockBadge('pin-prompt', true), true);
  assert.equal(shouldShowProfileLockBadge('pin-prompt', false), false);
});

