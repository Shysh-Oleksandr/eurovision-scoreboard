import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';

import { nationalFinalSeasonYear } from './seasonHints';
import { useSeasonUiStore } from './seasonUiStore';

import { parseContestYear } from '@/components/setup/widgets-section/contests/saveContest';
import { toast } from '@/helpers/toast';
import { makeItASeason } from '@/seasons/seasonActions';
import { seasonErrorData } from '@/seasons/seasonApi';
import { useSeasonStore } from '@/seasons/seasonStore';
import { useIsOffline } from '@/state/connectivityStore';
import { useGeneralStore } from '@/state/generalStore';
import { useAuthStore } from '@/state/useAuthStore';

/**
 * Make it a season for the contest on screen: the card's ⋯ and the hints
 * (seasonHints.ts) share it. `canMake` is false inside a season and on
 * someone else's saved contest; signed in it needs a connection.
 * `isComingEurovision` says whether the contest is the Eurovision the
 * national finals lead up to now (the hints only show for that one).
 */
export const useMakeItASeason = () => {
  const t = useTranslations();
  const user = useAuthStore((state) => state.user);
  const offline = useIsOffline();
  const inSeason = useSeasonStore((state) => !!state.season);
  const activeContest = useGeneralStore((state) => state.activeContest);
  const contestName = useGeneralStore((state) => state.settings.contestName);
  const contestYear = useGeneralStore((state) => state.settings.contestYear);
  const contestType = useGeneralStore((state) => state.settings.contestType);
  const editionYear = useGeneralStore((state) => state.year);
  // A national final opened from the library gets its own hint instead.
  const fromLineup = useSeasonUiStore((state) => state.openedLineup);
  const [making, setMaking] = useState(false);

  const isOwner = !activeContest || activeContest.userId === user?._id;
  const title = `${contestName} ${contestYear}`.trim();
  const year = parseContestYear(contestYear) ?? Number(editionYear);
  const needsConnection = !!user && offline;
  const canMake = !inSeason && isOwner;
  const isComingEurovision =
    contestType === 'esc' &&
    year === nationalFinalSeasonYear(new Date()) &&
    !(fromLineup && fromLineup.name === contestName && !activeContest);

  const make = useCallback(async (): Promise<boolean> => {
    setMaking(true);
    try {
      await makeItASeason(t('seasons.defaultName', { contest: title }));

      return true;
    } catch (error) {
      const data = seasonErrorData(error);

      toast.error(
        data.code === 'season_limit'
          ? t('seasons.make.limit', { limit: data.limit ?? 50 })
          : t('seasons.make.failed'),
      );

      return false;
    } finally {
      setMaking(false);
    }
  }, [t, title]);

  return {
    canMake,
    needsConnection,
    isComingEurovision,
    making,
    make,
    title,
    year,
  };
};
