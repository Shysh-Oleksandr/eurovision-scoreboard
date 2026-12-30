import { describe, expect, it } from 'vitest';

import fixture from './__fixtures__/parity.json';
import { buildEntries, entryStats, leaderboardRows } from './stats';

import type { EntryStatsResponse } from '@/types/entryStats';
import type { MyResultsResponse } from '@/types/myResults';
import type { MyLeaderboardRow } from '@/types/publicLeaderboard';

/**
 * Yours replaced the personal leaderboard and the entry stats window, whose
 * numbers came from the backend. The fixture is 24 made-up contests with what
 * the backend's own `aggregateEntryStats` and `LeaderboardService` answered
 * for them: a fan's numbers must not change.
 */
const { results, leaderboard, entries } = fixture as unknown as {
  results: MyResultsResponse;
  leaderboard: MyLeaderboardRow[];
  entries: Record<
    string,
    Pick<EntryStatsResponse, 'summary' | 'participations'> & {
      hosted: string[];
    }
  >;
};
const built = buildEntries(results.contests);
const round2 = (value: number | null | undefined) =>
  value === null || value === undefined ? null : Math.round(value * 100) / 100;

describe('Yours against the backend', () => {
  it('has the leaderboard’s rows', () => {
    const byCode = (rows: MyLeaderboardRow[]) =>
      [...rows].sort((a, b) => a.code.localeCompare(b.code));

    expect(byCode(leaderboardRows(built))).toEqual(byCode(leaderboard));
  });

  it.each(Object.keys(entries))('has %s’s entry stats', (code) => {
    const { summary, participations, hosted } = entries[code];
    const stats = entryStats(built, code);

    expect({
      participations: stats.participations.length,
      finals: stats.finals,
      victories: stats.wins.length,
      nulPoints: stats.nulPoints,
      lastPlaces: stats.lastPlaces,
      top10: stats.top10,
      averageRank: round2(stats.averagePlace),
      semiFinals: stats.semiFinals,
      qualifiedFromSemis: stats.qualified,
      preQualified: stats.preQualified,
      juryWins: stats.jury?.wins ?? 0,
      televoteWins: stats.televote?.wins ?? 0,
      averageJuryRank: round2(stats.jury?.average),
      averageTelevoteRank: round2(stats.televote?.average),
      best: stats.best?.place ?? null,
      worst: stats.worst?.place ?? null,
    }).toEqual({
      ...Object.fromEntries(
        Object.entries(summary).filter(
          ([key]) => key !== 'bestResult' && key !== 'worstResult',
        ),
      ),
      best: summary.bestResult?.rank ?? null,
      worst: summary.worstResult?.rank ?? null,
    });

    const rows = (list: EntryStatsResponse['participations']) =>
      list
        .map(({ contestId, status, gfRank, gfPoints, semi, ...rest }) => ({
          contestId,
          status,
          gfRank,
          gfPoints,
          semi,
          jury: rest.gfJuryRank,
          televote: rest.gfTelevoteRank,
          preQualified: rest.preQualified,
        }))
        .sort((a, b) => a.contestId.localeCompare(b.contestId));

    expect(rows(stats.participations)).toEqual(rows(participations));
    expect(stats.hosted.map((h) => h.contest.id).sort()).toEqual(
      [...hosted].sort(),
    );
  });
});
