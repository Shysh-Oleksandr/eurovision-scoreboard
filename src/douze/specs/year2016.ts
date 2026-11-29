import type {
  DouzeAnimationSpec,
  DouzeKeyframe,
  DouzeLayer,
  DouzeX,
} from '../model';

/**
 * The 2016 douze: the 12 box over the flag turns magenta, a white flash
 * runs across it, slowly, and on across the row, fast, leaving the row
 * deep magenta and full of pink glitter, which dies down. Read from two
 * broadcast clips (Armenia and Australia, the flash's edges measured per
 * frame: the same in both); the breakdown lives in the local issue tracker
 * (.scratch/douze-animations/2016-2019/).
 *
 * Built on the board's own last points over the flag (the 2016 theme's
 * `lastPointsPosition: 'flag'`), as 2017 and 2018 are. Changes from the
 * broadcast:
 * - The broadcast flies the 12 box up from a points bank under the board,
 *   already magenta. The app drops its box in place (300 ms) in the
 *   theme's last-points colour, and this copy lights it magenta as it
 *   lands.
 * - The broadcast's row stays magenta until the board moves it (its own
 *   white wipe, the 2016 board's) and on until the next jury. Here the
 *   magenta drains back into the box by itself (the owner's choice, as
 *   2017 and 2018), the box fades back to its own colour, and the row
 *   climbs afterwards (`reorder: 'after'`).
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
/** Its white core runs on off the row's end (the trailing edge: 85 % → gone). */
const OFF_MS = 190;
const OFF_EASE = 'cubic-bezier(0.4, 0.7, 0.7, 0.65)';
const AT_BOX = FLASH_START + BOX_MS;
const AT_END = AT_BOX + ROW_MS;
const OFF = AT_END + OFF_MS;

/**
 * The flash: a white core 0.15 row widths long behind a hard leading edge,
 * with a soft tail 0.12 long fading into the magenta.
 */
const FLASH_W = 0.27;
const FLASH_TAIL = 0.12;

/**
 * When the magenta drains back into the box (ease-in quad, as 2017 and
 * 2018), and the box's magenta fades back to the theme's.
 */
const EXIT = 1550;
const DRAIN_MS = 400;
const DRAIN_EASE = 'cubic-bezier(0.333, 0, 0.667, 0.333)';
const BOX_FADE_MS = 250;
const END = EXIT + DRAIN_MS + BOX_FADE_MS;

type Placement = Exclude<DouzeX, number>;

const FLAG_START: Placement = { on: 'flag', at: 'left' };
const FLAG_EDGE: Placement = { on: 'flag', at: 'right' };
const ROW_END: Placement = { on: 'row', at: 'right' };
/** On pill rows the magenta stays in the strip, whose round end lies before the row's. */
const STRIP_END: Placement = { on: 'strip', at: 'right' };

/**
 * What the flash has passed: shown up to its leading edge, so the magenta
 * comes in under its white. Keyframes share the flash's times, so each
 * eased stretch moves one thing.
 */
const passed = (drainFrom: Placement): DouzeKeyframe[] => [
  { t: 0, opacity: 0, revealX: FLAG_START },
  { t: FLASH_START - 1, opacity: 0 },
  { t: FLASH_START, opacity: 1, revealX: FLAG_START, ease: BOX_EASE },
  { t: AT_BOX, revealX: FLAG_EDGE, ease: ROW_EASE },
  { t: AT_END, revealX: ROW_END },
  // A pill row's strip ends before the row: drain from there (the jump is
  // past the strip, hidden).
  { t: EXIT - 1, revealX: ROW_END },
  { t: EXIT, revealX: drainFrom, ease: DRAIN_EASE },
  { t: EXIT + DRAIN_MS, opacity: 1, revealX: FLAG_EDGE },
  { t: EXIT + DRAIN_MS + 1, opacity: 0 },
];

const SQUARE_PASSED = passed(ROW_END);
const PILL_PASSED = passed(STRIP_END);

/** The flash's own course: its leading edge as above, then off the end. */
const FLASH: DouzeKeyframe[] = [
  { t: 0, opacity: 0, x: { ...FLAG_START, align: 'right' } },
  { t: FLASH_START - 1, opacity: 0 },
  {
    t: FLASH_START,
    opacity: 1,
    x: { ...FLAG_START, align: 'right' },
    ease: BOX_EASE,
  },
  { t: AT_BOX, x: { ...FLAG_EDGE, align: 'right' }, ease: ROW_EASE },
  { t: AT_END, x: { ...ROW_END, align: 'right' }, ease: OFF_EASE },
  // The core's back edge at the row's end: only the soft tail is left.
  {
    t: OFF,
    opacity: 1,
    x: { ...ROW_END, align: 'left', offset: -FLASH_TAIL },
  },
  { t: OFF + 70, opacity: 0 },
];

