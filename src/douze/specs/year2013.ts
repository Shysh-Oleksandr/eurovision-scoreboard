import type {
  DouzeAnimationSpec,
  DouzeKeyframe,
  DouzeLayer,
  DouzeRowMove,
  DouzeX,
} from '../model';

/**
 * The 2013 douze: the row shatters into ice. A white glint crosses the 12
 * box, ice bursts from the row's left end and sweeps to its end, and the
 * row goes with it: the board moves the row while it's gone, and it forms
 * again from ice at its new place, where the glint crosses the box once
 * more. A row that keeps its place (the leader, or one that passes no one)
 * only has the ice pass over it. Read from two broadcast clips (Russia
 * climbing from 13th to 10th, Denmark staying 1st: the same timing in
 * both) and checked side by side in /dev/douze-lab; the breakdown lives
 * in the local issue tracker (.scratch/douze-animations/2013/).
 *
 * The board moves the row mid-animation (`reorder: 'during'`, `moveAtMs`)
 * on flipping and teleporting boards alike, while it's hidden; `when`
 * tells the two cases apart. The ice always starts at the row's left end,
 * where the broadcast's 12 box sits (over the flag); the glints play on
 * the 12 box wherever the theme puts it.
 *
 * Changes from the broadcast:
 * - The broadcast flies the box in from a points bank and holds still for
 *   1.1 s before the glint; here the glint comes 1 s after the 12, once
 *   the app's own box has landed and the total has counted up.
 * - The new place's ice comes 120 ms later than the broadcast's, so a
 *   teleporting board's fade-in (2.46–2.86 s) is mostly over by then.
 *
 * One colour, `c1` (the ice; the theme's douze colour with theme colours),
 * and the keys mixed from it: `sheen` (its light), `shade` (its crevices)
 * and `glow` (the burst and the glints).
 */

/** Keyframe step for the generated tracks. */
const STEP = 20;

/** The first glint: the first pass's clock starts here. */
const PASS1 = 1000;

/**
 * The second pass (the row forming at its new place), 1.6 s after the
 * first (the broadcast's: 1.48 s).
 */
const PASS2 = PASS1 + 1600;

/** The board moves the row once the first pass's ice has gone. */
const MOVE_AT = 1950;

/**
 * The second glint, as long after the second pass as the broadcast's
 * (about 1 s), on the box at the row's new place.
 */
const GLINT2 = PASS2 + 983;
/** A glint's crossing; the second one, on its own, crosses slower. */
const GLINT_MS = 500;
const GLINT2_MS = 600;

const DURATION = GLINT2 + GLINT2_MS + 20;

/**
 * The ice's front, in row widths from the row's left edge, ms after its
 * pass starts: measured per frame in all three passes (the same course
 * within a frame or two), the broadcast's 95 % stretched to the row's
 * end. Faint splinters ahead of the box, a fast run to half the row with
 * the burst, a slow stretch, then a surge to the end. It drifts on past
 * the end while it fades, so the ice never stands still.
 */
const FRONT: [number, number][] = [
  [40, 0.3],
  [117, 0.4],
  [200, 0.45],
  [267, 0.49],
  [317, 0.53],
  [383, 0.54],
  [450, 0.56],
  [483, 0.72],
  [500, 0.78],
  [517, 0.82],
  [550, 0.85],
  [583, 0.87],
  [600, 0.89],
  [617, 0.94],
  [633, 0.97],
  [650, 0.99],
  [683, 1],
  [767, 1.05],
  [980, 1.14],
];

/**
 * The ice's tail on a row that stays (and on the row forming again): it
 * covers the row from its left end until the burst has died down, rests
 * past the 12 box, then sweeps to the end as the ice fades.
 */
const TAIL_STAYS: [number, number][] = [
  [40, -0.1],
  [450, -0.1],
  [500, 0.2],
  [767, 0.26],
  [817, 0.45],
  [900, 0.7],
  [980, 1],
];

/**
 * On a row that dissolves: the darker crystals where the row was linger
 * past the 12 box, then go from the left as the ice fades.
 */
