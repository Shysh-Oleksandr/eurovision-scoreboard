import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

import { hasEditionHistory } from '@/data/history/editionHistory';
import type { WhatIf } from '@/data/history/realShowSnapshot';
import { isOpenContestDirty } from '@/helpers/contestFingerprint';
import { toast } from '@/helpers/toast';
import { useConfirmation } from '@/hooks/useConfirmation';
import { useGeneralStore } from '@/state/generalStore';
import type { RealShow } from '@/state/scoreboard/types';
import { useScoreboardStore } from '@/state/scoreboardStore';

/**
 * "Replay the real show" and its what-ifs (docs/edition-history.md §6–7):
 * whether the picked edition has real results, and the actions that start
 * them. `replay` asks first when it would replace a show of the user's own
 * or unsaved changes (a real show can always be replayed again, so it goes
 * without asking); `restart` never asks (Restart has asked already).
 */
export const useReplayRealShow = () => {
  const t = useTranslations('realShow');
  const { confirm } = useConfirmation();
  const year = useGeneralStore((state) => state.year);
  const contestType = useGeneralStore((state) => state.settings.contestType);
  const available = contestType === 'esc' && hasEditionHistory(year);

  const start = useCallback(
    async (show: RealShow) => {
      try {
        // Loaded on use: the setup doesn't need it to open.
        const { startRealShow } = await import('@/helpers/realShow');

        await startRealShow(show);
      } catch (error) {
        console.error('Failed to start the real show:', error);
        toast.error(t('loadFailed'));
      }
    },
    [t],
  );

  const replay = useCallback(
    // `forYear`: another edition than the picked one (Trivia's answer).
    (whatIf?: WhatIf, forYear?: number) => {
      const show = { year: forYear ?? Number(year), whatIf };
      const { eventStages, realShow } = useScoreboardStore.getState();
      const replacesOwnShow = eventStages.length > 0 && realShow === null;

      if (!replacesOwnShow && !isOpenContestDirty()) {
        void start(show);

        return;
      }

      confirm({
        key: 'replay-real-show',
        title: t('confirmTitle', { year: show.year }),
        description: t(
          replacesOwnShow ? 'confirmShowDescription' : 'confirmDescription',
        ),
        confirmText: t('menuItem'),
        onConfirm: () => {
          void start(show);
        },
      });
    },
    [confirm, start, t, year],
  );

  return { available, replay, restart: start };
};
