import type { EditionsIndex } from '@/history/editionsData';
import type { PublicLeaderboardRow } from '@/types/publicLeaderboard';

/**
 * What the Country leaderboard says before its table, and from how many
 * finals a win rate counts. Pure.
 */

/** Who won most often: one, or a few level at the top. */
export type LeaderboardLead = { codes: string[]; wins: number };

/** More than this many level at the top isn't a sentence. */
const MAX_LEVEL = 3;

export const leadOf = (
  rows: readonly PublicLeaderboardRow[],
): LeaderboardLead | null => {
  const wins = rows.reduce((most, row) => Math.max(most, row.wins), 0);
  const codes = rows.filter((row) => row.wins === wins).map((row) => row.code);

  return wins > 0 && codes.length <= MAX_LEVEL ? { codes, wins } : null;
};

/** Who really won Eurovision that year; none for a year without a winner. */
export const realWinnersOf = (index: EditionsIndex, year: number): string[] => {
  const edition = index.editions.find(
    (e) => e.series === 'esc' && e.year === year,
  );

  return (edition?.winners ?? []).flatMap(
    (id) =>
      index.entries.find((e) => e.series === 'esc' && e.id === id)?.code ?? [],
  );
};

/**
 * The finals a country needs for its win rate to count: 1% of the contests
 * (São Tomé led all years from 0.8% of them), and in a year with few
 * contests a tenth of them, up to 20.
 */
export const finalsForWinRate = (contestCount: number): number =>
  Math.max(
    1,
    Math.ceil(contestCount / 100),
    Math.min(20, Math.ceil(contestCount / 10)),
  );
