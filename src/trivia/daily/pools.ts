import type { TriviaEntry } from '../triviaIndex';

/**
 * The daily puzzle's three levels (docs/trivia.md §5): three puzzles a day,
 * one from each, the same for everyone. The pools don't overlap, and each is
 * named in the interface so players know what to expect.
 */
export const DAILY_LEVELS = ['easy', 'medium', 'hard'] as const;

export type DailyLevel = (typeof DAILY_LEVELS)[number];

/** The first year with 12-point ballots and full results. */
export const FIRST_DAILY_YEAR = 1975;

/** A final entry since 1975 with its place and points: all six clues exist. */
export const isDailyCandidate = (entry: TriviaEntry) =>
  entry.year >= FIRST_DAILY_YEAR &&
  entry.final?.place !== undefined &&
  entry.final.points !== undefined;

/**
 * Easy: the top 10 of a final since 2010. Medium: any other finalist since
 * 2000. Hard: the classics, any finalist from 1975 to 1999.
 */
export const levelOf = (entry: TriviaEntry): DailyLevel | null => {
  if (!isDailyCandidate(entry)) return null;
  if (entry.year >= 2010 && (entry.final?.place ?? Infinity) <= 10) {
    return 'easy';
  }

  return entry.year >= 2000 ? 'medium' : 'hard';
};

/** A level's possible answers, by id. */
export const levelPool = (
  entries: readonly TriviaEntry[],
  level: DailyLevel,
): string[] =>
  entries
    .filter((entry) => levelOf(entry) === level)
    .map((entry) => entry.id)
    .sort();

export const levelPools = (
  entries: readonly TriviaEntry[],
): Record<DailyLevel, string[]> => ({
  easy: levelPool(entries, 'easy'),
  medium: levelPool(entries, 'medium'),
  hard: levelPool(entries, 'hard'),
});
