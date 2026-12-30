import { useLayoutEffect } from 'react';

import { buildEditionStages } from '@/realSetup/stages';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';

export const useInitialLineup = () => {
  const isGfOnly = useGeneralStore((state) => state.isGfOnly);
  const eventSetupModalOpen = useCountriesStore(
    (state) => state.eventSetupModalOpen,
  );
  const allCountriesForYear = useCountriesStore(
    (state) => state.allCountriesForYear,
  );
  const configuredEventStages = useCountriesStore(
    (state) => state.configuredEventStages,
  );
  const setConfiguredEventStages = useCountriesStore(
    (state) => state.setConfiguredEventStages,
  );
  const semiFinalVotingMode = useCountriesStore(
    (state) => state.semiFinalVotingMode,
  );
  const lineupReal = useCountriesStore((state) => state.lineupReal);
  const usesRealSetup = useCountriesStore((state) => state.usesRealSetup);

  // Layout effect, not a passive one: on a first visit this runs during the
  // setup modal's very first commit, and the re-render it schedules is flushed
  // before paint. As a passive effect it let the browser paint the
  // "nothing configured yet" state first, which then collapsed — a 0.43 CLS
  // burst on the load path.
  useLayoutEffect(() => {
    if (!eventSetupModalOpen) return;
    if (configuredEventStages.length > 0 || allCountriesForYear.length === 0)
      return;

    setConfiguredEventStages(
      buildEditionStages({
        countries: allCountriesForYear,
        semiFinalVotingMode,
        isGfOnly,
        real: usesRealSetup ? lineupReal.setup : null,
      }),
    );
  }, [
    eventSetupModalOpen,
    allCountriesForYear,
    configuredEventStages.length,
    setConfiguredEventStages,
    isGfOnly,
    semiFinalVotingMode,
    lineupReal,
    usesRealSetup,
  ]);
};
