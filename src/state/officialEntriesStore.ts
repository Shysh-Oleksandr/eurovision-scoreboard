import { create } from 'zustand';

import {
  EntrySongs,
  LineupSongs,
  normalizeEntrySong,
} from '@/data/countries/entrySongs';
import type { OfficialEntry } from '@/types/lineupLibrary';

/*
 * The year's official entries from the lineup library (seasons spec §9): a
 * country's real artist and song, suggested by fans and approved, shown in
 * a setup of that year's edition like the edition's own songs, until the
 * contest types its own. Kept apart from the lineup files' songs, and
 * merged with them where songs are read (`withOfficialSongs`).
 */

type OfficialEntriesState = {
  /** The edition year they belong to ('' until loaded). */
  year: string;
  songs: EntrySongs;
};

export const useOfficialEntriesStore = create<OfficialEntriesState>()(() => ({
  year: '',
  songs: {},
}));

export const setOfficialEntries = (year: string, entries: OfficialEntry[]) => {
  const songs: EntrySongs = {};

  entries.forEach((entry) => {
    const song = normalizeEntrySong(entry);

    if (song) songs[entry.countryCode] = song;
  });

  useOfficialEntriesStore.setState({ year, songs });
};

/**
 * The edition's songs with the year's official entries over them, when both
 * are the same year: the contest's own songs still come first
 * (`effectiveEntrySong`).
 */
export const withOfficialSongs = (
  lineup: LineupSongs,
  official: OfficialEntriesState,
): LineupSongs =>
  official.year &&
  official.year === lineup.year &&
  Object.keys(official.songs).length > 0
    ? { year: lineup.year, songs: { ...lineup.songs, ...official.songs } }
    : lineup;

/** Whether this entry's song comes from the library, not the lineup file. */
export const isOfficialEntrySong = (
  lineup: LineupSongs,
  official: OfficialEntriesState,
  code: string,
) => official.year === lineup.year && !!official.songs[code];
