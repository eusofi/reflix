export interface FFprobeChapterInput {
  id?: number;
  start?: number;
  time_base?: string;
  start_time?: string | number;
  end_time?: string | number;
  tags?: {
    title?: string;
    [key: string]: string | undefined;
  };
}

export interface CreditsFrameAnalysis {
  isCreditsLike: boolean;
  darkRatio: number;
  midRatio: number;
  brightRatio: number;
  crispCenterGlyphRatio: number;
  textRowCoverage: number;
  upwardScrollScore: number;
  rowActivity: Float32Array;
}

const EXPLICIT_CREDITS_CHAPTER_RE =
  /\b(end\s*credits?|credits?|cr[eé]ditos(\s*finais)?|ending|outro|encerramento|closing(\s*credits)?|epilogue|ed)\b/i;

const OPENING_CHAPTER_RE =
  /\b(intro|opening|op|recap|previously|abertura|pr[eé]via|cold\s*open)\b/i;

function parseChapterStartSeconds(chapter: FFprobeChapterInput): number | null {
  if (chapter.start_time !== undefined && chapter.start_time !== null) {
    const parsed = Number(chapter.start_time);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
  }

  if (
    typeof chapter.start === 'number' &&
    Number.isFinite(chapter.start) &&
    typeof chapter.time_base === 'string'
  ) {
    const parts = chapter.time_base.split('/');
    const num = Number(parts[0]);
    const den = Number(parts[1] || '1');
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0) {
      const sec = (chapter.start * num) / den;
      if (Number.isFinite(sec) && sec >= 0) return sec;
    }
  }

  return null;
}

/**
 * Inspects container chapters from FFprobe to locate where the ending credits
 * start. Strictly ignores opening credits / intros in the first half.
 */
export function findCreditsChapterStartSec(
  chapters: FFprobeChapterInput[],
  durationSec: number
): number | null {
  if (
    !Array.isArray(chapters) ||
    chapters.length === 0 ||
    !Number.isFinite(durationSec) ||
    durationSec <= 0
  ) {
    return null;
  }

  const normalized = chapters
    .map((ch) => ({
      startSec: parseChapterStartSeconds(ch),
      title: String(ch.tags?.title || '').trim(),
    }))
    .filter(
      (entry): entry is { startSec: number; title: string } =>
        entry.startSec !== null &&
        entry.startSec < durationSec &&
        entry.startSec >= 0
    )
    .sort((a, b) => a.startSec - b.startSec);

  if (normalized.length === 0) return null;

  // 1. Named credits/outro/ending chapters located in the latter 45% of the episode
  const minTailStart = durationSec * 0.55;
  const namedMatch = normalized.find(
    (ch) =>
      ch.startSec >= minTailStart &&
      EXPLICIT_CREDITS_CHAPTER_RE.test(ch.title) &&
      !OPENING_CHAPTER_RE.test(ch.title)
  );
  if (namedMatch) {
    return Number(namedMatch.startSec.toFixed(2));
  }

  // 2. Late structural chapter (e.g. final generic "Chapter 08" starting in last 15%, 25s..360s left)
  if (normalized.length >= 4) {
    const lastChapter = normalized[normalized.length - 1];
    const remaining = durationSec - lastChapter.startSec;
    if (
      !OPENING_CHAPTER_RE.test(lastChapter.title) &&
      lastChapter.startSec >= durationSec * 0.85 &&
      remaining >= 25 &&
      remaining <= 360
    ) {
      return Number(lastChapter.startSec.toFixed(2));
    }
  }

  return null;
}

/**
 * Defines the tail candidate window where visual credits scanning is safe
 * (prevents false positives on dark opening title sequences at episode start).
 */
