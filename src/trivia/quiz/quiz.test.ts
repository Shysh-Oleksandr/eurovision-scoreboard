import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { createRng } from '../../state/allocationDraw/rng';
import { TriviaData, TriviaEntry, indexTriviaData } from '../triviaIndex';

import { foldText, inQuizFilter, quizContext } from './context';
import { QUIZ_GENERATORS } from './questions';
import {
  MAX_PER_TYPE,
  MAX_PER_YEAR,
  QUIZ_MAX_POINTS,
  QUIZ_ROUND_LENGTH,
  freshRound,
  isCorrect,
  makeRound,
  parseQuizLink,
  placedRight,
  quizLinkValue,
  roundPoints,
  roundScore,
} from './round';
import { buildQuizShareText } from './share';
import {
  QUIZ_FILTERS,
  QuizChoice,
  QuizChoiceQuestion,
  QuizFilter,
  QuizQuestion,
  QuizQuestionType,
} from './types';

/*
 * Every question type against the data, worked out again here without the
 * generators' code: thousands of questions per type and filter, each with
 * exactly one right option (docs/trivia.md §11).
 */

const data = JSON.parse(
  fs.readFileSync(
    path.join(process.cwd(), 'public', 'data', 'trivia', 'esc-trivia.json'),
    'utf8',
  ),
) as TriviaData;
const index = indexTriviaData(data);
const TYPES = Object.keys(QUIZ_GENERATORS) as QuizQuestionType[];
const SEEDS_PER_TYPE = 400;

const entry = (id: string): TriviaEntry => {
  const found = index.byId.get(id);

  if (!found) throw new Error(`No entry ${id}`);

  return found;
};

const generate = (type: QuizQuestionType, filter: QuizFilter, seed: number) =>
  QUIZ_GENERATORS[type](quizContext(index, filter), createRng(seed));

/** One context per filter, so each type's lists are built once. */
const contexts = Object.fromEntries(
  QUIZ_FILTERS.map((filter) => [filter, quizContext(index, filter)]),
) as Record<QuizFilter, ReturnType<typeof quizContext>>;

const questionsOf = (type: QuizQuestionType, filter: QuizFilter) =>
  Array.from({ length: SEEDS_PER_TYPE }, (_, seed) =>
    QUIZ_GENERATORS[type](contexts[filter], createRng(`${type}:${seed}`)),
  ).filter((question): question is QuizQuestion => question !== null);

const editionOf = (year: number) => {
  const edition = index.editions.get(year);

  if (!edition) throw new Error(`No edition ${year}`);

  return edition;
};

const finalists = (year: number) =>
  (index.byYear.get(year) ?? []).filter((e) => e.final);

const folded = new Map<string, string>();
/** foldText, remembered: the checks below fold every title thousands of times. */
const fold = (text: string) => {
  let found = folded.get(text);

  if (found === undefined) {
    found = foldText(text);
    folded.set(text, found);
  }

  return found;
};

/** Entries with the folded song title (in that year when asked with one). */
const sameTitle = (subject: TriviaEntry, withYear: boolean) =>
  data.entries.filter(
    (e) =>
      fold(e.song) === fold(subject.song) &&
      (!withYear || e.year === subject.year),
  );

const giversOf = (e: TriviaEntry, channel?: 'jury' | 'televote') =>
  e.final?.top?.points === 12
    ? (channel ? e.final.top[channel] : e.final.top.from) ?? []
    : [];

