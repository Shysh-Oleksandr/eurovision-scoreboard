import type { TriviaEntry } from '../../triviaIndex';
import {
  cached,
  choiceQuestion,
  entriesInFilter,
  pick,
  sample,
} from '../context';
import { questionDifficulty } from '../difficulty';
import type { QuizGenerator } from '../types';

type Semi = {
  year: number;
  stage: 'SF1' | 'SF2';
  out: TriviaEntry[];
  through: TriviaEntry[];
};

/**
 * Which of these didn't reach the {year} final? 2004 on: four entries of
 * one semi-final, one out and three that sang in the final (the Netherlands,
 * disqualified in 2024 after qualifying, is neither).
 */
export const notQualifiedQuestion: QuizGenerator = (ctx, random) => {
  const semis = cached(ctx, 'notQualified', () => {
    const byKey = new Map<string, Semi>();

    entriesInFilter(ctx).forEach((entry) => {
      const { semi } = entry;

      if (!semi || entry.disqualified) return;
      const key = `${entry.year}:${semi.stage}`;
      const found = byKey.get(key) ?? {
        year: entry.year,
        stage: semi.stage,
        out: [],
        through: [],
      };

      if (!semi.qualified) found.out.push(entry);
      else if (entry.final) found.through.push(entry);
      byKey.set(key, found);
    });

    return [...byKey.values()].filter(
      (semi) => semi.out.length >= 1 && semi.through.length >= 3,
    );
  });

  if (!semis.length) return null;

  const semi = pick(random, semis);
  const answer = pick(random, semi.out);
  const wrong = sample(random, semi.through, 3);

  return choiceQuestion(random, {
    key: `notQualified:${answer.id}`,
    year: semi.year,
    about: [answer.id],
    prompt: { type: 'notQualified', year: semi.year, stage: semi.stage },
    right: { kind: 'entry', id: answer.id },
    wrong: wrong.map((entry) => ({ kind: 'entry', id: entry.id })),
    difficulty: questionDifficulty({
      type: 'notQualified',
      year: semi.year,
      obscurity: 0.5,
    }),
    fact: { kind: 'result', entryId: answer.id },
  });
};
