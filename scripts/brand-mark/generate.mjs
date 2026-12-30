/**
 * `yarn gen:brand-mark`: the brand mark's shapes for `src/brandMark/`
 * (docs/brand-mark.md).
 *
 * The ribbons and the mic come from the app icon's SVG, the letters from
 * `letters.json` (`letters.py`). For each ribbon and letter it finds the line
 * a pen would follow along its middle: the animation uncovers the shape with
 * a thick stroke along that line. It fails when a stroke would leave part of
 * its shape uncovered.
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

import { STROKES } from './strokes.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '../..');
const ICON = 'assets/brand/icon-V2-android-foreground-1024-transparent.svg';
const OUT = 'src/brandMark/shapes.generated.ts';

/** The pen is this much wider than the shape at its widest there. */
const PEN_MARGIN = { ribbon: 1.6, letter: 1.35 };
/** At most this share of a shape may stay uncovered. */
const MAX_UNCOVERED = 0.02;

/** An SVG drawing's red channel, `size` px on its longer side. */
const raster = async ([x0, y0, x1, y1], size, body) => {
  const scale = size / Math.max(x1 - x0, y1 - y0);
  // One pixel of nothing around, so every edge is inside the picture.
  const width = Math.ceil((x1 - x0) * scale) + 4;
  const height = Math.ceil((y1 - y0) * scale) + 4;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%"/><g transform="translate(2 2) scale(${scale}) translate(${-x0} ${-y0})">${body}</g></svg>`;
  const { data, info } = await sharp(Buffer.from(svg))
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const red = Uint8Array.from(
    { length: width * height },
    (_, i) => data[i * info.channels],
  );

  return {
    red,
    width,
    height,
    toPixel: (x, y) => [(x - x0) * scale + 2, (y - y0) * scale + 2],
    toUnits: (x, y) => [(x - 2) / scale + x0, (y - 2) / scale + y0],
    scale,
  };
};

const white = (d) => `<path d="${d}" fill="#fff"/>`;

/** How far each pixel inside the shape is from its edge (0 outside). */
const distanceField = ({ red, width, height }) => {
  const d = Float32Array.from(red, (v) => (v > 127 ? 1e6 : 0));
  const pass = (from, to, step) => {
    for (let i = from; i !== to; i += step) {
      const x = i % width;

      if (!d[i] || x === 0 || x === width - 1) continue;
      d[i] = Math.min(
        d[i],
        d[i - step] + 1,
        d[i - step * width] + 1,
        d[i - step * (width + 1)] + Math.SQRT2,
        d[i - step * (width - 1)] + Math.SQRT2,
      );
    }
  };

  pass(width, width * (height - 1), 1);
  pass(width * (height - 1) - 1, width - 1, -1);

  return d;
};

/** Cheapest ways from pixel `start` to every other inside the shape. */
const walk = (d, width, start, cost) => {
  const total = new Float64Array(d.length).fill(Infinity);
  const previous = new Int32Array(d.length).fill(-1);
  const heap = [[0, start]];
  const push = (item) => {
    let i = heap.push(item) - 1;

    while (i > 0) {
      const parent = (i - 1) >> 1;

      if (heap[parent][0] <= item[0]) break;
      heap[i] = heap[parent];
      i = parent;
    }
    heap[i] = item;
  };
  const pop = () => {
    const top = heap[0];
    const item = heap.pop();

    if (heap.length === 0) return top;
    let i = 0;

    for (;;) {
      let child = 2 * i + 1;

      if (child >= heap.length) break;
      if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) {
        child += 1;
      }
      if (heap[child][0] >= item[0]) break;
      heap[i] = heap[child];
      i = child;
    }
    heap[i] = item;

    return top;
  };

  total[start] = 0;
  while (heap.length > 0) {
    const [so_far, i] = pop();

    if (so_far > total[i]) continue;
    for (const dy of [-1, 0, 1]) {
      for (const dx of [-1, 0, 1]) {
        const j = i + dy * width + dx;

        if (j === i || !d[j]) continue;
        const next = so_far + Math.hypot(dx, dy) * cost(d[j]);

        if (next < total[j]) {
          total[j] = next;
          previous[j] = i;
          push([next, j]);
        }
      }
    }
  }

  return {
    total,
    to: (end) => {
      const way = [];

      for (let i = end; i >= 0; i = previous[i]) way.push(i);

      return way.reverse();
    },
  };
};

const nearestInside = (d, width, [x, y]) => {
  let best = -1;
  let least = Infinity;

  d.forEach((v, i) => {
    if (!v) return;
    const away = Math.hypot((i % width) - x, Math.floor(i / width) - y);

    if (away < least) {
      least = away;
      best = i;
    }
  });

  return best;
};

/** The pen's line through these pixels: smoothed, thinned out, measured. */
const toPen = (field, d, pixels, margin) => {
  const { width, toUnits, scale } = field;
  let points = pixels.map((i) => [
    (i % width) + 0.5,
    Math.floor(i / width) + 0.5,
  ]);

  for (let round = 0; round < 6; round += 1) {
    points = points.map((p, i) =>
      i === 0 || i === points.length - 1
        ? p
        : p.map((v, k) => (points[i - 1][k] + v * 2 + points[i + 1][k]) / 4),
    );
  }

  const kept = [points[0]];

  points.slice(1).forEach((p, i, rest) => {
    const last = kept[kept.length - 1];

    if (
      Math.hypot(p[0] - last[0], p[1] - last[1]) > 4 ||
      i === rest.length - 1
    ) {
      kept.push(p);
    }
  });

  const line = kept.map((p) => toUnits(...p).map(Math.round));
  const length = line
    .slice(1)
    .reduce(
      (sum, p, i) => sum + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]),
      0,
    );
  const widest = pixels.map((i) => d[i]).sort((a, b) => a - b);

  return {
    d: `M${line.map((p) => p.join(' ')).join('L')}`,
    length: Math.ceil(length),
    width: Math.round(
      ((2 * widest[Math.floor(widest.length * 0.92)]) / scale) * margin,
    ),
  };
};

