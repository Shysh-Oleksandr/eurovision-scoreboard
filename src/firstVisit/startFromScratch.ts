import { CountryAssignmentGroup, StageId, StageVotingMode } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { INITIAL_YEAR, useGeneralStore } from '@/state/generalStore';

/** As long as the save dialog takes. */
export const MAX_CONTEST_NAME = 120;

/**
 * "Start empty": the fan's own contest with a name, one final and no
 * countries. It is no edition's: no year, so no edition songs or voters,
 * and it's saved without a base year (`isFromScratch`).
 */
export const startFromScratch = async (name: string) => {
  const general = useGeneralStore.getState();

  general.setSettings({ contestType: 'esc' });
  // Leaves any show and the open contest; the odds and names start afresh.
  await general.setYear(INITIAL_YEAR);
  general.setIsGfOnly(false);
  general.setSettings({ contestName: name.trim(), contestYear: '' });

  const { getAllCountries } = useCountriesStore.getState();

  useCountriesStore.setState({
    usesRealSetup: false,
    isFromScratch: true,
    countryOdds: {},
    configuredEventStages: [
      {
        id: StageId.GF,
        name: 'Grand Final',
        order: 0,
        votingMode: StageVotingMode.JURY_AND_TELEVOTE,
        countries: [],
        isOver: false,
        isJuryVoting: false,
      },
    ],
    eventAssignments: Object.fromEntries(
      getAllCountries().map((c) => [
        c.code,
        CountryAssignmentGroup.NOT_PARTICIPATING,
      ]),
    ),
  });
};
