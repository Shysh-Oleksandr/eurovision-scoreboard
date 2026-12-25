import { cached, choiceQuestion, pick, sample } from '../context';
import { questionDifficulty } from '../difficulty';
import type { QuizGenerator } from '../types';

/** Wrong options come from the final's lowest this many with points. */
const LOWEST = 8;

/**
 * Which of these got nul points in the {year} final? One entry with 0
 * points and three of the same final's lowest that scored (2015's two nul
 * points never share a question).
 */
export const nulPointsQuestion: QuizGenerator = (ctx, random) => {
  const finals = cached(ctx, 'nulPoints', () =>
    ctx.years
      .map((year) => {
        const finalists = (ctx.index.byYear.get(year) ?? []).filter(
          (entry) => entry.final?.points !== undefined,
        );

        return {
          year,
          nul: finalists.filter((entry) => entry.final?.points === 0),
          scored: finalists
            .filter((entry) => (entry.final?.points ?? 0) > 0)
            .sort(
              (a, b) =>
                (a.final?.points ?? 0) - (b.final?.points ?? 0) ||
                a.id.localeCompare(b.id),
            ),
        };
      })
      .filter((final) => final.nul.length >= 1 && final.scored.length >= 3),
  );

  if (!finals.length) return null;

  const final = pick(random, finals);
  const answer = pick(random, final.nul);
  const wrong = sample(random, final.scored.slice(0, LOWEST), 3);

  return choiceQuestion(random, {
    key: `nulPoints:${answer.id}`,
    year: final.year,
    about: [answer.id],
    prompt: { type: 'nulPoints', year: final.year },
    right: { kind: 'entry', id: answer.id },
    wrong: wrong.map((entry) => ({ kind: 'entry', id: entry.id })),
    difficulty: questionDifficulty({
      type: 'nulPoints',
      year: final.year,
      obscurity: 0.75,
    }),
    fact: { kind: 'result', entryId: answer.id },
  });
};
