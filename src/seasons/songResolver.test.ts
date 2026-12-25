import { describe, expect, it } from 'vitest';

import {
  mainContestSongs,
  restorableRealSong,
  seasonEntryFor,
} from './songResolver';

/*
 * Spec §2, a country's song: the season's own choice → the year's official
 * entry → the edition's song → a made-up song. A newly approved official
 * entry never switches a song by itself; it's offered, over made-up or
 * edition songs only.
 */

const loreen = { artist: 'Loreen', song: 'Tattoo' };
const official = { artist: 'Alva Lindqvist', song: 'Glasögon' };
const madeUp = { artist: 'Ingrid Vold', song: 'Fjell' };
const yours = { artist: 'My pick', song: 'My song' };

describe('seasonEntryFor', () => {
  it('takes the season’s own choice over everything', () => {
    expect(
      seasonEntryFor({
        stored: { selection: 'internal', entry: yours, entrySource: 'season' },
        official,
        edition: loreen,
        madeUp,
      }),
    ).toEqual({ entry: yours, source: 'season' });
  });

  it('starts from the official entry, then the edition’s song, then a made-up one', () => {
    expect(seasonEntryFor({ official, edition: loreen, madeUp })).toEqual({
      entry: official,
      source: 'official',
    });
    expect(seasonEntryFor({ edition: loreen, madeUp })).toEqual({
      entry: loreen,
      source: 'edition',
    });
    expect(seasonEntryFor({ madeUp })).toEqual({
      entry: madeUp,
      source: 'made-up',
    });
  });

  it('keeps a stand-in song when a real entry is announced, and offers it', () => {
    expect(
      seasonEntryFor({
        stored: {
          selection: 'internal',
          entry: madeUp,
          entrySource: 'made-up',
        },
        official,
        edition: loreen,
      }),
    ).toEqual({
      entry: madeUp,
      source: 'made-up',
      realEntryAnnounced: official,
    });
    expect(
      seasonEntryFor({
        stored: {
          selection: 'internal',
          entry: loreen,
          entrySource: 'edition',
        },
        official,
      }),
    ).toEqual({
      entry: loreen,
      source: 'edition',
      realEntryAnnounced: official,
    });
  });

  it('never offers the real entry over the fan’s own, or when it’s already the song', () => {
    expect(
      seasonEntryFor({
        stored: { selection: 'internal', entry: yours, entrySource: 'season' },
        official,
      }).realEntryAnnounced,
    ).toBeUndefined();
    expect(
      seasonEntryFor({
        stored: {
          selection: 'internal',
          entry: { ...official },
          entrySource: 'made-up',
        },
        official,
      }).realEntryAnnounced,
    ).toBeUndefined();
  });

  it('has no song for a country with nothing to go on', () => {
    expect(seasonEntryFor({})).toEqual({ entry: undefined, source: 'made-up' });
  });
});

describe('mainContestSongs', () => {
  it('gives the main contest each country’s entry as its contest song', () => {
    expect(
      mainContestSongs(
        {
          SE: {
            selection: 'national-final',
            entry: official,
            entrySource: 'season',
          },
          NO: { selection: 'internal', entry: madeUp, entrySource: 'made-up' },
        },
        {},
      ),
    ).toEqual({ SE: official, NO: madeUp });
  });

  it('leaves out what the edition already sings, and withdrawn countries', () => {
    expect(
      mainContestSongs(
        {
          SE: { selection: 'internal', entry: loreen, entrySource: 'edition' },
          RU: { selection: 'withdrawn', entry: madeUp, entrySource: 'made-up' },
          NO: { selection: 'internal', entry: madeUp, entrySource: 'made-up' },
        },
        { SE: loreen },
      ),
    ).toEqual({ NO: madeUp });
  });
});

describe('restorableRealSong', () => {
  const official = { artist: 'Official', song: 'Real' };
  const edition = { artist: 'Edition', song: 'Lineup' };
  const mine = { artist: 'Mine', song: 'Typed' };

  it('offers the official entry back over a made-up or typed song', () => {
    for (const entrySource of ['made-up', 'season'] as const) {
      expect(
        restorableRealSong({
          stored: { selection: 'internal', entry: mine, entrySource },
          official,
          edition,
        }),
      ).toEqual({ song: official, source: 'official' });
    }
  });

  it('falls back to the edition’s song', () => {
    expect(
      restorableRealSong({
        stored: { selection: 'internal', entry: mine, entrySource: 'season' },
        edition,
      }),
    ).toEqual({ song: edition, source: 'edition' });
  });

  it('offers nothing when it already sends it, has no real song, or isn’t an internal selection', () => {
    expect(
      restorableRealSong({
        stored: {
          selection: 'internal',
          entry: official,
          entrySource: 'season',
        },
        official,
      }),
    ).toBeUndefined();
    expect(
      restorableRealSong({
        stored: { selection: 'internal', entry: mine, entrySource: 'made-up' },
      }),
    ).toBeUndefined();
    expect(
      restorableRealSong({
        stored: {
          selection: 'internal',
          entry: edition,
          entrySource: 'edition',
        },
        official,
      }),
    ).toBeUndefined();
    expect(
      restorableRealSong({
        stored: {
          selection: 'national-final',
          entry: mine,
          entrySource: 'season',
        },
        official,
      }),
    ).toBeUndefined();
  });
});
