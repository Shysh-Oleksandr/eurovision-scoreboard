import type {
  DouzeAnimationSpec,
  DouzeKeyframe,
  DouzeLayer,
  DouzeX,
} from '../model';
import { easingFunction } from '../timeline';

/**
 * The 2019 douze: the 12 card slaps down onto the flag, cream, and a
 * glowing white light floods the row from it, hiding the name; the light
 * gives way to cream with the name in dark ink, and the row keeps a warm
 * halo. Read from the broadcast clip (Serbia, the edge measured per
 * frame); the breakdown lives in the local issue tracker
 * (.scratch/douze-animations/2016-2019/).
 *
 * Built on the board's own last points over the flag (the 2019 theme's
 * `lastPointsPosition: 'flag'`), as 2016–2018 are. Changes from the
 * broadcast:
 * - The broadcast's card flies up from the points bar under the board,
 *   tilted, and lands flat. The app drops its box in place (300 ms); a
 *   cream copy slaps down over it as it lands, from a little bigger and
 *   tilted.
 * - The broadcast's row stays cream until the next jury and climbs while
 *   cream. Here the cream drains back into the card by itself (the owner's
 *   choice, as 2016–2018), the card fades back to the theme's colour, and
 *   the row climbs afterwards (`reorder: 'after'`).
 *
 * One colour, `c1` (the row's cream), with `sheen` (a lighter band: the
 * card and the row's lit ends), `glow` for the light and `ink` for text.
 */

/** The app's own box drops onto the flag this long (useAnimatePoints). */
const LANDED = 300;

/**
 * The light's edge, measured frame by frame: 4, 44, 56, 65, 78, 83, 87,
 * 90 and 98 % of the way from the card to the row's end at 33, 100, 133,
 * 200, 233, 267, 300, 333 and 367 ms after it lands. Fitted from 30 ms on,
 * within 4 % of every frame (the light's soft edge blurs the first ones).
 */
const SWEEP = LANDED + 30;
const SWEEP_MS = 360;
const SWEEP_EASE = easingFunction('cubic-bezier(0.05, 0.25, 0.1, 0.55)');
/**
 * The course is sampled every 20 ms (linear between), so the light's
 * fade and the glow's can sit on the same keyframes without bending it.
 */
const STEP = 20;
/** The white light gives way to the cream (and the name) here. */
const LIGHT_HOLD = 200;
const LIGHT_FADE = 40;

/**
 * When the cream drains back into the card (ease-in quad, as 2016–2018),
 * ending about when the broadcast's row climbs, and the card fades back.
 */
const EXIT = 1500;
const DRAIN_MS = 400;
const DRAIN_EASE = 'cubic-bezier(0.333, 0, 0.667, 0.333)';
const BOX_FADE_MS = 250;
const END = EXIT + DRAIN_MS + BOX_FADE_MS;

type Placement = Exclude<DouzeX, number>;

/** The card's edge, or the row's start when the flag (and the card) is small. */
const FLAG_EDGE: Placement = { on: 'flag', at: 'fill' };
const ROW_END = { on: 'row', at: 'right' } as const satisfies Placement;
/** On pill rows the cream stays in the strip, whose round end lies before the row's. */
const STRIP_END: Placement = { on: 'strip', at: 'right' };

/** A share of the way from the card's edge to the row's end. */
const along = (share: number): Placement =>
  share <= 0
    ? FLAG_EDGE
    : share >= 1
    ? ROW_END
    : { ...FLAG_EDGE, toward: ROW_END, share };

const SWEEP_TIMES = Array.from(
  { length: SWEEP_MS / STEP + 1 },
  (_, i) => SWEEP + i * STEP,
);
const shareAt = (t: number) => SWEEP_EASE((t - SWEEP) / SWEEP_MS);

/** The cream's edge, and the copies' over it. */
const edge = (drainFrom: Placement): DouzeKeyframe[] => [
  { t: 0, opacity: 0, revealX: FLAG_EDGE },
  { t: SWEEP - 1, opacity: 0 },
  ...SWEEP_TIMES.map((t) => ({
    t,
    ...(t === SWEEP ? { opacity: 1 } : {}),
    revealX: along(shareAt(t)),
  })),
  { t: EXIT - 1, revealX: ROW_END },
  // A pill row's strip ends before the row: drain from there.
  { t: EXIT, revealX: drainFrom, ease: DRAIN_EASE },
  { t: EXIT + DRAIN_MS, opacity: 1, revealX: FLAG_EDGE },
  { t: EXIT + DRAIN_MS + 1, opacity: 0 },
];

