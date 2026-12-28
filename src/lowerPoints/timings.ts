/*
 * The pace of the lower points' list (docs/lower-points-list.md §3).
 */

export interface ListTimings {
  /** The entrance's speed: 1 as designed, more is faster. */
  speed: number;
  /** The pause after the last row. */
  holdMs: number;
  /** The board stands in its old order this long once the points land. */
  landedMs: number;
}

/** The board fades out this long before the first row comes in. */
export const LIST_LEAD_MS = 180;
/** From the rows' move to the 12 that Random's whole vote gives by itself. */
export const DOUZE_AFTER_MOVE_MS = 2000;
const HOLD_MS = 2500;
const LANDED_MS = 1100;
/** Fast presentations: still long enough to read. */
const MIN_HOLD_MS = 1000;
/** Nine rows in 1.2 s instead of 2.5. */
const MAX_SPEED = 2500 / 1200;

export const RANDOM_TIMINGS: ListTimings = {
  speed: 1,
  holdMs: HOLD_MS,
  landedMs: LANDED_MS,
};

/** `stepMs`: a presentation's pause between two awards (its speed slider). */
export const presentationTimings = (stepMs: number): ListTimings => {
  const pace = Math.min(1, Math.max(0, stepMs / HOLD_MS));

  return {
    speed: 1 + (MAX_SPEED - 1) * (1 - pace),
    holdMs: Math.max(MIN_HOLD_MS, stepMs),
    // The rows have moved by the next award.
    landedMs: Math.min(LANDED_MS, Math.max(300, stepMs * 0.44)),
  };
};
