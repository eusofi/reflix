import assert from 'node:assert/strict';
import test from 'node:test';
import {
  adaptDarkLogoPixelsForDarkSurface,
  analyzeTitleLogoContrast,
} from './titleLogoContrast';

test('analyzeTitleLogoContrast identifies pure black PNG logos and preserves bright or colorful logos', () => {
  const blackInk = new Uint8ClampedArray([
    0, 0, 0, 255,
    12, 12, 14, 255,
    0, 0, 0, 0,
  ]);
  const blackStats = analyzeTitleLogoContrast(blackInk);
  assert.equal(blackStats.visiblePixels, 2);
  assert.equal(blackStats.isPredominantlyDark, true);
  assert.equal(blackStats.colorfulRatio, 0);

  const whiteAndRed = new Uint8ClampedArray([
    255, 255, 255, 255,
    250, 250, 250, 255,
    220, 30, 30, 255,
  ]);
  const lightStats = analyzeTitleLogoContrast(whiteAndRed);
  assert.equal(lightStats.visiblePixels, 3);
  assert.equal(lightStats.isPredominantlyDark, false);

  // Simulates Spider-Man-style official logo: red fill, yellow subtitle,
  // dark navy 3D bevels, and dark outline (low overall luminance ~66, brightRatio ~0.10, high color ratio)
  const colorfulWithDarkBevels = new Uint8ClampedArray([
    220, 20, 25, 255,
    220, 20, 25, 255,
    220, 20, 25, 255,
    245, 200, 35, 255,
    18, 28, 82, 255,
    14, 18, 42, 255,
    8, 10, 16, 255,
    250, 245, 232, 255,
  ]);
  const colorfulStats = analyzeTitleLogoContrast(colorfulWithDarkBevels);
  assert.ok(colorfulStats.colorfulRatio > 0.5);
  assert.equal(colorfulStats.isPredominantlyDark, false);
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
