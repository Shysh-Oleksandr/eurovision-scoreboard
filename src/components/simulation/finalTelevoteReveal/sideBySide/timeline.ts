import {
  evaluateRevealPath,
  planRevealPath,
  revealPathDuration,
} from '../revealPath';

import type { FinalRevealPoints } from '@/state/generalStore';

/** Seconds, at speed 1 where the speed setting applies. */
export const SIDE_TIMING = {
  /** From the last points to the count: the controls step aside first. */
  settle: 0.9,
  /** All at once: the last country's row lights up this soon. */
  litAt: 0.15,
  /** All at once: what the hosts would fill with talk. */
  pause: 2.5,
  /** From the points landing (or a winner's count ending) to the winner. */
  landedVerdict: 1,
  countedVerdict: 0.35,
  /** The light around the winner's box, and a moment after it. */
  light: 1.15,
  after: 0.4,
} as const;

const T = SIDE_TIMING;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** `waiting`, then `lit` (all at once only), then `points`, then `verdict`. */
export type SidePhase = 'waiting' | 'lit' | 'points' | 'verdict';

export interface SideTimelineInput {
  way: FinalRevealPoints;
  /** The televote that wins, and the one the last country got. */
  needed: number;
  received: number;
  speed: number;
  linear: boolean;
  random?: () => number;
}

/** Times are seconds since the last points were given. */
export interface SideTimeline {
  isWinner: boolean;
  /** The count starts, or the points land. */
  pointsAt: number;
  /** The result is certain: the crossing, the landing, or the verdict. */
  outcomeAt: number;
  /** The winner is marked. */
  verdictAt: number;
  endAt: number;
  phaseAt: (t: number) => SidePhase;
  /** Televote points shown, or null before any. */
  gainedAt: (t: number) => number | null;
  /** How near the winning total, 0 to 1 (the heartbeat). */
  closenessAt: (t: number) => number;
}

/**
 * The whole reveal as functions of time. Nothing before `outcomeAt` may
 * depend on who wins: the count is the Ladder's and Bar's climb, drawn
 * without the result (`revealPath.ts`), and the pause is one length.
 */
export const planSideTimeline = ({
  way,
  needed: neededPoints,
  received,
  speed,
  linear,
  random,
}: SideTimelineInput): SideTimeline => {
  const pace = clamp(speed || 1, 0.25, 4);
  const needed = Math.max(1, neededPoints);
  const isWinner = received >= needed;
  const finish = (verdictAt: number) => verdictAt + T.light + T.after;

  if (way === 'once') {
    const pointsAt = T.settle + T.pause / pace;
    const verdictAt = pointsAt + T.landedVerdict / pace;

    return {
      isWinner,
      pointsAt,
      outcomeAt: pointsAt,
      verdictAt,
      endAt: finish(verdictAt),
      phaseAt: (t) => {
        if (t >= verdictAt) return 'verdict';
        if (t >= pointsAt) return 'points';

        return t >= T.litAt ? 'lit' : 'waiting';
      },
      gainedAt: (t) => (t >= pointsAt ? received : null),
      closenessAt: () => 0.4,
    };
  }

  const { path, verdictHold } = planRevealPath({
    pointsNeeded: needed,
    receivedPoints: received,
    speed: pace,
    linear,
    random,
  });
  const pointsAt = T.settle;
  const climb = revealPathDuration(path);
  // As on the Ladder: past the winning total the count runs on quickly.
  const rest = received - needed;
  const run = isWinner ? clamp(0.73 + 0.03 * rest, 0.8, 2.4) / pace : 0;
  const climbedAt = pointsAt + climb;
  const verdictAt =
    climbedAt + (isWinner ? run + T.countedVerdict / pace : verdictHold);

  return {
    isWinner,
    pointsAt,
    outcomeAt: isWinner ? climbedAt : verdictAt,
    verdictAt,
    endAt: finish(verdictAt),
    phaseAt: (t) => {
      if (t >= verdictAt) return 'verdict';

      return t >= pointsAt ? 'points' : 'waiting';
    },
    gainedAt: (t) => {
      if (t < pointsAt) return null;
      if (t >= climbedAt) {
        if (!isWinner) return received;
        const left = 1 - clamp((t - climbedAt) / run, 0, 1);

        return needed + Math.round(rest * (1 - left * left));
      }

      return Math.min(
        needed,
        received,
        Math.floor(
          evaluateRevealPath(path, t - pointsAt).value * needed + 1e-6,
        ),
      );
    },
    closenessAt: (t) =>
      clamp(evaluateRevealPath(path, Math.max(0, t - pointsAt)).value, 0, 1),
  };
};
