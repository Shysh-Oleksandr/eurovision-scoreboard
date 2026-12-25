import {
  createRng,
  newDrawCode,
  normalizeDrawCode,
} from '../../state/allocationDraw/rng';
import type { TriviaIndex } from '../triviaIndex';

import { quizContext } from './context';
import { eraOf } from './difficulty';
import { QUIZ_GENERATORS, QUIZ_TYPE_WEIGHTS } from './questions';
import type {
  QuizFilter,
  QuizQuestion,
  QuizQuestionType,
  QuizResponse,
} from './types';

/**
 * A Quiz round (docs/trivia.md §11): ten questions of mixed types, easiest
 * first, from a seed and a year filter. The same seed, filter and data make
 * the same round, so a round can be shared later as a link.
 */

export const QUIZ_ROUND_LENGTH = 10;

/** At most this many questions of one type, and about one year, a round. */
export const MAX_PER_TYPE = 2;
export const MAX_PER_YEAR = 2;

/** Questions made to choose a round's ten from. */
const POOL_SIZE = 40;
const POOL_TRIES = 400;

/**
 * In an "All" round, the share of questions about older contests kept: most
 * players know the recent ones best, so a round leans newer without leaving
 * the classics out (1 for 2016 on, 0.5 before 1975).
 */
const keepInAll = (year: number) => 1 - eraOf(year) / 2;

/** How far (in pool ranks) a pick may stray from its difficulty slot. */
const JITTER = 4;

export type QuizRound = {
  seed: string;
  filter: QuizFilter;
  questions: QuizQuestion[];
};

/** A new round's seed: six letters and digits hard to confuse ("K7Q2MX"). */
export const newQuizSeed = (random: () => number = Math.random) =>
  normalizeDrawCode(newDrawCode(random));

/**
 * What each question is worth, in order: the scoring ladder, from 1 point
 * for the first (easiest) to douze points for the last.
 */
export const QUIZ_LADDER = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12] as const;

/** The most a round can score (58). */
export const QUIZ_MAX_POINTS = QUIZ_LADDER.reduce((sum, p) => sum + p, 0);

/** Seeds tried for a round with nothing asked lately. */
const FRESH_TRIES = 12;

const weightedPick = (
  random: () => number,
  types: readonly QuizQuestionType[],
): QuizQuestionType => {
  const total = types.reduce((sum, type) => sum + QUIZ_TYPE_WEIGHTS[type], 0);
  let left = random() * total;

  for (const type of types) {
    left -= QUIZ_TYPE_WEIGHTS[type];
    if (left < 0) return type;
  }

  return types[types.length - 1];
};

/** Up to `POOL_SIZE` different questions the filter allows. */
const makePool = (
  index: TriviaIndex,
  filter: QuizFilter,
  random: () => number,
  skip: ReadonlySet<string>,
): QuizQuestion[] => {
  const ctx = quizContext(index, filter);
  let types = Object.keys(QUIZ_GENERATORS) as QuizQuestionType[];
  const pool = new Map<string, QuizQuestion>();

  for (
    let i = 0;
    i < POOL_TRIES && pool.size < POOL_SIZE && types.length;
    i += 1
  ) {
    const type = weightedPick(random, types);
    const question = QUIZ_GENERATORS[type](ctx, random);

    // A type with nothing left for this filter (no slogans before 2002).
    if (!question) types = types.filter((other) => other !== type);
    else if (filter === 'all' && random() >= keepInAll(question.year)) {
      // Asked about an older contest: kept less often.
    } else if (!skip.has(question.key) && !pool.has(question.key)) {
      pool.set(question.key, question);
    }
  }

  return [...pool.values()];
};

/** Whether `question` can join `picked`: type, year and entry limits. */
const fits = (question: QuizQuestion, picked: readonly QuizQuestion[]) =>
  picked.filter((other) => other.prompt.type === question.prompt.type).length <
    MAX_PER_TYPE &&
  picked.filter((other) => other.year === question.year).length <
    MAX_PER_YEAR &&
  !picked.some((other) =>
    other.about.some((id) => question.about.includes(id)),
  );

/**
 * Ten of the pool, one near each tenth of its difficulty range, then sorted
 * easiest first. The limits give way only if nothing else is left.
 */
