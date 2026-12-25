import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import type { EditionFile, EditionsIndex } from '../editionsData';

import {
  FACT_ORDER,
  factsFileText,
  factsOfCountry,
  factsOfEdition,
  factsOfEntry,
  HistoryFact,
  historyFacts,
} from './facts';

/*
 * The computed facts against ones checked by hand
 * (.scratch/history/spec-v3.md §2.6), and the committed file against the data.
 */

const folder = path.join(process.cwd(), 'public', 'data', 'editions');
const readText = (name: string) =>
  fs.readFileSync(path.join(folder, name), 'utf8');
const readJson = <T>(name: string): T => JSON.parse(readText(name)) as T;

const index = readJson<EditionsIndex>('index.json');
const editions = index.editions.map(({ series, year }) =>
  readJson<EditionFile>(`${series}-${year}.json`),
);
const facts = historyFacts(index, editions);

const edition = (year: number, series: 'esc' | 'jesc' = 'esc') =>
  factsOfEdition(facts, series, year);
const country = (code: string, series: 'esc' | 'jesc' = 'esc') =>
  factsOfCountry(facts, series, code);
const one = <T extends HistoryFact>(list: T[], kind: T['kind']) => {
  const found = list.filter((fact) => fact.kind === kind);

  expect(found, `one ${kind}`).toHaveLength(1);

  return found[0];
};
const kinds = (list: HistoryFact[]) => list.map((fact) => fact.kind);

describe('facts.json', () => {
  it('is what the data gives (run yarn gen:history-facts)', () => {
    expect(readText('facts.json') === factsFileText(facts)).toBe(true);
  });

  it('holds only codes and entries the index knows', () => {
    const codes = new Set(index.entries.map((e) => e.code));
    const ids = new Set(index.entries.map((e) => `${e.series} ${e.id}`));

    for (const fact of facts) {
      const named = Object.entries(fact).flatMap(([key, value]) =>
        ['code', 'over', 'codes', 'with', 'jury', 'public'].includes(key)
          ? [value].flat()
          : [],
      );

      expect(named.filter((code) => !codes.has(code as string))).toEqual([]);
      if ('entry' in fact) {
        expect(ids.has(`${fact.series} ${fact.entry}`), fact.entry).toBe(true);
      }
    }
  });

  it('orders every kind', () => {
    expect(new Set(FACT_ORDER).size).toBe(FACT_ORDER.length);
    expect(facts.filter((fact) => !FACT_ORDER.includes(fact.kind))).toEqual([]);
  });
});

describe('an edition', () => {
  it('finds the long waits for another win', () => {
    expect(one(edition(2014), 'winAfter')).toMatchObject({
      entry: '2014-AT',
      last: 1966,
      years: 48,
    });
    expect(one(edition(2024), 'winAfter')).toMatchObject({
      code: 'CH',
      years: 36,
    });
    expect(one(edition(2019), 'winAfter')).toMatchObject({
      code: 'NL',
      last: 1975,
      years: 44,
    });
  });

  it('compares the jury and the televote', () => {
    expect(edition(2016)[0]).toEqual({
      kind: 'toppedNeither',
      series: 'esc',
      year: 2016,
      code: 'UA',
      entry: '2016-UA',
      jury: ['AU'],
      public: ['RU'],
    });
    expect(edition(2019)[0]).toMatchObject({
      kind: 'toppedNeither',
      jury: ['MK'],
      public: ['NO'],
    });
    expect(one(edition(2024), 'split')).toMatchObject({
      jury: ['CH'],
      public: ['HR'],
    });
    // The EBU: "the first time the winning song has won both since 2017".
    expect(
      facts
        .filter((f) => f.kind === 'toppedBoth' && f.series === 'esc')
        .map((f) => 'year' in f && f.year),
    ).toEqual([2017, 2026]);
    expect(kinds(edition(2015))).not.toContain('split');
  });

  it('knows 1969, and says nothing twice about it', () => {
    expect(one(edition(1969), 'sharedWin')).toMatchObject({
      codes: ['ES', 'GB', 'NL', 'FR'],
      points: 18,
    });
    expect(kinds(edition(1969))).toEqual([
      'sharedWin',
      'winRun',
      'winAfter',
      'homeWin',
    ]);
  });

  it('finds the closest finals', () => {
    expect(one(edition(1991), 'tieBreak')).toMatchObject({
      code: 'SE',
      over: 'FR',
      points: 146,
    });
    expect(one(edition(1968), 'onePoint')).toMatchObject({
      code: 'ES',
      over: 'GB',
    });
    expect(one(edition(1988), 'onePoint')).toMatchObject({
      code: 'CH',
      over: 'GB',
    });
  });

  it('counts wins in a row over the cancelled 2020', () => {
    expect(one(edition(1994), 'winRun')).toMatchObject({ code: 'IE', run: 3 });
    expect(one(edition(2023, 'jesc'), 'winRun')).toMatchObject({
      code: 'FR',
      run: 2,
    });
    expect(
      facts.some((f) => 'year' in f && f.series === 'esc' && f.year === 2020),
    ).toBe(false);
  });

  it('gives a language to the winner or to the first song, not both', () => {
    expect(one(edition(2016), 'firstWinnerLang')).toMatchObject({
      code: 'UA',
      language: 'crh',
    });
    expect(edition(2016).filter((f) => f.kind === 'firstLang')).toEqual([
      expect.objectContaining({ code: 'GR', language: 'pnt' }),
    ]);
    for (const fact of facts) {
      if (fact.kind !== 'firstLang') continue;
      expect(
        factsOfEntry(facts, fact.series, fact.entry).some(
          (f) => f.kind === 'firstWinnerLang' && f.language === fact.language,
        ),
      ).toBe(false);
    }
  });

  it('claims no first the data only labels', () => {
    const languages = facts.flatMap((f) =>
      f.kind === 'firstLang' || f.kind === 'firstWinnerLang'
        ? [f.language]
        : [],
    );

    for (const language of [
      'sh',
      'sr',
      'hr',
      'bs',
      'cnr',
      'aln',
      'bar',
      'gsw',
    ]) {
      expect(languages).not.toContain(language);
    }
    // Medleys with unnamed languages: Norway 1973, Junior's Serbia 2006.
    expect(kinds(edition(1973))).not.toContain('firstLang');
    expect(
      facts.filter(
        (f) => f.kind === 'firstLang' && f.series === 'jesc' && f.year >= 2006,
      ),
    ).toEqual([]);
    expect(one(edition(1991), 'firstLang')).toMatchObject({ language: 'nap' });
  });

  it('compares scores only within one points system', () => {
    // The EBU: 2026's 173 is the biggest winning margin ever.
    expect(one(edition(2026), 'biggestMargin')).toMatchObject({
      code: 'BG',
      margin: 173,
      still: true,
    });
    // 165 beat every margin since 2016, but not 2009's 169.
    expect(kinds(edition(2022))).not.toContain('biggestMargin');
    expect(one(edition(2009), 'highestWin')).toMatchObject({
      points: 387,
      still: true,
    });
    expect(one(edition(1997), 'highestWin')).not.toHaveProperty('still');
    expect(
      facts.filter(
        (f) =>
          (f.kind === 'highestWin' || f.kind === 'biggestMargin') &&
          f.series === 'esc' &&
          f.year < 1980,
      ),
    ).toEqual([]);
  });

  it('counts returns, debuts and first wins', () => {
    expect(one(edition(2024), 'return')).toMatchObject({
      code: 'LU',
      last: 1993,
      missed: 29,
    });
    expect(one(edition(2026), 'firstWin')).toMatchObject({ code: 'BG' });
    expect(one(edition(2007), 'firstWin')).toMatchObject({
      code: 'RS',
      tries: 1,
    });
    expect(one(edition(1994), 'debuts')).toMatchObject({
      codes: ['EE', 'HU', 'LT', 'PL', 'RO', 'RU', 'SK'],
      final: true,
    });
    expect(one(edition(2004), 'debuts')).not.toHaveProperty('final');
  });

  it('has nothing for the first contests and the quiet years', () => {
    for (const year of [1956, 1976, 1977]) expect(edition(year)).toEqual([]);
    expect(edition(2003, 'jesc')).toEqual([]);
  });
});

