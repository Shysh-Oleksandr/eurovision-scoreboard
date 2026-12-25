import { useMemo } from 'react';

import { changedSinceResult } from '@/seasons/seasonFacts';
import { useSeasonStore } from '@/seasons/seasonStore';
import { useCountriesStore } from '@/state/countriesStore';
import { useLineupSongs } from '@/state/editionSongs';

/**
 * The countries whose entry changed since the main contest's result
 * (a national final run again, Send another entry, a real entry used).
 */
export const useSeasonChanges = (): string[] => {
  const season = useSeasonStore((state) => state.season);
  const openContestId = useSeasonStore((state) => state.openContestId);
  const mainSongs = useSeasonStore((state) => state.mainSongs);
  const liveSongs = useCountriesStore((state) => state.contestSongs);
  const lineup = useLineupSongs();

  return useMemo(() => {
    if (!season) return [];
    const edition = lineup.year === String(season.year) ? lineup.songs : {};
    const ranWith =
      openContestId === season.mainContestId ? liveSongs : mainSongs;

    return changedSinceResult(season, edition, ranWith);
  }, [season, openContestId, mainSongs, liveSongs, lineup]);
};
