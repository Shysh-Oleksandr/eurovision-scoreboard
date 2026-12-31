import type {
  DouzeAnimationSpec,
  DouzeKeyframe,
  DouzeLayer,
  DouzePainter,
  DouzeRowMove,
  DouzeX,
} from '../model';

/**
 * The 2016 douze: the 12 box over the flag turns magenta, a white flash
 * runs across it, slowly, and on across the row, fast, leaving the row
 * deep magenta and full of pink glitter, which dies down. When the 12
 * moves the row, the same flash runs again and takes the row away (only
 * the box and a trail of glitter are left), the board moves it while it's
 * gone, and a third flash brings it back at its new place. Read from two
 * broadcast clips (Armenia climbing from 16th to 13th, Australia; the
 * flash's edges measured per frame: the same in both, and the same in all
 * three of Armenia's flashes); the breakdown lives in the local issue
 * tracker (.scratch/douze-animations/2016-2019/).
 *
 * Built on the board's own last points over the flag (the 2016 theme's
 * `lastPointsPosition: 'flag'`), as 2017 and 2018 are. The board moves the
 * row mid-animation (`reorder: 'during'`, `moveAtMs`) on flipping and
 * teleporting boards alike, while it's gone; `when` tells the two cases
 * apart, as 2013's does. Changes from the broadcast:
 * - The broadcast flies the 12 box up from a points bank under the board,
 *   already magenta. The app drops its box in place (300 ms) in the
 *   theme's last-points colour, and this copy lights it magenta as it
 *   lands.
 * - The broadcast's row stays magenta until the next jury. Here the
 *   magenta drains back into the box by itself (the owner's choice, as
 *   2017 and 2018), after the first flash on a row that stays and after
 *   the third at the new place, and the box fades back to its own colour.
 * - The board moves the row 170 ms sooner than the broadcast's (as the
 *   last of the glitter fades), so a teleporting board's fade back in is
 *   mostly over when the third flash starts, at the broadcast's time. On a
 *   flipping board the box waits a little longer at the new place.
 *
 * One colour, `c1` (the box's magenta), with `shade` (a darker band of it)
 * for the row, `glow` for the glitter and `ink` for text on the magenta.
 */

/** The app's own box drops onto the flag this long (useAnimatePoints). */
const LANDED = 300;

/**
 * The flash's leading edge, measured frame by frame on both clips (1.4,
 * 3.9, 7.2, 12.5, 18, 29, 65, 91, 99 % of the row at 0, 50, 83, 117, 167,
 * 200, 250, 283, 317 ms): it crosses the box slowly, then shoots across
 * the row. Fitted in three stretches, each within 2 % of every frame.
 */
const FLASH_START = LANDED + 70;
/** Across the box, easing in. */
const BOX_MS = 190;
const BOX_EASE = 'cubic-bezier(0.65, 0.25, 0.65, 0.85)';
/** Across the row, in and out. */
const ROW_MS = 140;
const ROW_EASE = 'cubic-bezier(0.4, 0.05, 0.75, 1)';
/** The leading edge from the box's left edge to the row's end. */
const SWEEP_MS = BOX_MS + ROW_MS;
/** Its white core runs on off the row's end (the trailing edge: 85 % → gone). */
const OFF_MS = 190;
const OFF_EASE = 'cubic-bezier(0.4, 0.7, 0.7, 0.65)';
/** From a flash's start until its core has left the row. */
const FLASH_MS = SWEEP_MS + OFF_MS;

/**
 * When the 12 moves the row: the second flash, which takes it away, and
 * the third, which brings it back at its new place. Measured on the
 * Armenia clip, the same course as the first: 79 and 192 frames (60 fps)
 * after it.
 */
const LEAVE = FLASH_START + 1317;
const ARRIVE = FLASH_START + 3200;
/**
 * The board moves the row as the last of the glitter fades (the
 * broadcast's starts 600 ms before the third flash and lands 100 ms before
 * it; a teleporting board takes 1 s, its fade back in eased out from
 * 600 ms).
 */
const MOVE_AT = ARRIVE - 800;

/**
 * The flash: a white core 0.15 row widths long behind a hard leading edge,
 * with a soft tail 0.12 long fading into the magenta.
 */
