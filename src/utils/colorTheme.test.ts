import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDeterministicPalette,
  extractThemePaletteFromRgba,
  hexToRgba,
} from './colorTheme';

test('extractThemePaletteFromRgba extracts warm amber/brown palette for warm artwork', () => {
  const pixels: number[] = [];
  for (let i = 0; i < 64; i += 1) {
    pixels.push(168, 92, 34, 255);
  }
  for (let i = 0; i < 32; i += 1) {
    pixels.push(96, 52, 22, 255);
  }

  const palette = extractThemePaletteFromRgba(pixels, 'narcos');
  assert.match(palette.from, /^#[0-9a-f]{6}$/);
  assert.match(palette.to, /^#[0-9a-f]{6}$/);
  assert.match(palette.accent, /^#[0-9a-f]{6}$/);
  // Dominant red channel exceeds blue channel cleanly for warm artwork
  const fromR = Number.parseInt(palette.from.slice(1, 3), 16);
  const fromB = Number.parseInt(palette.from.slice(5, 7), 16);
  assert.ok(fromR > fromB, `expected red (${fromR}) > blue (${fromB})`);
});

test('extractThemePaletteFromRgba ignores pure black and falls back gracefully', () => {
  const allBlack = new Array(120).fill(0).map((_, idx) => (idx % 4 === 3 ? 255 : 2));
  const palette = extractThemePaletteFromRgba(allBlack, 157336);
  const expectedFallback = buildDeterministicPalette(157336);
  assert.deepEqual(palette, expectedFallback);
});

test('hexToRgba converts hex colors and clamps alpha safely', () => {
  assert.equal(hexToRgba('#4a2a16', 0.4), 'rgba(74, 42, 22, 0.4)');
  assert.equal(hexToRgba('invalid', 1.5), 'rgba(28, 30, 38, 1)');
});
