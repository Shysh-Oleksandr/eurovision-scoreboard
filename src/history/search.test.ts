import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import type { EditionsIndex } from './editionsData';
import { matchRange, prepareSearch, searchHistory } from './search';

const index = JSON.parse(
  fs.readFileSync(
    path.join(process.cwd(), 'public', 'data', 'editions', 'index.json'),
    'utf8',
  ),
) as EditionsIndex;
const prepared = prepareSearch(index);
const search = (query: string) => {
  const result = searchHistory(prepared, query);

  if (!result) throw new Error(`No result for "${query}"`);

  return result;
};

describe('History search', () => {
  it('finds a country, all its entries, and counts them', () => {
    const { countries, entries } = search('ireland');

    expect(countries.map((c) => c.code)).toEqual(['IE']);
    expect(countries[0].wins).toBe(7);
    expect(countries[0].esc).toBe(
      index.entries.filter((e) => e.series === 'esc' && e.code === 'IE').length,
    );
    expect(entries.every((e) => e.code === 'IE')).toBe(true);
    expect(entries[0].year).toBeGreaterThanOrEqual(entries[1].year);
  });

  it('finds an artist with accents ignored', () => {
    expect(search('zelmerlow').entries.map((e) => e.id)).toContain('2015-SE');
    expect(search('loreen').entries.map((e) => e.id)).toEqual([
      '2023-SE',
      '2012-SE',
    ]);
  });

  it('finds names a country competed under', () => {
    expect(search('yugoslavia').countries.map((c) => c.code)).toEqual(['YU']);
    expect(search('f.y.r').countries.map((c) => c.code)).toEqual(['MK']);
    expect(search('turkey').countries.map((c) => c.code)).toEqual(['TR']);
  });

  it('finds editions by year and host city', () => {
    expect(search('1974').editions.map((e) => e.year)).toEqual([1974]);
    expect(
      search('197').editions.filter((e) => e.series === 'esc'),
    ).toHaveLength(10);
    const dublin = search('dublin').editions;

    expect(dublin.map((e) => e.year)).toEqual(
      expect.arrayContaining([1971, 1981, 1988, 1994, 1995, 1997]),
    );
    expect(search('1974').countries).toEqual([]);
  });

  it('marks where the query sits, accents ignored', () => {
    expect(matchRange('Måns Zelmerlöw', 'zelmerlow')).toEqual([5, 14]);
    expect(matchRange('Loreen', 'reen')).toEqual([2, 6]);
    expect(matchRange('ABBA', 'x')).toBeNull();
  });

  it('says nothing for an empty query', () => {
    expect(searchHistory(prepared, '  ')).toBeNull();
  });

  it('finds two countries named together', () => {
    const pair = (query: string) => searchHistory(prepared, query)?.pair;

    expect(pair('greece cyprus')).toEqual({ a: 'GR', b: 'CY' });
    expect(pair('Cyprus and Greece')).toEqual({ a: 'CY', b: 'GR' });
    expect(pair('uk ireland')).toEqual({ a: 'GB', b: 'IE' });
    expect(pair('united kingdom vs ireland')).toEqual({ a: 'GB', b: 'IE' });
    expect(pair('north macedonia serbia')).toEqual({ a: 'MK', b: 'RS' });
    expect(pair('swe norway')).toEqual({ a: 'SE', b: 'NO' });
    expect(
      searchHistory(prepared, 'greece cyprus')
        ?.countries.map((c) => c.code)
        .sort(),
    ).toEqual(['CY', 'GR']);
    expect(pair('greece')).toBeNull();
    expect(pair('greece greece')).toBeNull();
    expect(pair('abba waterloo')).toBeNull();
    expect(pair('1974')).toBeNull();
  });
});
