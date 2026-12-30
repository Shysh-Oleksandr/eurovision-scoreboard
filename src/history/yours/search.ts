import { foldText } from '../search';

import { contestTitle } from './contests';
import type { YoursEntries } from './stats';

import type { MyContestResult } from '@/types/myResults';

export type YoursSearchResult = {
  /** Countries and custom entries, those starting with the query first. */
  codes: string[];
  /** Newest first. */
  contests: MyContestResult[];
};

/**
 * Yours' search: countries and custom entries by any of their names, then
 * contests by name and year; accents and case ignored. Artists and songs
 * aren't in it: they're only in each contest's snapshot. Null: no query.
 */
export const searchYours = (
  { contests, byCode }: YoursEntries,
  query: string,
  namesOf: (code: string) => string[],
): YoursSearchResult | null => {
  const needle = foldText(query);

  if (!needle) return null;

  const words = needle.split(/\s+/);
  const hits = [...byCode.keys()].flatMap((code) => {
    const names = namesOf(code).map(foldText);
    const rank = names.some((name) => name.startsWith(needle))
      ? 0
      : names.some((name) => name.includes(needle))
      ? 1
      : null;

    return rank === null ? [] : [{ code, rank, name: names[0] }];
  });

  return {
    codes: hits
      .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name))
      .map((hit) => hit.code),
    contests: contests.filter((contest) => {
      const title = foldText(contestTitle(contest));

      return words.every((word) => title.includes(word));
    }),
  };
};
