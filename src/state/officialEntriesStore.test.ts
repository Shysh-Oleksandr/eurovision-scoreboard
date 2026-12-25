import { describe, expect, it } from 'vitest';

import { withOfficialSongs } from './officialEntriesStore';

import { effectiveEntrySong } from '@/data/countries/entrySongs';

const lineup = {
  year: '2027',
  songs: { SE: { artist: 'File artist', song: 'File song' } },
};
const official = {
  year: '2027',
  songs: {
    SE: { artist: 'Real artist', song: 'Real song' },
    HR: { artist: 'Lea Marić', song: 'Pjesma za nas' },
  },
};

describe('official entries in a setup of their year', () => {
  it("come after the contest's own songs and before the edition's", () => {
    const merged = withOfficialSongs(lineup, official);

    expect(effectiveEntrySong(merged, {}, '2027', 'HR')).toEqual({
      artist: 'Lea Marić',
      song: 'Pjesma za nas',
    });
    expect(effectiveEntrySong(merged, {}, '2027', 'SE')?.artist).toBe(
      'Real artist',
    );
    expect(
      effectiveEntrySong(
        merged,
        { SE: { artist: 'Mine', song: 'Typed' } },
        '2027',
        'SE',
      )?.artist,
    ).toBe('Mine');
  });

  it("stay out of another year's setup, and of a contest moved to another year", () => {
    const merged = withOfficialSongs({ ...lineup, year: '2026' }, official);

    expect(effectiveEntrySong(merged, {}, '2026', 'HR')).toBeUndefined();
    expect(
      effectiveEntrySong(withOfficialSongs(lineup, official), {}, '2028', 'HR'),
    ).toBeUndefined();
  });
});