/** Glitter in the flash's wake: at its thickest just behind it, gone by 1.4 s. */
const GLITTER: DouzeKeyframe[] = [
  { t: 0, opacity: 0 },
  { t: FLASH_START - 1, opacity: 0 },
  { t: FLASH_START, opacity: 1 },
  { t: OFF + 60, opacity: 1, ease: 'ease-in' },
  { t: 1400, opacity: 0 },
];

/** Only the passed edge's course (its opacity is the layer's own). */
const revealOnly = (edge: DouzeKeyframe[]): DouzeKeyframe[] =>
  edge
    .filter((frame) => frame.revealX !== undefined)
    .map(({ t, revealX, ease }) => ({ t, revealX, ease }));

/**
 * The row's magenta: the box's colour deepened, a little lighter at the
 * top and darker at the bottom (sampled: #93028f, #86038b, #7a017a).
 */
const ROW_FILL =
  'linear-gradient(180deg, color-mix(in srgb, var(--douze-c1) 25%, var(--douze-shade)) 0%, var(--douze-shade) 55%, color-mix(in srgb, var(--douze-shade) 88%, black) 100%)';

const glitter = (
  id: string,
  edge: DouzeKeyframe[],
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
  painter: {
    type: 'glitter',
    colors: ['var(--douze-glow)', '#ffffff'],
    density: 70,
    size: 0.07,
    twinkleMs: 240,
    seed: 2016,
  },
  keyframes: [...revealOnly(edge), ...GLITTER],
});

export const year2016Douze: DouzeAnimationSpec = {
  id: 'year2016',
  durationMs: END,
  // Plays where the row is; the row climbs once the magenta has drained.
  reorder: 'after',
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
    // Square rows: the magenta from the box's edge (a pixel under it, so
    // no seam shows) to the row's end, over the total too. A 12 box beside
    // the total (a custom theme's choice) isn't cut out: the box's copy
    // covers it (a cut left a seam between the two).
    {
      id: 'fill',
      layout: 'square',
      kind: 'rect',
      fill: ROW_FILL,
      clipTo: 'row',
      box: { anchor: 'row', left: { ...FLAG_EDGE, offsetRh: -0.03 } },
      keyframes: SQUARE_PASSED,
    },
    // The 12 box turns magenta as it lands, and back at the end.
    {
      id: 'box',
      layout: 'square',
      kind: 'clone',
      source: 'lastPoints',
      paint: { fill: 'var(--douze-c1)', text: 'var(--douze-ink)' },
      clipTo: 'row',
      box: { anchor: 'lastPoints' },
      keyframes: [
        { t: 0, opacity: 0 },
        { t: LANDED - 60, opacity: 0, ease: 'ease-out' },
        { t: LANDED + 40, opacity: 1 },
        { t: EXIT + DRAIN_MS, opacity: 1 },
        { t: END, opacity: 0 },
      ],
    },
    // Over the box and the row, as the broadcast's.
    {
      ...glitter('glitter', SQUARE_PASSED, 'row', FLAG_START),
      layout: 'square',
    },
    // The name and the total's number over the magenta (the total's copy
    // keeps counting up; its own box is left out, so the glitter shows
    // over it too).
    {
      id: 'name',
      layout: 'square',
      kind: 'clone',
      source: 'name',
      paint: { text: 'var(--douze-ink)' },
      box: { anchor: 'name' },
      keyframes: SQUARE_PASSED,
    },
    {
      id: 'total',
      layout: 'square',
      kind: 'clone',
      source: 'total',
      paint: { fill: 'transparent', text: 'var(--douze-ink)' },
      clipTo: 'row',
      box: { anchor: 'total' },
      keyframes: SQUARE_PASSED,
    },

    // Pill rows (a custom theme's): the strip only, in its own shape; the
    // points lie under its round end and stay as they are.
    {
      id: 'stripFill',
      layout: 'rounded',
      kind: 'rect',
      fill: ROW_FILL,
      clipTo: 'strip',
      box: { anchor: 'strip', left: { ...FLAG_EDGE, offsetRh: -0.03 } },
      keyframes: PILL_PASSED,
    },
    {
      ...glitter('stripGlitter', PILL_PASSED, 'strip', FLAG_EDGE),
      layout: 'rounded',
    },
    {
      id: 'stripName',
      layout: 'rounded',
      kind: 'clone',
      source: 'name',
      paint: { text: 'var(--douze-ink)' },
      box: { anchor: 'name' },
      keyframes: PILL_PASSED,
    },

    // Both layouts: the white flash over everything, the row's shape.
    {
      id: 'flash',
      kind: 'rect',
      fill: `linear-gradient(90deg, rgba(255,255,255,0) 0%, #ffffff ${Math.round(
        (FLASH_TAIL / FLASH_W) * 100,
      )}%, #ffffff 100%)`,
      clipTo: 'row',
      box: { anchor: 'row', w: FLASH_W },
      keyframes: FLASH,
    },
  ],
};
