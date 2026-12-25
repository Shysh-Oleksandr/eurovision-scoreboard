import { joinWords, languageName } from './languages';
import type { HistoryFact } from './stats/facts';
import { RECORD_ERAS } from './stats/records';

/**
 * A computed fact as a sentence (`history.facts.*`, docs/history.md §12).
 * The country is always the sentence's subject, or stands after a colon, so
 * its English name is never declined.
 *
 * Countries and a country page's years come out as marks, so the page and
 * the server text can each turn them into their own links wherever a
 * language puts them (`splitFactText`).
 */

/** Translates a key under `history`. */
type Translate = (
  key: string,
  values: Record<string, string | number>,
) => string;

const OPEN = '\u2997';
const CLOSE = '\u2998';
const mark = (value: string | number) => `${OPEN}${value}${CLOSE}`;

const publicVote = (series: HistoryFact['series']) =>
  series === 'jesc' ? 'online' : 'televote';

/** The message a fact takes and what goes in it. */
const messageOf = (
  fact: HistoryFact,
  locale: string,
): Record<string, string | number> => {
  const list = (items: (string | number)[]) =>
    joinWords(items.map(mark), locale);
  const yesNo = (value: unknown) => (value ? 'yes' : 'no');
  /** Whether a record stands: for good, within its points era, or no longer. */
  const stands = (year: number, still?: true) => {
    const era = RECORD_ERAS[fact.series].find(
      (e) => year >= e.from && year <= e.until,
    );
    const open = !era || era.until === 9999;

    return {
      stands: still ? (open ? 'ever' : 'era') : 'no',
      until: String(era?.until ?? ''),
    };
  };

  switch (fact.kind) {
    case 'sharedWin':
      return { countries: list(fact.codes), points: fact.points };
    case 'toppedNeither':
      return {
        country: mark(fact.code),
        jury: list(fact.jury),
        public: list(fact.public),
        vote: publicVote(fact.series),
      };
    case 'split':
      return {
        jury: list(fact.jury),
        public: list(fact.public),
        vote: publicVote(fact.series),
      };
    case 'toppedBoth':
      return { country: mark(fact.code), vote: publicVote(fact.series) };
    case 'winRun':
      return { country: mark(fact.code), run: fact.run };
    case 'tieBreak':
      return {
        country: mark(fact.code),
        over: mark(fact.over),
        points: fact.points,
      };
    case 'onePoint':
      return { country: mark(fact.code), over: mark(fact.over) };
    case 'firstWin':
      return { country: mark(fact.code), tries: fact.tries };
    case 'winAfter':
      return { country: mark(fact.code), years: fact.years };
    case 'highestWin':
      return {
        country: mark(fact.code),
        points: fact.points,
        ...stands(fact.year, fact.still),
      };
    case 'biggestMargin':
      return {
        country: mark(fact.code),
        margin: fact.margin,
        ...stands(fact.year, fact.still),
      };
    case 'firstWinnerLang':
      return { language: languageName(fact.language, locale) };
    case 'firstLang':
      return {
        country: mark(fact.code),
        language: languageName(fact.language, locale),
      };
    case 'nulPoints':
      return { countries: list(fact.codes) };
    case 'homeWin':
      return { country: mark(fact.code) };
    case 'return':
      // Years as text: a number would get a thousands separator.
      return { country: mark(fact.code), last: String(fact.last) };
    case 'bestYet':
      return {
        country: mark(fact.code),
        place: fact.place,
        stands: fact.still ? 'ever' : 'no',
      };
    case 'debuts':
      return { countries: list(fact.codes), final: yesNo(fact.final) };
    case 'mostCountries':
      return { count: fact.count };
    case 'longestWinRun':
      return {
        country: mark(fact.code),
        run: fact.run,
        from: mark(fact.from),
        to: mark(fact.to),
        only: yesNo(fact.only),
      };
    case 'mostWins':
      return {
        country: mark(fact.code),
        count: fact.count,
        shared: yesNo(fact.with),
        countries: list(fact.with ?? []),
      };
    case 'secondNoWin':
      return {
        country: mark(fact.code),
        count: fact.years.length,
        years: list(fact.years),
        rank: fact.with ? 'shared' : fact.most ? 'most' : 'no',
        countries: list(fact.with ?? []),
      };
    case 'neverFinal':
      return { country: mark(fact.code), count: fact.count };
    case 'longWait':
      return {
        country: mark(fact.code),
        years: fact.years,
        from: mark(fact.from),
        to: mark(fact.to),
      };
    case 'winlessSince':
      return { country: mark(fact.code), last: mark(fact.last) };
    case 'zeros':
      return {
        country: mark(fact.code),
        count: fact.years.length,
        years: list(fact.years),
      };
    case 'finalsInRow':
      return {
        country: mark(fact.code),
        count: fact.count,
        from: mark(fact.from),
        to: mark(fact.to),
        now: yesNo(fact.now),
      };
  }
};

/** The fact's sentence, its countries and linkable years marked. */
export const factText = (
  fact: HistoryFact,
  t: Translate,
  locale: string,
): string => t(`facts.${fact.kind}`, messageOf(fact, locale));

/** `at`: where the piece starts, its React key. */
export type FactPart = { at: number } & (
  | { text: string }
  | { code: string }
  | { year: number }
);

/** A sentence from `factText` in pieces: plain text, countries and years. */
export const splitFactText = (sentence: string): FactPart[] => {
  let at = 0;

  return sentence
    .split(new RegExp(`(${OPEN}[^${CLOSE}]*${CLOSE})`))
    .filter(Boolean)
    .map((piece) => {
      const start = at;

      at += piece.length;
      if (!piece.startsWith(OPEN)) return { at: start, text: piece };

      const value = piece.slice(1, -1);

      return /^\d+$/.test(value)
        ? { at: start, year: Number(value) }
        : { at: start, code: value };
    });
};
