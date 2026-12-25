import {
  ContestSongs,
  EntrySong,
  effectiveEntrySong,
} from '@/data/countries/entrySongs';
import {
  loadSongPools,
  makeUpEntrySongs,
  takenKeys,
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
 * Every artist and song the open contest shows: its own and the edition's
 * (while the contest is the edition's year).
 */
export const shownEntrySongs = (): EntrySong[] => {
  const lineup = currentLineupSongs();
  const { contestSongs } = useCountriesStore.getState();
  const { contestYear } = useGeneralStore.getState().settings;
  const codes = new Set([
    ...Object.keys(contestSongs),
    ...(lineup.year === contestYear?.trim() ? Object.keys(lineup.songs) : []),
  ]);

  return [...codes]
    .map((code) => effectiveEntrySong(lineup, contestSongs, contestYear, code))
    .filter((entry): entry is EntrySong => Boolean(entry));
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
 * seeded like the new odds. None of them is an artist or title of the
 * year before (`previous`, by default what the open contest shows), or
 * shares a title's word with it, so a chain of years never says the same
 * thing twice running; the same contest and seed still give the same
 * names. None if the name lists can't load (offline on the website before
 * they were ever fetched).
 */
export const makeUpNextYearSongs = async (
  codes: readonly string[],
  seed: string,
  previous: Iterable<EntrySong> = shownEntrySongs(),
): Promise<ContestSongs> => {
  try {
    return makeUpEntrySongs(
      await loadSongPools(),
      codes,
      seed,
      takenKeys(previous),
    );
  } catch {
    return {};
  }
};
