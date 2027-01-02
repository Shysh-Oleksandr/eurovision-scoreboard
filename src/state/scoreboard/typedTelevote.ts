import { Country, EventStage, StageVotingMode } from '../../models';

import { sumBallots } from './boardBallots';
import type { CountryPoints, StageVotes } from './types';

/*
 * Televote points typed in during a show have no ballots behind them: the
 * board's totals are all there is, while the stage keeps the ballots drawn
 * before it. Watching the contest again gives these totals instead of what
 * the ballots add up to (docs/final-televote-reveal.md).
 */

/** Entry code → its televote points, for the entries the board had settled. */
export type TypedTelevote = Record<string, number>;

/** By stage id; a stage whose ballots are the board's isn't in it. */
export type TypedTelevoteByStage = Record<string, TypedTelevote>;

// Points can be decimals (custom points systems); sums drift.
const EPSILON = 1e-6;

const hasTelevote = (stage: Pick<EventStage, 'votingMode'>) =>
  stage.votingMode === StageVotingMode.JURY_AND_TELEVOTE ||
  stage.votingMode === StageVotingMode.TELEVOTE_ONLY;

/**
 * The televote points of a saved stage, when they aren't what its ballots
 * add up to. Only entries that had theirs count (all of them once the stage
 * is over), so a stage saved halfway goes on with its ballots. Null when
 * every one of them matches.
 */
export const readTypedTelevote = (
  stage: Pick<EventStage, 'votingMode' | 'isOver'>,
  countries: readonly Pick<
    Country,
    'code' | 'televotePoints' | 'isVotingFinished'
  >[],
  votes: Partial<StageVotes> | null | undefined,
): TypedTelevote | null => {
  if (!hasTelevote(stage)) return null;

  const sums = sumBallots(votes?.televote);
  const settled = countries.filter((c) => stage.isOver || c.isVotingFinished);
  const isTyped = settled.some(
    (c) => Math.abs((sums.get(c.code) ?? 0) - c.televotePoints) >= EPSILON,
  );

  return isTyped
    ? Object.fromEntries(settled.map((c) => [c.code, c.televotePoints]))
    : null;
};

/** A stage's points with the typed televote in place of the ballots'. */
export const withTypedTelevote = (
  points: Record<string, CountryPoints>,
  typed: TypedTelevote | undefined,
): Record<string, CountryPoints> =>
  typed
    ? Object.fromEntries(
        Object.entries(points).map(([code, entry]) => [
          code,
          { ...entry, televotePoints: typed[code] ?? entry.televotePoints },
        ]),
      )
    : points;

/**
 * The typed televote after two entries change places: each takes the points
 * the other was going to get (`points`, the stage's before the swap).
 */
export const swapTypedTelevote = (
  typed: TypedTelevote,
  points: Record<string, CountryPoints>,
  codeA: string,
  codeB: string,
): TypedTelevote => ({
  ...typed,
  [codeA]: points[codeB]?.televotePoints ?? 0,
  [codeB]: points[codeA]?.televotePoints ?? 0,
});