/** Which options the data says are right, worked out from the prompt. */
const rightChoices = (question: QuizChoiceQuestion): number[] => {
  const { prompt } = question;
  const is = (test: (choice: QuizChoice) => boolean) =>
    question.choices.flatMap((choice, i) => (test(choice) ? [i] : []));
  const codeOf = (choice: QuizChoice) =>
    choice.kind === 'country' ? choice.code : '';
  const idOf = (choice: QuizChoice) => ('id' in choice ? choice.id : '');

  switch (prompt.type) {
    case 'winner':
      return is((choice) =>
        finalists(prompt.year).some(
          (e) => e.final?.place === 1 && e.code === codeOf(choice),
        ),
      );
    case 'songCountry': {
      const matches = sameTitle(entry(prompt.entryId), prompt.withYear);

      return is((choice) => matches.some((e) => e.code === codeOf(choice)));
    }
    case 'songArtist': {
      const matches = sameTitle(entry(prompt.entryId), prompt.withYear);

      return is((choice) =>
        matches.some(
          (e) => fold(e.artist) === fold(entry(idOf(choice)).artist),
        ),
      );
    }
    case 'artistSong': {
      const subject = entry(prompt.entryId);
      const matches = data.entries.filter(
        (e) =>
          fold(e.artist) === fold(subject.artist) &&
          (!prompt.withYear || e.year === subject.year),
      );

      return is((choice) =>
        matches.some((e) => fold(e.song) === fold(entry(idOf(choice)).song)),
      );
    }
    case 'higherLower': {
      const places = question.choices.map(
        (choice) => entry(idOf(choice)).final?.place ?? Infinity,
      );

      return is((choice) => {
        const place = entry(idOf(choice)).final?.place ?? Infinity;

        return places.every((other) => place <= other);
      });
    }
    case 'twelve': {
      const givers = giversOf(entry(prompt.entryId), prompt.channel);

      return is((choice) =>
        prompt.flipped
          ? !givers.includes(codeOf(choice))
          : givers.includes(codeOf(choice)),
      );
    }
    case 'hostCity':
      return is(
        (choice) =>
          choice.kind === 'city' &&
          fold(choice.city) === fold(editionOf(prompt.year).city),
      );
    case 'cityYear':
      return is(
        (choice) =>
          choice.kind === 'year' &&
          !editionOf(choice.year).cancelled &&
          fold(editionOf(choice.year).city) === fold(prompt.city),
      );
    case 'slogan':
      return is(
        (choice) =>
          choice.kind === 'year' &&
          fold(editionOf(choice.year).slogan ?? '') === fold(prompt.slogan),
      );
    case 'running': {
      const slots = finalists(prompt.year).map((e) => e.final?.running ?? 0);
      const slot =
        prompt.slot === 'first' ? Math.min(...slots) : Math.max(...slots);

      return is((choice) => entry(idOf(choice)).final?.running === slot);
    }
    case 'notQualified':
      return is((choice) => !entry(idOf(choice)).final);
    case 'nulPoints':
      return is((choice) => entry(idOf(choice)).final?.points === 0);
  }
};

describe.each(TYPES)('the %s question', (type) => {
  it.each(QUIZ_FILTERS)('has exactly one right answer (%s)', (filter) => {
    const questions = questionsOf(type, filter);

    questions.forEach((question) => {
      expect(question.prompt.type).toBe(type);
      expect(inQuizFilter(question.year, filter)).toBe(true);
      expect(question.year).not.toBe(2020);
      expect(question.difficulty).toBeGreaterThanOrEqual(0);
      expect(question.difficulty).toBeLessThanOrEqual(1);

      if (question.kind === 'choice') {
        expect(question.choices).toHaveLength(type === 'higherLower' ? 2 : 4);
        expect(rightChoices(question), question.key).toEqual([question.answer]);
        expect(isCorrect(question, question.answer)).toBe(true);
      }
    });
  });
});

