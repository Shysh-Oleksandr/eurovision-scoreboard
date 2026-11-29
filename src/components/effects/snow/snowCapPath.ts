/**
 * The snow resting on a box's top edge, as SVG paths (docs/winter-effects.md).
 *
 * Drawn for the box's real width, so nothing is stretched: one to three
 * drifts with gaps between them, lumpy tops, rounded ends, a short overhang
 * with a soft sag or two, and the box's rounded corners followed. The same
 * seed always draws the same snow, so a surface looks the same every time it
 * opens while two surfaces never share a drift.
 */

export interface SnowCapOptions {
  /** The box's width in px. */
  width: number;
  /** The box's top corner radius in px. */
  radius: number;
  /** About how high the snow rises above the edge, px. */
  depth: number;
  /** About how far it hangs over the edge, px. */
  lip: number;
  seed: number;
  /** Drifts along the edge; by default 1 to 3, depending on the width. */
  segments?: number;
  /** The share of the edge covered, picked within this range. */
  coverage?: readonly [number, number];
}

export interface SnowCapGeometry {
  /** The whole drift, painted in the shade. */
  shape: string;
  /** Its lit upper part. */
  lit: string;
  /** The soft contact shade under it. */
  contact: string;
  /** The SVG's top in px above the edge (y = 0 is the edge). */
  top: number;
  height: number;
}

/** mulberry32: a small, fast seeded generator. */
const createRandom = (seed: number) => {
  let a = seed >>> 0;

  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);

    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** FNV-1a, for seeding from a surface's name. */
export const hashSeed = (text: string): number => {
  let hash = 2166136261;

  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Smooth 1-D value noise over [0, 1] with `knots` segments. */
const createNoise = (random: () => number, knots: number) => {
  const values = Array.from({ length: knots + 1 }, random);

  return (u: number) => {
    const x = clamp01(u) * knots * 0.99999;
    const i = Math.floor(x);
    const s = (1 - Math.cos((x - i) * Math.PI)) / 2;

    return values[i] * (1 - s) + values[i + 1] * s;
  };
};

type Point = [number, number];

const fmt = (n: number) => (Math.round(n * 100) / 100).toString();

/** Catmull-Rom through the points as cubic Béziers (no leading move). */
const curveThrough = (points: Point[]) => {
  let d = '';

  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;

    d += `C${fmt(p1[0] + (p2[0] - p0[0]) / 6)} ${fmt(
      p1[1] + (p2[1] - p0[1]) / 6,
    )} ${fmt(p2[0] - (p3[0] - p1[0]) / 6)} ${fmt(
      p2[1] - (p3[1] - p1[1]) / 6,
    )} ${fmt(p2[0])} ${fmt(p2[1])}`;
  }

  return d;
};

/** A closed band from `upper` (left to right) back along `lower`. */
const band = (upper: Point[], lower: Point[]) => {
  const back = [...lower].reverse();

  return `M${fmt(upper[0][0])} ${fmt(upper[0][1])}${curveThrough(upper)}L${fmt(
    back[0][0],
  )} ${fmt(back[0][1])}${curveThrough(back)}Z`;
};

/** Splits the edge into drifts with gaps, in px from the left. */
const placeDrifts = (
  width: number,
  random: () => number,
  segments: number | undefined,
  coverage: readonly [number, number] | undefined,
): Array<[number, number]> => {
  const count =
    segments ??
    (width < 420
      ? 1
      : width > 800
      ? 2 + Math.floor(random() * 2)
      : 1 + Math.floor(random() * 2));
  const share = coverage
    ? coverage[0] + random() * (coverage[1] - coverage[0])
    : count === 1
    ? 0.8 + random() * 0.17
    : 0.58 + random() * 0.27;
  const covered = width * share;
  const gaps = width - covered;
  // The end gaps are smaller, so snow usually reaches toward the corners.
  const gapWeights = Array.from({ length: count + 1 }, (_, i) =>
    i === 0 || i === count ? 0.15 + random() * 0.7 : 0.5 + random(),
  );
  const driftWeights = Array.from({ length: count }, () => 0.55 + random());
  const gapSum = gapWeights.reduce((a, b) => a + b, 0);
  const driftSum = driftWeights.reduce((a, b) => a + b, 0);
  const drifts: Array<[number, number]> = [];
  let x = 0;

  for (let i = 0; i < count; i += 1) {
    x += (gaps * gapWeights[i]) / gapSum;
    const length = (covered * driftWeights[i]) / driftSum;

    drifts.push([x, x + length]);
    x += length;
  }

  return drifts;
};

