import { afterEach, describe, expect, it } from 'vitest';

import { keepEntrySongs } from './contestSongs';
import { useCountriesStore } from './countriesStore';
import { useGeneralStore } from './generalStore';
import { setOfficialEntries } from './officialEntriesStore';

describe('Next year without New songs', () => {
  afterEach(() => setOfficialEntries('', []));

  it("keeps the year's official entries the setup showed", () => {
    useCountriesStore.setState({
      lineupSongs: { year: '2027', songs: {} },
      contestSongs: {},
    });
    useGeneralStore.setState((state) => ({
      settings: { ...state.settings, contestYear: '2027' },
    }));
    setOfficialEntries('2027', [
      {
        _id: 'e1',
        countryCode: 'HR',
        year: 2027,
        artist: 'Lea Marić',
        song: 'Pjesma za nas',
        contributors: [],
        updatedAt: '2027-01-10T00:00:00.000Z',
      },
    ]);

    expect(keepEntrySongs(['HR', 'SE'])).toEqual({
      HR: { artist: 'Lea Marić', song: 'Pjesma za nas' },
    });
  });
});
