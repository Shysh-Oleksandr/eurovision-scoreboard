import { describe, expect, it } from 'vitest';

import { changedEntries } from './seasonCountries';
import type { SeasonCountries } from './types';

describe('changedEntries', () => {
  const madeUp = { artist: 'Made', song: 'Up' };
  const typed = { artist: 'Mine', song: 'Typed' };
  const edition = { artist: 'Loreen', song: 'Tattoo' };

  it('ignores stand-ins for countries the contest ran without a song', () => {
    const countries: SeasonCountries = {
      SE: { selection: 'internal', entry: madeUp, entrySource: 'made-up' },
    };

    expect(changedEntries(countries, {}, {})).toEqual([]);
  });

  it('counts a chosen song where the contest had none, and a song that changed', () => {
    const countries: SeasonCountries = {
      SE: { selection: 'internal', entry: typed, entrySource: 'season' },
      NO: { selection: 'internal', entry: madeUp, entrySource: 'made-up' },
    };

    expect(changedEntries(countries, {}, {}).sort()).toEqual(['SE']);
    expect(changedEntries(countries, { NO: edition }, {}).sort()).toEqual([
      'NO',
      'SE',
    ]);
  });
});
