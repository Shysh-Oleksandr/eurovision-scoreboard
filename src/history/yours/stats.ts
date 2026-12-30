import { newestFirst } from './contests';

import { computeEntryStreaks, type EntryStreaks } from '@/helpers/entryStats';
import type {
  EntryStatsParticipation,
  EntryStatsSemiResult,
} from '@/types/entryStats';
import type { MyContestResult } from '@/types/myResults';
import type { MyLeaderboardRow } from '@/types/publicLeaderboard';

/**
 * How each entry did in the fan's contests (docs/history.md §13). The same
 * definitions as the backend's entry stats and personal leaderboard
 * (`entry-stats.ts`, `leaderboard.service.ts`), worked out on the device;
 * `parity.test.ts` holds the two together. Pure.
 */

/** An entry in one contest. */
export type Participation = EntryStatsParticipation & {
  contest: MyContestResult;
};

const DEFAULT_VOTING_MODE = 'JURY_AND_TELEVOTE';
/** The leaderboard's clamp on one final's points (`leaderboard.constants.ts`). */
const FINAL_POINTS_MAX = 1500;

/** The final's shared places by a channel: 1 + entries with strictly more. */
const channelPlaces = (
  contest: MyContestResult,
  key: 'jury' | 'televote',
): Map<string, number> => {
  const sorted = contest.gfResults
    .map((row) => row[key] ?? 0)
    .sort((a, b) => b - a);

  return new Map(
    contest.gfResults.map((row) => [
      row.code,
      sorted.indexOf(row[key] ?? 0) + 1,
    ]),
  );
};

/** Every entry of one contest, by code. */
const participationsIn = (
  contest: MyContestResult,
): [string, Participation][] => {
  const base = {
    contest,
    contestId: contest.id,
    contestName: contest.name,
    year: contest.year,
    contestCreatedAt: contest.createdAt,
    winnerCode: contest.winnerCode,
  };
  const semis = contest.semiResults ?? [];
  const semiOf = new Map<string, EntryStatsSemiResult>();

  // The last stage before the final an entry competed in.
  semis.forEach((stage) =>
    stage.results.forEach((row, i) =>
      semiOf.set(row.code, {
        stageId: stage.stageId,
        stageName: stage.name,
        rank: i + 1,
        size: stage.results.length,
        points: row.points,
      }),
    ),
  );

  const split =
    (contest.gfVotingMode ?? DEFAULT_VOTING_MODE) === DEFAULT_VOTING_MODE;
  const jury = split ? channelPlaces(contest, 'jury') : null;
  const televote = split ? channelPlaces(contest, 'televote') : null;
  const placeOf = new Map(contest.gfResults.map((row, i) => [row.code, i]));

  return [...new Set(contest.participantCodes)].map((code) => {
    const semi = semiOf.get(code);
    const index = placeOf.get(code);

    if (index === undefined) {
      return [code, { ...base, status: 'NQ', ...(semi && { semi }) }];
    }

    const row = contest.gfResults[index];
    const isSplit =
      split && row.jury !== undefined && row.televote !== undefined;

    const participation: Participation = {
      ...base,
      status: 'FINAL',
      gfRank: index + 1,
      gfPoints: row.points,
      gfSize: contest.gfResults.length,
      ...(semi ? { semi } : semis.length > 0 ? { preQualified: true } : {}),
      ...(isSplit
        ? {
            gfJury: row.jury,
            gfTelevote: row.televote,
            gfJuryRank: jury?.get(code),
            gfTelevoteRank: televote?.get(code),
          }
        : {}),
    };

    return [code, participation];
  });
};

export type YoursEntries = {
  /** Newest first. */
  contests: MyContestResult[];
  /** Every entry's contests, newest first. */
  byCode: Map<string, Participation[]>;
};

/** Who took part in which of these contests: what the pages are built from. */
export const buildEntries = (
  contests: readonly MyContestResult[],
): YoursEntries => {
  const sorted = newestFirst(contests);
  const byCode = new Map<string, Participation[]>();

  sorted.forEach((contest) =>
    participationsIn(contest).forEach(([code, participation]) => {
      const list = byCode.get(code);

      if (list) list.push(participation);
      else byCode.set(code, [participation]);
    }),
  );

  return { contests: sorted, byCode };
};

