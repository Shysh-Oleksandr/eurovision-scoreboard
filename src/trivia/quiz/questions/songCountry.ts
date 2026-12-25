import { regionOf } from '../../regions';
import type { TriviaIndex } from '../../triviaIndex';
import {
  cached,
  choiceQuestion,
  entriesInFilter,
  pick,
  sample,
  uniqueBy,
} from '../context';
import { obscurityOf, questionDifficulty } from '../difficulty';
import type { QuizGenerator } from '../types';

import { nameUse, titleCounts } from './names';

/** The year's other countries. */
const otherCountriesOf = (index: TriviaIndex, year: number, code: string) =>
  uniqueBy(
    (index.byYear.get(year) ?? []).filter((entry) => entry.code !== code),
    (entry) => entry.code,
  ).map((entry) => entry.code);

/**
 * Which country sang {song}? Four countries of that year, up to two from
 * the answer's region first. The question names the year when the title
 * came back in another year; a title used twice in one year is never asked.
 */
export const songCountryQuestion: QuizGenerator = (ctx, random) => {
  const titles = titleCounts(ctx);
  const subjects = cached(ctx, 'songCountry', () =>
    entriesInFilter(ctx).filter(
      (entry) =>
        nameUse(titles, entry, entry.song).uniqueInYear &&
        otherCountriesOf(ctx.index, entry.year, entry.code).length >= 3,
    ),
  );

  if (!subjects.length) return null;

  const entry = pick(random, subjects);
  const region = regionOf(entry.code);
  const others = otherCountriesOf(ctx.index, entry.year, entry.code);
  const near = sample(
    random,
    others.filter((code) => regionOf(code) === region),
    2,
  );
  const far = sample(
    random,
    others.filter((code) => !near.includes(code)),
    3 - near.length,
  );
  const { withYear } = nameUse(titles, entry, entry.song);

  return choiceQuestion(random, {
    key: `songCountry:${entry.id}`,
    year: entry.year,
    about: [entry.id],
    prompt: { type: 'songCountry', entryId: entry.id, withYear },
    right: { kind: 'country', code: entry.code },
    wrong: [...near, ...far].map((code) => ({ kind: 'country', code })),
    difficulty: questionDifficulty({
      type: 'songCountry',
      year: entry.year,
      obscurity: obscurityOf(entry),
      closeness: near.length / 2,
    }),
    fact: { kind: 'result', entryId: entry.id },
  });
};