const chooseTen = (
  pool: readonly QuizQuestion[],
  random: () => number,
): QuizQuestion[] => {
  const sorted = [...pool].sort(
    (a, b) => a.difficulty - b.difficulty || a.key.localeCompare(b.key),
  );
  const picked: QuizQuestion[] = [];

  for (let slot = 0; slot < QUIZ_ROUND_LENGTH; slot += 1) {
    const target = ((slot + 0.5) / QUIZ_ROUND_LENGTH) * sorted.length;
    const ranked = sorted
      .map((question, rank) => ({
        question,
        // A type already in the round waits a little: rounds stay mixed.
        distance:
          Math.abs(rank - target) +
          random() * JITTER +
          picked.filter((other) => other.prompt.type === question.prompt.type)
            .length *
            JITTER,
      }))
      .filter(({ question }) => !picked.includes(question))
      .sort((a, b) => a.distance - b.distance)
      .map(({ question }) => question);
    const next = ranked.find((question) => fits(question, picked)) ?? ranked[0];

    if (next) picked.push(next);
  }

  return picked.sort(
    (a, b) => a.difficulty - b.difficulty || a.key.localeCompare(b.key),
  );
};

/**
 * Makes a round. `recent` are keys of questions asked lately, kept out while
 * enough others are left (a round shared as a link is made without them).
 */
export const makeRound = (
  index: TriviaIndex,
  {
    seed,
    filter = 'all',
    recent = [],
  }: { seed: string; filter?: QuizFilter; recent?: Iterable<string> },
): QuizRound => {
  const random = createRng(`quiz:${filter}:${seed}`);
  const skip = new Set(recent);
  let pool = makePool(index, filter, random, skip);

  if (pool.length < QUIZ_ROUND_LENGTH * 2 && skip.size) {
    pool = makePool(index, filter, random, new Set());
  }

  return { seed, filter, questions: chooseTen(pool, random) };
};

/**
 * A new round that repeats as little as possible of what was asked lately,
 * made from its seed alone (no `recent`), so a link with the seed plays the
 * same round: of a few new seeds, the round with the fewest recent
 * questions, the first with none.
 */
export const freshRound = (
  index: TriviaIndex,
  filter: QuizFilter,
  recent: Iterable<string> = [],
  random: () => number = Math.random,
): QuizRound => {
  const seen = new Set(recent);
  let best: { round: QuizRound; repeats: number } | null = null;

  for (let i = 0; i < FRESH_TRIES; i += 1) {
    const round = makeRound(index, { seed: newQuizSeed(random), filter });
    const repeats = round.questions.filter((q) => seen.has(q.key)).length;

    if (!best || repeats < best.repeats) best = { round, repeats };
    if (repeats === 0) break;
  }

  return (best as { round: QuizRound }).round;
};

/* ---------- links ---------- */

/** `?quiz=` in a shared round's link: the filter and the seed. */
export const quizLinkValue = (round: Pick<QuizRound, 'filter' | 'seed'>) =>
  `${round.filter}-${round.seed}`;

/** The filter and seed of a `?quiz=` value, or null for anything else. */
export const parseQuizLink = (
  value: string,
): { filter: QuizFilter; seed: string } | null => {
  const match = /^(all|since2000|classics)-([A-Za-z0-9-]{6,8})$/.exec(
    value.trim(),
  );
  const seed = match ? normalizeDrawCode(match[2]) : '';

  return match && seed.length === 6
    ? { filter: match[1] as QuizFilter, seed }
    : null;
};

/* ---------- answers ---------- */

/** The player's answer is right: the choice, or the whole order. */
export const isCorrect = (question: QuizQuestion, response: QuizResponse) =>
  question.kind === 'choice'
    ? response === question.answer
    : Array.isArray(response) &&
      response.length === question.answer.length &&
      question.answer.every((id, i) => response[i] === id);

/** How many of an order's items the player put in the right place. */
export const placedRight = (
  question: QuizQuestion,
  response: readonly string[],
) =>
  question.kind === 'order'
    ? question.answer.filter((id, i) => response[i] === id).length
    : 0;

/** The points of the answers so far, each worth its place on the ladder. */
export const roundPoints = (
  round: QuizRound,
  responses: readonly (QuizResponse | undefined)[],
) =>
  round.questions.reduce(
    (sum, question, i) =>
      responses[i] !== undefined &&
      isCorrect(question, responses[i] as QuizResponse)
        ? sum + (QUIZ_LADDER[i] ?? 0)
        : sum,
    0,
  );

/** Right answers so far; a question not answered yet doesn't count. */
export const roundScore = (
  round: QuizRound,
  responses: readonly (QuizResponse | undefined)[],
) =>
  round.questions.filter(
    (question, i) =>
      responses[i] !== undefined &&
      isCorrect(question, responses[i] as QuizResponse),
  ).length;