const TAIL_MOVES: [number, number][] = [
  [40, -0.1],
  [380, -0.1],
  [450, 0.15],
  [600, 0.2],
  [683, 0.35],
  [767, 0.5],
  [850, 0.72],
  [940, 1],
];

/**
 * The ice's strength (the layers' opacity): faint splinters first, full
 * with the burst, fading once the front has reached the end (a row that
 * dissolves keeps a last glimmer a little longer).
 */
const STRENGTH_STAYS: [number, number][] = [
  [40, 0],
  [110, 0.35],
  [170, 1],
  [700, 1],
  [767, 0.7],
  [817, 0.45],
  [900, 0.2],
  [980, 0],
];

const STRENGTH_MOVES: [number, number][] = [
  [40, 0],
  [110, 0.35],
  [170, 1],
  [683, 1],
  [717, 0.6],
  [767, 0.5],
  [817, 0.35],
  [900, 0.12],
  [940, 0],
];

/**
 * Monotone cubic interpolation (Fritsch–Carlson) through measured points:
 * no overshoot between them, so a course that rests stays at rest.
 */
const monotone = (points: [number, number][]) => {
  const n = points.length;
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const slopes = xs
    .slice(0, -1)
    .map((x, i) => (ys[i + 1] - ys[i]) / (xs[i + 1] - x));
  const tangents = xs.map((_, i) => {
    if (i === 0) return slopes[0];
    if (i === n - 1) return slopes[n - 2];

    const [a, b] = [slopes[i - 1], slopes[i]];

    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });

  return (x: number) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];

    let i = 0;

    while (x > xs[i + 1]) i += 1;

    const h = xs[i + 1] - xs[i];
    const s = (x - xs[i]) / h;
    const s2 = s * s;
    const s3 = s2 * s;

    return (
      (2 * s3 - 3 * s2 + 1) * ys[i] +
      (s3 - 2 * s2 + s) * h * tangents[i] +
      (-2 * s3 + 3 * s2) * ys[i + 1] +
      (s3 - s2) * h * tangents[i + 1]
    );
  };
};

const round = (value: number) => Math.round(value * 10000) / 10000;

/** Every STEP ms over a pass, from `start`: one stretch of linear keyframes. */
const sampled = (
  start: number,
  frame: (at: number) => Omit<DouzeKeyframe, 't'>,
): DouzeKeyframe[] => {
  const [[first]] = FRONT;
  const [end] = FRONT[FRONT.length - 1];
  const frames: DouzeKeyframe[] = [{ t: 0, ...frame(0) }];

  for (let at = first; at <= end; at += STEP) {
    frames.push({ t: start + at, ...frame(at) });
  }

  return frames;
};

const front = monotone(FRONT);

type Pass = {
  start: number;
  when?: DouzeRowMove;
  tail: [number, number][];
  strength: [number, number][];
  /**
   * The ice takes the row's place: dense from the start (where the row
   * stays, the band is dim while the burst lights the row's left end).
   */
  replacesRow?: boolean;
};

/** The band: faint at its tail, its light at the front. */
const BAND =
  'linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--douze-c1) 22%, transparent) 20%, color-mix(in srgb, var(--douze-c1) 42%, transparent) 50%, color-mix(in srgb, var(--douze-sheen) 68%, transparent) 76%, color-mix(in srgb, var(--douze-glow) 92%, transparent) 90%, color-mix(in srgb, var(--douze-glow) 55%, transparent) 97%, transparent 100%)';

/** Where the ice takes the row's place: dense down to its tail. */
const BAND_DENSE =
  'linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--douze-c1) 25%, transparent) 8%, color-mix(in srgb, var(--douze-c1) 42%, transparent) 20%, color-mix(in srgb, var(--douze-c1) 55%, transparent) 45%, color-mix(in srgb, var(--douze-sheen) 70%, transparent) 74%, color-mix(in srgb, var(--douze-glow) 88%, transparent) 90%, color-mix(in srgb, var(--douze-glow) 55%, transparent) 97%, transparent 100%)';

