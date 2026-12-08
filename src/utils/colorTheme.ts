export interface MediaThemePalette {
  from: string;
  to: string;
  accent: string;
}

const DEFAULT_FALLBACK_PALETTES: readonly MediaThemePalette[] = [
  { from: '#2d1c10', to: '#5a3519', accent: '#f59e0b' },
  { from: '#162134', to: '#28456b', accent: '#60a5fa' },
  { from: '#2b1218', to: '#61212b', accent: '#fb7185' },
  { from: '#14261f', to: '#244a3a', accent: '#34d399' },
  { from: '#231730', to: '#4b2b68', accent: '#c084fc' },
  { from: '#1b242a', to: '#334855', accent: '#38bdf8' },
];

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function rgbToHex(r: number, g: number, b: number): string {
  return `#${[clampByte(r), clampByte(g), clampByte(b)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: Number.parseInt(clean.slice(0, 2), 16),
    g: Number.parseInt(clean.slice(2, 4), 16),
    b: Number.parseInt(clean.slice(4, 6), 16),
  };
}

export function hexToRgba(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex);
  const clampedAlpha = Math.max(0, Math.min(1, alpha));
  if (!rgb) return `rgba(28, 30, 38, ${clampedAlpha})`;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${clampedAlpha})`;
}

function rgbToHsl(
  r: number,
  g: number,
  b: number
): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l };
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  switch (max) {
    case rn:
      h = (gn - bn) / d + (gn < bn ? 6 : 0);
      break;
    case gn:
      h = (bn - rn) / d + 2;
      break;
    default:
      h = (rn - gn) / d + 4;
      break;
  }
  return { h: h / 6, s, l };
}

function hslToRgb(
  h: number,
  s: number,
  l: number
): { r: number; g: number; b: number } {
  const hue2rgb = (p: number, q: number, tInput: number) => {
    let t = tInput;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };

  if (s === 0) {
    const val = clampByte(l * 255);
    return { r: val, g: val, b: val };
  }

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: clampByte(hue2rgb(p, q, h + 1 / 3) * 255),
    g: clampByte(hue2rgb(p, q, h) * 255),
    b: clampByte(hue2rgb(p, q, h - 1 / 3) * 255),
  };
}

function shapeRichDarkColor(
  r: number,
  g: number,
  b: number,
  targetLightness: number,
  minSaturation = 0.22,
  maxSaturation = 0.62
): string {
  const hsl = rgbToHsl(r, g, b);
  // Nudge desaturated olive-yellow tones toward warm bronze so dark backdrops never turn murky green
  const hue =
    hsl.h >= 0.11 && hsl.h <= 0.22 && hsl.s < 0.48
      ? Math.max(0.06, hsl.h * 0.65)
      : hsl.h;
  const sat =
    hsl.s < 0.06
      ? Math.min(0.14, hsl.s + 0.05)
      : Math.max(minSaturation, Math.min(maxSaturation, hsl.s * 0.92));
  const shaped = hslToRgb(hue, sat, targetLightness);
  return rgbToHex(shaped.r, shaped.g, shaped.b);
}

/**
 * Extracts a rich, dark-adapted atmospheric palette (`from`, `to`, `accent`)
 * from an image RGBA pixel buffer (e.g., from an offscreen canvas).
 */
export function extractThemePaletteFromRgba(
  pixels: Uint8ClampedArray | number[],
  fallbackSeed: string | number = 1
): MediaThemePalette {
  const len = pixels.length;
  if (len < 16) return buildDeterministicPalette(fallbackSeed);

  interface Bucket {
    weightSum: number;
    rSum: number;
    gSum: number;
    bSum: number;
    maxScore: number;
  }

  const buckets = new Map<string, Bucket>();
  const step = Math.max(4, Math.floor(len / 4 / 1200) * 4);

  for (let i = 0; i + 3 < len; i += step) {
    const a = pixels[i + 3];
    if (a < 180) continue;

    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];

    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (luma < 14 || luma > 242) continue;

    const { s, l } = rgbToHsl(r, g, b);
    // Favor saturated mid-tones so vivid theatrical hues win over washed gray shadows
    const midtoneWeight = 1 - Math.abs(l - 0.45) * 1.1;
    const weight = Math.max(0.15, (0.35 + s * 2.4) * Math.max(0.2, midtoneWeight));

    const key = `${r >> 5}-${g >> 5}-${b >> 5}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.weightSum += weight;
      existing.rSum += r * weight;
      existing.gSum += g * weight;
      existing.bSum += b * weight;
      if (weight > existing.maxScore) existing.maxScore = weight;
    } else {
      buckets.set(key, {
        weightSum: weight,
        rSum: r * weight,
        gSum: g * weight,
        bSum: b * weight,
        maxScore: weight,
      });
    }
  }

  if (buckets.size === 0) {
    return buildDeterministicPalette(fallbackSeed);
  }

  const ranked = Array.from(buckets.values())
    .map((bucket) => ({
      r: bucket.rSum / bucket.weightSum,
      g: bucket.gSum / bucket.weightSum,
      b: bucket.bSum / bucket.weightSum,
      score: bucket.weightSum,
    }))
    .sort((a, b) => b.score - a.score);

  const primary = ranked[0];
  const secondary =
    ranked.find((cand) => {
      const dist =
        Math.abs(cand.r - primary.r) +
        Math.abs(cand.g - primary.g) +
        Math.abs(cand.b - primary.b);
      return dist >= 75;
    }) ?? ranked[Math.min(1, ranked.length - 1)];

  const from = shapeRichDarkColor(primary.r, primary.g, primary.b, 0.16, 0.28, 0.62);
  const to = shapeRichDarkColor(secondary.r, secondary.g, secondary.b, 0.26, 0.24, 0.58);

  const primaryHsl = rgbToHsl(primary.r, primary.g, primary.b);
  const accentRgb = hslToRgb(
    primaryHsl.h,
    Math.max(0.45, Math.min(0.88, primaryHsl.s + 0.18)),
    0.66
  );

  return {
    from,
    to,
    accent: rgbToHex(accentRgb.r, accentRgb.g, accentRgb.b),
  };
}

export function buildDeterministicPalette(
  seed: string | number
): MediaThemePalette {
  const str = String(seed);
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return DEFAULT_FALLBACK_PALETTES[hash % DEFAULT_FALLBACK_PALETTES.length];
}
