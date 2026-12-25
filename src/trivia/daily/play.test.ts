import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { triviaCountryName } from '../countryNames';
import { TriviaData, indexTriviaData } from '../triviaIndex';

import { applyGuess } from './play';
import { buildSearchIndex, isNumbersOnlyQuery, searchEntries } from './search';

const data = JSON.parse(
  fs.readFileSync(
    path.join(process.cwd(), 'public', 'data', 'trivia', 'esc-trivia.json'),
    'utf8',
  ),
) as TriviaData;
const index = indexTriviaData(data);
const search = buildSearchIndex(index.entries, triviaCountryName);
const ids = (query: string) => searchEntries(search, query).map((e) => e.id);

const ANSWER = '2013-DK';

describe('playing a guess', () => {
  it("starts today's game at a level and keeps it going", () => {
    const one = applyGuess({ results: {} }, 42, 'easy', ANSWER, '2012-SE');
    const two = applyGuess(one, 42, 'easy', ANSWER, null);

    expect(one.current?.easy).toEqual({ puzzle: 42, guesses: ['2012-SE'] });
    expect(two.current?.easy?.guesses).toEqual(['2012-SE', null]);
    expect(two.results).toEqual({});
  });

  it('keeps the levels apart', () => {
    const easy = applyGuess({ results: {} }, 42, 'easy', ANSWER, '2012-SE');
    const hard = applyGuess(easy, 42, 'hard', '1999-DE', '2012-SE');

    expect(hard.current?.easy?.guesses).toEqual(['2012-SE']);
    expect(hard.current?.hard?.guesses).toEqual(['2012-SE']);
  });

  it('records the points when the answer is guessed', () => {
    const done = applyGuess(
      applyGuess({ results: { '41:easy': 7 } }, 42, 'easy', ANSWER, '2012-SE'),
      42,
      'easy',
      ANSWER,
      ANSWER,
    );

    expect(done.results).toEqual({ '41:easy': 7, '42:easy': 10 });
    expect(done.current?.easy).toEqual({
      puzzle: 42,
      guesses: ['2012-SE', ANSWER],
      points: 10,
    });
  });

  it("keeps the road's tiles and the boards' rows when a puzzle ends", () => {
    const before = {
      results: {},
      road: { '2019-NL': 12, '2018-IL': 0 },
      boards: { '2013-DK': 10 },
    };
    const solved = applyGuess(before, 42, 'easy', ANSWER, ANSWER);
    let missed: ReturnType<typeof applyGuess> = before;

    [null, null, null, null, null, null].forEach((guess) => {
      missed = applyGuess(missed, 42, 'hard', ANSWER, guess);
    });

    [solved, missed].forEach((progress) => {
      expect(progress.road).toEqual(before.road);
      expect(progress.boards).toEqual(before.boards);
    });
  });

  it('ends on nul points after six misses', () => {
    let progress = { results: {} } as ReturnType<typeof applyGuess>;

    [null, null, null, null, null, null].forEach((guess) => {
      progress = applyGuess(progress, 42, 'medium', ANSWER, guess);
    });
    expect(progress.results).toEqual({ '42:medium': 0 });
    expect(applyGuess(progress, 42, 'medium', ANSWER, ANSWER)).toBe(progress);
  });

  it('starts a new game on another day, keeping the old results', () => {
    const yesterday = applyGuess({ results: {} }, 41, 'easy', ANSWER, ANSWER);
    const today = applyGuess(yesterday, 42, 'easy', ANSWER, '2012-SE');

    expect(today.results).toEqual({ '41:easy': 12 });
    expect(today.current?.easy).toEqual({ puzzle: 42, guesses: ['2012-SE'] });
  });

  it('takes no entry twice', () => {
    const one = applyGuess({ results: {} }, 42, 'easy', ANSWER, '2012-SE');

    expect(applyGuess(one, 42, 'easy', ANSWER, '2012-SE')).toBe(one);
  });
});

describe('searching the entries', () => {
  it('finds an entry by country, artist, song or year', () => {
    expect(ids('denmark 2013')).toEqual(['2013-DK']);
    expect(ids('emmelie')).toContain('2013-DK');
    expect(ids('only teardrops')).toEqual(['2013-DK']);
    expect(ids('euph')).toContain('2012-SE');
  });

  it('ignores accents and case', () => {
    expect(ids('zelmerlow')).toContain('2015-SE');
    expect(ids('MÅNS')).toContain('2015-SE');
    expect(ids('malmo')).not.toContain('2013-DK'); // a city isn't searchable
  });

  it("lists a country's years newest first, at most 30", () => {
    const years = searchEntries(search, 'denmark').map((e) => e.year);

    expect(years).toEqual([...years].sort((a, b) => b - a));
    expect(years.length).toBeLessThanOrEqual(30);
    expect(ids('denmark 201').every((id) => /^201\d-DK$/.test(id))).toBe(true);
  });

  it('matches word starts, and every word of the query', () => {
    expect(ids('ark')).not.toContain('2013-DK');
    expect(ids('den 2013 emm')).toEqual(['2013-DK']);
    expect(ids('')).toEqual([]);
    expect(ids('  ')).toEqual([]);
  });

  it("finds both of a country's songs in 1956", () => {
    expect(ids('switzerland 1956').sort()).toEqual(['1956-CH', '1956-CH-2']);
  });
});

describe('a search of numbers alone', () => {
  it('never lists a year', () => {
    expect(ids('1991')).toEqual([]);
    expect(ids('2013')).toEqual([]);
    expect(ids('201')).toEqual([]);
  });

  it('still finds a song or artist with that number', () => {
    expect(ids('1944')).toContain('2016-UA');
  });

  it('still lets a year narrow a query with words', () => {
    expect(ids('denmark 2013')).toEqual(['2013-DK']);
  });

  it('is told apart from other queries', () => {
    expect(isNumbersOnlyQuery('1991')).toBe(true);
    expect(isNumbersOnlyQuery(' 19 91 ')).toBe(true);
    expect(isNumbersOnlyQuery('sweden 1991')).toBe(false);
    expect(isNumbersOnlyQuery('')).toBe(false);
  });
});

describe('country names', () => {
  it('names every country that ever sang or voted', () => {
    const codes = new Set(data.entries.map((e) => e.code));

    data.entries.forEach((e) => {
      const top = e.final?.top;

      [
        ...(top?.from ?? []),
        ...(top?.jury ?? []),
        ...(top?.televote ?? []),
      ].forEach((code) => codes.add(code));
    });
    codes.forEach((code) => {
      expect(triviaCountryName(code), code).not.toBe(code);
    });
  });
});
