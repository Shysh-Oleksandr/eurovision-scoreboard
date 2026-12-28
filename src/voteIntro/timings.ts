import type { VoteIntroLook } from './looks';

/*
 * The intro's pace (docs/vote-intro.md §3), at speed 1.
 */

interface LookTimes {
  /** From here the look leaves, and what follows may come in under it. */
  exitMs: number;
  /** All of it, the way out included. */
  totalMs: number;
}

export const LOOK_TIMES: Record<VoteIntroLook, LookTimes> = {
  bands: { exitMs: 1480, totalMs: 2040 },
  heart: { exitMs: 1500, totalMs: 2040 },
};

/** Fast presentations play it in 1.2 s instead of 2. */
const MAX_SPEED = 2 / 1.2;
/** A presentation's step at the default speed, and at the fastest. */
const DEFAULT_STEP_MS = 2500;
const FASTEST_STEP_MS = 500;

/** 1 at the default speed and slower, 0 at the fastest. */
export const getPresentationPace = (stepMs: number): number =>
  Math.min(
    1,
    Math.max(
      0,
      (stepMs - FASTEST_STEP_MS) / (DEFAULT_STEP_MS - FASTEST_STEP_MS),
    ),
  );

/**
 * `stepMs`: a presentation's pause between two awards (its speed slider), or
 * null outside of one. Slower presentations don't slow the intro down.
 */
export const getIntroSpeed = (stepMs: number | null): number =>
  stepMs === null ? 1 : 1 + (MAX_SPEED - 1) * (1 - getPresentationPace(stepMs));

/** With no list to follow, the board is back this long before the points. */
export const BOARD_BACK_MS = 900;
/** Taken away before its end (Pause, Undo), it fades out over this. */
export const DROP_MS = 180;
