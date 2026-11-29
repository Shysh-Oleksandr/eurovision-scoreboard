import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

import { api } from '@/api/client';
import { toast } from '@/helpers/toast';
import { ContestLoadRequest, useGeneralStore } from '@/state/generalStore';
import { Contest } from '@/types/contest';

/**
 * Fetches a contest's snapshot and hands it to `ContestLoadFlow`: `open`
 * loads it (straight away when there's nothing to decide), `copy` asks
 * which parts to take into the contest that's open now.
 */
export const useLoadContest = () => {
  const setContestToLoad = useGeneralStore((state) => state.setContestToLoad);
  const t = useTranslations();

  const handleProfileLoadContest = useCallback(
    async (contest: Contest, mode: ContestLoadRequest['mode'] = 'open') => {
      try {
        const { data } = await api.get(`/contests/${contest._id}/snapshot`);

        setContestToLoad({ contest, snapshot: data, mode });
      } catch (e: any) {
        toast.error(
          e?.response?.data?.message ||
            t('widgets.contests.failedToLoadContest'),
        );
      }
    },
    [setContestToLoad, t],
  );

  return handleProfileLoadContest;
};
