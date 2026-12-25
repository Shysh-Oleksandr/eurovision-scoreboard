import type { TriviaEntry, TriviaIndex } from '../../triviaIndex';
import { cached, choiceQuestion, pick, sample, uniqueBy } from '../context';
import { obscurityOf, questionDifficulty } from '../difficulty';
import type { QuizGenerator } from '../types';

/** The final's entries in running order. */
const runningOrderOf = (index: TriviaIndex, year: number): TriviaEntry[] =>
  (index.byYear.get(year) ?? [])
    .filter((entry) => entry.final)
    .sort((a, b) => (a.final?.running ?? 0) - (b.final?.running ?? 0));

/** Other finalists, one per country, none the answer's country. */
const othersOf = (order: readonly TriviaEntry[], answer: TriviaEntry) =>
  uniqueBy(
    order.filter((entry) => entry.code !== answer.code),
    (entry) => entry.code,
  );

/**
 * Who opened the {year} final? / Who sang last? Four of that final's
 * entries. "Last" is the last to sing, even where the slots skip a number
 * (the Netherlands' empty 5th in 2024).
 */
export const runningQuestion: QuizGenerator = (ctx, random) => {
  const years = cached(ctx, 'running', () =>
    ctx.years.filter((year) => {
      const order = runningOrderOf(ctx.index, year);

      return order.length >= 4 && othersOf(order, order[0]).length >= 3;
    }),
  );

  if (!years.length) return null;

  const year = pick(random, years);
  const order = runningOrderOf(ctx.index, year);
  const slot = random() < 0.5 ? 'first' : 'last';
  const answer = slot === 'first' ? order[0] : order[order.length - 1];
  const others = othersOf(order, answer);

  if (others.length < 3) return null;

  const wrong = sample(random, others, 3);

  return choiceQuestion(random, {
    key: `running:${year}:${slot}`,
    year,
    about: [answer.id],
    prompt: { type: 'running', year, slot },
    right: { kind: 'entry', id: answer.id },
    wrong: wrong.map((entry) => ({ kind: 'entry', id: entry.id })),
    difficulty: questionDifficulty({
      type: 'running',
      year,
      obscurity: obscurityOf(answer),
    }),
    fact: { kind: 'result', entryId: answer.id },
  });
};
