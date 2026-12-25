import type { EditionStage } from '../editionsData';

import { GivenPoints, givenIn, VotesView } from './votesView';

/**
 * Who gives whom points (.scratch/history/spec-v2.md §5): a meeting is a
 * round where the giver voted and the receiver competed, finals and
 * semi-finals. Averages count from 1975 (the 12-point ballot); jury and
 * televote apart from 2016.
 */

export type VoteChannel = 'combined' | 'jury' | 'televote';

/** The first year a channel's points are counted. */
export const COUNTED_FROM: Record<VoteChannel, number> = {
  combined: 1975,
  jury: 2016,
  televote: 2016,
};

/** At least this many meetings to be ranked. */
export const MIN_MEETINGS: Record<VoteChannel, number> = {
  combined: 5,
  jury: 3,
  televote: 3,
};

/** The points a meeting counts in a channel, or null when it has none there. */
export const pointsIn = (
  given: GivenPoints,
  channel: VoteChannel,
): { points: number; twelves: number } | null => {
  if (channel === 'combined')
    return { points: given.total, twelves: given.twelves };

  const points = given[channel];

  return points === undefined
    ? null
    : { points, twelves: points === 12 ? 1 : 0 };
};

export type Relationship = {
  /** The other country. */
  code: string;
  meetings: number;
  points: number;
  twelves: number;
  /** Points per meeting, one decimal. */
  average: number;
  first: number;
};

/**
 * The countries `code` gives most to (`gives`) or gets most from (`gets`),
 * best average first (then most points), with at least the channel's
 * minimum meetings.
 */
export const relationships = (
  votes: VotesView,
  code: string,
  direction: 'gives' | 'gets',
  channel: VoteChannel,
): Relationship[] => {
  const tally = new Map<string, Omit<Relationship, 'average'>>();
  const from = COUNTED_FROM[channel];

  for (const round of votes) {
    if (round.year < from) continue;

    const others =
      direction === 'gives'
        ? round.voters.has(code)
          ? round.codes
          : []
        : round.competing.has(code)
        ? [...round.voters]
        : [];

    for (const other of others) {
      if (other === code) continue;

      const given =
        direction === 'gives'
          ? givenIn(round, code, other)
          : givenIn(round, other, code);
      const counted = given && pointsIn(given, channel);

      if (!counted) continue;

      const had = tally.get(other);

      tally.set(other, {
        code: other,
        meetings: (had?.meetings ?? 0) + 1,
        points: (had?.points ?? 0) + counted.points,
        twelves: (had?.twelves ?? 0) + counted.twelves,
        first: Math.min(had?.first ?? round.year, round.year),
      });
    }
  }

  return [...tally.values()]
    .filter((r) => r.meetings >= MIN_MEETINGS[channel])
    .map((r) => ({
      ...r,
      average: Math.round((r.points / r.meetings) * 10) / 10,
    }))
    .sort(
      (a, b) =>
        b.points / b.meetings - a.points / a.meetings ||
        b.points - a.points ||
        a.code.localeCompare(b.code),
    );
};

export type PairMeeting = {
  year: number;
  stage: EditionStage;
  /** What the first country gave the second; null when it didn't (not voting, or the other wasn't in it). */
  aToB: GivenPoints | null;
  bToA: GivenPoints | null;
};

const STAGE_ORDER: Record<EditionStage, number> = { GF: 0, SF2: 1, SF1: 2 };

/** Every round where the two met, either way, newest first (the final before the semis). */
export const pairMeetings = (
  votes: VotesView,
  a: string,
  b: string,
): PairMeeting[] =>
  votes
    .map((round) => ({
      year: round.year,
      stage: round.stage,
      aToB: givenIn(round, a, b),
      bToA: givenIn(round, b, a),
    }))
    .filter((m) => m.aToB || m.bToA)
    .sort(
      (x, y) => y.year - x.year || STAGE_ORDER[x.stage] - STAGE_ORDER[y.stage],
    );

export type PairDirection = {
  meetings: number;
  points: number;
  twelves: number;
  average: number;
  first: number | null;
};

/** One direction of a pair in a channel, counting from the channel's first year. */
export const pairDirection = (
  meetings: PairMeeting[],
  direction: 'aToB' | 'bToA',
  channel: VoteChannel,
): PairDirection => {
  let count = 0;
  let points = 0;
  let twelves = 0;
  let first: number | null = null;

  for (const meeting of meetings) {
    const given = meeting[direction];

    if (!given || meeting.year < COUNTED_FROM[channel]) continue;

    const counted = pointsIn(given, channel);

    if (!counted) continue;
    count += 1;
    points += counted.points;
    twelves += counted.twelves;
    first = Math.min(first ?? meeting.year, meeting.year);
  }

  return {
    meetings: count,
    points,
    twelves,
    average: count ? Math.round((points / count) * 10) / 10 : 0,
    first,
  };
};