describe('what each type may ask', () => {
  const all = (type: QuizQuestionType, filter: QuizFilter = 'all') =>
    questionsOf(type, filter);

  it('asks for winners from that final’s 2nd to 6th, never 1956 or 1969', () => {
    all('winner').forEach((question) => {
      if (question.kind !== 'choice') return;
      expect([1956, 1969]).not.toContain(question.year);
      question.choices.forEach((choice, i) => {
        if (i === question.answer || choice.kind !== 'country') return;
        const place = finalists(question.year).find(
          (e) => e.code === choice.code,
        )?.final?.place;

        expect(place).toBeGreaterThanOrEqual(2);
        expect(place).toBeLessThanOrEqual(6);
      });
    });
  });

  it('never asks a title used twice in one year, and names the year of a reused one', () => {
    const asked = [...all('songCountry'), ...all('songArtist')];

    expect(asked.length).toBeGreaterThan(0);
    asked.forEach((question) => {
      if (question.prompt.type === 'winner' || !('entryId' in question.prompt))
        return;
      const subject = entry(question.prompt.entryId);

      expect(sameTitle(subject, true)).toHaveLength(1);
      if ('withYear' in question.prompt) {
        expect(question.prompt.withYear).toBe(
          sameTitle(subject, false).length > 1,
        );
      }
    });
    // "Amen", 2021 (Austria and Slovenia).
    expect(asked.some((q) => q.key.includes('2021-AT'))).toBe(false);
  });

  it('only takes options from the subject’s own year', () => {
    (['songCountry', 'songArtist', 'artistSong'] as const).forEach((type) => {
      all(type).forEach((question) => {
        if (question.kind !== 'choice') return;
        question.choices.forEach((choice) => {
          if (choice.kind === 'country') {
            expect(
              index.byYear
                .get(question.year)
                ?.some((e) => e.code === choice.code),
            ).toBe(true);
          } else if ('id' in choice) {
            expect(entry(choice.id).year).toBe(question.year);
          }
        });
      });
    });
  });

  it('puts four finalists of one final on different places, never already in order', () => {
    const questions = all('order');

    expect(questions.length).toBeGreaterThan(0);
    questions.forEach((question) => {
      if (question.kind !== 'order') throw new Error('not an order');
      const places = question.answer.map((id) => entry(id).final?.place ?? 0);

      expect(question.answer).toHaveLength(4);
      expect([...places].sort((a, b) => a - b)).toEqual(places);
      expect(new Set(places).size).toBe(4);
      question.answer.forEach((id) =>
        expect(entry(id).year).toBe(question.year),
      );
      expect([...question.items].sort()).toEqual([...question.answer].sort());
      expect(question.items).not.toEqual(question.answer);
      expect(isCorrect(question, question.answer)).toBe(true);
      expect(isCorrect(question, question.items)).toBe(false);
    });
  });

  it('asks who gave the 12 from 1975, with the channel from 2016, never the entry’s own country', () => {
    const questions = all('twelve');

    expect(
      questions.some((q) => q.prompt.type === 'twelve' && q.prompt.flipped),
    ).toBe(true);
    questions.forEach((question) => {
      if (question.kind !== 'choice' || question.prompt.type !== 'twelve')
        return;
      const subject = entry(question.prompt.entryId);

      expect(subject.year).toBeGreaterThanOrEqual(1975);
      expect(Boolean(question.prompt.channel)).toBe(subject.year >= 2016);
      expect(
        question.choices.some(
          (choice) => choice.kind === 'country' && choice.code === subject.code,
        ),
      ).toBe(false);
    });
  });

  it('never asks a slogan used twice, or before 2002', () => {
    const questions = all('slogan');

    expect(questions.length).toBeGreaterThan(0);
    questions.forEach((question) => {
      if (question.prompt.type !== 'slogan') return;
      expect(question.year).toBeGreaterThanOrEqual(2002);
      expect(['Open Up', 'United By Music']).not.toContain(
        question.prompt.slogan,
      );
    });
    expect(generate('slogan', 'classics', 1)).toBeNull();
  });

  it('asks who didn’t qualify from 2004, all four from one semi-final', () => {
    all('notQualified').forEach((question) => {
      if (question.kind !== 'choice' || question.prompt.type !== 'notQualified')
        return;
      expect(question.year).toBeGreaterThanOrEqual(2004);
      question.choices.forEach((choice) => {
        if (choice.kind !== 'entry') return;
        expect(entry(choice.id).semi?.stage).toBe(
          (question.prompt as { stage: string }).stage,
        );
        expect(entry(choice.id).disqualified).toBeUndefined();
      });
    });
    expect(generate('notQualified', 'classics', 1)).toBeNull();
  });

  it('never puts both of 2015’s nul points in one question', () => {
    for (let seed = 0; seed < 2000; seed += 1) {
      const question = generate('nulPoints', 'since2000', seed);

      if (question?.kind !== 'choice') continue;
      const nul = question.choices.filter(
        (choice) =>
          choice.kind === 'entry' && entry(choice.id).final?.points === 0,
      );

      expect(nul).toHaveLength(1);
    }
  });

  it('never offers a year where the city hosted again (Dublin)', () => {
    all('cityYear').forEach((question) => {
      if (question.kind !== 'choice' || question.prompt.type !== 'cityYear')
        return;
      const { city } = question.prompt;

      expect(
        question.choices.filter(
          (choice) =>
            choice.kind === 'year' &&
            fold(editionOf(choice.year).city) === fold(city),
        ),
      ).toHaveLength(1);
    });
  });
});

