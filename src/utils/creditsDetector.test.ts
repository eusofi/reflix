import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeCreditsFrame,
  findCreditsChapterStartSec,
  isInCreditsDetectionWindow,
} from './creditsDetector';

function makeCreditsFrame(
  width: number,
  height: number,
  rowOffsets: number[]
): Uint8Array {
  const buf = new Uint8Array(width * height).fill(10); // deep black background
  for (const y of rowOffsets) {
    if (y < 0 || y >= height) continue;
    // Draw crisp dashed white glyph clusters in the center horizontal span
    for (let x = Math.floor(width * 0.25); x < Math.floor(width * 0.75); x++) {
      if (x % 3 !== 0) {
        buf[y * width + x] = 235;
      }
    }
  }
  return buf;
}

test('findCreditsChapterStartSec matches tail end-credits chapters and ignores opening intros', () => {
  const duration = 2700; // 45 min episode
  const chapters = [
    { start_time: '0.000', tags: { title: 'Intro / Opening Credits' } },
    { start_time: '95.000', tags: { title: 'Act 1' } },
    { start_time: '2485.500', tags: { title: 'End Credits' } },
  ];
  assert.equal(findCreditsChapterStartSec(chapters, duration), 2485.5);

  // Portuguese chapter tag
  assert.equal(
    findCreditsChapterStartSec(
      [
        { start_time: '0', tags: { title: 'Abertura' } },
        { start_time: '2520', tags: { title: 'Créditos Finais' } },
      ],
      duration
    ),
    2520
  );

  // Late generic chapter heuristic when >=4 chapters
  assert.equal(
    findCreditsChapterStartSec(
      [
        { start_time: '0', tags: { title: 'Chapter 1' } },
        { start_time: '700', tags: { title: 'Chapter 2' } },
        { start_time: '1500', tags: { title: 'Chapter 3' } },
        { start_time: '2490', tags: { title: 'Chapter 4' } },
      ],
      duration
    ),
    2490
  );

  // Ignores intro-only chapter list
  assert.equal(
    findCreditsChapterStartSec(
      [{ start_time: '15', tags: { title: 'Opening Credits' } }],
      duration
    ),
    null
  );
});

test('isInCreditsDetectionWindow restricts visual scan to episode tail', () => {
  // 45 min (2700s): tail window = 360s -> starts at 2340s
  assert.equal(isInCreditsDetectionWindow(300, 2700), false);
  assert.equal(isInCreditsDetectionWindow(2300, 2700), false);
  assert.equal(isInCreditsDetectionWindow(2380, 2700), true);

  // Short 3s preview clip: scans after 45% (1.35s)
  assert.equal(isInCreditsDetectionWindow(0.4, 3), false);
  assert.equal(isInCreditsDetectionWindow(1.6, 3), true);
});

test('analyzeCreditsFrame identifies dark text cards & upward scrolling credits while rejecting solid black fades and bottom-only subtitles', () => {
  const w = 48;
  const h = 27;

  // 1. Solid black fade-out frame -> must NOT trigger
  const blackFrame = new Uint8Array(w * h).fill(6);
  assert.equal(analyzeCreditsFrame(blackFrame, w, h).isCreditsLike, false);

  // 2. Normal mid-tone daylight scene -> must NOT trigger
  const brightScene = new Uint8Array(w * h).fill(115);
  assert.equal(analyzeCreditsFrame(brightScene, w, h).isCreditsLike, false);

  // 3. Dark night scene with bottom-only subtitle lines (rows 23-24 out of 27) -> must NOT trigger
  const subtitleFrame = makeCreditsFrame(w, h, [23, 24]);
  assert.equal(analyzeCreditsFrame(subtitleFrame, w, h).isCreditsLike, false);

  // 4. Real end credits frame (text rows spread through center band) -> MUST trigger
  const creditsFrame1 = makeCreditsFrame(w, h, [5, 9, 13, 17, 20]);
  const res1 = analyzeCreditsFrame(creditsFrame1, w, h);
  assert.equal(res1.isCreditsLike, true);

  // 5. Upward scrolled frame (rows shifted up by 1 row) -> higher upwardScrollScore & triggers
  const creditsFrame2 = makeCreditsFrame(w, h, [4, 8, 12, 16, 19]);
  const res2 = analyzeCreditsFrame(creditsFrame2, w, h, res1.rowActivity);
  assert.equal(res2.isCreditsLike, true);
  assert.ok(res2.upwardScrollScore >= 0.45);
});
