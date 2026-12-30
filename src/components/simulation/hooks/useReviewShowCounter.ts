import { useEffect, useRef } from 'react';

import { useSeasonHintStore } from '@/components/seasons/seasonHints';
import { useFirstVisitStore } from '@/firstVisit/store';
import { noteFinishedShow } from '@/native/review';
import { useScoreboardStore } from '@/state/scoreboardStore';

/**
 * Counts a finished contest for the apps' store rating prompt
 * (src/native/review), for a new fan's promotions (firstVisit/store.ts) and
 * for the season hints (seasonHints.ts: shown only
 * once a fan has seen a contest through) when its winner's celebration
 * starts: the same gate as the fireworks haptic (`useSimulationHaptics`),
 * once per celebration.
 */
export function useReviewShowCounter(celebrationOpen: boolean): void {
  const winnerCode = useScoreboardStore(
    (state) => state.winnerCountry?.code ?? null,
  );
  const isWinnerAnimationAlreadyDisplayed = useScoreboardStore(
    (state) => state.isWinnerAnimationAlreadyDisplayed,
  );
  const countedCodeRef = useRef<string | null>(null);

  useEffect(() => {
    if (!winnerCode) {
      countedCodeRef.current = null;

      return;
    }
    if (!celebrationOpen || isWinnerAnimationAlreadyDisplayed) return;
    if (countedCodeRef.current === winnerCode) return;

    countedCodeRef.current = winnerCode;
    noteFinishedShow();
    useSeasonHintStore.getState().noteFinishedShow();
    useFirstVisitStore.getState().noteFinishedShow();
  }, [winnerCode, celebrationOpen, isWinnerAnimationAlreadyDisplayed]);
}
