import type { EventStage } from '@/models';
import type { ScoreboardState } from '@/state/scoreboard/types';
import type { VoteChannel } from '@/state/scoreboard/voterChannels';

/*
 * When "Results so far" shows and how much of the board it holds
 * (docs/results-so-far.md §1, §2). Pure.
 */

/** `settings.resultsSoFar`. `stop`: only after the last jury. */
export type ResultsSoFar = 'off' | 'stop' | 'top3' | 'top5' | 'top10' | 'all';

/** The setting's options, in the order of its dropdown. */
export const RESULTS_SO_FAR_OPTIONS: ResultsSoFar[] = [
  'off',
  'stop',
  'top3',
  'top5',
  'top10',
  'all',
];

export const DEFAULT_RESULTS_SO_FAR: ResultsSoFar = 'top5';

/** A value this version doesn't know (a newer one synced it): the default. */
export const resolveResultsSoFar = (value: unknown): ResultsSoFar =>
  RESULTS_SO_FAR_OPTIONS.includes(value as ResultsSoFar)
    ? (value as ResultsSoFar)
    : DEFAULT_RESULTS_SO_FAR;

const SIZES: Record<ResultsSoFar, number | null> = {
  off: null,
  stop: null,
  top3: 3,
  top5: 5,
  top10: 10,
  all: Infinity,
};

/** How many places show during the vote, or null for none at all. */
export const getResultsSize = (setting: ResultsSoFar) => SIZES[setting];

/**
 * How many show when they're asked for: the setting's, or the default's when
 * it has none during the vote. "Off" then means only when asked.
 */
export const getSizeByHand = (setting: ResultsSoFar): number =>
  getResultsSize(setting) ?? getResultsSize(DEFAULT_RESULTS_SO_FAR)!;

/** Whether they can be asked for: from the vote's first points on. */
export const canShowByHand = (
  stage: EventStage | null | undefined,
  channel: VoteChannel | null,
  { viewedStageId }: Pick<ScoreboardState, 'viewedStageId'>,
): boolean =>
  !!stage &&
  channel !== null &&
  (!viewedStageId || viewedStageId === stage.id) &&
  stage.countries.some(({ points }) => !!points);

/** Fewer voters than this only get the stop. */
const MIN_VOTERS = 8;
/** From this many the results come every `EVERY` voters, not halfway. */
const EVERY_FROM = 16;
const EVERY = 10;
/** Closer to the end they'd take away from the stop. */
const MIN_LEFT = 6;

/** Whether the results show once `voted` of the round's `voters` are done. */
export const isResultsMoment = (voted: number, voters: number): boolean => {
  if (voters < MIN_VOTERS || voted < 1 || voted >= voters) return false;
  if (voters < EVERY_FROM) return voted === Math.floor(voters / 2);

  return voted % EVERY === 0 && voters - voted >= MIN_LEFT;
};
