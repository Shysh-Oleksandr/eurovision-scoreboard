import { shuffle } from '../../state/allocationDraw/rng';
import type { TriviaEntry, TriviaIndex } from '../triviaIndex';

import type {
  QuizChoice,
  QuizChoiceQuestion,
  QuizContext,
  QuizFilter,
} from './types';

import { foldForSearch } from '@/data/countries/entrySongs';

/** True when the filter lets a round ask about the year. */
export const inQuizFilter = (year: number, filter: QuizFilter) =>
  filter === 'since2000'
    ? year >= 2000
    : filter === 'classics'
    ? year < 2000
    : true;

const contexts = new WeakMap<TriviaIndex, Map<QuizFilter, QuizContext>>();

/**
 * The data and the filter, with each generator's lists built on first use.
 * One per index and filter, so later rounds reuse the lists.
 */
export const quizContext = (
  index: TriviaIndex,
  filter: QuizFilter,
): QuizContext => {
  const byFilter = contexts.get(index) ?? new Map<QuizFilter, QuizContext>();
  const found = byFilter.get(filter);

  if (found) return found;

  const ctx: QuizContext = {
    index,
    filter,
    years: index.data.years
      .filter(
        (edition) => !edition.cancelled && inQuizFilter(edition.year, filter),
      )
      .map((edition) => edition.year),
    cache: new Map(),
  };

  byFilter.set(filter, ctx);
  contexts.set(index, byFilter);

  return ctx;
};

/** Builds a generator's list once per context. */
export const cached = <T>(ctx: QuizContext, key: string, build: () => T): T => {
  if (!ctx.cache.has(key)) ctx.cache.set(key, build());

  return ctx.cache.get(key) as T;
};

/**
 * Text as compared for sameness: accents, case and punctuation ignored, so
 * "Amen" and "AMEN!" are one title and "#JoinUs" is "joinus".
 */
export const foldText = (text: string) =>
  foldForSearch(text)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** How many entries, over every year, have each folded value. */
export const countBy = (
  entries: readonly TriviaEntry[],
  of: (entry: TriviaEntry) => string,
): Map<string, number> => {
  const counts = new Map<string, number>();

  entries.forEach((entry) => {
    const key = of(entry);

    counts.set(key, (counts.get(key) ?? 0) + 1);
  });

  return counts;
};

export const pick = <T>(random: () => number, items: readonly T[]): T =>
  items[Math.floor(random() * items.length)];

export const sample = <T>(
  random: () => number,
  items: readonly T[],
  count: number,
): T[] => shuffle(items, random).slice(0, count);

/** The first item for each key, in order. */
export const uniqueBy = <T>(
  items: readonly T[],
  keyOf: (item: T) => string,
) => {
  const seen = new Set<string>();

  return items.filter((item) => {
    const key = keyOf(item);

    if (seen.has(key)) return false;
    seen.add(key);

    return true;
  });
};

/** The editions' entries the filter allows (played years only). */
export const entriesInFilter = (ctx: QuizContext): TriviaEntry[] =>
  cached(ctx, 'entries', () =>
    ctx.years.flatMap((year) => [...(ctx.index.byYear.get(year) ?? [])]),
  );

/** A final's entries with a place, best first. */
export const placedFinalists = (
  index: TriviaIndex,
  year: number,
): TriviaEntry[] =>
  (index.byYear.get(year) ?? [])
    .filter((entry) => entry.final?.place !== undefined)
    .sort(
      (a, b) =>
        (a.final?.place ?? 0) - (b.final?.place ?? 0) ||
        (a.final?.running ?? 0) - (b.final?.running ?? 0),
    );

const choiceKey = (choice: QuizChoice) =>
  choice.kind === 'country'
    ? `c:${choice.code}`
    : choice.kind === 'city'
    ? `t:${foldText(choice.city)}`
    : choice.kind === 'year'
    ? `y:${choice.year}`
    : `e:${choice.id}`;

/**
 * A choice question with the options shuffled. Throws on a repeated option:
 * a generator must never make one.
 */
export const choiceQuestion = (
  random: () => number,
  question: Omit<QuizChoiceQuestion, 'kind' | 'choices' | 'answer'> & {
    right: QuizChoice;
    wrong: QuizChoice[];
  },
): QuizChoiceQuestion => {
  const { right, wrong, ...rest } = question;
  const choices = shuffle([right, ...wrong], random);

  if (new Set(choices.map(choiceKey)).size !== choices.length) {
    throw new Error(`Quiz question ${rest.key} repeats an option`);
  }

  return { kind: 'choice', ...rest, choices, answer: choices.indexOf(right) };
};
