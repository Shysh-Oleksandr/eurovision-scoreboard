'use client';
import { useCallback } from 'react';

import { useLeaveHistory } from './historyMode';

import { useReplayRealShow } from '@/components/setup/hooks/useReplayRealShow';
import { hasEditionHistory } from '@/data/history/editionHistory';

/**
 * Replay the real show from History: leaves History for the app, then
 * starts the show there (with `useReplayRealShow`'s ask-first rule).
 */
export const useHistoryReplay = () => {
  const leave = useLeaveHistory();
  const { replay: replayShow } = useReplayRealShow();

  const canReplay = useCallback((year: number) => hasEditionHistory(year), []);
  const replay = useCallback(
    (year: number) => {
      leave();
      replayShow(undefined, year);
    },
    [leave, replayShow],
  );

  return { canReplay, replay };
};
