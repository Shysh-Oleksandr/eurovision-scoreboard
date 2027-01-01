/*
 * Reading an image's main colours from its pixels, and putting a flag's in
 * order. Pure and without imports: `yarn gen:flag-colors` uses it too.
 */

interface DominantColorOptions {
  /** At most this many colours. */
  max?: number;
  /** Ignore colours covering less than this share of the flag (edges, small emblem details). */
  minShare?: number;
  /** Colours closer than this (RGB distance) count as one. */
  minDistance?: number;
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

const distance = (a: Rgb, b: Rgb) =>
  Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);

/** RGB distance from `p` to the closest mix of `a` and `b`. */
const distanceToSegment = (p: Rgb, a: Rgb, b: Rgb) => {
  const ab = { r: b.r - a.r, g: b.g - a.g, b: b.b - a.b };
  const lengthSq = ab.r ** 2 + ab.g ** 2 + ab.b ** 2;
  const t =
    lengthSq === 0
      ? 0
      : Math.min(
          1,
          Math.max(
            0,
            ((p.r - a.r) * ab.r + (p.g - a.g) * ab.g + (p.b - a.b) * ab.b) /
              lengthSq,
          ),
        );

  return distance(p, {
    r: a.r + ab.r * t,
    g: a.g + ab.g * t,
    b: a.b + ab.b * t,
  });
};

const toHex = (r: number, g: number, b: number) =>
  `#${[r, g, b]
    .map((v) => Math.round(v).toString(16).padStart(2, '0'))
    .join('')}`;

/**
 * The main colours of an image, largest area first, from its RGBA pixels.
 * Colours are bucketed at 4 bits per channel, and each bucket reports the
 * average of its pixels, so a flag's flat fields come back exact.
 */
export function pickDominantColors(
  pixels: ArrayLike<number>,
  { max = 5, minShare = 0.03, minDistance = 40 }: DominantColorOptions = {},
): string[] {
  const buckets = new Map<
    number,
    { count: number; r: number; g: number; b: number }
  >();
  let opaque = 0;

  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3] < 200) continue;

    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bucket = buckets.get(key);

    opaque += 1;
    if (bucket) {
      bucket.count += 1;
      bucket.r += r;
      bucket.g += g;
      bucket.b += b;
    } else {
      buckets.set(key, { count: 1, r, g, b });
    }
  }

  if (opaque === 0) return [];

  const picked: Rgb[] = [];
  const sorted = [...buckets.values()].sort((a, b) => b.count - a.count);

  for (const bucket of sorted) {
    if (picked.length >= max || bucket.count / opaque < minShare) break;

    const color = {
      r: bucket.r / bucket.count,
      g: bucket.g / bucket.count,
      b: bucket.b / bucket.count,
    };
    const isNew = picked.every(
      (other) => distance(color, other) >= minDistance,
    );
    // Thin stripes (Greece, the US) leave whole rows of edge pixels, each a
    // mix of the two fields around it.
    const isBlend = picked.some((a, i) =>
      picked
        .slice(i + 1)
        .some((b) => distanceToSegment(color, a, b) < minDistance),
    );

    if (isNew && !isBlend) picked.push(color);
  }

  return picked.map(({ r, g, b }) => toHex(r, g, b));
}

export const FLAG_COLORS_MAX = 3;
/** HSV saturation above which a colour is a colour, not white, black or grey. */
const SATURATED = 0.35;

const channels = (hex: string) =>
  [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

const isSaturated = (hex: string) => {
  const [r, g, b] = channels(hex);
  const max = Math.max(r, g, b);

  return max > 0 && (max - Math.min(r, g, b)) / max >= SATURATED;
};

const sum = (hex: string) => channels(hex).reduce((all, c) => all + c, 0);

/**
 * From a flag's colours, largest area first: the three largest, its real
 * colours before white, and white before black. Black stays black. A flag of
 * one colour gets white beside it.
 */
export const orderFlagColors = (byArea: readonly string[]): string[] => {
  const largest = byArea.slice(0, FLAG_COLORS_MAX);
  const ordered = [
    ...largest.filter(isSaturated),
    ...largest
      .filter((color) => !isSaturated(color))
      .sort((a, b) => sum(b) - sum(a)),
  ];

  return ordered.length === 1 ? [ordered[0], '#ffffff'] : ordered;
};
