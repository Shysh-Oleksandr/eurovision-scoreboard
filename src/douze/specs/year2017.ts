import type { DouzeAnimationSpec, DouzeKeyframe, DouzeX } from '../model';

/**
 * The 2017 douze: as the 12 box lands on the flag, red fills the row from
 * the box's edge to the row's end, and the row stays red. Read from two
 * broadcast clips (Greece and Portugal, the fill's edge measured per frame:
 * the same in both); the breakdown lives in the local issue tracker
 * (.scratch/douze-animations/2016-2019/).
 *
 * Built on the board's own last points over the flag (the 2017 theme's
 * `lastPointsPosition: 'flagFlip'`): the app drops the 12 box onto the flag
 * and folds it back to the flag about a second later, as the broadcast
 * does, so the spec only draws the fill. Two changes from the broadcast:
 * - The broadcast flies the box in from a points bank under the board,
 *   which the app doesn't have: the box drops in place (300 ms) and the
 *   fill starts once it's down.
 * - The broadcast's row stays red until the next jury, and climbs while
 *   red. Here the animation ends by itself (the owner's choice): the red
 *   drains back into the box, and the row climbs afterwards
 *   (`reorder: 'after'`), about when the broadcast's does.
 *
 * One colour, `c1` (the theme's douze colour with theme colours), with text
 * on it in `ink`.
 *
 * A small or round flag, and the box over it, leaves the row showing round
 * it: there the red starts at the row's left edge and runs round the flag.
 */

/** The app's own box drops onto the flag this long (useAnimatePoints). */
const LANDED = 300;

/**
 * Measured on both clips, frame by frame: 19, 36, 51, 64, 75, 84, 91, 96
 * and 99 % of the way at 33, 67, 117, 150, 200, 233, 267, 317 and 350 ms
 * after the box lands. A fitted Bézier from 10 ms on, within 2 % of every
 * frame.
 */
const FILL_START = LANDED + 10;
const FILL_MS = 360;
const FILL_EASE = 'cubic-bezier(0.05, 0.35, 0.65, 1)';

/**
 * When the red drains back into the box, the way it came (ease-in quad,
 * the fill's own curve backwards), ending when the broadcast's row climbs
 * (about 2.25 s). The broadcast's red stays until the next jury; a
 * crossfade turned the row purple on the way and showed the total's shape.
 */
const EXIT = 1850;
const DRAIN_MS = 400;
const DRAIN_EASE = 'cubic-bezier(0.333, 0, 0.667, 0.333)';

/** The box's edge, or the row's start when the flag (and the box) is small. */
const FLAG_EDGE: DouzeX = { on: 'flag', at: 'fill' };
const ROW_END: DouzeX = { on: 'row', at: 'right' };
/** On pill rows the red stays in the strip, whose round end lies before the row's. */
const STRIP_END: DouzeX = { on: 'strip', at: 'right' };

/** The red's edge, shared by the fill and the copies over it. */
const fillEdge = (end: DouzeX): DouzeKeyframe[] => [
  { t: 0, opacity: 0, revealX: FLAG_EDGE },
  { t: FILL_START - 1, opacity: 0 },
  { t: FILL_START, opacity: 1, revealX: FLAG_EDGE, ease: FILL_EASE },
  { t: FILL_START + FILL_MS, revealX: end },
  { t: EXIT, revealX: end, ease: DRAIN_EASE },
  { t: EXIT + DRAIN_MS, opacity: 1, revealX: FLAG_EDGE },
  { t: EXIT + DRAIN_MS + 1, opacity: 0 },
];

const SQUARE_EDGE = fillEdge(ROW_END);
const PILL_EDGE = fillEdge(STRIP_END);

export const year2017Douze: DouzeAnimationSpec = {
  id: 'year2017',
  durationMs: EXIT + DRAIN_MS + 1,
  // Plays where the row is; the row climbs once the red has drained.
  reorder: 'after',
  // With theme colours the red is the theme's douze colour.
  themeColors: ['douzePointsBg'],
  palette: {
    // The broadcast's red and its white text, sampled from the filled row.
    c1: '#df2645',
    ink: '#ffffff',
  },
  layers: [
    // Square rows: the red, from the flag's edge (a pixel under the box, so
    // no seam shows between them) to the row's end, over the total too. A
    // 12 box beside the total (a custom theme's choice) is cut out of it
    // and keeps its own look.
    {
      id: 'fill',
      layout: 'square',
      kind: 'rect',
      fill: 'var(--douze-c1)',
      clipTo: 'row',
      cutBy: ['lastPoints'],
      aroundFlag: true,
      box: { anchor: 'row', left: { ...FLAG_EDGE, offsetRh: -0.03 } },
      keyframes: SQUARE_EDGE,
    },
    // The name and the total over the red, on its edge. The total's copy,
    // red too, keeps counting up with the real one, and its curved edge
    // lies over a 12 box beside it as the real one does.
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
      paint: { fill: 'var(--douze-c1)', text: 'var(--douze-ink)' },
      clipTo: 'row',
      box: { anchor: 'total' },
      keyframes: SQUARE_EDGE,
    },

    // Pill rows (a custom theme's): the strip only, in its own shape. The
    // points lie under its round end and stay as they are.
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
      id: 'stripName',
      layout: 'rounded',
      kind: 'clone',
      source: 'name',
      paint: { text: 'var(--douze-ink)' },
      box: { anchor: 'name' },
      keyframes: PILL_EDGE,
    },
  ],
};
