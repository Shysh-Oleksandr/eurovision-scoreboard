import type {
  EditionBallot,
  EditionStage,
  EditionsVotes,
} from '../editionsData';

/**
 * votes.json grouped by round, for the stats that span years (country pages,
 * two countries' votes, records; .scratch/history/spec-v2.md §5, §6).
 */
export type VotesRoundView = {
  year: number;
  stage: EditionStage;
  /** The entries' codes, in running order. */
  codes: string[];
  competing: Set<string>;
  /** Voter → ballot, per channel. `total` before 2016, jury and televote from 2016. */
  total: Map<string, EditionBallot>;
  jury: Map<string, EditionBallot>;
  televote: Map<string, EditionBallot>;
  /** Everyone who voted in the round, in any channel. */
  voters: Set<string>;
};

export type VotesView = VotesRoundView[];

export const buildVotesView = (votes: EditionsVotes): VotesView => {
  const byKey = new Map<string, VotesRoundView>();
  const rounds = votes.rounds.map(([year, stage, codes]) => {
    const round: VotesRoundView = {
      year,
      stage,
      codes,
      competing: new Set(codes),
      total: new Map(),
      jury: new Map(),
      televote: new Map(),
      voters: new Set(),
    };

    byKey.set(`${year}-${stage}`, round);

    return round;
  });

  for (const [year, stage, channel, voter, ballot] of votes.ballots) {
    const round = byKey.get(`${year}-${stage}`);

    if (!round) continue;
    if (channel === 'total' || channel === 'jury' || channel === 'televote') {
      round[channel].set(voter, ballot);
      round.voters.add(voter);
    }
  }

  return rounds;
};

/** What one voter gave one entry in a round, per channel. */
export type GivenPoints = {
  /** Every point it gave: the total ballot, or jury + televote. */
  total: number;
  /** From 2016, when the voter had a jury ballot. */
  jury?: number;
  /** From 2016, when the voter had a televote ballot. */
  televote?: number;
  /** 12s in it: a jury 12 and a televote 12 count as two. */
  twelves: number;
};

/**
 * What `voter` gave `receiver` in the round, or null when it didn't vote
 * there or the receiver wasn't in it.
 */
export const givenIn = (
  round: VotesRoundView,
  voter: string,
  receiver: string,
): GivenPoints | null => {
  if (voter === receiver || !round.competing.has(receiver)) return null;
  if (!round.voters.has(voter)) return null;

  const total = round.total.get(voter);

  if (total) {
    const points = total[receiver] ?? 0;

    return { total: points, twelves: points === 12 ? 1 : 0 };
  }

  const juryBallot = round.jury.get(voter);
  const televoteBallot = round.televote.get(voter);
  const jury = juryBallot ? juryBallot[receiver] ?? 0 : undefined;
  const televote = televoteBallot ? televoteBallot[receiver] ?? 0 : undefined;

  return {
    total: (jury ?? 0) + (televote ?? 0),
    ...(jury !== undefined ? { jury } : {}),
    ...(televote !== undefined ? { televote } : {}),
    twelves: (jury === 12 ? 1 : 0) + (televote === 12 ? 1 : 0),
  };
};

/** Everything an entry got in a round, per channel (summed over the ballots). */
export const receivedIn = (round: VotesRoundView, receiver: string) => {
  let total = 0;
  let jury = 0;
  let televote = 0;
  let twelves = 0;

  for (const voter of round.voters) {
    const given = givenIn(round, voter, receiver);

    if (!given) continue;
    total += given.total;
    jury += given.jury ?? 0;
    televote += given.televote ?? 0;
    twelves += given.twelves;
  }

  return { total, jury, televote, twelves };
};

/** Competition ranks over values already sorted best first: 1, 1, 3. */
export const competitionRanks = <T>(
  sorted: readonly T[],
  valueOf: (item: T) => number,
): number[] => {
  const ranks: number[] = [];

  sorted.forEach((item, i) => {
    ranks.push(
      i > 0 && valueOf(item) === valueOf(sorted[i - 1]) ? ranks[i - 1] : i + 1,
    );
  });

  return ranks;
};

/** The first `count` (best first), plus any tied with the last of them. */
export const topWithTies = <T>(
  sorted: readonly T[],
  valueOf: (item: T) => number,
  count = 10,
): T[] => {
  if (sorted.length <= count) return [...sorted];

  const cut = valueOf(sorted[count - 1]);

  return sorted.filter((item, i) => i < count || valueOf(item) === cut);
};
