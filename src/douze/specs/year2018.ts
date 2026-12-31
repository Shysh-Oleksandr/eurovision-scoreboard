import type {
  DouzeAnimationSpec,
  DouzeKeyframe,
  DouzeLayer,
  DouzeX,
} from '../model';

/**
 * The 2018 douze: the 12 box over the flag turns yellow, then yellow
 * glittering light sweeps the row from the box to its end, a dark smear
 * just ahead of its edge. The name comes in navy, set a little to the
 * right, and drifts back into place. Sparkles twinkle over the yellow and
 * spill onto the rows above and below, then die down. Read from the
 * broadcast clip (Sweden, the edges measured per frame); the breakdown
 * lives in the local issue tracker (.scratch/douze-animations/2016-2019/).
 *
 * Built on the board's own last points over the flag (the 2018 theme's
 * `lastPointsPosition: 'flag'`), as 2017 is. Changes from the broadcast:
 * - The broadcast flies the 12 box up from a points bank under the board,
 *   already yellow. The app drops its box in place (300 ms) in the theme's
 *   last-points colour, and this copy lights it yellow as it lands.
 * - The broadcast's row stays yellow until the next jury and climbs while
 *   yellow. Here the yellow drains back into the box by itself (the
 *   owner's choice, as 2017), the box fades back to its own colour, and
 *   the row climbs afterwards (`reorder: 'after'`), about when the
 *   broadcast's does.
 *
 * One colour, `c1`, with `glow` (a tint of it) for the sparkles, `c2` for
 * the ones round the row and `ink` for text on the yellow.
 */

/** The app's own box drops onto the flag this long (useAnimatePoints). */
const LANDED = 300;

/**
 * Measured, frame by frame: 16, 51, 73, 85, 92 and 96 % of the way from
 * the box to the row's end at 83, 117, 150, 200, 233 and 267 ms after the
 * box lands, the end at 317. A fitted Bézier from 75 ms on, within 1 % of
 * every frame.
 */
const FILL_START = LANDED + 75;
const FILL_MS = 220;
const FILL_EASE = 'cubic-bezier(0.25, 0.85, 0.4, 0.8)';

/**
 * The dark smear ahead of the edge is the edge's own course, 20 ms early
 * (17–27 ms, frame by frame): 89 px wide on the first frame, 62, 33, 20,
 * 8, gone, as wide as the edge is fast.
 */
const SMEAR_LEAD_MS = 20;

/**
 * The name comes in 0.46 row heights to the right and drifts back over
 * 620 ms (measured: 27 px on a 59 px row, back to its place at 0.6 s; the
 * fitted course is `cubic-bezier(0.2, 0.3, 0.2, 0.65)`, followed here in
 * two stretches, see `nameTrack`).
 */
const NAME_FROM_RH = 0.46;
const NAME_MS = 620;

/**
 * When the yellow drains back into the box (ease-in quad, as 2017), ending
 * when the broadcast's row climbs (about 2.3 s), and the box's yellow
 * fades back to the theme's.
 */
const EXIT = 1900;
const DRAIN_MS = 400;
const DRAIN_EASE = 'cubic-bezier(0.333, 0, 0.667, 0.333)';
const BOX_FADE_MS = 250;
const END = EXIT + DRAIN_MS + BOX_FADE_MS;

type Placement = Exclude<DouzeX, number>;

/** The box's edge, or the row's start when the flag (and the box) is small. */
const FLAG_EDGE: Placement = { on: 'flag', at: 'fill' };
const ROW_END: Placement = { on: 'row', at: 'right' };
/** On pill rows the yellow stays in the strip, whose round end lies before the row's. */
const STRIP_END: Placement = { on: 'strip', at: 'right' };

/** The yellow's edge, `lead` ms early. */
const fillEdge = (end: Placement, lead = 0): DouzeKeyframe[] => [
  { t: 0, opacity: 0, revealX: FLAG_EDGE },
  { t: FILL_START - lead - 1, opacity: 0 },
  { t: FILL_START - lead, opacity: 1, revealX: FLAG_EDGE, ease: FILL_EASE },
  { t: FILL_START - lead + FILL_MS, revealX: end },
  { t: EXIT - lead, revealX: end, ease: DRAIN_EASE },
  { t: EXIT - lead + DRAIN_MS, opacity: 1, revealX: FLAG_EDGE },
  { t: EXIT - lead + DRAIN_MS + 1, opacity: 0 },
];

const SQUARE_EDGE = fillEdge(ROW_END);
const PILL_EDGE = fillEdge(STRIP_END);

/**
 * Where the drifting name is when the yellow reaches the end (220 ms into
 * the drift: 57 % of the way), and its ease from there.
 */
const NAME_MID_RH = NAME_FROM_RH * 0.43;
const NAME_TAIL_EASE = 'cubic-bezier(0.25, 0.5, 0.45, 1)';

/**
 * The name on the yellow's edge, drifting back into place. Keyframes
 * share their times with the edge's, so each eased stretch moves one
 * thing (a keyframe in the middle of one would bend the other's course).
 */
