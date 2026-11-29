import { countedChannels } from './votes/votesData';

import { toFixedIfDecimalFloat } from '@/helpers/toFixedIfDecimal';
import { Country, EventStage } from '@/models';
import type { StageVotes, Vote } from '@/state/scoreboard/types';

export type TopPointsChannel = 'jury' | 'televote' | 'combined';

/** One voter's top scores to one entry (twice when the system allows it). */
export interface TopPointsGiver {
  code: string;
  name: string;
  times: number;
}

export interface TopPointsRow {
  code: string;
  /** How many top scores the entry got. */
  count: number;
  /** Who gave them, by name. */
  givers: TopPointsGiver[];
}

export interface TopPointsList {
  channel: TopPointsChannel;
  /**
   * The channel's top score, read from its ballots (so a points system
   * changed after the stage can't move it). Null without ballots.
   */
  top: number | null;
  /** Entries that got at least one, most first, ties by final place. */
  rows: TopPointsRow[];
  /** Entries that got none, by final place. */
  without: Country[];
}

export interface TopPointsData {
  /** One list per channel the stage counts: jury and televote, or one. */
  lists: TopPointsList[];
  /** The top score every list with ballots shares, else null. */
  sharedTop: number | null;
}

// Points can be decimals (custom points systems); sums drift.
const EPSILON = 1e-6;

/** The entry's points in a channel as the board shows them. */
export const boardPoints = (country: Country, channel: TopPointsChannel) => {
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
  channel: TopPointsChannel,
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

/**
 * Who got the stage's top score (a 12 in the usual system) and from whom,
 * per channel. `ranked` is the stage's entries in final order; `voters`
 * names the givers. A channel's ballots only count when they add up to the
 * board (as the tie-break reads them): televote points typed in by hand
 * have no ballots behind them, and the list says so instead of guessing.
 */
export function buildTopPointsData({
  stage,
  ranked,
  voters,
  votes,
}: {
  stage: EventStage;
  ranked: readonly Country[];
  voters: readonly { code: string; name: string }[];
  votes: Partial<StageVotes> | null | undefined;
}): TopPointsData {
  const names = new Map(voters.map((voter) => [voter.code, voter.name]));
  const place = new Map(ranked.map((country, index) => [country.code, index]));

  const lists = countedChannels(stage.votingMode).map(
    (channel): TopPointsList => {
      const empty: TopPointsList = {
        channel,
        top: null,
        rows: [],
        without: [],
      };
      const ballots = boardBallots(ranked, votes, channel);

      if (!ballots) return empty;

      let top = 0;

      Object.entries(ballots).forEach(([voter, list]) => {
        list?.forEach(({ countryCode, points }) => {
          if (countryCode !== voter) top = Math.max(top, points);
        });
      });

      // entry → voter → times
      const got = new Map<string, Map<string, number>>();

      Object.entries(ballots).forEach(([voter, list]) => {
        list?.forEach(({ countryCode, points }) => {
          if (countryCode === voter || Math.abs(points - top) >= EPSILON) {
            return;
          }
          let from = got.get(countryCode);

          if (!from) {
            from = new Map();
            got.set(countryCode, from);
          }
          from.set(voter, (from.get(voter) ?? 0) + 1);
        });
      });

      const rows: TopPointsRow[] = Array.from(got)
        .filter(([code]) => place.has(code))
        .map(([code, from]) => {
          const givers = Array.from(from)
            .map(([giver, times]) => ({
              code: giver,
              name: names.get(giver) ?? giver.toUpperCase(),
              times,
            }))
            .sort((a, b) => a.name.localeCompare(b.name));

          return {
            code,
            count: givers.reduce((sum, giver) => sum + giver.times, 0),
            givers,
          };
        })
        .sort(
          (a, b) =>
            b.count - a.count ||
            (place.get(a.code) ?? 0) - (place.get(b.code) ?? 0),
        );

      return {
        channel,
        top,
        rows,
        without: ranked.filter((country) => !got.has(country.code)),
      };
    },
  );

  const tops = new Set(
    lists.map((list) => list.top).filter((top) => top !== null),
  );

  return {
    lists,
    sharedTop: tops.size === 1 ? Array.from(tops)[0] : null,
  };
}