/** Fails when the pen's strokes leave more of the shape than they may. */
const checkCovered = async (name, shape, box, pens) => {
  const count = ({ red }) => red.reduce((sum, v) => sum + v, 0);
  const all = count(await raster(box, 160, white(shape)));
  const left = count(
    await raster(
      box,
      160,
      white(shape) +
        pens
          .map(
            (pen) =>
              `<path d="${pen.d}" fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round" stroke-width="${pen.width}"/>`,
          )
          .join(''),
    ),
  );

  if (left / all > MAX_UNCOVERED) {
    throw new Error(
      `${name}: ${((left / all) * 100).toFixed(1)}% stays uncovered`,
    );
  }

  return left / all;
};

const icon = await readFile(path.join(ROOT, ICON), 'utf8');
const letters = JSON.parse(
  await readFile(path.join(HERE, 'letters.json'), 'utf8'),
);
const round = (d) => d.replace(/-?\d+\.\d+/g, (v) => String(Math.round(v)));
const uncovered = [];

/* The ribbons: from tip to tip. The front one is the last in the file. */
const ribbons = [];

for (const [, d, color] of icon.matchAll(
  /<path d="([^"]+)" fill="(#FB0C80|#FDCD3C)">/g,
)) {
  const box = [0, 0, 1024, 1024];
  const field = await raster(box, 320, white(d));
  const distance = distanceField(field);
  const deepest = Math.max(...distance);
  const farthest = (from) => {
    const { total } = walk(distance, field.width, from, () => 1);

    return total.reduce(
      (best, v, i) => (v < Infinity && v > total[best] ? i : best),
      from,
    );
  };
  const tip = farthest(distance.findIndex((v) => v > 0));
  const way = walk(distance, field.width, tip, (v) => (deepest / v) ** 1.2).to(
    farthest(tip),
  );
  // Always from the lower tip, whichever was found first.
  const pen = toPen(
    field,
    distance,
    Math.floor(way[0] / field.width) >
      Math.floor(way[way.length - 1] / field.width)
      ? way
      : way.reverse(),
    PEN_MARGIN.ribbon,
  );

  uncovered.push(await checkCovered(`ribbon ${ribbons.length}`, d, box, [pen]));
  ribbons.push({ d: round(d), color, pen });
}
if (ribbons.length !== 5) throw new Error(`${ribbons.length} ribbons, not 5`);

/* The letters: along the strokes a hand would make. */
const name = [];

for (const { char, d, box } of letters) {
  const field = await raster(box, 120, white(d));
  const distance = distanceField(field);
  const deepest = Math.max(...distance);
  const pens = STROKES[char].map((stroke) => {
    const stops = stroke.map(([x, y]) =>
      nearestInside(
        distance,
        field.width,
        field.toPixel(
          box[0] + ((box[2] - box[0]) * x) / 10,
          box[1] + ((box[3] - box[1]) * y) / 10,
        ),
      ),
    );
    const way = stops.slice(1).flatMap((stop, i) =>
      walk(distance, field.width, stops[i], (v) => (deepest / v) ** 1.3)
        .to(stop)
        .slice(i === 0 ? 0 : 1),
    );

    return toPen(field, distance, way, PEN_MARGIN.letter);
  });

  uncovered.push(await checkCovered(`letter ${char}`, d, box, pens));
  name.push({ char, d, box, pens });
}

/* The mic stands behind the front ribbon and ends at it: everything above the
   ribbon's middle line. */
const mic = icon.match(/<g mask="url\([^)]+\)"[^>]*>([\s\S]*?)<\/g>/)[1];
const front = ribbons[4].pen.d.slice(1).split('L');
const micClip = `M0 0H1024V${front[front.length - 1].split(' ')[1]}L${[...front]
  .reverse()
  .join('L')}H0Z`;

const source = `// Generated by \`yarn gen:brand-mark\` (scripts/brand-mark/). Don't edit.

/** The line a pen follows to uncover a shape. */
export interface Pen {
  d: string;
  length: number;
  width: number;
}

export interface Ribbon {
  d: string;
  color: string;
  pen: Pen;
}

export interface Letter {
  char: string;
  d: string;
  /** Left, top, right, bottom; the baseline is at 0. */
  box: readonly [number, number, number, number];
  pens: readonly Pen[];
}

/**
 * In the icon's 1024 square: right pink, left pink, right gold, left gold and
 * the front one. Their pens start at the lower tip.
 */
export const RIBBONS: readonly Ribbon[] = ${JSON.stringify(ribbons)};

/** The mic's shapes, in the same square. */
export const MIC = ${JSON.stringify(
  mic.replace(/><\/(path|rect|circle)>/g, '/>'),
)};

/** What shows of the mic: it ends at the front ribbon. */
export const MIC_CLIP = ${JSON.stringify(micClip)};

/** "DouzePoints.app", 1000 units to the em. */
export const LETTERS: readonly Letter[] = ${JSON.stringify(name)};
`;

const { default: prettier } = await import('prettier');

await writeFile(
  path.join(ROOT, OUT),
  await prettier.format(source, {
    ...(await prettier.resolveConfig(path.join(ROOT, OUT))),
    parser: 'typescript',
  }),
);
console.log(
  `${OUT}: ${(source.length / 1000).toFixed(1)} kB, at most ${(
    Math.max(...uncovered) * 100
  ).toFixed(1)}% of a shape uncovered`,
);