export function isInCreditsDetectionWindow(
  currentTime: number,
  duration: number
): boolean {
  if (
    !Number.isFinite(currentTime) ||
    !Number.isFinite(duration) ||
    duration <= 0 ||
    currentTime <= 0
  ) {
    return false;
  }

  const remaining = duration - currentTime;
  if (remaining <= 0) return true;

  if (duration >= 600) {
    // Long episodes (>=10 min): scan the last 25%, capped at last 6 minutes
    const tailWindow = Math.min(360, duration * 0.25);
    return remaining <= tailWindow;
  }

  if (duration >= 60) {
    // Medium clips (1..10 min): scan the last 30%, clamped 20s..120s
    const tailWindow = Math.min(120, Math.max(20, duration * 0.3));
    return remaining <= tailWindow;
  }

  // Short clips (<1 min): scan once past the opening 45%
  return currentTime >= duration * 0.45;
}

/**
 * Extracts grayscale luminance bytes (0..255) from an RGBA pixel buffer.
 */
export function rgbaToLuma(rgba: Uint8ClampedArray): Uint8Array {
  const pixelCount = Math.floor(rgba.length / 4);
  const luma = new Uint8Array(pixelCount);
  for (let i = 0; i < pixelCount; i++) {
    const base = i * 4;
    // Rec.709 fast integer luminance
    luma[i] = Math.round(
      0.2126 * rgba[base] + 0.7152 * rgba[base + 1] + 0.0722 * rgba[base + 2]
    );
  }
  return luma;
}

/**
 * Correlates per-row text activity profiles between consecutive frames (~1s apart)
 * to measure upward vertical scroll characteristic of rolling end credits.
 */
function computeUpwardScrollScore(
  currentRows: Float32Array,
  prevRows?: Float32Array | null
): number {
  if (!prevRows || prevRows.length !== currentRows.length || currentRows.length < 8) {
    return 0;
  }

  const h = currentRows.length;
  const energy = (rows: Float32Array, from: number, to: number) => {
    let sum = 0;
    for (let y = from; y < to; y++) sum += rows[y] * rows[y];
    return sum;
  };

  // Focus on central 80% rows so letterbox bars don't skew correlation
  const yStart = Math.max(2, Math.floor(h * 0.1));
  const yEnd = Math.min(h - 2, Math.ceil(h * 0.9));
  if (yEnd - yStart < 6) return 0;

  const curNorm = Math.sqrt(energy(currentRows, yStart, yEnd));
  const prevNorm = Math.sqrt(energy(prevRows, yStart, yEnd));
  if (curNorm < 0.05 || prevNorm < 0.05) return 0;

  const corrAtShift = (dy: number) => {
    let dot = 0;
    for (let y = yStart; y < yEnd; y++) {
      const py = y + dy;
      if (py >= 0 && py < h) {
        dot += currentRows[y] * prevRows[py];
      }
    }
    return dot / (curNorm * prevNorm);
  };

  // Rolling credits move content upward: rows at y now came from y + 1 or y + 2 previously
  const up1 = corrAtShift(1);
  const up2 = corrAtShift(2);
  const upBest = Math.max(up1, up2);
  const staticCorr = corrAtShift(0);
  const downCorr = corrAtShift(-1);

  if (upBest >= 0.42 && upBest >= downCorr + 0.05 && upBest >= staticCorr - 0.03) {
    return Number(Math.min(1, upBest).toFixed(3));
  }
  return 0;
}

/**
 * Analyzes a downscaled luma frame (recommended 48x27) to classify whether
 * end-credits text cards or scrolling credits are currently rendered on screen.
 *
 * Key distinction vs regular dark scenes or subtitles:
 * - End credits occupy the center vertical region (10%..82% height), whereas
 *   subtitles sit only in the bottom ~22%.
 * - Dark credits frames combine high deep-dark canvas (>=58%) with sharp high-contrast
 *   glyph transitions (pixel <48 adjacent to pixel >=150) across text rows.
 */
