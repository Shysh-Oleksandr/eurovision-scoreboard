import { getDouzeMoveDelayMs } from '@/douze/registry';
import type { ThemeSpecifics } from '@/theme/types';

/*
 * When the popups during the vote come and how long they stay
 * (docs/vote-popups.md §2).
 */

/** The new leader's popup by hand, and in a presentation by default. */
const LEADER_MS = 3000;
const MIN_LEADER_MS = 1500;
/** A presentation's pause between two awards at its default speed, … */
const DEFAULT_STEP_MS = 2500;
/** … and at its fastest. */
const MIN_STEP_MS = 500;

/** The 12's popup: this long after the 12, for this long. */
export const DOUZE_DELAY_MS = 450;
export const DOUZE_POPUP_MS = 2000;

/** `stepMs`: a presentation's pause between two awards, or null by hand. */
export const getLeaderMs = (stepMs: number | null) => {
  if (stepMs === null) return LEADER_MS;

  const pace = (stepMs - MIN_STEP_MS) / (DEFAULT_STEP_MS - MIN_STEP_MS);

  return Math.round(
    MIN_LEADER_MS +
      (LEADER_MS - MIN_LEADER_MS) * Math.min(1, Math.max(0, pace)),
  );
};

/** The rows' own move, once it starts (`useBoardAnimations`, `Board`). */
export const BOARD_MOVE_MS = { teleport: 1050, flip: 800 };
/**
 * Lower values land without a big animation: the board moves after half a
 * second, or a little later when they come from their list
 * (`getLandingDelayMs`).
 */
const LANDED_MS = 1100;

/** From a voter's last points until the rows stand in their new places. */
export const getSettleMs = (
  hasDouze: boolean,
  {
    boardAnimationMode,
    douzePointsAnimationMode,
    douzeOptions,
  }: Pick<
    ThemeSpecifics,
    'boardAnimationMode' | 'douzePointsAnimationMode' | 'douzeOptions'
  >,
) =>
  (hasDouze
    ? getDouzeMoveDelayMs(
        douzePointsAnimationMode,
        douzeOptions,
        boardAnimationMode,
      )
    : LANDED_MS) +
  BOARD_MOVE_MS[boardAnimationMode === 'flip' ? 'flip' : 'teleport'];

/** Presses that came in quickly queue the board's moves: no longer than this. */
export const MAX_SETTLE_WAIT_MS = 5000;
