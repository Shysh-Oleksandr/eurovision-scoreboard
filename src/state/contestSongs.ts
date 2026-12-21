import {
  ContestSongs,
  EntrySong,
  effectiveEntrySong,
} from '@/data/countries/entrySongs';
import {
  loadSongPools,
  makeUpEntrySongs,
} from '@/data/songGenerator/generator';
import { useCountriesStore } from '@/state/countriesStore';
import { currentLineupSongs } from '@/state/editionSongs';
import { useGeneralStore } from '@/state/generalStore';

/** The artist and song the open contest shows for an entry now. */
export const currentEntrySong = (code: string): EntrySong | undefined => {
  const { contestSongs } = useCountriesStore.getState();
  const { contestYear } = useGeneralStore.getState().settings;

  return effectiveEntrySong(
    currentLineupSongs(),
    contestSongs,
    contestYear,
    code,
  );
};

/**
 * Next year without New songs: each entry keeps the song it has now, as the
 * contest's own (the edition's stop showing once the year moves on).
 */
export const keepEntrySongs = (codes: readonly string[]): ContestSongs => {
  const kept: ContestSongs = {};

  codes.forEach((code) => {
    const entry = currentEntrySong(code);

    if (entry) kept[code] = entry;
  });

  return kept;
};

/**
 * Next year with New songs: a made-up artist and song for each entry,
 * seeded like the new odds. None if the name lists can't load (offline on
 * the website before they were ever fetched).
 */
export const makeUpNextYearSongs = async (
  codes: readonly string[],
  seed: string,
): Promise<ContestSongs> => {
  try {
    return makeUpEntrySongs(await loadSongPools(), codes, seed);
  } catch {
    return {};
  }
};
