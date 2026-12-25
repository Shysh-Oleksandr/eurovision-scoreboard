import type {
  EntrySource,
  SeasonCountries,
  SeasonCountry,
  SeasonEntry,
} from './types';

import type {
  ContestSongs,
  EntrySong,
  EntrySongs,
} from '@/data/countries/entrySongs';

/*
 * Which song a country sends to the main contest (spec §2): the first of
 * the season's own choice (a national final's winner, an entry picked with
 * "Send another entry", one picked or typed in), the year's official entry,
 * the edition's song from the lineup file, a made-up song. The season
 * stores what it resolved, so a song never changes by itself: a real entry
 * approved later is offered over made-up and edition songs, one tap.
 */

const sameSong = (a?: EntrySong, b?: EntrySong) =>
  !!a &&
  !!b &&
  (a.artist ?? '') === (b.artist ?? '') &&
  (a.song ?? '') === (b.song ?? '');

const hasSong = (s?: EntrySong): s is EntrySong =>
  !!s && !!(s.artist || s.song);

/** Songs a real entry may replace with one tap. */
const STAND_INS: readonly EntrySource[] = ['made-up', 'edition'];

export interface ResolvedEntry {
  entry: SeasonEntry | undefined;
  source: EntrySource;
  /** A real entry announced since, offered over a stand-in. */
  realEntryAnnounced?: EntrySong;
}

export function seasonEntryFor({
  stored,
  official,
  edition,
  madeUp,
}: {
  stored?: SeasonCountry;
  official?: EntrySong;
  edition?: EntrySong;
  madeUp?: EntrySong;
}): ResolvedEntry {
  if (stored && hasSong(stored.entry)) {
    const offer =
      hasSong(official) &&
      STAND_INS.includes(stored.entrySource) &&
      !sameSong(stored.entry, official)
        ? official
        : undefined;

    return {
      entry: stored.entry,
      source: stored.entrySource,
      ...(offer ? { realEntryAnnounced: offer } : {}),
    };
  }
  if (hasSong(official)) return { entry: official, source: 'official' };
  if (hasSong(edition)) return { entry: edition, source: 'edition' };
  if (hasSong(madeUp)) return { entry: madeUp, source: 'made-up' };

  return { entry: undefined, source: 'made-up' };
}

/**
 * The real song an internal selection can go back to after the fan picked
 * a made-up one or typed their own: the year's official entry, else the
 * edition's. None when the country already sends it, or has no real song.
 */
export function restorableRealSong({
  stored,
  official,
  edition,
}: {
  stored?: SeasonCountry;
  official?: EntrySong;
  edition?: EntrySong;
}): { song: EntrySong; source: 'official' | 'edition' } | undefined {
  if (!stored || stored.selection !== 'internal') return undefined;
  if (stored.entrySource !== 'made-up' && stored.entrySource !== 'season')
    return undefined;
  const real = hasSong(official)
    ? { song: official, source: 'official' as const }
    : hasSong(edition)
    ? { song: edition, source: 'edition' as const }
    : undefined;

  return real && !sameSong(stored.entry, real.song) ? real : undefined;
}

/**
 * The main contest's own songs (`contestSongs`, docs/entry-songs.md): each
 * country's entry, except what the edition already sings and withdrawn
 * countries (no longer in the lineup).
 */
export function mainContestSongs(
  countries: SeasonCountries,
  editionSongs: EntrySongs,
): ContestSongs {
  const out: ContestSongs = {};

  for (const [code, country] of Object.entries(countries)) {
    if (country.selection === 'withdrawn' || !hasSong(country.entry)) continue;
    if (sameSong(country.entry, editionSongs[code])) continue;
    out[code] = {
      ...(country.entry.artist ? { artist: country.entry.artist } : {}),
      ...(country.entry.song ? { song: country.entry.song } : {}),
    };
  }

  return out;
}
