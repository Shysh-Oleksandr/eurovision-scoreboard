import { useCallback } from 'react';

import { EntrySong, effectiveEntrySong } from '@/data/countries/entrySongs';
import { useCountriesStore } from '@/state/countriesStore';
import { useLineupSongs } from '@/state/editionSongs';
import { useGeneralStore } from '@/state/generalStore';

/**
 * Looks up the artist and song this contest shows for an entry
 * (`effectiveEntrySong`: the contest's own, else the year's official entry
 * or the lineup's while the contest is that edition's year).
 */
export const useEntrySongs = (): ((
  code: string | undefined,
) => EntrySong | undefined) => {
  const lineupSongs = useLineupSongs();
  const contestSongs = useCountriesStore((state) => state.contestSongs);
  const contestYear = useGeneralStore((state) => state.settings.contestYear);

  return useCallback(
    (code) => effectiveEntrySong(lineupSongs, contestSongs, contestYear, code),
    [lineupSongs, contestSongs, contestYear],
  );
};

/** The artist and song this contest shows for one entry. */
export const useEntrySong = (code: string | undefined) => useEntrySongs()(code);