/**
 * One ice pass: a soft pale band whose bright end rides the front (the
 * ice on low-performance devices too) and the shards over it.
 */
const icePass = (
  id: string,
  { start, when, tail, strength, replacesRow = false }: Pass,
) => {
  const tailAt = monotone(tail);
  const strengthAt = monotone(strength);
  // The band stays dim while the burst lights the row's left end, and
  // turns bright with the surge. Where it takes the row's place, it
  // thickens as the row goes and leaves its crystals behind as it fades.
  const bandAt = monotone(
    replacesRow
      ? [
          [150, 0.3],
          [300, 1],
          [700, 1],
          [820, 0],
        ]
      : [
          [380, 0.5],
          [480, 1],
        ],
  );
  const base = sampled(start, (at) => ({
    opacity: round(0.9 * Math.max(0, strengthAt(at)) * bandAt(at)),
    x: round(front(at)),
  }));
  const shards = sampled(start, (at) => ({
    opacity: round(Math.max(0, strengthAt(at))),
    windowLeft: round(tailAt(at)),
    windowRight: round(1 - front(at)),
  }));

  return [
    {
      id: `${id}Band`,
      when,
      kind: 'rect',
      // Three quarters of the row long, its right end on the row's left
      // edge: moved by the front, so its soft bright end rides it and its
      // faint tail follows (past the 12 box once the ice surges).
      box: { anchor: 'row', x: -0.75, w: 0.75 },
      fill: replacesRow ? BAND_DENSE : BAND,
      clipTo: 'row',
      keyframes: base,
    },
    {
      id: `${id}Shards`,
      when,
      kind: 'canvas',
      box: { anchor: 'row' },
      clipTo: 'row',
      // Light on light: the shards brighten what they cross.
      blend: 'plus-lighter',
      heavy: true,
      painter: {
        type: 'iceShards',
        colors: ['var(--douze-c1)', 'var(--douze-sheen)', 'var(--douze-shade)'],
        density: 20,
        length: 2,
        grow: 1.2,
        softness: 0.45,
        shimmerMs: 900,
        seed: 2013,
      },
      keyframes: shards,
    },
  ] satisfies DouzeLayer[];
};

/**
 * The burst: a white bloom over the row's left end (where the broadcast's
 * box is), about two and a half row heights across, as the ice breaks
 * out. Where the row stays it lights the box until the ice surges; where
 * the row goes it dies down sooner, into the crystals taking its place.
 */
const burst = (
  id: string,
  start: number,
  { when, holdMs = 330 }: { when?: DouzeRowMove; holdMs?: number } = {},
): DouzeLayer => ({
  id,
  group: 'burst',
  when,
  intensity: 'glow',
  kind: 'rect',
  box: { anchor: 'row', x: 0, wRh: 2.6 },
  fill: 'radial-gradient(ellipse 62% 110% at 26% 50%, var(--douze-glow) 0%, color-mix(in srgb, var(--douze-glow) 90%, transparent) 48%, transparent 88%)',
  clipTo: 'row',
  keyframes: [
    { t: 0, opacity: 0 },
    { t: start + 100, opacity: 0 },
    { t: start + 140, opacity: 0.55 },
    { t: start + 175, opacity: 1 },
    { t: start + holdMs, opacity: 1 },
    { t: start + holdMs + 70, opacity: 0.55 },
    { t: start + holdMs + 170, opacity: 0 },
  ],
});

/** The glint's band, centred on the box's corners (row heights past them). */
const GLINT_FROM: DouzeX = {
  on: 'lastPoints',
  at: 'left',
  align: 'centre',
  offsetRh: -1.3,
};
const GLINT_TO: DouzeX = {
  on: 'lastPoints',
  at: 'right',
  align: 'centre',
  offsetRh: 1.3,
};

/**
 * A white band crossing the 12 box from its bottom-left corner to its
 * top-right one (a 45° stripe moved across, clipped to the box).
 */
