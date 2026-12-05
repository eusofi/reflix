export interface TitleLogoContrastStats {
  visiblePixels: number;
  avgLuminance: number;
  brightRatio: number;
  chromaticRatio: number;
  isPredominantlyDark: boolean;
}

/**
 * Detects genuinely monochrome dark logos. Saturated pixels are counted
 * separately so colorful official artwork (including dark outlines/shadows)
 * is never mistaken for a black logo that needs recoloring.
 */
export function analyzeTitleLogoContrast(
  rgba: Uint8ClampedArray | ArrayLike<number>
): TitleLogoContrastStats {
  let visiblePixels = 0;
  let lumSum = 0;
  let brightPixels = 0;
  let chromaticPixels = 0;

  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3] < 48) continue;
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);

    visiblePixels += 1;
    lumSum += lum;
    if (lum >= 135) brightPixels += 1;
    if (chroma > 38 && Math.max(r, g, b) > 65) chromaticPixels += 1;
  }

  if (visiblePixels === 0) {
    return {
      visiblePixels: 0,
      avgLuminance: 0,
      brightRatio: 0,
      chromaticRatio: 0,
      isPredominantlyDark: false,
    };
  }

  const avgLuminance = lumSum / visiblePixels;
  const brightRatio = brightPixels / visiblePixels;
  const chromaticRatio = chromaticPixels / visiblePixels;

  return {
    visiblePixels,
    avgLuminance,
    brightRatio,
    chromaticRatio,
    // Only recolor near-monochrome dark artwork. A colorful logo must retain
    // its original pixels, even when its shadows make its average look dark.
    isPredominantlyDark:
      avgLuminance < 85 && brightRatio < 0.22 && chromaticRatio < 0.08,
  };
}

/**
 * Lifts dark/black-ink pixels to crisp light ink while keeping saturated
 * bright accents untouched. Called only after monochrome detection succeeds.
 */
export function adaptDarkLogoPixelsForDarkSurface(
  rgba: Uint8ClampedArray
): Uint8ClampedArray {
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3] === 0) continue;

    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const maxCh = Math.max(r, g, b);
    const minCh = Math.min(r, g, b);
    const chroma = maxCh - minCh;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

    if (chroma > 42 && maxCh > 105) continue;

    if (lum < 140) {
      const lift = (val: number) =>
        Math.min(252, Math.max(205, Math.round(250 - val * 0.65)));
      rgba[i] = lift(r);
      rgba[i + 1] = lift(g);
      rgba[i + 2] = lift(b);
    }
  }
  return rgba;
}