const FLASH_W = 0.27;
const FLASH_TAIL = 0.12;

/**
 * When the magenta drains back into the box (ease-in quad, as 2017 and
 * 2018), and the box's magenta fades back to the theme's: 1180 ms after
 * the flash that brought it.
 */
const HOLD_MS = 1180;
const EXIT = FLASH_START + HOLD_MS;
const EXIT_AGAIN = ARRIVE + HOLD_MS;
const DRAIN_MS = 400;
const DRAIN_EASE = 'cubic-bezier(0.333, 0, 0.667, 0.333)';
const BOX_FADE_MS = 250;
const END = EXIT + DRAIN_MS + BOX_FADE_MS;
const END_AGAIN = EXIT_AGAIN + DRAIN_MS + BOX_FADE_MS;

type Placement = Exclude<DouzeX, number>;

const FLAG_START: Placement = { on: 'row', at: 'left' };
const FLAG_EDGE: Placement = { on: 'flag', at: 'right' };
/** Where the magenta starts: the box's edge, or the row's start when the flag (and the box) is small. */
const FILL_START: Placement = { on: 'flag', at: 'fill' };
const ROW_END: Placement = { on: 'row', at: 'right' };
/** On pill rows the magenta stays in the strip, whose round end lies before the row's. */
const STRIP_END: Placement = { on: 'strip', at: 'right' };
/** A row height past the row's ends: nothing of it is cut. */
const WHOLE_LEFT: Placement = { on: 'row', at: 'left', offsetRh: -1 };
const WHOLE_RIGHT: Placement = { on: 'row', at: 'right', offsetRh: 1 };

/**
 * A flash's leading edge from `start` as keyframes moving one edge of a
 * layer's window, everything else held: each eased stretch moves one
 * thing.
 */
const sweep = (
  start: number,
  edge: 'revealX' | 'revealLeftX',
  held: Omit<DouzeKeyframe, 't'>,
): DouzeKeyframe[] => [
  { t: start, ...held, [edge]: FLAG_START, ease: BOX_EASE },
  { t: start + BOX_MS, ...held, [edge]: FLAG_EDGE, ease: ROW_EASE },
  { t: start + SWEEP_MS, ...held, [edge]: ROW_END },
];

/**
 * What the flash has passed, on a row that stays: shown up to its leading
 * edge, so the magenta comes in under its white.
 */
const passed = (drainFrom: Placement): DouzeKeyframe[] => [
  { t: 0, opacity: 0, revealX: FLAG_START },
  { t: FLASH_START - 1, opacity: 0, revealX: FLAG_START },
  ...sweep(FLASH_START, 'revealX', { opacity: 1 }),
  // A pill row's strip ends before the row: drain from there (the jump is
  // past the strip, hidden).
  { t: EXIT - 1, opacity: 1, revealX: ROW_END },
  { t: EXIT, opacity: 1, revealX: drainFrom, ease: DRAIN_EASE },
  { t: EXIT + DRAIN_MS, opacity: 1, revealX: FILL_START },
  { t: EXIT + DRAIN_MS + 1, opacity: 0, revealX: FILL_START },
];

/**
 * On a row that moves: in behind the first flash, out behind the second
 * (the window's left edge on its course), in again behind the third at the
 * new place, and drained.
 */
const passedMoving = (drainFrom: Placement): DouzeKeyframe[] => {
  const open = { opacity: 1, revealLeftX: WHOLE_LEFT };

  return [
    { t: 0, opacity: 0, revealX: FLAG_START, revealLeftX: WHOLE_LEFT },
    {
      t: FLASH_START - 1,
      opacity: 0,
      revealX: FLAG_START,
      revealLeftX: WHOLE_LEFT,
    },
    ...sweep(FLASH_START, 'revealX', open),
    { t: LEAVE - 1, ...open, revealX: ROW_END },
    ...sweep(LEAVE, 'revealLeftX', { opacity: 1, revealX: ROW_END }),
    {
      t: LEAVE + SWEEP_MS + 1,
      opacity: 0,
      revealX: ROW_END,
      revealLeftX: ROW_END,
    },
    { t: ARRIVE - 1, opacity: 0, revealX: FLAG_START, revealLeftX: WHOLE_LEFT },
    ...sweep(ARRIVE, 'revealX', open),
    { t: EXIT_AGAIN - 1, ...open, revealX: ROW_END },
    { t: EXIT_AGAIN, ...open, revealX: drainFrom, ease: DRAIN_EASE },
    { t: EXIT_AGAIN + DRAIN_MS, ...open, revealX: FILL_START },
    {
      t: EXIT_AGAIN + DRAIN_MS + 1,
      opacity: 0,
      revealX: FILL_START,
      revealLeftX: WHOLE_LEFT,
    },
  ];
};

