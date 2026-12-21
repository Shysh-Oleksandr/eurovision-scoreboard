import { useMemo } from 'react';

import { LineupSongs } from '@/data/countries/entrySongs';
import { useCountriesStore } from '@/state/countriesStore';
import {
  useOfficialEntriesStore,
  withOfficialSongs,
} from '@/state/officialEntriesStore';

/*
 * The edition's songs as every reader should see them: the lineup file's,
 * with the year's official entries over them (docs/national-final-library.md).
 * Read songs through these, never `countriesStore.lineupSongs` directly.
 */

/** The edition's songs now, outside React. */
export const currentLineupSongs = (): LineupSongs =>
  withOfficialSongs(
    useCountriesStore.getState().lineupSongs,
    useOfficialEntriesStore.getState(),
  );

/** The edition's songs, updated when the file or the official entries change. */
export const useLineupSongs = (): LineupSongs => {
  const fileSongs = useCountriesStore((state) => state.lineupSongs);
  const official = useOfficialEntriesStore();

  return useMemo(
    () => withOfficialSongs(fileSongs, official),
    [fileSongs, official],
  );
};
