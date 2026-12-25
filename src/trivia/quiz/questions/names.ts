import type { TriviaEntry } from '../../triviaIndex';
import { cached, countBy, foldText } from '../context';
import type { QuizContext } from '../types';

/**
 * How often a song title or an artist was used, over every year and within
 * one: a question names the year when the title (or artist) came back in
 * another year, and is never asked when it was used twice in one year
 * ("Amen", 2021).
 */
export type NameCounts = {
  /** Folded name → entries with it, every year (2020 included). */
  all: Map<string, number>;
  /** `<year>:<folded name>` → entries with it that year. */
  byYear: Map<string, number>;
};

const countsOf = (
  ctx: QuizContext,
  of: (entry: TriviaEntry) => string,
): NameCounts => ({
  all: countBy(ctx.index.entries, (entry) => foldText(of(entry))),
  byYear: countBy(
    ctx.index.entries,
    (entry) => `${entry.year}:${foldText(of(entry))}`,
  ),
});

export const titleCounts = (ctx: QuizContext) =>
  cached(ctx, 'titles', () => countsOf(ctx, (entry) => entry.song));

export const artistCounts = (ctx: QuizContext) =>
  cached(ctx, 'artists', () => countsOf(ctx, (entry) => entry.artist));

/** Used once in its year; `withYear` when it was used in another year too. */
export const nameUse = (
  counts: NameCounts,
  entry: TriviaEntry,
  name: string,
) => {
  const folded = foldText(name);

  return {
    uniqueInYear: counts.byYear.get(`${entry.year}:${folded}`) === 1,
    withYear: (counts.all.get(folded) ?? 0) > 1,
  };
};
