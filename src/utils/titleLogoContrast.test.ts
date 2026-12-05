import assert from 'node:assert/strict';
import test from 'node:test';
import {
  adaptDarkLogoPixelsForDarkSurface,
  analyzeTitleLogoContrast,
} from './titleLogoContrast';

test('detects monochrome dark logos without changing bright logos', () => {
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
  assert.equal(analyzeTitleLogoContrast(whiteAndRed).isPredominantlyDark, false);
});

test('does not classify colorful official artwork with dark outlines as monochrome', () => {
  const colorfulLogo = new Uint8ClampedArray([
    220, 25, 35, 255,   // red lettering
    12, 25, 90, 255,    // dark blue shadow
    18, 18, 20, 255,    // dark outline
    245, 240, 230, 255, // white lettering
    220, 25, 35, 255,
    12, 25, 90, 255,
  ]);
  const stats = analyzeTitleLogoContrast(colorfulLogo);
  assert.ok(stats.chromaticRatio > 0.08);
  assert.equal(stats.isPredominantlyDark, false);
});

test('lifts monochrome dark pixels while preserving colored accents and transparency', () => {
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
