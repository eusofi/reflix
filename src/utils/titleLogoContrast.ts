export interface TitleLogoContrastStats {
  visiblePixels: number;
  avgLuminance: number;
  brightRatio: number;
  colorfulRatio: number;
  isPredominantlyDark: boolean;
}

/**
 * Computes perceived luminance and chromatic statistics over visible pixels
 * (alpha >= 48) of a same-origin title logo bitmap so genuinely monochrome
 * dark/black-ink PNG logos can adapt cleanly on dark surfaces without altering
 * bright or colorful official title typography.
 */
export function analyzeTitleLogoContrast(
  rgba: Uint8ClampedArray | ArrayLike<number>
): TitleLogoContrastStats {
  let visiblePixels = 0;
  let lumSum = 0;
  let brightPixels = 0;
  let colorfulPixels = 0;

  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const a = rgba[i + 3];
    if (a < 48) continue;
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const maxCh = Math.max(r, g, b);
    const minCh = Math.min(r, g, b);
    const chroma = maxCh - minCh;
    visiblePixels += 1;
    lumSum += lum;
    if (lum >= 135) {
      brightPixels += 1;
    }
    if (chroma > 32 && maxCh > 65) {
      colorfulPixels += 1;
    }
  }

  if (visiblePixels === 0) {
    return {
      visiblePixels: 0,
      avgLuminance: 0,
      brightRatio: 0,
      colorfulRatio: 0,
      isPredominantlyDark: false,
    };
  }

  const avgLuminance = lumSum / visiblePixels;
  const brightRatio = brightPixels / visiblePixels;
  const colorfulRatio = colorfulPixels / visiblePixels;

  return {
    visiblePixels,
    avgLuminance,
    brightRatio,
    colorfulRatio,
    isPredominantlyDark:
      colorfulRatio < 0.04 && avgLuminance < 70 && brightRatio < 0.08,
  };
}

/**
 * Lifts dark/black-ink pixels to crisp light ink while keeping any saturated
 * bright accents untouched so dark-only logos stay legible against dark backdrops.
 */
export function adaptDarkLogoPixelsForDarkSurface(
  rgba: Uint8ClampedArray
): Uint8ClampedArray {
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const a = rgba[i + 3];
    if (a === 0) continue;

    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const maxCh = Math.max(r, g, b);
    const minCh = Math.min(r, g, b);
    const chroma = maxCh - minCh;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

    if (chroma > 42 && maxCh > 105) {
      continue;
    }

    if (lum < 140) {
      const lift = (val: number) => Math.min(252, Math.max(205, Math.round(250 - val * 0.65)));
      rgba[i] = lift(r);
      rgba[i + 1] = lift(g);
      rgba[i + 2] = lift(b);
    }
  }
  return rgba;
}
