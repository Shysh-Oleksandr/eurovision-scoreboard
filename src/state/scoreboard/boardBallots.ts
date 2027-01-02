import { toFixedIfDecimalFloat } from '../../helpers/toFixedIfDecimal';
import { Country, EventStage, StageVotingMode } from '../../models';

import type { StageVotes, Vote } from './types';

/** A channel whose ballots add up to points on the board. */
export type BoardChannel = 'jury' | 'televote' | 'combined';

// Points can be decimals (custom points systems); sums drift.
const EPSILON = 1e-6;

/** The entry's points in a channel as the board shows them. */
export const boardPoints = (country: Country, channel: BoardChannel) => {
  if (channel === 'televote') return country.televotePoints;
  if (channel === 'jury') return country.juryPoints ?? country.points;

  return country.points;
};

/** What a channel's ballots give each entry (never a voter's own). */
export const sumBallots = (
  ballots: Record<string, Vote[]> | null | undefined,
): Map<string, number> => {
  const sums = new Map<string, number>();

  Object.entries(ballots ?? {}).forEach(([voter, list]) => {
    list?.forEach(({ countryCode, points }) => {
      if (!points || points <= 0 || countryCode === voter) return;
      sums.set(
        countryCode,
        toFixedIfDecimalFloat((sums.get(countryCode) ?? 0) + points),
      );
    });
  });

  return sums;
};

/**
 * A channel's ballots, when they're the board's: every entry's points on
 * them add up to its points on the board (as the tie-break reads them).
 * Null without ballots, without a single point, or when they differ (the
 * televote's points typed in by hand have no ballots behind them).
 */
export const boardBallots = (
  ranked: readonly Country[],
  votes: Partial<StageVotes> | null | undefined,
  channel: BoardChannel,
): Record<string, Vote[]> | null => {
  const ballots = votes?.[channel];

  if (!ballots) return null;

  const sums = sumBallots(ballots);

  if (!sums.size) return null;

  const onBoard = ranked.every(
    (country) =>
      Math.abs((sums.get(country.code) ?? 0) - boardPoints(country, channel)) <
      EPSILON,
  );

  return onBoard ? ballots : null;
};

/**
 * Whether a finished stage's televote is only its totals (points typed in by
 * hand): who gave them isn't known, and the ballots drawn before the show
 * say something else.
 */
export const isTelevoteTotalsOnly = (
  stage: EventStage | null | undefined,
  votes: Partial<StageVotes> | null | undefined,
): boolean =>
  !!stage?.isOver &&
  (stage.votingMode === StageVotingMode.JURY_AND_TELEVOTE ||
    stage.votingMode === StageVotingMode.TELEVOTE_ONLY) &&
  !!votes?.televote &&
  sumBallots(votes.televote).size > 0 &&
  !boardBallots(stage.countries, votes, 'televote');

/** The stage's ballots to show: without a televote nobody gave. */
export const shownBallots = (
  stage: EventStage | null | undefined,
  votes: Partial<StageVotes> | null | undefined,
): Partial<StageVotes> | null | undefined => {
  if (!isTelevoteTotalsOnly(stage, votes)) return votes;
  const shown = { ...votes };

  delete shown.televote;

  return shown;
};
