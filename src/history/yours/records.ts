import { topWithTies } from '../stats/votesView';

import type { Participation, YoursEntries } from './stats';

import type { MyContestResult, MyResultRow } from '@/types/myResults';

/**
 * Records of the fan's contests (docs/history.md §13). Countries' lists
 * count contests; the score lists are ranked by the share of all points
 * given in that final, so a contest with more voters doesn't win by its size
 * (a fan's winning scores run from about 100 to over 1,000). Pure.
 */

/** Finished contests before there are records to keep. */
export const RECORDS_FROM = 3;

export type YoursCountryRecord = {
  code: string;
  value: number;
  /** What it's made of, oldest first: the wins, the run, the two wins. */
  contests: MyContestResult[];
};

export type YoursScoreRecord = {
  code: string;
  contest: MyContestResult;
  /** What's ranked: points ÷ every point given in the final. */
  share: number;
  /** What the box shows. */
  points: number;
  place: number;
  /** Margins: the runner-up. */
  over?: string;
};

export type YoursRecords = {
  mostWins: YoursCountryRecord[];
  mostContests: YoursCountryRecord[];
  withoutWin: (YoursCountryRecord & { best: number | null })[];
  /** Contests held between two wins, in the filter. */
  longestWait: YoursCountryRecord[];
  winsInARow: YoursCountryRecord[];
  /** Semi-finals only: entries straight to the final would lead otherwise. */
  qualifiedInARow: YoursCountryRecord[];
  homeWins: (YoursCountryRecord & { hosted: number })[];
  highestWinning: YoursScoreRecord[];
  lowestWinning: YoursScoreRecord[];
  bestWithoutWinning: YoursScoreRecord[];
  biggestMargin: YoursScoreRecord[];
  smallestMargin: YoursScoreRecord[];
  /** Every 0 in a final, newest first. */
  nulPoints: { code: string; contest: MyContestResult; place: number }[];
};

/** Shares that differ by less are the same (sums of decimals drift). */
const same = (share: number) => Math.round(share * 1e9);

/** The longest run of `hit` among those `counts` lets in, oldest first. */
const longestRun = (
  oldestFirst: readonly Participation[],
  hit: (p: Participation) => boolean,
  counts: (p: Participation) => boolean = () => true,
): Participation[] => {
  let best: Participation[] = [];
  let run: Participation[] = [];

  oldestFirst.forEach((p) => {
    if (!counts(p)) return;
    run = hit(p) ? [...run, p] : [];
    // The newest of equally long runs.
    if (run.length > 0 && run.length >= best.length) best = run;
  });

  return best;
};

export const yoursRecords = ({
  contests,
  byCode,
}: YoursEntries): YoursRecords => {
  const oldest = [...contests].reverse();
  const at = new Map(oldest.map((contest, i) => [contest.id, i]));
  const entries = [...byCode.entries()].map(([code, newest]) => {
    const list = [...newest].reverse();

    return {
      code,
      list,
      wins: list.filter((p) => p.winnerCode === code).map((p) => p.contest),
    };
  });
  const top = <T extends YoursCountryRecord>(list: T[], least = 1): T[] =>
    topWithTies(
      list
        .filter((r) => r.value >= least)
        .sort(
          (a, b) =>
            b.value - a.value ||
            // Ties: the latest first.
            (at.get(b.contests[b.contests.length - 1]?.id) ?? -1) -
              (at.get(a.contests[a.contests.length - 1]?.id) ?? -1) ||
            a.code.localeCompare(b.code),
        ),
      (r) => r.value,
    );
  const runs = (
    hit: (code: string) => (p: Participation) => boolean,
    counts?: (p: Participation) => boolean,
  ) =>
    top(
      entries.map(({ code, list }) => {
        const run = longestRun(list, hit(code), counts);

        return { code, value: run.length, contests: run.map((p) => p.contest) };
      }),
      2,
    );
  const best = (list: readonly Participation[]) => {
    const places = list.flatMap((p) => (p.gfRank ? [p.gfRank] : []));

    return places.length ? places.reduce((a, b) => Math.min(a, b)) : null;
  };

  /* Scores: finals whose board agrees with the winner and gave points. */
  const finals = contests.flatMap((contest) => {
    const given = contest.gfResults.reduce((sum, r) => sum + r.points, 0);

    return given > 0 && contest.gfResults[0]?.code === contest.winnerCode
      ? [{ contest, given }]
      : [];
  });
  const score = (
    contest: MyContestResult,
    given: number,
    row: MyResultRow,
    place: number,
  ): YoursScoreRecord => ({
    code: row.code,
    contest,
    share: row.points / given,
    points: row.points,
    place,
  });
  const winning = finals.map(({ contest, given }) =>
    score(contest, given, contest.gfResults[0], 1),
  );
  const margins = finals.flatMap(({ contest, given }) => {
    const [first, second] = contest.gfResults;

    if (!second) return [];
    const points = Math.round((first.points - second.points) * 100) / 100;

    return [
      {
        ...score(contest, given, first, 1),
        points,
        share: points / given,
        over: second.code,
      },
    ];
  });
  const beaten = finals.flatMap(({ contest, given }) =>
    contest.gfResults
      .slice(1, 11)
      .map((row, i) => score(contest, given, row, i + 2)),
  );
  const ranked = (list: YoursScoreRecord[], direction: 1 | -1) =>
    topWithTies(
      [...list].sort(
        (a, b) => direction * (same(a.share) - same(b.share)) || 0,
      ),
      (r) => same(r.share),
    );

  return {
    mostWins: top(
      entries.map(({ code, wins }) => ({
        code,
        value: wins.length,
        contests: wins,
      })),
    ),
    mostContests: top(
      entries.map(({ code, list }) => ({
        code,
        value: list.length,
        contests: list.map((p) => p.contest),
      })),
    ),
    withoutWin: top(
      entries
        .filter(({ wins }) => !wins.length)
        .map(({ code, list }) => ({
          code,
          value: list.length,
          contests: list.map((p) => p.contest),
          best: best(list),
        })),
    ),
    longestWait: top(
      entries.map(({ code, wins }) => {
        let value = 0;
        let pair: MyContestResult[] = [];

        for (let i = 1; i < wins.length; i += 1) {
          const between =
            (at.get(wins[i].id) as number) -
            (at.get(wins[i - 1].id) as number) -
            1;

          if (between > 0 && between >= value) {
            value = between;
            pair = [wins[i - 1], wins[i]];
          }
        }

        return { code, value, contests: pair };
      }),
    ),
    winsInARow: runs((code) => (p) => p.winnerCode === code),
    qualifiedInARow: runs(
      () => (p) => p.status === 'FINAL',
      (p) => !!p.semi,
    ),
    homeWins: top(
      entries.map(({ code, wins }) => {
        const home = wins.filter((c) => c.hostingCountryCode === code);

        return {
          code,
          value: home.length,
          contests: home,
          hosted: contests.filter((c) => c.hostingCountryCode === code).length,
        };
      }),
    ),
    highestWinning: ranked(winning, -1),
    lowestWinning: ranked(winning, 1),
    bestWithoutWinning: ranked(beaten, -1),
    biggestMargin: ranked(margins, -1),
    smallestMargin: ranked(margins, 1),
    nulPoints: contests.flatMap((contest) =>
      contest.gfResults.flatMap((row, i) =>
        row.points === 0 ? [{ code: row.code, contest, place: i + 1 }] : [],
      ),
    ),
  };
};
