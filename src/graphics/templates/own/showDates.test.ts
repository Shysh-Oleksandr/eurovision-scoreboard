import { describe, expect, it } from 'vitest';

import index from '../../../../public/data/editions/index.json';
import { getEditionShows } from '../../data/editionShows';

import { formatShowDates } from './showDates';

const WEEK = ['2026-05-12', '2026-05-14', '2026-05-16'];

describe('formatShowDates', () => {
  it.each([
    ['en-GB', '12, 14 and 16 May 2026'],
    ['de', '12., 14. und 16. Mai 2026'],
    ['fr', '12, 14 et 16 mai 2026'],
    ['pt', '12, 14 e 16 de maio de 2026'],
    ['pl', '12, 14 i 16 maja 2026'],
    ['uk', '12, 14 і 16 травня 2026'],
    ['el', '12, 14 και 16 Μαΐου 2026'],
  ])('writes the month once in %s', (language, text) => {
    expect(formatShowDates(WEEK, language)).toBe(text);
  });

  it('writes one date, and shows in two months', () => {
    expect(formatShowDates(['2024-11-16'], 'en-GB')).toBe('16 November 2024');
    expect(formatShowDates(['2027-04-30', '2027-05-01'], 'en-GB')).toBe(
      '30 April 2027 and 1 May 2027',
    );
    expect(formatShowDates([], 'en-GB')).toBe('');
  });
});

it('has every edition of the index (yarn gen:edition-shows)', () => {
  index.editions
    .filter((e) => !('cancelled' in e && e.cancelled))
    .forEach((e) =>
      expect(
        getEditionShows({ type: e.series as 'esc' | 'jesc', year: e.year }),
      ).toEqual({ city: e.city, dates: e.shows.map((s) => s.date) }),
    );
});