const glint = (
  id: string,
  start: number,
  { when, ms = GLINT_MS }: { when?: DouzeRowMove; ms?: number } = {},
): DouzeLayer => ({
  id,
  group: 'flash',
  when,
  kind: 'rect',
  box: { anchor: 'lastPoints', y: 0, h: 1, wRh: 4 },
  fill: 'linear-gradient(45deg, transparent 32%, color-mix(in srgb, var(--douze-glow) 85%, transparent) 42%, var(--douze-glow) 50%, color-mix(in srgb, var(--douze-glow) 85%, transparent) 58%, transparent 68%)',
  clipTo: 'lastPoints',
  keyframes: [
    { t: 0, opacity: 0, x: GLINT_FROM },
    { t: start - 1, opacity: 0, x: GLINT_FROM },
    { t: start, opacity: 1, x: GLINT_FROM },
    { t: start + ms, opacity: 1, x: GLINT_TO },
    { t: start + ms + 1, opacity: 0, x: GLINT_TO },
  ],
});

/** The row's own left edge, a row height out: nothing of it is cut. */
const ROW_WHOLE: DouzeX = { on: 'row', at: 'left', offsetRh: -1 };

/**
 * The row itself, on a row that moves: wiped away from the left behind
 * the ice's brightest part, what's left fading out; hidden while the board
 * moves it; faded in under the second burst at its new place.
 */
const row: DouzeLayer = {
  id: 'row',
  when: 'moves',
  kind: 'part',
  part: 'row',
  box: { anchor: 'row' },
  revealFrom: 'right',
  keyframes: [
    { t: 0, opacity: 1, revealX: ROW_WHOLE },
    { t: PASS1 + 200, opacity: 1, revealX: ROW_WHOLE },
    { t: PASS1 + 250, opacity: 1, revealX: 0.19 },
    { t: PASS1 + 300, opacity: 1, revealX: 0.23 },
    { t: PASS1 + 350, opacity: 1, revealX: 0.3 },
    { t: PASS1 + 390, opacity: 1, revealX: 0.4 },
    { t: PASS1 + 530, opacity: 0, revealX: 0.6 },
    // Whole again (unseen) for the new place.
    { t: PASS2 - 21, opacity: 0, revealX: 0.6 },
    { t: PASS2 - 20, opacity: 0, revealX: ROW_WHOLE },
    { t: PASS2 + 183, opacity: 0, revealX: ROW_WHOLE },
    { t: PASS2 + 350, opacity: 1, revealX: ROW_WHOLE },
  ],
};

export const year2013Douze: DouzeAnimationSpec = {
  id: 'year2013',
  durationMs: DURATION,
  reorder: 'during',
  moveAtMs: MOVE_AT,
  // With theme colours the ice is the theme's douze colour.
  themeColors: ['douzePointsBg'],
  palette: {
    // Sampled from the broadcast's ice: its body, its light, its
    // crevices, and the burst's white.
    c1: '#b2e4f2',
    sheen: '#d8f8fc',
    shade: '#2c5a6e',
    glow: '#ecfdfd',
  },
  // The ice is the animation itself: always on.
  parts: ['flash', 'burst'],
  layers: [
    glint('glint', PASS1),
    row,
    ...icePass('ice', {
      start: PASS1,
      when: 'stays',
      tail: TAIL_STAYS,
      strength: STRENGTH_STAYS,
    }),
    ...icePass('iceGoing', {
      start: PASS1,
      when: 'moves',
      tail: TAIL_MOVES,
      strength: STRENGTH_MOVES,
      replacesRow: true,
    }),
    burst('burst', PASS1, { when: 'stays' }),
    burst('burstGoing', PASS1, { when: 'moves', holdMs: 230 }),
    // At the new place.
    ...icePass('iceAgain', {
      start: PASS2,
      when: 'moves',
      tail: TAIL_STAYS,
      strength: STRENGTH_STAYS,
    }),
    burst('burstAgain', PASS2, { when: 'moves' }),
    glint('glintAgain', GLINT2, { when: 'moves', ms: GLINT2_MS }),
  ],
};
