import { winnersOf } from '../../triviaIndex';
import type { TriviaEdition } from '../../triviaIndex';
import {
  cached,
  choiceQuestion,
  foldText,
  pick,
  sample,
  uniqueBy,
} from '../context';
import { questionDifficulty } from '../difficulty';
import type { QuizContext, QuizGenerator } from '../types';

/** Wrong options come from the nearest this many other editions. */
const NEAREST = 10;

/** Every edition that was held, oldest first (whatever the filter). */
const heldEditions = (ctx: QuizContext): TriviaEdition[] =>
  cached(ctx, 'held', () =>
    ctx.index.data.years.filter((edition) => !edition.cancelled),
  );

/** Other held editions in another city, nearest year first. */
const elsewhere = (ctx: QuizContext, edition: TriviaEdition) =>
  heldEditions(ctx)
    .filter((other) => foldText(other.city) !== foldText(edition.city))
    .sort(
      (a, b) =>
        Math.abs(a.year - edition.year) - Math.abs(b.year - edition.year) ||
        a.year - b.year,
    );

const editionsInFilter = (ctx: QuizContext) =>
  ctx.years.flatMap((year) => {
    const edition = ctx.index.editions.get(year);

    return edition ? [edition] : [];
  });

const winnerIds = (ctx: QuizContext, year: number) =>
  winnersOf(ctx.index, year).map((entry) => entry.id);

/**
 * Where was Eurovision {year}? Four cities: the host and three that hosted
 * in years near it, none the same city.
 */
export const hostCityQuestion: QuizGenerator = (ctx, random) => {
  const editions = editionsInFilter(ctx);

  if (!editions.length) return null;

  const edition = pick(random, editions);
  const cities = uniqueBy(elsewhere(ctx, edition), (other) =>
    foldText(other.city),
  ).slice(0, NEAREST);
  const wrong = sample(random, cities, 3);

  return choiceQuestion(random, {
    key: `hostCity:${edition.year}`,
    year: edition.year,
    about: winnerIds(ctx, edition.year),
    prompt: { type: 'hostCity', year: edition.year },
    right: { kind: 'city', city: edition.city },
    wrong: wrong.map((other) => ({ kind: 'city', city: other.city })),
    difficulty: questionDifficulty({
      type: 'hostCity',
      year: edition.year,
      obscurity: 0.25,
    }),
    fact: { kind: 'edition', year: edition.year },
  });
};

/**
 * Which year was Eurovision in {city}? Four years near each other; the city
 * hosted in only one of them (Dublin's other years are never options).
 */
export const cityYearQuestion: QuizGenerator = (ctx, random) => {
  const editions = editionsInFilter(ctx);

  if (!editions.length) return null;

  const edition = pick(random, editions);
  const wrong = sample(random, elsewhere(ctx, edition).slice(0, NEAREST), 3);
  const spread =
    Math.max(...wrong.map((other) => Math.abs(other.year - edition.year))) /
    NEAREST;

  return choiceQuestion(random, {
    key: `cityYear:${edition.year}`,
    year: edition.year,
    about: winnerIds(ctx, edition.year),
    prompt: { type: 'cityYear', city: edition.city },
    right: { kind: 'year', year: edition.year },
    wrong: wrong.map((other) => ({ kind: 'year', year: other.year })),
    difficulty: questionDifficulty({
      type: 'cityYear',
      year: edition.year,
      obscurity: 0.25,
      closeness: 1 - Math.min(1, spread),
    }),
    fact: { kind: 'edition', year: edition.year },
  });
};
