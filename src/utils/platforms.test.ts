import test from 'node:test';
import assert from 'node:assert/strict';
import { STREAMING_PLATFORMS } from '../data/streamingPlatforms';
import {
  buildCollageTiles,
  computeEdgeFadeMetrics,
  getPlatformBySlug,
  isValidPlatformSlug,
  splitSeedIntoPlatformSections,
} from './platforms';

test('getPlatformBySlug resolves all 6 streaming platforms cleanly with distinct full-page themes', () => {
  assert.equal(STREAMING_PLATFORMS.length, 6);
  const bgColors = new Set<string>();
  for (const p of STREAMING_PLATFORMS) {
    assert.equal(isValidPlatformSlug(p.slug), true);
    const resolved = getPlatformBySlug(p.slug.toUpperCase());
    assert.equal(resolved?.slug, p.slug);
    assert.ok(resolved?.bannerUrl.startsWith('/assets/aistudio/'));
    assert.ok(resolved?.officialLogoUrl.startsWith('/assets/platforms/'));
    assert.match(resolved?.pageBgColor ?? '', /^#[0-9a-f]{6}$/i);
    assert.match(resolved?.emblemBgColor ?? '', /^#[0-9a-f]{6}$/i);
    bgColors.add(p.pageBgColor);
  }
  assert.equal(getPlatformBySlug('netflix')?.pageBgColor, '#000000');
  assert.equal(bgColors.size, 6);
  assert.equal(isValidPlatformSlug('unknown'), false);
  assert.equal(getPlatformBySlug(null), null);
});

test('computeEdgeFadeMetrics detects scroll edges and swipe progress accurately', () => {
  const noOverflow = computeEdgeFadeMetrics(0, 800, 800);
  assert.deepEqual(noOverflow, {
    showLeftFade: false,
    showRightFade: false,
    progress: 0,
  });

  const atStart = computeEdgeFadeMetrics(0, 1600, 800);
  assert.equal(atStart.showLeftFade, false);
  assert.equal(atStart.showRightFade, true);
  assert.equal(atStart.progress, 0);

  const inMiddle = computeEdgeFadeMetrics(400, 1600, 800);
  assert.equal(inMiddle.showLeftFade, true);
  assert.equal(inMiddle.showRightFade, true);
  assert.equal(inMiddle.progress, 0.5);

  const atEnd = computeEdgeFadeMetrics(800, 1600, 800);
  assert.equal(atEnd.showLeftFade, true);
  assert.equal(atEnd.showRightFade, false);
  assert.equal(atEnd.progress, 1);
});

test('splitSeedIntoPlatformSections and buildCollageTiles return rich expanded media per platform', () => {
  for (const p of STREAMING_PLATFORMS) {
    const sections = splitSeedIntoPlatformSections(p.slug);
    assert.ok(sections.originals.length >= 6);
    assert.ok(sections.highlights.length >= 3);
    assert.ok(sections.explore.length >= 16);
    const collage = buildCollageTiles(sections.explore, 15);
    assert.equal(collage.length, 15);
  }
});