/* ------------------------------ one entry ------------------------------ */

export type YoursEntryStats = {
  code: string;
  /** Newest first. */
  participations: Participation[];
  finals: number;
  /** Newest first. */
  wins: Participation[];
  top10: number;
  best: { place: number; in: Participation[] } | null;
  worst: { place: number; in: Participation[] } | null;
  averagePlace: number | null;
  semiFinals: number;
  qualified: number;
  /** Straight to the final of a contest that had stages before it. */
  preQualified: number;
  lastPlaces: number;
  nulPoints: number;
  /** Over finals that counted the two apart; null without one. */
  jury: { average: number; wins: number } | null;
  televote: { average: number; wins: number } | null;
  /** Contests it hosted, taking part or not, newest first. */
  hosted: { contest: MyContestResult; participation?: Participation }[];
  homeWins: number;
  streaks: EntryStreaks;
};

const mean = (values: number[]) =>
  values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null;

const channel = (ranks: number[]) => {
  const average = mean(ranks);

  return average === null
    ? null
    : { average, wins: ranks.filter((rank) => rank === 1).length };
};

export const entryStats = (
  { contests, byCode }: YoursEntries,
  code: string,
): YoursEntryStats => {
  const participations = byCode.get(code) ?? [];
  const finals = participations.filter((p) => p.status === 'FINAL');
  const places = finals.map((p) => p.gfRank as number);
  const semis = participations.filter((p) => p.semi);
  const wins = participations.filter((p) => p.winnerCode === code);
  const extreme = (pick: (a: number, b: number) => number) => {
    if (!places.length) return null;
    const place = places.reduce((a, b) => pick(a, b));

    return { place, in: finals.filter((p) => p.gfRank === place) };
  };
  const byContest = new Map(participations.map((p) => [p.contestId, p]));
  const hosted = contests
    .filter((contest) => contest.hostingCountryCode === code)
    .map((contest) => ({
      contest,
      participation: byContest.get(contest.id),
    }));
  const known = (values: (number | undefined)[]) =>
    values.filter((v): v is number => v !== undefined);

  return {
    code,
    participations,
    finals: finals.length,
    wins,
    top10: places.filter((place) => place <= 10).length,
    best: extreme(Math.min),
    worst: extreme(Math.max),
    averagePlace: mean(places),
    semiFinals: semis.length,
    qualified: semis.filter((p) => p.status === 'FINAL').length,
    preQualified: finals.filter((p) => p.preQualified).length,
    lastPlaces: finals.filter((p) => p.gfRank === p.gfSize).length,
    nulPoints: finals.filter((p) => p.gfPoints === 0).length,
    jury: channel(known(finals.map((p) => p.gfJuryRank))),
    televote: channel(known(finals.map((p) => p.gfTelevoteRank))),
    hosted,
    homeWins: hosted.filter(({ contest }) => contest.winnerCode === code)
      .length,
    streaks: computeEntryStreaks(participations, code),
  };
};

/* ------------------------------ the table ------------------------------ */

/** The Countries table: the personal leaderboard's rows. */
export const leaderboardRows = ({ byCode }: YoursEntries): MyLeaderboardRow[] =>
  [...byCode.entries()].map(([code, participations]) => {
    const finals = participations.filter((p) => p.status === 'FINAL');
    const semis = participations.filter((p) => p.semi);
    const wins = participations.filter((p) => p.winnerCode === code).length;
    const within = (place: number) =>
      finals.filter((p) => (p.gfRank as number) <= place).length;
    const total = finals.reduce(
      (sum, p) =>
        sum + Math.min(FINAL_POINTS_MAX, Math.max(0, p.gfPoints as number)),
      0,
    );

    return {
      code,
      wins,
      finals: finals.length,
      participations: participations.length,
      winRate: finals.length ? wins / finals.length : null,
      podiums: within(3),
      top5: within(5),
      top10: within(10),
      avgGrandFinalPoints: finals.length ? total / finals.length : null,
      totalGrandFinalPoints: total,
      qualifyingStreak: computeEntryStreaks(participations, code)
        .currentQualifying,
      semiFinals: semis.length,
      qualifiedFromSemis: semis.filter((p) => p.status === 'FINAL').length,
    };
  });