export function buildSnowCap({
  width,
  radius,
  depth,
  lip,
  seed,
  segments,
  coverage,
}: SnowCapOptions): SnowCapGeometry | null {
  if (!(width > 8) || !(depth > 0)) return null;

  const random = createRandom(seed);
  const r = Math.min(Math.max(0, radius), width / 2);
  // The box's top outline: flat, dropping along the rounded corners.
  const edgeY = (x: number) => {
    const dx = x < r ? r - x : x > width - r ? x - (width - r) : 0;

    return dx > 0 ? r - Math.sqrt(Math.max(0, r * r - dx * dx)) : 0;
  };
  // Wind piles more snow toward one side.
  const tilt = (random() - 0.5) * 0.7;
  const shapes: string[] = [];
  const lits: string[] = [];
  const contacts: string[] = [];

  for (const [a, b] of placeDrifts(width, random, segments, coverage)) {
    const length = b - a;

    if (length < 6) continue;

    // Rounded ends: a quarter circle about as wide as the snow is deep.
    const endR = Math.min(length / 2, depth * (1.3 + 0.9 * random()));
    const mound = createNoise(random, Math.max(1, Math.round(length / 115)));
    const sag = createNoise(random, Math.max(3, Math.round(length / 40)));
    const litLine = createNoise(random, Math.max(2, Math.round(length / 60)));
    const lumps = Array.from(
      { length: Math.max(1, Math.round(length / 55 + random() * 2)) },
      () => {
        const h = depth * (0.1 + 0.38 * random());

        return { c: a + random() * length, s: 6 + h * 2.4 + random() * 14, h };
      },
    );
    const dripCount =
      length > 140 ? Math.floor(random() * Math.min(3, length / 200 + 0.8)) : 0;
    const drips = Array.from({ length: dripCount }, () => ({
      c: a + endR + random() * Math.max(0, length - 2 * endR),
      s: 8 + random() * 8,
      l: lip * (0.35 + random() * 0.55),
    }));
    const envelope = (x: number) => {
      const d = Math.min(x - a, b - x);

      if (d >= endR) return 1;
      const k = 1 - Math.max(0, d) / endR;

      return Math.sqrt(Math.max(0, 1 - k * k));
    };

    // Finer steps around the rounded ends.
    const xs: number[] = [];

    for (let x = a; x < a + endR; x += 0.75) xs.push(x);
    for (let x = a + endR; x < b - endR; x += 2) xs.push(x);
    for (let x = Math.max(a + endR, b - endR); x < b; x += 0.75) xs.push(x);
    xs.push(b);

    const top: Point[] = [];
    const bottom: Point[] = [];
    const litBottom: Point[] = [];

    for (const x of xs) {
      const u = (x - a) / length;
      const e = envelope(x);
      const y = edgeY(x);
      let thick =
        depth * (0.32 + 0.68 * mound(u)) * (1 + tilt * (x / width - 0.5));

      for (const lump of lumps) {
        thick += lump.h * Math.exp(-(((x - lump.c) / lump.s) ** 2));
      }
      thick *= e;
      let drape = lip * (0.45 + 0.55 * sag(u)) * e * e;

      for (const drip of drips) {
        drape += drip.l * Math.exp(-(((x - drip.c) / drip.s) ** 2)) * e;
      }

      top.push([x, y - thick]);
      bottom.push([x, y + drape]);
      litBottom.push([
        x,
        y - thick + (thick + drape) * (0.4 + 0.22 * litLine(u)),
      ]);
    }

    shapes.push(band(top, bottom));
    lits.push(band(top, litBottom));
    contacts.push(
      band(
        top.map(([x, y]) => [x, y + 1] as Point),
        bottom.map(([x, y]) => [x, y + 1.4] as Point),
      ),
    );
  }

  if (shapes.length === 0) return null;

  const above = depth * 1.9 + 6;

  return {
    shape: shapes.join(''),
    lit: lits.join(''),
    contact: contacts.join(''),
    top: above,
    height: above + lip * 3 + 10,
  };
}
