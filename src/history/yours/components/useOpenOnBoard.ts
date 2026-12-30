'use client';
import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';

import { useLeaveHistory } from '../../components/historyMode';

import { api } from '@/api/client';
import { useLoadContest } from '@/components/setup/hooks/useLoadContest';
import { toast } from '@/helpers/toast';
import type { Contest } from '@/types/contest';

/**
 * "Open on the scoreboard": leaves History, then the one-tap load, which
 * asks first when something would be lost (`ContestLoadFlow`).
 */
export const useOpenOnBoard = () => {
  const tContests = useTranslations('widgets.contests');
  const leave = useLeaveHistory();
  const load = useLoadContest();
  const [opening, setOpening] = useState(false);

  const open = useCallback(
    async (id: string) => {
      setOpening(true);
      try {
        const { data } = await api.get<Contest>(`/contests/${id}`);

        leave();
        await load(data);
      } catch (error: any) {
        toast.error(
          error?.response?.data?.message || tContests('failedToLoadContest'),
        );
      } finally {
        setOpening(false);
      }
    },
    [leave, load, tContests],
  );

  return { open, opening };
};
