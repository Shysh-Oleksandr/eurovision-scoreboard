import { presentationTimings } from '@/lowerPoints/timings';

/*
 * How long the results so far stay (docs/results-so-far.md §3), once their
 * rows are in.
 */

export type ResultsKind = 'during' | 'stop';

const HOLD_MS = 3000;
const HOLD_PER_ROW_MS = 100;
/** The pause between two awards at a presentation's default speed. */
const DEFAULT_STEP_MS = 2500;
const MIN_HOLD_MS: Record<ResultsKind, number> = { during: 1500, stop: 2000 };

export interface ResultsTimings {
  /** The entrance's speed: 1 as designed, more is faster. */
  speed: number;
  /** The pause after the last row. The stop waits for a press by hand. */
  holdMs: number;
}

/** `stepMs`: a presentation's pause between two awards, or null by hand. */
export const resultsTimings = (
  kind: ResultsKind,
  rowCount: number,
  stepMs: number | null,
): ResultsTimings => {
  const holdMs = HOLD_MS + rowCount * HOLD_PER_ROW_MS;

  if (stepMs === null) return { speed: 1, holdMs };

  return {
    speed: presentationTimings(stepMs).speed,
    holdMs: Math.max(MIN_HOLD_MS[kind], holdMs + stepMs - DEFAULT_STEP_MS),
  };
};
