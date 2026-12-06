import assert from 'node:assert/strict';
import test from 'node:test';
import { buildContinueCardCutoutPath } from './continueCutout';

test('buildContinueCardCutoutPath adapts cutout width proportionally to label size', () => {
  const shortLabel = buildContinueCardCutoutPath(320, 180, 48, 22);
  const longLabel = buildContinueCardCutoutPath(320, 180, 96, 22);

  assert.equal(shortLabel.safeTabW, 48);
  assert.equal(longLabel.safeTabW, 96);
  assert.equal(shortLabel.safeTabH, 22);
  assert.ok(longLabel.snowLeftPx > shortLabel.snowLeftPx);
  assert.ok(shortLabel.clipPathD.startsWith('M '));
  assert.ok(longLabel.clipPathD.endsWith('Z'));
});

test('buildContinueCardCutoutPath clamps extreme values cleanly within compact card bounds', () => {
  const extreme = buildContinueCardCutoutPath(252, 142, 999, 999);
  assert.ok(extreme.safeTabW <= Math.round(252 * 0.5));
  assert.ok(extreme.safeTabH <= Math.round(142 * 0.24));
  assert.ok(extreme.outlinePathD.includes('Q '));
});
