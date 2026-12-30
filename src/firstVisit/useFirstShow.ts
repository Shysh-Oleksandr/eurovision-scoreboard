import { useEffect } from 'react';

import { useFirstVisitStore } from './store';

import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';

/** A new fan's first show, until points are given: the hint shows. */
export const useIsFirstShow = () => {
  const isFirst = useFirstVisitStore(
    (state) => state.isNew && !state.firstPointsGiven,
  );
  // A replay's votes are already there.
  const isOwnShow = useScoreboardStore(
    (state) => state.realShow === null && !state.isReplayingSavedVotes,
  );

  return isFirst && isOwnShow;
};

/** Ends the first show's hint: points given in any way, or Present pressed. */
export const useNoteFirstPoints = () => {
  const isWaiting = useIsFirstShow();
  const hasStarted = useScoreboardStore(
    (state) =>
      isWaiting &&
      !!state.getCurrentStage()?.countries.some((c) => c.points > 0),
  );
  const isPresenting = useGeneralStore(
    (state) => isWaiting && state.presentationSettings.isPresenting,
  );

  useEffect(() => {
    if (hasStarted || isPresenting) {
      useFirstVisitStore.getState().noteFirstPoints();
    }
  }, [hasStarted, isPresenting]);
};
