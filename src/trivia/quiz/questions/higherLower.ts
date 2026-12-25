import { cached, choiceQuestion, pick, placedFinalists } from '../context';
import { meanObscurity, questionDifficulty } from '../difficulty';
import type { QuizGenerator } from '../types';

/**
 * Who finished higher in the {year} final? Two entries of that final on
 * different places; never across finals. The nearer their places, the
 * harder.
 */
export const higherLowerQuestion: QuizGenerator = (ctx, random) => {
  const years = cached(ctx, 'higherLower', () =>
    ctx.years.filter((year) => {
      const places = placedFinalists(ctx.index, year).map(
        (entry) => entry.final?.place,
      );

      return new Set(places).size >= 2;
    }),
  );

  if (!years.length) return null;

  const year = pick(random, years);
  const finalists = placedFinalists(ctx.index, year);
  const first = pick(random, finalists);
  const others = finalists.filter(
    (entry) =>
      entry.final?.place !== first.final?.place && entry.code !== first.code,
  );

  if (!others.length) return null;

  const second = pick(random, others);
  const [higher, lower] = [first, second].sort(
    (a, b) => (a.final?.place ?? 0) - (b.final?.place ?? 0),
  );
  const gap = (lower.final?.place ?? 0) - (higher.final?.place ?? 0);

  return choiceQuestion(random, {
    key: `higherLower:${higher.id}:${lower.id}`,
    year,
    about: [higher.id, lower.id],
    prompt: { type: 'higherLower', year },
    right: { kind: 'entry', id: higher.id },
    wrong: [{ kind: 'entry', id: lower.id }],
    difficulty: questionDifficulty({
      type: 'higherLower',
      year,
      obscurity: meanObscurity([higher, lower]),
      closeness: 1 - (gap - 1) / Math.max(1, finalists.length - 2),
    }),
    fact: { kind: 'places', year, entryIds: [higher.id, lower.id] },
  });
};
