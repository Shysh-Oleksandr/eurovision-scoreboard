import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

import { toast } from '@/helpers/toast';
import { switchToSeasonContest } from '@/seasons/seasonActions';
import {
  contestTitle,
  mainOf,
  nextUnfinishedFinal,
} from '@/seasons/seasonFacts';
import {
  useOpenNationalFinalCountry,
  useSeasonStore,
} from '@/seasons/seasonStore';
import { useCountriesStore } from '@/state/countriesStore';

export interface NationalFinalEnd {
  /** "Eurovision 2027". */
  mainTitle: string;
  /** The country whose entry this final decides. */
  countryName: string;
  /** The next unfinished national final, in the row's order. */
  nextTitle: string | null;
  goBack: () => void;
  goNext: () => void;
}

/**
 * What a national final's winner popup and results panel need (mock 02 §5):
 * "Goes to <main contest> for <country>", Back to the main contest and Next:
 * the next unfinished final. Both save this final, open the other contest
 * where it was left, and show the hub, where its tile turns into the winner.
 * Null outside a season's national final, and for a withdrawn country's.
 */
export const useNationalFinalEnd = (): NationalFinalEnd | null => {
  const t = useTranslations('seasons');
  const countryCode = useOpenNationalFinalCountry();
  const season = useSeasonStore((state) => state.season);
  const openContestId = useSeasonStore((state) => state.openContestId);
  const getAllCountries = useCountriesStore((state) => state.getAllCountries);

  const go = useCallback(
    (id: string | undefined) => {
      if (!id) return;
      switchToSeasonContest(id)
        .then(() => useCountriesStore.getState().setEventSetupModalOpen(true))
        .catch(() => toast.error(t('row.switchFailed')));
    },
    [t],
  );

  // A withdrawn country's final decides nothing (its tile says Withdrawn).
  if (
    !countryCode ||
    !season ||
    !openContestId ||
    season.countries[countryCode]?.selection === 'withdrawn'
  )
    return null;
  const main = mainOf(season);
  const next = nextUnfinishedFinal(season, openContestId);

  return {
    mainTitle: main ? contestTitle(main) : season.name,
    countryName:
      getAllCountries().find((c) => c.code === countryCode)?.name ??
      countryCode,
    nextTitle: next ? contestTitle(next) : null,
    goBack: () => go(season.mainContestId),
    goNext: () => go(next?._id),
  };
};
