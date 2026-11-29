import { StageVotingMode } from '../../models';

import type { StageVotes } from './types';

/**
 * The official tie-break steps that need the ballots (docs/
 * running-order-and-tiebreaking.md). After total points and televote points
 * are level, the entry that got points from more countries ranks higher,
 * then the one with more 12s, then 10s, 8s … down to 1s. Both steps count
 * the televote (the Rest of the World is one country). A stage without a
 * televote counts its only vote instead: the jury, or the combined result,
 * as the rules did before 2016.
 */
export type TiebreakChannel = 'jury' | 'televote' | 'combined';

type TiebreakRecord = {
  /** The channel's points on the ballots, checked against the board. */
  total: number;
  /** How many voters gave it points. */
  voters: number;
  /** Every score it got, highest first: the 12s, 10s … countback. */
  scores: number[];
};

export type StageTiebreak = {
  channel: TiebreakChannel;
  records: ReadonlyMap<string, TiebreakRecord>;
};

/** What the tie-break reads of an entry on the board. */
export type TiebreakEntry = {
  code: string;
  points: number;
  televotePoints: number;
  juryPoints?: number;
};

export type StageVotesLike = Partial<StageVotes> | null | undefined;

const EMPTY_RECORD: TiebreakRecord = { total: 0, voters: 0, scores: [] };

// Points can be decimals (custom points systems); sums drift.
const EPSILON = 1e-6;

export const getTiebreakChannel = (
  votingMode: StageVotingMode | undefined,
): TiebreakChannel => {
  if (votingMode === StageVotingMode.JURY_ONLY) return 'jury';
  if (votingMode === StageVotingMode.COMBINED) return 'combined';

  return 'televote';
};

/**
 * Every entry's record in the stage's deciding channel, or null when the
 * stage has no ballots for it (the tie then goes to the running order).
 */
export const buildStageTiebreak = (
  votingMode: StageVotingMode | undefined,
  stageVotes: StageVotesLike,
): StageTiebreak | null => {
  const channel = getTiebreakChannel(votingMode);
  const ballots = stageVotes?.[channel];

  if (!ballots) return null;

  const records = new Map<string, TiebreakRecord>();

  Object.values(ballots).forEach((votes) => {
    // A voter may give one entry several scores
    // (`allowMultiplePointsToSameEntry`): it still counts as one country.
    const counted = new Set<string>();

    votes?.forEach(({ countryCode, points }) => {
      let record = records.get(countryCode);

      if (!record) {
        record = { total: 0, voters: 0, scores: [] };
        records.set(countryCode, record);
      }

      record.total += points;

      if (points > 0) {
        record.scores.push(points);
        if (!counted.has(countryCode)) {
          counted.add(countryCode);
          record.voters += 1;
        }
      }
    });
  });

  records.forEach((record) => record.scores.sort((a, b) => b - a));

  return { channel, records };
};

const shownPoints = (entry: TiebreakEntry, channel: TiebreakChannel) => {
  if (channel === 'televote') return entry.televotePoints;
  if (channel === 'jury') return entry.juryPoints ?? entry.points;

  return entry.points;
};

/**
 * Compares two entries level on points and televote: negative when `a`
 * ranks higher, 0 when the ballots don't settle it.
 *
 * An entry's ballots only count once they match its points on the board.
 * That keeps votes that aren't shown yet out of the ranking (a televote
 * still to come, a jury still voting), and televote points typed in by hand
 * have no ballots behind them. Either way the tie goes on to the running
 * order.
 */
export const createTiebreakComparator = (
  tiebreak: StageTiebreak | null | undefined,
) => {
  if (!tiebreak) return null;

  const { channel, records } = tiebreak;
  const recordOf = (entry: TiebreakEntry) => {
    const record = records.get(entry.code) ?? EMPTY_RECORD;

    return Math.abs(record.total - shownPoints(entry, channel)) < EPSILON
      ? record
      : null;
  };

  return (a: TiebreakEntry, b: TiebreakEntry): number => {
    const aRecord = recordOf(a);
    const bRecord = recordOf(b);

    if (!aRecord || !bRecord) return 0;
    if (aRecord.voters !== bRecord.voters) {
      return bRecord.voters - aRecord.voters;
    }

    // Highest scores first: more 12s wins, then more 10s, and so on. Scores
    // are above 0, so 0 stands for "no more scores".
    const length = Math.max(aRecord.scores.length, bRecord.scores.length);

    for (let i = 0; i < length; i += 1) {
      const aScore = aRecord.scores[i] ?? 0;
      const bScore = bRecord.scores[i] ?? 0;

      if (aScore !== bScore) return bScore - aScore;
    }

    return 0;
  };
};
