import { useMemo } from 'react';

import type { StatsSource } from '@/graphics/render/DesignDataContext';
import { useCountriesStore } from '@/state/countriesStore';

/** Everyone who votes in the source's stage, in either channel. */
export const useImageVoters = ({
  votingCountries,
  selectedStageId,
}: StatsSource) => {
  const getStageVotingCountries = useCountriesStore(
    (state) => state.getStageVotingCountries,
  );

  return useMemo(
    () =>
      votingCountries ??
      getStageVotingCountries(selectedStageId ?? undefined, { channel: 'all' }),
    [votingCountries, getStageVotingCountries, selectedStageId],
  );
};