const nameTrack = (end: Placement): DouzeKeyframe[] => {
  const at = (offsetRh: number): Placement => ({
    on: 'name',
    at: 'left',
    offsetRh,
  });

  return [
    { t: 0, opacity: 0, revealX: FLAG_EDGE, x: at(NAME_FROM_RH) },
    { t: FILL_START - 1, opacity: 0 },
    {
      t: FILL_START,
      opacity: 1,
      revealX: FLAG_EDGE,
      x: at(NAME_FROM_RH),
      ease: FILL_EASE,
    },
    {
      t: FILL_START + FILL_MS,
      revealX: end,
      x: at(NAME_MID_RH),
      ease: NAME_TAIL_EASE,
    },
    { t: FILL_START + NAME_MS, x: 0 },
    { t: EXIT, revealX: end, ease: DRAIN_EASE },
    { t: EXIT + DRAIN_MS, opacity: 1, revealX: FLAG_EDGE },
    { t: EXIT + DRAIN_MS + 1, opacity: 0 },
  ];
};

/** A soft light riding the edge as it sweeps, fading once it stops. */
const edgeGlowTrack = (end: Placement): DouzeKeyframe[] => [
  {
    t: 0,
    opacity: 0,
    revealX: FLAG_EDGE,
    x: { ...FLAG_EDGE, align: 'right' },
  },
  { t: FILL_START - 1, opacity: 0 },
  {
    t: FILL_START,
    opacity: 0.9,
    revealX: FLAG_EDGE,
    x: { ...FLAG_EDGE, align: 'right' },
    ease: FILL_EASE,
  },
  {
    t: FILL_START + FILL_MS,
    opacity: 0.9,
    revealX: end,
    x: { ...end, align: 'right' },
  },
  { t: FILL_START + FILL_MS + 220, opacity: 0 },
];

/** Only the edge's course (its opacity is the layer's own). */
const revealOnly = (edge: DouzeKeyframe[]): DouzeKeyframe[] =>
  edge
    .filter((frame) => frame.revealX !== undefined)
    .map(({ t, revealX, ease }) => ({ t, revealX, ease }));

/**
 * The sparkles: lit with the box, at their brightest while the yellow
 * sweeps, dying down by about 1.2 s (the broadcast's last ones fade at
 * 0.85 s after it lands).
 */
const SPARKLES: DouzeKeyframe[] = [
  { t: 0, opacity: 0 },
  { t: LANDED - 60, opacity: 0 },
  { t: LANDED + 40, opacity: 1 },
  { t: 650, opacity: 1, ease: 'ease-out' },
  { t: 1200, opacity: 0 },
];

/** The cyan ones round the row come once the yellow has reached its end. */
const SPILL: DouzeKeyframe[] = [
  { t: 0, opacity: 0 },
  { t: FILL_START + 180, opacity: 0 },
  { t: FILL_START + 300, opacity: 1 },
  { t: FILL_START + 550, opacity: 1, ease: 'ease-in-out' },
  { t: 1250, opacity: 0 },
];

const sparkles = (
  id: string,
  edge: DouzeKeyframe[],
  clipTo: 'row' | 'strip',
): DouzeLayer => ({
  id,
  group: 'sparkles',
  intensity: 'glow',
  heavy: true,
  kind: 'canvas',
  clipTo,
  aroundFlag: true,
  // From the flag's edge: the flag (and the box over it) stay clear.
  box: { anchor: 'row', left: FLAG_EDGE },
  painter: {
    type: 'glitter',
    colors: ['var(--douze-glow)'],
    density: 24,
    size: 0.24,
    twinkleMs: 520,
    seed: 2018,
  },
  // Shown where the yellow is, fading as the sparkles do.
  keyframes: [...revealOnly(edge), ...SPARKLES],
});

/** Small cyan sparkles on the rows above (y = −1) or below (y = 1). */
const spill = (id: string, y: number, seed: number): DouzeLayer => ({
  id,
  group: 'sparkles',
  intensity: 'glow',
  heavy: true,
  kind: 'canvas',
  box: { anchor: 'row', y, h: 0.9 },
  painter: {
    type: 'glitter',
    colors: ['var(--douze-c2)'],
    density: 3,
    size: 0.06,
    twinkleMs: 380,
    seed,
  },
  keyframes: SPILL,
});

