import type { ScoreboardElement } from './design';

import type { EntrySong } from '@/data/countries/entrySongs';
import type { Country } from '@/models';
import { sharesOneFlag } from '@/sharedFlag/sharesOneFlag';
import { areRowsTogether } from '@/theme/themeSpecifics';
import type { ThemeSpecifics } from '@/theme/types';

export interface BoardRows {
  /** Songs are asked for, and a shown row has one. */
  withSongs: boolean;
  /** They go on a line under every row. */
  withCaption: boolean;
  /** Rows touch. Not over a line of songs: it needs the space. */
  together: boolean;
}

/**
 * How a scoreboard's board rows stand, for the picture and for the editor's
 * panel alike: both fit them (`fitScoreboard`).
 */
export const boardRowsOf = (
  el: Pick<ScoreboardElement, 'limit' | 'showSongs'>,
  countries: readonly Country[],
  songOf: ((code: string) => EntrySong | undefined) | undefined,
  specifics: Pick<ThemeSpecifics, 'rowsTogether' | 'roundedCountryContainer'>,
): BoardRows => {
  const shown = el.limit > 0 ? countries.slice(0, el.limit) : countries;
  const withSongs =
    !!el.showSongs && !!songOf && shown.some(({ code }) => !!songOf(code));
  // One flag for every row: it goes, and the song sits inside the row, so
  // the rows are no taller (docs/shared-flag.md).
  const withCaption = withSongs && !sharesOneFlag(countries);

  return {
    withSongs,
    withCaption,
    together: areRowsTogether(specifics) && !withCaption,
  };
};
