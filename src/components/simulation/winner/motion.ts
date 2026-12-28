/*
 * The winner popup's motion: every moving part is a function of the time
 * since it opened, so any frame can be drawn on its own (reduced motion
 * draws the last one). docs/winner-popup.md §3.
 */

export const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value));

/** How far `t` is from `from` to `to`, 0–1. */
export const progress = (t: number, from: number, to: number) =>
  clamp((t - from) / (to - from));

/** Fast start, soft landing. */
export const easeOut = (value: number) => 1 - (1 - clamp(value)) ** 4;

/**
 * 1 → 0 like something heavy let go: it passes 0 once, a little, and
 * settles. `damping` calms it, `speed` is its pace (rad/s).
 */
export const swing = (t: number, damping: number, speed: number) => {
  if (t <= 0) return 1;

  const s = t / 1000;

  return (
    Math.exp(-damping * s) *
    (Math.cos(speed * s) + (damping / speed) * Math.sin(speed * s))
  );
};

/** Everything has settled by now; only the cloth still waves. */
export const SETTLED_MS = 3000;