const SQUARE_EDGE = edge(ROW_END);
const PILL_EDGE = edge(STRIP_END);

/**
 * The white light: a row-long band whose soft front rides the edge, so the
 * light leads the cream a little, blurred as the broadcast's is, then
 * gives way to the cream (sampled on the edge's own 20 ms steps, so the
 * fade doesn't bend its course).
 */
const LIGHT_W = 1.2;
const LIGHT_FRONT = 0.06;
const light = (): DouzeKeyframe[] => [
  {
    t: 0,
    opacity: 0,
    x: { ...FLAG_EDGE, align: 'right', offset: LIGHT_FRONT },
  },
  { t: SWEEP - 1, opacity: 0 },
  ...SWEEP_TIMES.filter((t) => t <= SWEEP + LIGHT_HOLD + LIGHT_FADE).map(
    (t) => ({
      t,
      opacity: Math.min(
        1,
        Math.max(0, 1 - (t - SWEEP - LIGHT_HOLD) / LIGHT_FADE),
      ),
      x: {
        ...along(shareAt(t)),
        align: 'right' as const,
        offset: LIGHT_FRONT,
      },
    }),
  ),
];

/**
 * A glow riding the edge, past the row, gone as the light gives way: its
 * box is 0.6 row widths long with the glow's centre at 70 %, so it is moved
 * that much further for the centre to sit on the light's front.
 */
const GLOW_AHEAD = 0.6 * 0.3;
const RIDING_GLOW: DouzeKeyframe[] = [
  { t: 0, opacity: 0, x: { ...FLAG_EDGE, align: 'right', offset: GLOW_AHEAD } },
  { t: SWEEP - 1, opacity: 0 },
  ...SWEEP_TIMES.map((t) => ({
    t,
    opacity:
      t <= SWEEP + LIGHT_HOLD + LIGHT_FADE
        ? 1
        : Math.max(0, 1 - (t - SWEEP - LIGHT_HOLD - LIGHT_FADE) / 80),
    x: { ...along(shareAt(t)), align: 'right' as const, offset: GLOW_AHEAD },
  })),
];

const CREAM =
  'linear-gradient(90deg, var(--douze-sheen) 0%, var(--douze-c1) 30%, var(--douze-c1) 85%, color-mix(in srgb, var(--douze-c1) 60%, var(--douze-sheen)) 100%)';

const whiteLight = (id: string, clipTo: 'row' | 'strip'): DouzeLayer => ({
  id,
  kind: 'rect',
  fill: `linear-gradient(90deg, var(--douze-glow) ${Math.round(
    (1 - (2 * LIGHT_FRONT) / LIGHT_W) * 100,
  )}%, transparent 100%)`,
  clipTo,
  aroundFlag: true,
  box: { anchor: 'row', w: LIGHT_W },
  keyframes: light(),
});

/** The warm halo the row keeps once the cream is in. */
const HALO = {
  group: 'halo',
  intensity: 'glow',
  heavy: true,
  kind: 'rect',
  fill: 'transparent',
  shadow: '0 0 10px 3px color-mix(in srgb, var(--douze-c1) 70%, transparent)',
  keyframes: [
    { t: 0, opacity: 0 },
    { t: SWEEP + SWEEP_MS, opacity: 0, ease: 'ease-out' },
    { t: SWEEP + SWEEP_MS + 100, opacity: 1 },
    { t: EXIT, opacity: 1 },
    { t: EXIT + DRAIN_MS, opacity: 0 },
  ],
} as const satisfies Partial<DouzeLayer>;