export function analyzeCreditsFrame(
  luma: Uint8Array,
  width: number,
  height: number,
  prevRowActivity?: Float32Array | null
): CreditsFrameAnalysis {
  const rowActivity = new Float32Array(Math.max(1, height));
  const emptyResult: CreditsFrameAnalysis = {
    isCreditsLike: false,
    darkRatio: 0,
    midRatio: 0,
    brightRatio: 0,
    crispCenterGlyphRatio: 0,
    textRowCoverage: 0,
    upwardScrollScore: 0,
    rowActivity,
  };

  if (width < 12 || height < 10 || luma.length < width * height) {
    return emptyResult;
  }

  const total = width * height;
  let darkCount = 0;
  let midCount = 0;
  let brightCount = 0;

  const centerYStart = Math.floor(height * 0.1);
  const centerYEnd = Math.ceil(height * 0.82);
  let centerPairs = 0;
  let crispCenterTransitions = 0;
  let rowsWithText = 0;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    let rowCrispEdges = 0;
    let rowBright = 0;
    const inCenterBand = y >= centerYStart && y < centerYEnd;

    for (let x = 0; x < width; x++) {
      const val = luma[rowOffset + x];
      if (val < 38) darkCount++;
      else if (val <= 155) midCount++;
      else {
        brightCount++;
        rowBright++;
      }

      if (x > 0) {
        const prev = luma[rowOffset + x - 1];
        const diff = Math.abs(val - prev);
        const isHighContrastGlyph =
          diff >= 95 && ((val < 52 && prev >= 145) || (prev < 52 && val >= 145));
        if (isHighContrastGlyph) {
          rowCrispEdges++;
          if (inCenterBand) {
            crispCenterTransitions++;
          }
        }
        if (inCenterBand) {
          centerPairs++;
        }
      }

      if (y > 0) {
        const up = luma[(y - 1) * width + x];
        const diffV = Math.abs(val - up);
        const isVerticalGlyph =
          diffV >= 95 && ((val < 52 && up >= 145) || (up < 52 && val >= 145));
        if (isVerticalGlyph && inCenterBand) {
          crispCenterTransitions++;
        }
        if (inCenterBand) {
          centerPairs++;
        }
      }
    }

    rowActivity[y] = (rowCrispEdges * 2 + rowBright) / width;
    if (inCenterBand && rowCrispEdges >= 2 && rowBright <= width * 0.65) {
      rowsWithText++;
    }
  }

  const darkRatio = darkCount / total;
  const midRatio = midCount / total;
  const brightRatio = brightCount / total;
  const crispCenterGlyphRatio =
    centerPairs > 0 ? crispCenterTransitions / centerPairs : 0;
  const centerHeight = Math.max(1, centerYEnd - centerYStart);
  const textRowCoverage = rowsWithText / centerHeight;
  const upwardScrollScore = computeUpwardScrollScore(rowActivity, prevRowActivity);

  // Classic dark background + white/light credits text cards or scrolling credits
  const isDarkCreditsCard =
    darkRatio >= 0.58 &&
    midRatio <= 0.32 &&
    brightRatio >= 0.008 &&
    brightRatio <= 0.36 &&
    crispCenterGlyphRatio >= 0.015 &&
    textRowCoverage >= 0.1;

  // Scrolling credits even over slightly brighter/tinted studio end slates
  const isScrollingCredits =
    upwardScrollScore >= 0.45 &&
    darkRatio >= 0.4 &&
    crispCenterGlyphRatio >= 0.012 &&
    textRowCoverage >= 0.14;

  return {
    isCreditsLike: isDarkCreditsCard || isScrollingCredits,
    darkRatio: Number(darkRatio.toFixed(3)),
    midRatio: Number(midRatio.toFixed(3)),
    brightRatio: Number(brightRatio.toFixed(3)),
    crispCenterGlyphRatio: Number(crispCenterGlyphRatio.toFixed(4)),
    textRowCoverage: Number(textRowCoverage.toFixed(3)),
    upwardScrollScore,
    rowActivity,
  };
}