describe('a round', () => {
  const seeds = Array.from({ length: 60 }, (_, i) => `seed-${i}`);

  it.each(QUIZ_FILTERS)(
    'has ten questions, easiest first, within the limits (%s)',
    (filter) => {
      seeds.forEach((seed) => {
        const { questions } = makeRound(index, { seed, filter });

        expect(questions).toHaveLength(QUIZ_ROUND_LENGTH);
        expect(new Set(questions.map((q) => q.key)).size).toBe(
          QUIZ_ROUND_LENGTH,
        );
        questions.forEach((question, i) => {
          expect(inQuizFilter(question.year, filter)).toBe(true);
          if (i > 0) {
            expect(question.difficulty).toBeGreaterThanOrEqual(
              questions[i - 1].difficulty,
            );
          }
        });

        const count = (of: (q: QuizQuestion) => unknown) => {
          const counts = new Map<unknown, number>();

          questions.forEach((q) =>
            counts.set(of(q), (counts.get(of(q)) ?? 0) + 1),
          );

          return Math.max(...counts.values());
        };

        expect(count((q) => q.prompt.type)).toBeLessThanOrEqual(MAX_PER_TYPE);
        expect(count((q) => q.year)).toBeLessThanOrEqual(MAX_PER_YEAR);

        const about = questions.flatMap((q) => q.about);

        expect(new Set(about).size).toBe(about.length);
      });
    },
  );

  it('mixes the types', () => {
    seeds.forEach((seed) => {
      const types = new Set(
        makeRound(index, { seed }).questions.map((q) => q.prompt.type),
      );

      expect(types.size).toBeGreaterThanOrEqual(6);
    });
  });

  it('is the same for the same seed and filter, and differs otherwise', () => {
    const keys = (seed: string, filter: QuizFilter = 'all') =>
      makeRound(index, { seed, filter }).questions.map((q) => q.key);

    expect(keys('K7Q-2MX')).toEqual(keys('K7Q-2MX'));
    expect(keys('K7Q-2MX')).not.toEqual(keys('K7Q-2MY'));
    expect(keys('K7Q-2MX')).not.toEqual(keys('K7Q-2MX', 'classics'));
  });

  it('keeps recent questions out', () => {
    const first = makeRound(index, { seed: 'a' });
    const recent = first.questions.map((q) => q.key);
    const next = makeRound(index, { seed: 'a', recent });

    expect(next.questions.some((q) => recent.includes(q.key))).toBe(false);
  });

  it('starts easier than it ends, on average', () => {
    const mean = (at: number) =>
      seeds.reduce(
        (sum, seed) =>
          sum + makeRound(index, { seed }).questions[at].difficulty,
        0,
      ) / seeds.length;

    expect(mean(9) - mean(0)).toBeGreaterThan(0.25);
  });

  it('scores right answers and an order put back right', () => {
    const round = makeRound(index, { seed: 'score' });
    const right = round.questions.map((q) => q.answer);

    expect(roundScore(round, right)).toBe(QUIZ_ROUND_LENGTH);
    expect(roundScore(round, [])).toBe(0);
    expect(roundScore(round, right.slice(0, 3))).toBe(3);

    const [order] = questionsOf('order', 'all');

    if (order.kind !== 'order') throw new Error('not an order');
    const [a, b, c, d] = order.answer;

    expect(placedRight(order, [a, b, d, c])).toBe(2);
    expect(isCorrect(order, [a, b, d, c])).toBe(false);
  });
});

describe('playing rounds', () => {
  it('scores on the ladder, 58 at most', () => {
    const round = makeRound(index, { seed: 'LADDER' });
    const right = round.questions.map((q) => q.answer);
    const wrong = (i: number) => {
      const q = round.questions[i];

      return q.kind === 'choice'
        ? (q.answer + 1) % q.choices.length
        : [...q.items];
    };

    expect(QUIZ_MAX_POINTS).toBe(58);
    expect(roundPoints(round, right)).toBe(58);
    expect(roundPoints(round, [right[0], wrong(1), right[2]])).toBe(1 + 3);
    expect(roundPoints(round, [...right.slice(0, 9), wrong(9)])).toBe(46);
  });

  it('makes fresh rounds that a link replays, avoiding recent questions', () => {
    const first = freshRound(index, 'all', [], createRng(1));
    const recent = first.questions.map((q) => q.key);
    const next = freshRound(index, 'all', recent, createRng(2));

    expect(next.questions.some((q) => recent.includes(q.key))).toBe(false);
    expect(next.seed).toMatch(/^[A-Z0-9]{6}$/);
    // The link's round is the same round.
    const link = parseQuizLink(quizLinkValue(next));

    expect(link).toEqual({ filter: 'all', seed: next.seed });
    expect(
      makeRound(index, link as { filter: QuizFilter; seed: string }).questions,
    ).toEqual(next.questions);
  });

  it('reads only well-formed links', () => {
    expect(parseQuizLink('since2000-K7Q-2MX')).toEqual({
      filter: 'since2000',
      seed: 'K7Q2MX',
    });
    expect(parseQuizLink('classics-k7q2mx')).toEqual({
      filter: 'classics',
      seed: 'K7Q2MX',
    });
    expect(parseQuizLink('1')).toBeNull();
    expect(parseQuizLink('all-K7Q')).toBeNull();
    expect(parseQuizLink('nineties-K7Q2MX')).toBeNull();
  });

  it('shares hearts and the link, no answers', () => {
    const round = makeRound(index, { seed: 'SHARE1', filter: 'classics' });
    const responses = round.questions.map((q, i) =>
      i % 3 === 0 && q.kind === 'choice'
        ? (q.answer + 1) % q.choices.length
        : q.answer,
    );
    const text = buildQuizShareText('DouzePoints Quiz', round, responses);
    const [title, hearts, url] = text.split('\n');

    expect(title).toBe('DouzePoints Quiz');
    expect(Array.from(hearts)).toHaveLength(10);
    expect(url).toBe('https://douzepoints.app/?quiz=classics-SHARE1');
  });
});
