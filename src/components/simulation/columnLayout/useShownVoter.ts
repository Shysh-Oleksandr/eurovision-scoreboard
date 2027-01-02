'use client';
import { useEffect, useState } from 'react';

import type { VoterInfo } from './useVoterInfo';

import { useLowerPointsListStore } from '@/lowerPoints/store';
import { useResultsStore } from '@/resultsSoFar/store';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { useHoldsNextCountry } from '@/televoteAnimation/store';
import { useAwaitsVoteIntro, useVoteIntroStore } from '@/voteIntro/store';
import { useVotePopupsStore } from '@/votePopups/store';

/** Longest a jury stays on screen after handing over, should a 12 never clear. */
export const MAX_HOLD_MS = 10_000;

const voterKey = (voter: VoterInfo) =>
  `${voter.phase}|${voter.isTelevote}|${voter.index}|${voter.points}|${
    voter.country?.code ?? ''
  }`;

/**
 * The jury to keep on screen when the next one takes over: the one that just
 * finished, while the 12 it gave is still playing, the results after its vote
 * are on their way or up (docs/results-so-far.md), a new leader is about to
 * show in its place (docs/vote-popups.md), or a presentation hasn't
 * introduced the next one yet (docs/vote-intro.md). In a presentation's
 * televote, the country whose points are still playing
 * (docs/televote-animation.md). Never from one to the other and only forwards
 * (not a new stage, an undo, or the hand-over to the televote).
 */
export const pickHeldVoter = (
  previous: VoterInfo,
  next: VoterInfo,
  isBusy: boolean,
  holdsNextCountry = false,
): VoterInfo | null =>
  ((isBusy &&
    previous.phase === 'jury' &&
    next.phase === 'jury' &&
    previous.isTelevote === next.isTelevote) ||
    (holdsNextCountry &&
      previous.phase === 'televote' &&
      next.phase === 'televote')) &&
  !next.atStop &&
  next.index > previous.index
    ? previous
    : null;

/**
 * The voter the spokesperson window, the sheet's peek and the stripe show.
 * The store moves on to the next jury the moment the 12 lands; like the
 * broadcast, these keep the jury that gave it on screen until the 12 is done
 * (its flag cleared), the results so far have gone and the intro starts, then
 * hand over. Display only: the controls, shortcuts and the votes themselves
 * use the real voter, and the next award clears the 12 so a click during the
 * hold ends it at once.
 */
export const useShownVoter = (voter: VoterInfo): VoterInfo => {
  const isDouzePlaying = useScoreboardStore(
    (state) =>
      !!state
        .getCurrentStage()
        ?.countries.some((country) => country.showDouzePointsAnimation),
  );
  const isResultsUp = useResultsStore(
    (state) => state.phase === 'during' || state.phase === 'contenders',
  );
  const awaitsIntro = useAwaitsVoteIntro();
  // A new leader on the way comes before the next jury (docs/vote-popups.md).
  // Once it's up it covers the hand-over.
  const isNewLeaderDue = useVotePopupsStore((state) => state.isDue);
  const holdsNextCountry = useHoldsNextCountry();
  const isBusy = isDouzePlaying || isResultsUp || awaitsIntro || isNewLeaderDue;
  // The next jury's intro or list is up: that jury is speaking.
  const isListOpen = useLowerPointsListStore((state) => state.list !== null);
  const isIntroOpen = useVoteIntroStore((state) => state.intro !== null);
  const isNextUp = isListOpen || isIntroOpen;
  const [previous, setPrevious] = useState(voter);
  const [held, setHeld] = useState<VoterInfo | null>(null);

  // Derived state: decide on each change of voter whether to hold the last.
  if (voterKey(voter) !== voterKey(previous)) {
    setPrevious(voter);
    setHeld(pickHeldVoter(previous, voter, isBusy, holdsNextCountry));
  } else if (
    held &&
    (held.phase === 'televote' ? !holdsNextCountry : !isBusy || isNextUp)
  ) {
    setHeld(null);
  }

  useEffect(() => {
    // The results end by themselves, or wait while a presentation is paused;
    // the intro comes, or the presentation is over.
    if (!held || isResultsUp || awaitsIntro) return;

    const timerId = setTimeout(() => setHeld(null), MAX_HOLD_MS);

    return () => clearTimeout(timerId);
  }, [held, isResultsUp, awaitsIntro]);

  return held ?? voter;
};
