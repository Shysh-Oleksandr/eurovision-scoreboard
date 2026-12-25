import { countedChannels } from './votes/votesData';

import { Country, EventStage } from '@/models';
import {
  boardBallots,
  BoardChannel,
  boardPoints,
} from '@/state/scoreboard/boardBallots';
import type { StageVotes } from '@/state/scoreboard/types';

export type TopPointsChannel = BoardChannel;

// The board check lives with the scoreboard state; the stats re-export it.
export { boardBallots, boardPoints };

// Points can be decimals (custom points systems); sums drift.
const EPSILON = 1e-6;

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
