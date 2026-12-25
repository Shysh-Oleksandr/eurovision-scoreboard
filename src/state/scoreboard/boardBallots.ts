import { toFixedIfDecimalFloat } from '../../helpers/toFixedIfDecimal';
import { Country } from '../../models';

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

  const sums = new Map<string, number>();

  Object.entries(ballots).forEach(([voter, list]) => {
    list?.forEach(({ countryCode, points }) => {
      if (!points || points <= 0 || countryCode === voter) return;
      sums.set(
        countryCode,
        toFixedIfDecimalFloat((sums.get(countryCode) ?? 0) + points),
      );
    });
  });

  if (!sums.size) return null;

  const onBoard = ranked.every(
    (country) =>
      Math.abs((sums.get(country.code) ?? 0) - boardPoints(country, channel)) <
      EPSILON,
  );

  return onBoard ? ballots : null;
};