/**
 * The row itself, on a row that moves: it goes behind the second flash
 * (the 12 box's copy stays), hidden while the board moves it, and comes
 * back behind the third at the new place, under the magenta.
 */
const ROW_GOES: DouzeKeyframe[] = [
  { t: 0, opacity: 1, revealX: WHOLE_RIGHT, revealLeftX: WHOLE_LEFT },
  { t: LEAVE - 1, opacity: 1, revealX: WHOLE_RIGHT, revealLeftX: WHOLE_LEFT },
  ...sweep(LEAVE, 'revealLeftX', { opacity: 1, revealX: WHOLE_RIGHT }),
  {
    t: LEAVE + SWEEP_MS + 1,
    opacity: 0,
    revealX: WHOLE_RIGHT,
    revealLeftX: ROW_END,
  },
  { t: ARRIVE - 1, opacity: 0, revealX: FLAG_START, revealLeftX: WHOLE_LEFT },
  ...sweep(ARRIVE, 'revealX', { opacity: 1, revealLeftX: WHOLE_LEFT }),
  {
    t: ARRIVE + FLASH_MS,
    opacity: 1,
    revealX: WHOLE_RIGHT,
    revealLeftX: WHOLE_LEFT,
  },
];

/** One flash's own course from `start`: its leading edge, then off the end. */
const flashPass = (start: number): DouzeKeyframe[] => {
  const from = { ...FLAG_START, align: 'right' } as const;
  const off = { ...ROW_END, align: 'left', offset: -FLASH_TAIL } as const;

  return [
    { t: start - 1, opacity: 0, x: from },
    { t: start, opacity: 1, x: from, ease: BOX_EASE },
    {
      t: start + BOX_MS,
      opacity: 1,
      x: { ...FLAG_EDGE, align: 'right' },
      ease: ROW_EASE,
    },
    {
      t: start + SWEEP_MS,
      opacity: 1,
      x: { ...ROW_END, align: 'right' },
      ease: OFF_EASE,
    },
    // The core's back edge at the row's end: only the soft tail is left.
    { t: start + FLASH_MS, opacity: 1, x: off },
    { t: start + FLASH_MS + 70, opacity: 0, x: off },
  ];
};

const flashes = (...starts: number[]): DouzeKeyframe[] => [
  { t: 0, opacity: 0, x: { ...FLAG_START, align: 'right' } },
  ...starts.flatMap(flashPass),
];

/** Glitter in a flash's wake: at its thickest just behind it, gone 1 s on. */
const glitterBurst = (start: number): DouzeKeyframe[] => [
  { t: start - 1, opacity: 0 },
  { t: start, opacity: 1 },
  { t: start + FLASH_MS + 60, opacity: 1, ease: 'ease-in' },
  { t: start + 1030, opacity: 0 },
];

/** Only the passed track's window (its opacity is the layer's own). */
const windowOnly = (edge: DouzeKeyframe[]): DouzeKeyframe[] =>
  edge
    .filter((frame) => frame.revealX !== undefined)
    .map(({ t, revealX, revealLeftX, ease }) => ({
      t,
      revealX,
      ...(revealLeftX !== undefined && { revealLeftX }),
      ...(ease !== undefined && { ease }),
    }));

/**
 * The row's magenta: the box's colour deepened, a little lighter at the
 * top and darker at the bottom (sampled: #93028f, #86038b, #7a017a).
 */
const ROW_FILL =
  'linear-gradient(180deg, color-mix(in srgb, var(--douze-c1) 25%, var(--douze-shade)) 0%, var(--douze-shade) 55%, color-mix(in srgb, var(--douze-shade) 88%, black) 100%)';

const glitterPainter = (density: number, seed: number): DouzePainter => ({
  type: 'glitter',
  colors: ['var(--douze-glow)', '#ffffff'],
  density,
  size: 0.07,
  twinkleMs: 240,
  seed,
});

