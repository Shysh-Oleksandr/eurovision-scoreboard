import type { TriviaEntry } from '../triviaIndex';

import { foldForSearch } from '@/data/countries/entrySongs';

/**
 * Searching the entries for a guess: a query is split into words, each of
 * which must start a word of the entry's country, artist, song or year
 * (accents and case ignored): "denmark 201" lists Denmark's 2010s, "zelmerlow"
 * finds Måns Zelmerlöw, "eurov" finds nothing but "euph" finds Euphoria.
 *
 * A query of numbers alone never matches the year: "1991" would list that
 * whole final and let anyone guess by elimination. It still finds a song or
 * artist with that number ("1944"); a year narrows a query with words in it.
 */
export type SearchableEntry = {
  entry: TriviaEntry;
  /** Folded words of country, artist, song and year. */
  words: string[];
  /** The same without the year. */
  textWords: string[];
};

const NUMBER = /^\d+$/;

/** True for a query made of numbers alone ("1991", "19"). */
export const isNumbersOnlyQuery = (query: string) => {
  const terms = foldForSearch(query)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

  return terms.length > 0 && terms.every((term) => NUMBER.test(term));
};

const WORD = /[^\p{L}\p{N}]+/u;

const wordsOf = (text: string) =>
  foldForSearch(text).split(WORD).filter(Boolean);

export const buildSearchIndex = (
  entries: readonly TriviaEntry[],
  countryName: (code: string) => string,
): SearchableEntry[] =>
  entries.map((entry) => {
    const textWords = [
      ...wordsOf(countryName(entry.code)),
      ...wordsOf(entry.artist),
      ...wordsOf(entry.song),
    ];

    return { entry, textWords, words: [...textWords, String(entry.year)] };
  });

export const MAX_RESULTS = 30;

/** Newest first, so the likeliest years lead; at most `MAX_RESULTS`. */
export const searchEntries = (
  index: readonly SearchableEntry[],
  query: string,
  limit = MAX_RESULTS,
): TriviaEntry[] => {
  const terms = wordsOf(query);

  if (!terms.length) return [];

  const numbersOnly = terms.every((term) => NUMBER.test(term));
  const found: TriviaEntry[] = [];

  for (const { entry, words, textWords } of index) {
    const searched = numbersOnly ? textWords : words;

    if (terms.every((term) => searched.some((word) => word.startsWith(term)))) {
      found.push(entry);
    }
  }

  return found
    .sort((a, b) => b.year - a.year || a.code.localeCompare(b.code))
    .slice(0, limit);
};
