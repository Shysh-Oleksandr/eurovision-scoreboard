import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

import { useConfirmation } from './useConfirmation';

import { hasVotesToLose } from '@/state/scoreboard/votesToLose';
import { useScoreboardStore } from '@/state/scoreboardStore';

/**
 * Asks before the show on the board starts over: its votes are gone for good
 * then (Start clears the undo history). With no votes yet there's nothing to
 * ask about, and `onConfirm` runs at once.
 */
export const useConfirmRestart = () => {
  const t = useTranslations('simulation.header');
  const tConfirm = useTranslations('confirm');
  const { confirm } = useConfirmation();

  return useCallback(
    (onConfirm: () => void) => {
      if (!hasVotesToLose(useScoreboardStore.getState())) {
        onConfirm();

        return;
      }
      confirm({
        key: 'restart-simulation',
        title: t('restartConfirmation'),
        description: t('restartConfirmationDescription'),
        confirmText: t('restart'),
        cancelText: tConfirm('keepGoing'),
        onConfirm,
      });
    },
    [confirm, t, tConfirm],
  );
};
