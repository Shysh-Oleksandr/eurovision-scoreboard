'use client';
import { useEffect } from 'react';

import { useOfficialEntriesQuery } from '@/api/lineupLibrary';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { setOfficialEntries } from '@/state/officialEntriesStore';

/**
 * Loads the official entries of the edition on the setup (Eurovision only:
 * a JESC or Asia lineup of the same year never takes them), so they come
 * before the lineup file's songs (seasons spec §9). Renders nothing.
 */
const SyncOfficialEntries = () => {
  const lineupYear = useCountriesStore((state) => state.lineupSongs.year);
  const contestType = useGeneralStore((state) => state.settings.contestType);
  const year = Number(lineupYear);
  const wanted = contestType === 'esc' && year > 0;
  const { data } = useOfficialEntriesQuery(wanted ? year : null, wanted);

  useEffect(() => {
    if (!wanted) setOfficialEntries('', []);
    else if (data) setOfficialEntries(lineupYear, data);
  }, [data, wanted, lineupYear]);

  return null;
};

export default SyncOfficialEntries;
