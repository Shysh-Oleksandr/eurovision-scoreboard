'use client';
import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

import { useSeasonUiStore } from '@/components/seasons/seasonUiStore';
import { lineupNameWithoutYear } from '@/helpers/lineupNames';
import { toast } from '@/helpers/toast';
import { useConfirmation } from '@/hooks/useConfirmation';
import { useScoreboardStore } from '@/state/scoreboardStore';

/**
 * Opens an official lineup as a new contest (`openOfficialLineup`), asking
 * first when a show is under way: its stages are cleared. The loader is
 * fetched on demand, it pulls in the contest snapshot code.
 */
export const useOpenOfficialLineup = () => {
  const t = useTranslations();
  const { confirm } = useConfirmation();
  // The boolean only: the board updates `eventStages` on every vote.
  const hasEventStages = useScoreboardStore(
    (state) => state.eventStages.length > 0,
  );

  return useCallback(
    (lineupId: string) => {
      const open = () =>
        import('@/helpers/officialLineup')
          .then(({ openOfficialLineup }) => openOfficialLineup(lineupId))
          .then((lineup) => {
            useScoreboardStore.getState().setEventStages([]);
            // Its card offers to put it in a season (seasonHints.ts).
            useSeasonUiStore.setState({
              openedLineup: {
                countryCode: lineup.countryCode,
                year: lineup.year,
                name: lineupNameWithoutYear(lineup.name),
              },
            });
          })
          .catch(() => toast.error(t('lineupLibrary.picker.openFailed')));

      if (!hasEventStages) {
        void open();

        return;
      }
      confirm({
        key: 'change-contest-year',
        title: t('settings.confirmations.changeContest'),
        description: t('settings.confirmations.changeContestDescription'),
        confirmText: t('settings.confirmations.changeContestYear'),
        onConfirm: () => void open(),
      });
    },
    [confirm, hasEventStages, t],
  );
};