export const year2019Douze: DouzeAnimationSpec = {
  id: 'year2019',
  durationMs: END,
  // Plays where the row is; the row climbs once the cream has drained.
  reorder: 'after',
  parts: ['halo'],
  // With theme colours the cream is the theme's douze colour.
  themeColors: ['douzePointsBg'],
  palette: {
    // Sampled from the broadcast: the row's cream, the card's (lighter),
    // the light and the dark text.
    c1: '#f7e8bb',
    sheen: '#fcfae1',
    glow: '#fffcf0',
    ink: '#141414',
  },
  layers: [
    // Square rows: the cream from the card's edge (a pixel under it) to the
    // row's end, over the total. A 12 box beside the total isn't cut out:
    // the card covers it (a cut left a seam between the two).
    {
      id: 'fill',
      layout: 'square',
      kind: 'rect',
      fill: CREAM,
      clipTo: 'row',
      aroundFlag: true,
      box: { anchor: 'row', left: { ...FLAG_EDGE, offsetRh: -0.03 } },
      keyframes: SQUARE_EDGE,
    },
    {
      id: 'name',
      layout: 'square',
      kind: 'clone',
      source: 'name',
      paint: { text: 'var(--douze-ink)' },
      box: { anchor: 'name' },
      keyframes: SQUARE_EDGE,
    },
    {
      id: 'total',
      layout: 'square',
      kind: 'clone',
      source: 'total',
      paint: { fill: 'transparent', text: 'var(--douze-ink)' },
      clipTo: 'row',
      box: { anchor: 'total' },
      keyframes: SQUARE_EDGE,
    },
    // The light over them all, hiding the name until it gives way.
    { ...whiteLight('light', 'row'), layout: 'square' },

    // Pill rows (a custom theme's): the strip only, in its own shape.
    {
      id: 'stripFill',
      layout: 'rounded',
      kind: 'rect',
      fill: CREAM,
      clipTo: 'strip',
      aroundFlag: true,
      box: { anchor: 'strip', left: { ...FLAG_EDGE, offsetRh: -0.03 } },
      keyframes: PILL_EDGE,
    },
    {
      id: 'stripName',
      layout: 'rounded',
      kind: 'clone',
      source: 'name',
      paint: { text: 'var(--douze-ink)' },
      box: { anchor: 'name' },
      keyframes: PILL_EDGE,
    },
    // The flag stays clear (no card covers it on pill rows).
    {
      ...whiteLight('stripLight', 'strip'),
      layout: 'rounded',
      cutBy: ['flag'],
    },

    // Both layouts: a soft glow riding the edge past the row's top and
    // bottom, and the warm halo the row keeps.
    {
      id: 'edgeGlow',
      group: 'halo',
      intensity: 'glow',
      kind: 'rect',
      fill: 'radial-gradient(closest-side at 70% 50%, color-mix(in srgb, var(--douze-glow) 85%, transparent), color-mix(in srgb, var(--douze-glow) 30%, transparent) 55%, transparent)',
      box: { anchor: 'row', w: 0.6, y: -0.45, h: 1.9 },
      keyframes: RIDING_GLOW,
    },
    {
      ...HALO,
      id: 'halo',
      layout: 'square',
      radius: 'anchor',
      box: { anchor: 'row' },
    },
    // On pill rows the row's box runs on past the 12 column's round end:
    // the halo follows the pill as it shows.
    {
      ...HALO,
      id: 'pillHalo',
      layout: 'rounded',
      radius: '9999px',
      box: { anchor: 'lastPoints', left: { on: 'row', at: 'left' } },
    },

    // The card: a cream copy slapping down over the box as it lands, from
    // a little bigger and tilted, and fading back at the end.
    {
      id: 'card',
      layout: 'square',
      kind: 'clone',
      source: 'lastPoints',
      paint: { fill: 'var(--douze-sheen)', text: 'var(--douze-ink)' },
      // In the row's shape: a 12 box beside the total has a curved edge
      // taller than the row, which the row clips.
      clipTo: 'row',
      // Beside the total, it keeps the curved edge the total draws over it.
      cutBy: ['total'],
      box: { anchor: 'lastPoints' },
      keyframes: [
        { t: 0, opacity: 0, scale: 1.25, rotate: -6 },
        { t: LANDED - 40, opacity: 0, ease: 'ease-out' },
        {
          t: LANDED,
          opacity: 1,
          scale: 1.25,
          rotate: -6,
          ease: 'cubic-bezier(0.3, 1.3, 0.5, 1)',
        },
        { t: LANDED + 180, scale: 1, rotate: 0 },
        { t: EXIT + DRAIN_MS, opacity: 1 },
        { t: END, opacity: 0 },
      ],
    },
  ],
};