export const year2018Douze: DouzeAnimationSpec = {
  id: 'year2018',
  durationMs: END,
  // Plays where the row is; the row climbs once the yellow has drained.
  reorder: 'after',
  parts: ['sparkles'],
  // With theme colours: the theme's douze colour, and its last-points
  // colour (the 2018 theme's mint) for the sparkles round the row.
  themeColors: ['douzePointsBg', 'juryLastPointsBg'],
  palette: {
    // Sampled from the broadcast: the yellow at rest, the cyan sparkles,
    // the pale glitter and the navy text on the yellow.
    c1: '#e8dc5b',
    c2: '#9ae6ff',
    glow: '#fff6c2',
    ink: '#123f7d',
  },
  layers: [
    // Square rows. The smear first, under the yellow: the yellow's own
    // course a little early, so it shows just ahead of the edge.
    {
      id: 'smear',
      layout: 'square',
      kind: 'rect',
      fill: 'color-mix(in srgb, var(--douze-c1) 10%, rgb(11, 41, 28))',
      clipTo: 'row',
      aroundFlag: true,
      box: { anchor: 'row', left: { ...FLAG_EDGE, offsetRh: -0.03 } },
      keyframes: fillEdge(ROW_END, SMEAR_LEAD_MS),
    },
    // The yellow, from the flag's edge to the row's end, over the total
    // too. A 12 box beside the total (a custom theme's choice) isn't cut
    // out: the box's copy covers it (a cut left a seam between the two).
    {
      id: 'fill',
      layout: 'square',
      kind: 'rect',
      fill: 'var(--douze-c1)',
      clipTo: 'row',
      aroundFlag: true,
      box: { anchor: 'row', left: { ...FLAG_EDGE, offsetRh: -0.03 } },
      keyframes: SQUARE_EDGE,
    },
    {
      id: 'edgeGlow',
      layout: 'square',
      group: 'sparkles',
      intensity: 'glow',
      kind: 'rect',
      fill: 'linear-gradient(90deg, transparent, color-mix(in srgb, var(--douze-glow) 55%, transparent) 60%, var(--douze-glow))',
      clipTo: 'row',
      aroundFlag: true,
      box: { anchor: 'row', w: 0.35 },
      keyframes: edgeGlowTrack(ROW_END),
    },
    // Under the copies, so the text stays clean, as the broadcast's does.
    { ...sparkles('glitter', SQUARE_EDGE, 'row'), layout: 'square' },
    // The 12 box turns the yellow as it lands, and back at the end.
    {
      id: 'box',
      layout: 'square',
      kind: 'clone',
      source: 'lastPoints',
      paint: { fill: 'var(--douze-c1)', text: 'var(--douze-ink)' },
      clipTo: 'row',
      // Beside the total, it keeps the curved edge the total draws over it.
      cutBy: ['total'],
      box: { anchor: 'lastPoints' },
      keyframes: [
        { t: 0, opacity: 0 },
        { t: LANDED - 60, opacity: 0, ease: 'ease-out' },
        { t: LANDED + 40, opacity: 1 },
        { t: EXIT + DRAIN_MS, opacity: 1 },
        { t: END, opacity: 0 },
      ],
    },
    // The name in ink, drifting back into place, and the total's number
    // over the yellow (its copy keeps counting up with the real one). The
    // total's own box is left out, so the light and the sparkles show over
    // it too; a 12 box beside it is yellow under the box's copy anyway.
    {
      id: 'name',
      layout: 'square',
      kind: 'clone',
      source: 'name',
      paint: { text: 'var(--douze-ink)' },
      box: { anchor: 'name' },
      keyframes: nameTrack(ROW_END),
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

    // Pill rows (a custom theme's): the strip only, in its own shape; the
    // points lie under its round end and stay as they are.
    {
      id: 'stripSmear',
      layout: 'rounded',
      kind: 'rect',
      fill: 'color-mix(in srgb, var(--douze-c1) 10%, rgb(11, 41, 28))',
      clipTo: 'strip',
      aroundFlag: true,
      box: { anchor: 'strip', left: { ...FLAG_EDGE, offsetRh: -0.03 } },
      keyframes: fillEdge(STRIP_END, SMEAR_LEAD_MS),
    },
    {
      id: 'stripFill',
      layout: 'rounded',
      kind: 'rect',
      fill: 'var(--douze-c1)',
      clipTo: 'strip',
      aroundFlag: true,
      box: { anchor: 'strip', left: { ...FLAG_EDGE, offsetRh: -0.03 } },
      keyframes: PILL_EDGE,
    },
    {
      id: 'stripEdgeGlow',
      layout: 'rounded',
      group: 'sparkles',
      intensity: 'glow',
      kind: 'rect',
      fill: 'linear-gradient(90deg, transparent, color-mix(in srgb, var(--douze-glow) 55%, transparent) 60%, var(--douze-glow))',
      clipTo: 'strip',
      aroundFlag: true,
      box: { anchor: 'row', w: 0.35 },
      keyframes: edgeGlowTrack(STRIP_END),
    },
    {
      ...sparkles('stripGlitter', PILL_EDGE, 'strip'),
      layout: 'rounded',
    },
    {
      id: 'stripName',
      layout: 'rounded',
      kind: 'clone',
      source: 'name',
      paint: { text: 'var(--douze-ink)' },
      box: { anchor: 'name' },
      keyframes: nameTrack(STRIP_END),
    },

    // Both layouts: the cyan sparkles on the rows above and below.
    spill('spillAbove', -1, 20181),
    spill('spillBelow', 1.1, 20182),
  ],
};
