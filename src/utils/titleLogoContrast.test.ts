import assert from 'node:assert/strict';
import test from 'node:test';
import {
  adaptDarkLogoPixelsForDarkSurface,
  analyzeTitleLogoContrast,
} from './titleLogoContrast';

test('analyzeTitleLogoContrast identifies pure black PNG logos and preserves bright logos', () => {
  const blackInk = new Uint8ClampedArray([
    0, 0, 0, 255,
    12, 12, 14, 255,
    0, 0, 0, 0,
  ]);
  const blackStats = analyzeTitleLogoContrast(blackInk);
  assert.equal(blackStats.visiblePixels, 2);
  assert.equal(blackStats.isPredominantlyDark, true);

  const whiteAndRed = new Uint8ClampedArray([
    255, 255, 255, 255,
    250, 250, 250, 255,
    220, 30, 30, 255,
  ]);
  const lightStats = analyzeTitleLogoContrast(whiteAndRed);
  assert.equal(lightStats.visiblePixels, 3);
  assert.equal(lightStats.isPredominantlyDark, false);
});

test('adaptDarkLogoPixelsForDarkSurface lifts dark pixels to light ink while keeping colored accents', () => {
  const mixed = new Uint8ClampedArray([
    0, 0, 0, 255,
    210, 30, 35, 255,
    0, 0, 0, 0,
  ]);
  adaptDarkLogoPixelsForDarkSurface(mixed);
  assert.ok(mixed[0] >= 240 && mixed[1] >= 240 && mixed[2] >= 240);
  assert.equal(mixed[4], 210);
  assert.equal(mixed[5], 30);
  assert.equal(mixed[6], 35);
  assert.equal(mixed[11], 0);
});
