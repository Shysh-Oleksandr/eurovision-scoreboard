import { presentationTimings } from '@/lowerPoints/timings';

/*
 * How long the results so far stay (docs/results-so-far.md §3), once their
 * rows are in.
 */

/** `contenders`: "Who can still win?" (docs/contenders.md). */
export type ResultsKind = 'during' | 'stop' | 'contenders';

const HOLD_MS = 3000;
const HOLD_PER_ROW_MS = 100;
/** More to read on each of the contenders' rows. */
const CONTENDERS_HOLD_MS = 4000;
/** The pause between two awards at a presentation's default speed. */
const DEFAULT_STEP_MS = 2500;
const MIN_HOLD_MS: Record<ResultsKind, number> = {
  during: 1500,
  stop: 2000,
  contenders: 2500,
};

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
  const holdMs =
    (kind === 'contenders' ? CONTENDERS_HOLD_MS : HOLD_MS) +
    rowCount * HOLD_PER_ROW_MS;

  if (stepMs === null) return { speed: 1, holdMs };

  return {
    speed: presentationTimings(stepMs).speed,
    holdMs: Math.max(MIN_HOLD_MS[kind], holdMs + stepMs - DEFAULT_STEP_MS),
  };
};

/** A country's televote points count up and its row moves in this. */
const TELEVOTE_MOVE_MS = 2600;
const MIN_TELEVOTE_MOVE_MS = 1600;

/** From televote points to the contenders; a fast presentation waits less. */
export const getTelevoteSettleMs = (stepMs: number | null) =>
  Math.min(
    TELEVOTE_MOVE_MS,
    Math.max(MIN_TELEVOTE_MOVE_MS, stepMs ?? TELEVOTE_MOVE_MS),
  );
