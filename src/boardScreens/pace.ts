/** The presentation's speed slider, in seconds taken off the slowest pause. */
export const MIN_SPEED_SECONDS = 0.5;
export const MAX_SPEED_SECONDS = 7.5;

/** A presentation's pause between two awards that aren't animated. */
export const getStepMs = (speedSeconds: number) =>
  Math.max(MIN_SPEED_SECONDS, MAX_SPEED_SECONDS - speedSeconds) * 1000;