const glitter = (
  id: string,
  keyframes: DouzeKeyframe[],
  clipTo: 'row' | 'strip',
  from: Placement,
): DouzeLayer => ({
  id,
  group: 'sparkles',
  intensity: 'glow',
  heavy: true,
  kind: 'canvas',
  clipTo,
  box: { anchor: 'row', left: from },
  painter: glitterPainter(70, 2016),
  keyframes,
});

/**
 * Everything but the flash, for one case: the magenta, the box's copy, the
 * glitter and the text over the magenta, on square rows and on pill rows.
 */
const rowLayers = ({
  when,
  suffix,
  square,
  pill,
  glitterAt,
  boxOutAt,
}: {
  when: DouzeRowMove;
  suffix: string;
  square: DouzeKeyframe[];
  pill: DouzeKeyframe[];
  glitterAt: number[];
  boxOutAt: number;
}): DouzeLayer[] => {
  const bursts = [{ t: 0, opacity: 0 }, ...glitterAt.flatMap(glitterBurst)];

  return [
    // Square rows: the magenta from the box's edge (a pixel under it, so
    // no seam shows) to the row's end, over the total too. A 12 box beside
    // the total (a custom theme's choice) isn't cut out: the box's copy
    // covers it (a cut left a seam between the two).
    {
      id: `fill${suffix}`,
      when,
      layout: 'square',
      kind: 'rect',
      fill: ROW_FILL,
      clipTo: 'row',
      aroundFlag: true,
      box: { anchor: 'row', left: { ...FILL_START, offsetRh: -0.03 } },
      keyframes: square,
    },
    // The 12 box turns magenta as it lands, and back at the end. Where the
    // row goes, the box stays.
    {
      id: `box${suffix}`,
      when,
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
        { t: boxOutAt - BOX_FADE_MS, opacity: 1 },
        { t: boxOutAt, opacity: 0 },
      ],
    },
    // Over the box and the row, as the broadcast's.
    {
      ...glitter(
        `glitter${suffix}`,
        [...windowOnly(square), ...bursts],
        'row',
        FLAG_START,
      ),
      when,
      layout: 'square',
    },
    // The name and the total's number over the magenta (the total's copy
    // keeps counting up; its own box is left out, so the glitter shows
    // over it too).
    {
      id: `name${suffix}`,
      when,
      layout: 'square',
      kind: 'clone',
      source: 'name',
      paint: { text: 'var(--douze-ink)' },
      box: { anchor: 'name' },
      keyframes: square,
    },
    {
      id: `total${suffix}`,
      when,
      layout: 'square',
      kind: 'clone',
      source: 'total',
      paint: { fill: 'transparent', text: 'var(--douze-ink)' },
      clipTo: 'row',
      box: { anchor: 'total' },
      keyframes: square,
    },

    // Pill rows (a custom theme's): the strip only, in its own shape; the
    // points lie under its round end and stay as they are.
    {
      id: `stripFill${suffix}`,
      when,
      layout: 'rounded',
      kind: 'rect',
      fill: ROW_FILL,
      clipTo: 'strip',
      aroundFlag: true,
      box: { anchor: 'strip', left: { ...FILL_START, offsetRh: -0.03 } },
      keyframes: pill,
    },
    {
      ...glitter(
        `stripGlitter${suffix}`,
        [...windowOnly(pill), ...bursts],
        'strip',
        FILL_START,
      ),
      aroundFlag: true,
      when,
      layout: 'rounded',
    },
    {
      id: `stripName${suffix}`,
      when,
      layout: 'rounded',
      kind: 'clone',
      source: 'name',
      paint: { text: 'var(--douze-ink)' },
      box: { anchor: 'name' },
      keyframes: pill,
    },
  ];
};

/**
 * The glitter the second flash leaves where the row was (and on the box):
 * shown behind the flash, then dying down, the row's end last. Measured on
 * the Armenia clip: thin over the row and the box until about 0.8 s after
 * the flash, thick over the row's last third until about 1.25 s.
 */
