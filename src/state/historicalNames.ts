import { useCountriesStore } from './countriesStore';
import { useGeneralStore } from './generalStore';

import { historicalNamesFor } from '@/data/countries/entryOverrides';

/**
 * "Historical names" flipped: the open contest gains or loses the names of
 * its year; names the user picked stay (`rebaseHistoricalNames`).
 */
export const applyHistoricalNames = (on: boolean) => {
  const { settings, year } = useGeneralStore.getState();
  const names = historicalNamesFor(
    Number(settings.contestYear) || Number(year),
  );

  useCountriesStore
    .getState()
    .swapHistoricalNames(on ? {} : names, on ? names : {});
};
