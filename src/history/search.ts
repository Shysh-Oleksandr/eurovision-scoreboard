import type {
  EditionIndexEntry,
  EditionSeries,
  EditionsIndex,
  EditionSummary,
} from './editionsData';
import { countryNameIn, countryNamesOf } from './names';

/**
 * History's search (.scratch/history/spec.md §8): both series at once,
 * accents and case ignored. Countries match any of their names, entries
 * their artist, song, country or year, editions their year or host city.
 */

export type CountryHit = {
  code: string;
  /** Eurovision entries, wins and Junior entries. */
  esc: number;
  wins: number;
  jesc: number;
};

export type HistorySearchResult = {
  /** Two Eurovision countries named in the query ("greece cyprus"): their votes' page. */
  pair: { a: string; b: string } | null;
  countries: CountryHit[];
  /** Newest first. */
  entries: EditionIndexEntry[];
  /** Newest first. */
  editions: EditionSummary[];
};

export const foldText = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[ø]/gi, 'o')
    .replace(/[æ]/gi, 'ae')
    .replace(/ß/g, 'ss')
    .replace(/ł/gi, 'l')
    .toLowerCase()
    .trim();

/** Where `needle` sits in `text`, accents ignored: [start, end) or null. */
export const matchRange = (
  text: string,
  needle: string,
): [number, number] | null => {
  const query = foldText(needle);

  if (!query) return null;
  // Fold one character at a time, so positions map back to the text.
  const folded: string[] = [];
  const at: number[] = [];

  Array.from(text).forEach((char, i, chars) => {
    const offset = chars.slice(0, i).join('').length;

    for (const piece of foldText(char) || char.toLowerCase()) {
      folded.push(piece);
      at.push(offset);
    }
  });
  const start = folded.join('').indexOf(query);

  if (start < 0) return null;
  const last = start + query.length - 1;
  const lastChar = Array.from(text.slice(at[last]))[0] ?? '';

  return [at[start], at[last] + lastChar.length];
};

export type SearchableIndex = {
  index: EditionsIndex;
  entryText: string[];
  countryCodes: string[];
  countryText: Map<string, string>;
  /** Each Eurovision country's names, folded (two countries in a query). */
  escNames: Map<string, string[]>;
};

/** What fans type for a country besides its names. */
const ALIASES: Record<string, string> = {
  uk: 'GB',
  'great britain': 'GB',
  britain: 'GB',
  england: 'GB',
  holland: 'NL',
  macedonia: 'MK',
  czech: 'CZ',
  bosnia: 'BA',
};
/** Words between the two names: "greece and cyprus", "uk vs ireland". */
const JOINERS = new Set(['and', 'vs', 'v', 'x', '&', '-', '–', '/', '+']);

/** Folds every searchable string once. */
export const prepareSearch = (index: EditionsIndex): SearchableIndex => {
  const codes = [...new Set(index.entries.map((e) => e.code))];

  return {
    index,
    entryText: index.entries.map((e) => foldText(`${e.artist}\n${e.song}`)),
    countryCodes: codes,
    countryText: new Map(
      codes.map((code) => [code, foldText(countryNamesOf(code).join('\n'))]),
    ),
    escNames: new Map(
      [
        ...new Set(
          index.entries.filter((e) => e.series === 'esc').map((e) => e.code),
        ),
      ].map((code) => [code, countryNamesOf(code).map(foldText)]),
    ),
  };
};

/** The one Eurovision country `words` name (a name, its start, an alias or the code), or null. */
const countryNamed = (
  prepared: SearchableIndex,
  words: string,
): string | null => {
  const alias = ALIASES[words];

  if (alias && prepared.escNames.has(alias)) return alias;

  const exact: string[] = [];
  const starts: string[] = [];

  for (const [code, names] of prepared.escNames) {
    if (names.includes(words) || code.toLowerCase() === words) exact.push(code);
    else if (words.length >= 3 && names.some((name) => name.startsWith(words)))
      starts.push(code);
  }

  if (exact.length === 1) return exact[0];
  if (!exact.length && starts.length === 1) return starts[0];

  return null;
};

/** Two different Eurovision countries in the query, in its order, or null. */
export const pairInQuery = (
  prepared: SearchableIndex,
  query: string,
): { a: string; b: string } | null => {
  const words = foldText(query)
    .split(/[\s,]+/)
    .filter((word) => word && !JOINERS.has(word));

  for (let i = 1; i < words.length; i += 1) {
    const a = countryNamed(prepared, words.slice(0, i).join(' '));
    const b = a && countryNamed(prepared, words.slice(i).join(' '));

    if (a && b && a !== b) return { a, b };
  }

  return null;
};

const byNewest = <T extends { year: number; series: EditionSeries }>(
  a: T,
  b: T,
) =>
  b.year - a.year || (a.series === b.series ? 0 : a.series === 'esc' ? -1 : 1);

export const searchHistory = (
  prepared: SearchableIndex,
  rawQuery: string,
): HistorySearchResult | null => {
  const query = foldText(rawQuery);

  if (!query) return null;
  const { index } = prepared;
  const isYear = /^\d{1,4}$/.test(query);

  const countryCodes = isYear
    ? []
    : prepared.countryCodes.filter((code) =>
        (prepared.countryText.get(code) ?? '').includes(query),
      );
  const countrySet = new Set(countryCodes);

  const entries = index.entries
    .filter(
      (entry, i) =>
        (isYear
          ? String(entry.year).startsWith(query)
          : prepared.entryText[i].includes(query)) ||
        countrySet.has(entry.code) ||
        (!isYear &&
          foldText(countryNameIn(entry.code, entry.year)).includes(query)),
    )
    .sort(byNewest);

  const editions = index.editions
    .filter((edition) =>
      isYear
        ? String(edition.year).startsWith(query)
        : foldText(edition.city).includes(query),
    )
    .sort(byNewest);

  const pair = isYear ? null : pairInQuery(prepared, rawQuery);
  // Two countries named together: both under Countries too.
  const countryHits = pair
    ? [...new Set([...countryCodes, pair.a, pair.b])]
    : countryCodes;

  const countries = countryHits
    .map((code) => {
      const all = index.entries.filter((e) => e.code === code);
      const esc = all.filter((e) => e.series === 'esc');

      return {
        code,
        esc: esc.length,
        wins: esc.filter((e) => e.place === 1).length,
        jesc: all.length - esc.length,
      };
    })
    .sort((a, b) => b.esc + b.jesc - (a.esc + a.jesc));

  return {
    pair,
    countries,
    entries,
    editions,
  };
};