const trailFrames = (holdMs: number, goneMs: number): DouzeKeyframe[] => [
  { t: 0, opacity: 0, revealX: FLAG_START },
  { t: LEAVE - 1, opacity: 0, revealX: FLAG_START },
  ...sweep(LEAVE, 'revealX', { opacity: 1 }),
  { t: LEAVE + holdMs, opacity: 1, revealX: ROW_END, ease: 'ease-in' },
  { t: LEAVE + goneMs, opacity: 0, revealX: ROW_END },
];

const trail = (
  id: string,
  density: number,
  box: DouzeLayer['box'],
  keyframes: DouzeKeyframe[],
) =>
  ({
    id,
    when: 'moves',
    group: 'sparkles',
    intensity: 'glow',
    heavy: true,
    kind: 'canvas',
    clipTo: 'row',
    box,
    painter: glitterPainter(density, 2017 + density),
    keyframes,
  } satisfies DouzeLayer);

export const year2016Douze: DouzeAnimationSpec = {
  id: 'year2016',
  durationMs: END_AGAIN,
  // Plays where the row is; a row that moves is taken away and brought
  // back at its new place.
  reorder: 'during',
  moveAtMs: MOVE_AT,
  parts: ['sparkles'],
  // With theme colours the magenta is the theme's douze colour.
  themeColors: ['douzePointsBg'],
  palette: {
    // Sampled from the broadcast: the box's magenta, the row's (deeper),
    // the glitter's pink and the white text.
    c1: '#cf00be',
    shade: '#86038b',
    glow: '#ffb3ef',
    ink: '#ffffff',
  },
  layers: [
    // The row itself, where it moves (the overlay's copies stay).
    {
      id: 'row',
      when: 'moves',
      kind: 'part',
      part: 'row',
      box: { anchor: 'row' },
      keyframes: ROW_GOES,
    },
    ...rowLayers({
      when: 'stays',
      suffix: '',
      square: passed(ROW_END),
      pill: passed(STRIP_END),
      glitterAt: [FLASH_START],
      boxOutAt: END,
    }),
    ...rowLayers({
      when: 'moves',
      suffix: 'Moving',
      square: passedMoving(ROW_END),
      pill: passedMoving(STRIP_END),
      glitterAt: [FLASH_START, ARRIVE],
      boxOutAt: END_AGAIN,
    }),
    // Where the row was: thin over it all and the box.
    trail(
      'trail',
      35,
      { anchor: 'row', left: FLAG_START },
      trailFrames(450, 950),
    ),
    // Thicker toward the end in two steps, so no edge shows.
    trail(
      'trailMid',
      40,
      { anchor: 'row', x: 0.5, w: 0.5 },
      trailFrames(600, 1100),
    ),
    trail(
      'trailEnd',
      60,
      { anchor: 'row', x: 0.76, w: 0.24 },
      trailFrames(700, 1250),
    ),
    // A pill row's 12 box (at its end, under the strip) stays while the
    // row is gone: shown from under the second flash's core to the third's.
    {
      id: 'pillBox',
      when: 'moves',
      layout: 'rounded',
      kind: 'clone',
      source: 'lastPoints',
      clipTo: 'row',
      // Without the part that lies under the total's round end.
      cutBy: ['total'],
      box: { anchor: 'lastPoints' },
      keyframes: [
        { t: 0, opacity: 0 },
        { t: LEAVE + SWEEP_MS - 1, opacity: 0 },
        { t: LEAVE + SWEEP_MS, opacity: 1 },
        { t: ARRIVE + SWEEP_MS, opacity: 1 },
        { t: ARRIVE + SWEEP_MS + 1, opacity: 0 },
      ],
    },

    // Both layouts: the white flash over everything, the row's shape.
    ...(
      [
        ['flash', 'stays', flashes(FLASH_START)],
        ['flashMoving', 'moves', flashes(FLASH_START, LEAVE, ARRIVE)],
      ] as const
    ).map(
      ([id, when, keyframes]): DouzeLayer => ({
        id,
        when,
        kind: 'rect',
        fill: `linear-gradient(90deg, rgba(255,255,255,0) 0%, #ffffff ${Math.round(
          (FLASH_TAIL / FLASH_W) * 100,
        )}%, #ffffff 100%)`,
        clipTo: 'row',
        box: { anchor: 'row', w: FLASH_W },
        keyframes,
      }),
    ),
  ],
};
