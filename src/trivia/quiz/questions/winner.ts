import { TriviaIndex, winnersOf } from '../../triviaIndex';
import {
  cached,
  choiceQuestion,
  pick,
  placedFinalists,
  sample,
  uniqueBy,
} from '../context';
import { questionDifficulty } from '../difficulty';
import type { QuizGenerator } from '../types';

/** That final's 2nd to 6th, one per country, not the winner's. */
const runnersUp = (index: TriviaIndex, year: number, winnerCode: string) =>
  uniqueBy(
    placedFinalists(index, year).filter(
      (entry) =>
        (entry.final?.place ?? 0) >= 2 &&
        (entry.final?.place ?? 0) <= 6 &&
        entry.code !== winnerCode,
    ),
    (entry) => entry.code,
  );

/**
 * Who won Eurovision {year}? Four countries: the winner and three of that
 * final's 2nd to 6th. Not 1969 (four winners), 1956 (only the winner is
 * placed) or 2020.
 */
export const winnerQuestion: QuizGenerator = (ctx, random) => {
  const years = cached(ctx, 'winner', () =>
    ctx.years.filter((year) => {
      const winners = winnersOf(ctx.index, year);

      return (
        winners.length === 1 &&
        runnersUp(ctx.index, year, winners[0].code).length >= 3
      );
    }),
  );

  if (!years.length) return null;

  const year = pick(random, years);
  const [winner] = winnersOf(ctx.index, year);
  const wrong = sample(random, runnersUp(ctx.index, year, winner.code), 3);
  const meanPlace =
    wrong.reduce((sum, entry) => sum + (entry.final?.place ?? 6), 0) / 3;

  return choiceQuestion(random, {
    key: `winner:${year}`,
    year,
    about: [winner.id],
    prompt: { type: 'winner', year },
    right: { kind: 'country', code: winner.code },
    wrong: wrong.map((entry) => ({ kind: 'country', code: entry.code })),
    difficulty: questionDifficulty({
      type: 'winner',
      year,
      obscurity: 0,
      // 2nd, 3rd and 4th are closer than 4th, 5th and 6th.
      closeness: (6 - meanPlace) / 3,
    }),
    fact: { kind: 'edition', year },
  });
};