describe('an entry', () => {
  it("gets its edition's facts about it", () => {
    expect(kinds(factsOfEntry(facts, 'esc', '2016-UA'))).toEqual([
      'toppedNeither',
      'winAfter',
      'firstWinnerLang',
    ]);
    expect(factsOfEntry(facts, 'jesc', '2016-UA')).toEqual([]);
  });
});

describe('a country', () => {
  it("has Ireland's records", () => {
    expect(country('IE')).toEqual([
      {
        kind: 'longestWinRun',
        series: 'esc',
        code: 'IE',
        run: 3,
        from: 1992,
        to: 1994,
        only: true,
      },
      { kind: 'mostWins', series: 'esc', code: 'IE', count: 7, with: ['SE'] },
      { kind: 'winlessSince', series: 'esc', code: 'IE', last: 1996 },
      {
        kind: 'finalsInRow',
        series: 'esc',
        code: 'IE',
        count: 18,
        from: 1965,
        to: 1982,
      },
    ]);
  });

  it('knows who came second and never won', () => {
    expect(one(country('MT'), 'secondNoWin')).toMatchObject({
      years: [2002, 2005],
      with: ['IS'],
    });
    expect(one(country('IS'), 'secondNoWin')).toMatchObject({
      years: [1999, 2009],
      with: ['MT'],
    });
    expect(one(country('PL'), 'secondNoWin')).not.toHaveProperty('with');
  });

  it('keeps the two series apart', () => {
    expect(one(country('GE', 'jesc'), 'mostWins')).toMatchObject({
      count: 4,
      with: ['FR'],
    });
    expect(country('GE').some((f) => f.kind === 'mostWins')).toBe(false);
  });

  it('knows Andorra never reached a final', () => {
    expect(one(country('AD'), 'neverFinal')).toMatchObject({ count: 6 });
    expect(facts.filter((f) => f.kind === 'neverFinal')).toHaveLength(1);
  });

  it('starts runs of finals in 1956, which published no places', () => {
    expect(one(country('DE'), 'finalsInRow')).toMatchObject({
      from: 1956,
      to: 1995,
      count: 40,
    });
    expect(one(country('GB'), 'finalsInRow')).toMatchObject({ now: true });
  });

  it("lists Austria's 48 years and its zeros", () => {
    expect(one(country('AT'), 'longWait')).toMatchObject({
      from: 1966,
      to: 2014,
      years: 48,
    });
    expect(one(country('AT'), 'zeros')).toMatchObject({
      years: [1962, 1988, 1991, 2015],
    });
  });
});
