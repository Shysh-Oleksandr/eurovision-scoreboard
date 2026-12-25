import { cached, pick, placedFinalists, sample, uniqueBy } from '../context';
import { meanObscurity, questionDifficulty } from '../difficulty';
import type { QuizGenerator, QuizOrderQuestion } from '../types';

/**
 * Put these {year} finalists in the order they finished: four of one final,
 * each on a different place. Closer places are harder.
 */
export const orderQuestion: QuizGenerator = (ctx, random) => {
  const years = cached(ctx, 'order', () =>
    ctx.years.filter(
      (year) =>
        uniqueBy(placedFinalists(ctx.index, year), (entry) =>
          String(entry.final?.place),
        ).length >= 4,
    ),
  );

  if (!years.length) return null;

  const year = pick(random, years);
  const finalists = placedFinalists(ctx.index, year);
  // One entry per place, then four of them, best first.
  const four = sample(
    random,
    uniqueBy(sample(random, finalists, finalists.length), (entry) =>
      String(entry.final?.place),
    ),
    4,
  ).sort((a, b) => (a.final?.place ?? 0) - (b.final?.place ?? 0));
  const answer = four.map((entry) => entry.id);
  let items = sample(random, answer, 4);

  // Never shown already in order: move the first to the end.
  if (items.every((id, i) => id === answer[i])) {
    items = [...items.slice(1), items[0]];
  }

  const places = four.map((entry) => entry.final?.place ?? 0);
  const spread = (places[3] - places[0]) / Math.max(1, finalists.length - 1);
  const question: QuizOrderQuestion = {
    kind: 'order',
    key: `order:${year}:${answer.join(',')}`,
    year,
    about: answer,
    prompt: { type: 'order', year },
    items,
    answer,
    difficulty: questionDifficulty({
      type: 'order',
      year,
      obscurity: meanObscurity(four),
      closeness: 1 - spread,
    }),
    fact: { kind: 'places', year, entryIds: answer },
  };

  return question;
};
