import type { Rect } from './snowfall';

/**
 * Lets the board tell the snowfall a row moved (a new leader climbing),
 * without loading the snowfall when winter effects are off. A no-op until
 * `SnowfallAnimation` starts the snow.
 */
type SweepHandler = (from: Rect, to: Rect) => void;

let handler: SweepHandler | null = null;

export const setSnowSweepHandler = (next: SweepHandler | null) => {
  handler = next;
};

/** A row moved from `from` to `to` (viewport rects). */
export const sweepSnow = (from: Rect, to: Rect) => {
  handler?.(from, to);
};
