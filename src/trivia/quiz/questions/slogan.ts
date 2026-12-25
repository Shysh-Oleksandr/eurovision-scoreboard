import { winnersOf } from '../../triviaIndex';
import { cached, choiceQuestion, foldText, pick, sample } from '../context';
import { questionDifficulty } from '../difficulty';
import type { QuizGenerator } from '../types';

/** Wrong options come from the nearest this many other slogan years. */
const NEAREST = 8;

/**
 * Which year's slogan was "{slogan}"? 2002 on (the first slogan), only
 * slogans used once: "Open Up" (2020, again in 2021) and "United By Music"
 * (2023 on) are never asked. Four years with a slogan, all held: the
 * others' slogans differ, since the asked one was used once.
 */
export const sloganQuestion: QuizGenerator = (ctx, random) => {
  const held = cached(ctx, 'sloganYears', () =>
    ctx.index.data.years.filter(
      (edition) => !edition.cancelled && edition.slogan,
    ),
  );
  const unique = cached(ctx, 'uniqueSlogans', () => {
    const counts = new Map<string, number>();

    ctx.index.data.years.forEach((edition) => {
      if (!edition.slogan) return;
      const key = foldText(edition.slogan);

      counts.set(key, (counts.get(key) ?? 0) + 1);
    });

    return held.filter(
      (edition) => counts.get(foldText(edition.slogan ?? '')) === 1,
    );
  });
  const subjects = unique.filter((edition) => ctx.years.includes(edition.year));

  if (!subjects.length || held.length < 4) return null;

  const edition = pick(random, subjects);
  const nearest = held
    .filter((other) => other.year !== edition.year)
    .sort(
      (a, b) =>
        Math.abs(a.year - edition.year) - Math.abs(b.year - edition.year) ||
        a.year - b.year,
    )
    .slice(0, NEAREST);
  const wrong = sample(random, nearest, 3);

  return choiceQuestion(random, {
    key: `slogan:${edition.year}`,
    year: edition.year,
    about: winnersOf(ctx.index, edition.year).map((entry) => entry.id),
    prompt: { type: 'slogan', slogan: edition.slogan ?? '' },
    right: { kind: 'year', year: edition.year },
    wrong: wrong.map((other) => ({ kind: 'year', year: other.year })),
    difficulty: questionDifficulty({
      type: 'slogan',
      year: edition.year,
      obscurity: 0.25,
    }),
    fact: { kind: 'edition', year: edition.year },
  });
};
