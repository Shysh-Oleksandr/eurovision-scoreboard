import { create } from 'zustand';

import { hasNoPoints } from '@/flagParade/rules';
import type { ScoreboardState } from '@/state/scoreboard/types';

/*
 * What the brand mark on the scoreboard has to know (docs/brand-mark.md §3):
 * whether a contest's first show has just opened, and whether the winner
 * popup has the mark now. Nothing here is saved: after a reload it's simply
 * there.
 */

interface BrandMarkState {
  /** Goes up each time a contest's first show opens. */
  opening: number;
  /**
   * Who draws it while the winner popup is up. `lifted`: the popup, in the
   * header's place. `corner`: the popup, over the header's title (phones).
   */
  popup: 'lifted' | 'corner' | null;
}

export const useBrandMarkStore = create<BrandMarkState>(() => ({
  opening: 0,
  popup: null,
}));

/** The last opening that has had its animation, or its chance. */
let seenOpening = 0;
let isRestarting = false;

/** Restart was asked for: the start that follows opens nothing new. */
export const expectRestart = () => {
  isRestarting = true;
};

/** A show starts from its first stage. */
export const noteShowStart = () => {
  if (isRestarting) {
    isRestarting = false;

    return;
  }
  useBrandMarkStore.setState(({ opening }) => ({ opening: opening + 1 }));
};

export const noteOpeningSeen = () => {
  seenOpening = useBrandMarkStore.getState().opening;
};

/**
 * Whether the mark animates if it comes on screen now: once per contest, in
 * its first stage, and never once points have been given (a phone's minimal
 * view may open later).
 */
export const playsOpening = (
  show: Pick<
    ScoreboardState,
    | 'eventStages'
    | 'currentStageId'
    | 'votingCountryIndex'
    | 'votingPointsIndex'
    | 'televotingProgress'
  >,
): boolean => {
  const [first] = show.eventStages;

  return (
    useBrandMarkStore.getState().opening !== seenOpening &&
    first?.id === show.currentStageId &&
    hasNoPoints(first, show)
  );
};
