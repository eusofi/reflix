import assert from 'node:assert/strict';
import test from 'node:test';
import { buildContinueCardCutoutPath } from './continueCutout';

test('buildContinueCardCutoutPath adapts cutout width proportionally to label size', () => {
  const shortLabel = buildContinueCardCutoutPath(412, 283, 76, 28);
  const longLabel = buildContinueCardCutoutPath(412, 283, 128, 28);

  assert.equal(shortLabel.safeTabW, 76);
  assert.equal(longLabel.safeTabW, 128);
  assert.ok(longLabel.snowLeftPx > shortLabel.snowLeftPx);
  assert.ok(shortLabel.clipPathD.startsWith('M '));
  assert.ok(longLabel.clipPathD.endsWith('Z'));
});

test('buildContinueCardCutoutPath clamps extreme values cleanly within card bounds', () => {
  const extreme = buildContinueCardCutoutPath(300, 200, 999, 999);
  assert.ok(extreme.safeTabW <= 300 * 0.56);
  assert.ok(extreme.safeTabH <= 200 * 0.34);
  assert.ok(extreme.outlinePathD.includes('Q '));
});
