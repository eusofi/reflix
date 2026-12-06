export interface ContinueCutoutGeometry {
  clipPathD: string;
  outlinePathD: string;
  safeTabW: number;
  safeTabH: number;
  snowLeftPx: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Computes an SVG path for a card with a stepped inverted top-left cutout notch
 * sized to hold the remaining-time label transparently over the page background,
 * plus the horizontal offset where the top-edge snow cap begins.
 */
export function buildContinueCardCutoutPath(
  width: number,
  height: number,
  tabWidth: number,
  tabHeight: number,
  cardRadius = 8,
  notchRadius = 10
): ContinueCutoutGeometry {
  const safeW = Math.max(120, Math.round(width));
  const safeH = Math.max(80, Math.round(height));
  const safeTabW = clamp(Math.round(tabWidth), 48, Math.round(safeW * 0.56));
  const safeTabH = clamp(Math.round(tabHeight), 24, Math.round(safeH * 0.34));
  const outerR = clamp(cardRadius, 2, 16);
  const r = clamp(
    notchRadius,
    4,
    Math.min(Math.floor(safeTabH / 2) - 1, Math.floor(safeTabW / 4))
  );

  // Convex fillet on top edge begins at `safeTabW + r`
  const topEdgeStart = safeTabW + r;

  const clipPathD = [
    `M ${topEdgeStart} 0`,
    `H ${safeW - outerR}`,
    `Q ${safeW} 0 ${safeW} ${outerR}`,
    `V ${safeH - outerR}`,
    `Q ${safeW} ${safeH} ${safeW - outerR} ${safeH}`,
    `H ${outerR}`,
    `Q 0 ${safeH} 0 ${safeH - outerR}`,
    `V ${safeTabH + r}`,
    `Q 0 ${safeTabH} ${r} ${safeTabH}`,
    `H ${safeTabW - r}`,
    `Q ${safeTabW} ${safeTabH} ${safeTabW} ${safeTabH - r}`,
    `V ${r}`,
    `Q ${safeTabW} 0 ${topEdgeStart} 0`,
    'Z',
  ].join(' ');

  // Slight inset (0.5px) stroke outline tracing the cut boundary cleanly
  const i = 0.5;
  const outlinePathD = [
    `M ${topEdgeStart} ${i}`,
    `H ${safeW - outerR}`,
    `Q ${safeW - i} ${i} ${safeW - i} ${outerR}`,
    `V ${safeH - outerR}`,
    `Q ${safeW - i} ${safeH - i} ${safeW - outerR} ${safeH - i}`,
    `H ${outerR}`,
    `Q ${i} ${safeH - i} ${i} ${safeH - outerR}`,
    `V ${safeTabH + r}`,
    `Q ${i} ${safeTabH + i} ${r} ${safeTabH + i}`,
    `H ${safeTabW - r}`,
    `Q ${safeTabW + i} ${safeTabH + i} ${safeTabW + i} ${safeTabH - r}`,
    `V ${r}`,
    `Q ${safeTabW + i} ${i} ${topEdgeStart} ${i}`,
    'Z',
  ].join(' ');

  return {
    clipPathD,
    outlinePathD,
    safeTabW,
    safeTabH,
    snowLeftPx: Math.max(0, safeTabW - 1),
  };
}
