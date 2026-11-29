import { boardBallots, boardPoints, TopPointsChannel } from './topPointsData';

import { Country } from '@/models';
import type { StageVotes } from '@/state/scoreboard/types';

const EPSILON = 1e-6;

export interface ScoreTableRow {
  country: Country;
  /** The place in this vote, after the countback. */
  place: number;
  /** The channel's points, as on the board. */
  points: number;
  /** How many countries gave it points. */
  voters: number;
  /** How many of each score it got, in `values` order. */
  counts: number[];
}

/** Where two entries level on points were split: `voters` or a score. */
export type ScoreTableDecider = 'voters' | number;

export interface ScoreTable {
  channel: TopPointsChannel;
  /** Every score on the ballots, highest first (12, 10, 8 … 1). */
  values: number[];
  rows: ScoreTableRow[];
  /** The highest count in any score column: the shading's top. */
  maxCount: number;
  /**
   * Entries level on points with the next or previous row, and the column
   * that split them (code → column). An entry can sit in two ties (above
   * and below); the first one wins, it's only a mark.
   */
  deciders: Map<string, ScoreTableDecider>;
}

/**
 * How many of each score every entry got in one vote: the countback the
 * official tie-break reads. Entries rank by points, then by how many
 * countries gave them points, then by more of the highest scores (more 12s,
 * then 10s …), then by `ranked`'s order (the final place). Null when the
 * vote has no ballots that match the board.
 */
export function buildScoreTable({
  ranked,
  votes,
  channel,
}: {
  ranked: readonly Country[];
  votes: Partial<StageVotes> | null | undefined;
  channel: TopPointsChannel;
}): ScoreTable | null {
  const ballots = boardBallots(ranked, votes, channel);

  if (!ballots) return null;

  const valueSet = new Set<number>();
  // entry → score → count, and entry → voters
  const scores = new Map<string, Map<number, number>>();
  const voters = new Map<string, Set<string>>();

  Object.entries(ballots).forEach(([voter, list]) => {
    list?.forEach(({ countryCode, points }) => {
      if (!points || points <= 0 || countryCode === voter) return;
      valueSet.add(points);

      let counts = scores.get(countryCode);

      if (!counts) {
        counts = new Map();
        scores.set(countryCode, counts);
      }
      counts.set(points, (counts.get(points) ?? 0) + 1);

      let from = voters.get(countryCode);

      if (!from) {
        from = new Set();
        voters.set(countryCode, from);
      }
      from.add(voter);
    });
  });

  const values = Array.from(valueSet).sort((a, b) => b - a);
  const finalPlace = new Map(
    ranked.map((country, index) => [country.code, index]),
  );

  const unranked = ranked.map((country) => ({
    country,
    points: boardPoints(country, channel),
    voters: voters.get(country.code)?.size ?? 0,
    counts: values.map((value) => scores.get(country.code)?.get(value) ?? 0),
  }));

  /** The column that splits two entries level on points, or null. */
  const splitBy = (
    a: (typeof unranked)[number],
    b: (typeof unranked)[number],
  ): ScoreTableDecider | null => {
    if (a.voters !== b.voters) return 'voters';
    const index = a.counts.findIndex((count, i) => count !== b.counts[i]);

    return index === -1 ? null : index;
  };

  const sorted = [...unranked].sort((a, b) => {
    if (Math.abs(a.points - b.points) >= EPSILON) return b.points - a.points;
    if (a.voters !== b.voters) return b.voters - a.voters;
    const index = a.counts.findIndex((count, i) => count !== b.counts[i]);

    if (index !== -1) return b.counts[index] - a.counts[index];

    return (
      (finalPlace.get(a.country.code) ?? 0) -
      (finalPlace.get(b.country.code) ?? 0)
    );
  });

  const deciders = new Map<string, ScoreTableDecider>();

  sorted.forEach((row, index) => {
    const next = sorted[index + 1];

    if (!next || Math.abs(row.points - next.points) >= EPSILON) return;
    const column = splitBy(row, next);

    if (column === null) return;
    if (!deciders.has(row.country.code)) deciders.set(row.country.code, column);
    if (!deciders.has(next.country.code)) {
      deciders.set(next.country.code, column);
    }
  });

  return {
    channel,
    values,
    rows: sorted.map((row, index) => ({ ...row, place: index + 1 })),
    maxCount: Math.max(0, ...sorted.flatMap((row) => row.counts)),
    deciders,
  };
}
