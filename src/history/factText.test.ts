import fs from 'node:fs';
import path from 'node:path';

import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';

import { factText, splitFactText } from './factText';
import { countryNameNow } from './names';
import type { HistoryFact } from './stats/facts';

import { SUPPORTED_LOCALES } from '@/i18n/catalog';

/* Every fact reads as a whole sentence in every language (docs/history.md §12). */

const root = process.cwd();
const facts = JSON.parse(
  fs.readFileSync(
    path.join(root, 'public', 'data', 'editions', 'facts.json'),
    'utf8',
  ),
) as HistoryFact[];
const translator = (locale: string) => {
  const t = createTranslator({
    locale,
    messages: JSON.parse(
      fs.readFileSync(path.join(root, 'messages', `${locale}.json`), 'utf8'),
    ),
    namespace: 'history',
    onError: (error) => {
      throw error;
    },
  });

  return (key: string, values: Record<string, string | number>) =>
    t(key as never, values as never) as unknown as string;
};
const plain = (sentence: string) =>
  splitFactText(sentence)
    .map((part) =>
      'text' in part
        ? part.text
        : 'year' in part
        ? String(part.year)
        : countryNameNow(part.code),
    )
    .join('');
const english = (match: (fact: HistoryFact) => boolean) =>
  facts
    .filter(match)
    .map((fact) => plain(factText(fact, translator('en'), 'en')));
const of = (series: string, year: number) =>
  english((f) => f.series === series && 'year' in f && f.year === year);
const about = (series: string, code: string) =>
  english((f) => f.series === series && !('year' in f) && f.code === code);

describe('a fact in words', () => {
  it.each(SUPPORTED_LOCALES)('has no gaps in %s', (locale) => {
    const t = translator(locale);

    for (const fact of facts) {
      const sentence = plain(factText(fact, t, locale));

      expect(sentence, fact.kind).not.toMatch(
        /[{}⦗⦘#]|undefined|facts\.|\s{2}|\s[.,]|^\s|\s$/,
      );
      expect(sentence, fact.kind).toMatch(/[.)]$/);
      expect(sentence).not.toContain('\u00a0');
    }
  });

  it('names every country and year the fact holds', () => {
    for (const locale of SUPPORTED_LOCALES) {
      const t = translator(locale);

      for (const fact of facts) {
        const named = splitFactText(factText(fact, t, locale)).flatMap((p) =>
          'code' in p ? [p.code] : [],
        );
        const held = (
          ['code', 'over', 'codes', 'with', 'jury', 'public'] as const
        )
          .flatMap((key) =>
            key in fact
              ? ([
                  (fact as unknown as Record<string, unknown>)[key],
                ].flat() as string[])
              : [],
          )
          // A first winning song names no country, a margin not its runner-up.
          .filter(
            (code) =>
              fact.kind !== 'firstWinnerLang' &&
              !(fact.kind === 'biggestMargin' && code === fact.over),
          );

        expect(new Set(named), `${locale} ${fact.kind}`).toEqual(new Set(held));
      }
    }
  });

  it('reads well in English', () => {
    expect(of('esc', 2016)).toEqual([
      'Ukraine won without topping either vote: the juries preferred Australia, the televoters Russia.',
      'Ukraine won again after 12 years.',
      'This was the first winning song with lyrics in Crimean Tatar.',
      // "Pontic" or "Pontic Greek", as the engine names it.
      expect.stringMatching(
        /^Greece brought the first song with lyrics in Pontic( Greek)?\.$/,
      ),
    ]);
    expect(of('esc', 1969)).toEqual([
      'Spain, United Kingdom, Netherlands, and France all won, level on 18 points.',
      'Spain won for the 2nd time in a row.',
      'Netherlands won again after 10 years.',
      'Spain won at home.',
    ]);
    expect(about('esc', 'IE')).toEqual([
      'Ireland won 3 times in a row, 1992 to 1994. No other country has won that many in a row.',
      'Ireland has won 7 times, a record it shares with Sweden.',
      'Ireland hasn’t won since 1996.',
      'Ireland was in 18 finals in a row, 1965 to 1982.',
    ]);
    expect(about('esc', 'MT')[0]).toBe(
      'Malta has never won, but came second twice (2002 and 2005). That’s as often as Iceland, and more than any other country without a win.',
    );
  });

  it('says how long a record stood', () => {
    expect(of('esc', 2009)).toEqual(
      expect.arrayContaining([
        'Norway won with 387 points, still the highest winning score under the points system used until 2015.',
      ]),
    );
    expect(of('esc', 2026)).toEqual(
      expect.arrayContaining([
        'Bulgaria won by 173 points, the biggest winning margin ever.',
      ]),
    );
    expect(of('esc', 1997)).toEqual(
      expect.arrayContaining([
        'United Kingdom won with 227 points, the highest winning score until then.',
      ]),
    );
  });

  it('calls a debut after a pre-qualifying round one in the final', () => {
    expect(of('esc', 1998).join(' ')).toContain('First time in the final: ');
    expect(of('esc', 2007).join(' ')).toContain('First time at the contest: ');
  });

  it("talks about Junior's online vote", () => {
    expect(of('jesc', 2024).join(' ')).toContain('the online voters');
  });
});
