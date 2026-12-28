'use client';
import { useEffect, useState } from 'react';

import type { VoterInfo } from './useVoterInfo';

import { useLowerPointsListStore } from '@/lowerPoints/store';
import { useScoreboardStore } from '@/state/scoreboardStore';

/** Longest a jury stays on screen after handing over, should a 12 never clear. */
export const MAX_HOLD_MS = 10_000;

const voterKey = (voter: VoterInfo) =>
  `${voter.phase}|${voter.index}|${voter.points}|${voter.country?.code ?? ''}`;

/**
 * The jury to keep on screen when the next one takes over: the one that just
 * finished, while the 12 it gave is still playing. Only jury to jury and only
 * forwards (not a new stage, an undo, or the hand-over to the televote).
 */
export const pickHeldVoter = (
  previous: VoterInfo,
  next: VoterInfo,
  isDouzePlaying: boolean,
): VoterInfo | null =>
  isDouzePlaying &&
  previous.phase === 'jury' &&
  next.phase === 'jury' &&
  next.index > previous.index
    ? previous
    : null;

/**
 * The voter the spokesperson window, the sheet's peek and the stripe show.
 * The store moves on to the next jury the moment the 12 lands; like the
 * broadcast, these keep the jury that gave it on screen until the 12 is done
 * (its flag cleared), then hand over. Display only: the controls, shortcuts
 * and the votes themselves use the real voter, and the next award clears the
 * 12 so a click during the hold ends it at once.
 */
export const useShownVoter = (voter: VoterInfo): VoterInfo => {
  const isDouzePlaying = useScoreboardStore(
    (state) =>
      !!state
        .getCurrentStage()
        ?.countries.some((country) => country.showDouzePointsAnimation),
  );
  // The next jury's list is up: that jury is speaking.
  const isListOpen = useLowerPointsListStore((state) => state.list !== null);
  const [previous, setPrevious] = useState(voter);
  const [held, setHeld] = useState<VoterInfo | null>(null);

  // Derived state: decide on each change of voter whether to hold the last.
  if (voterKey(voter) !== voterKey(previous)) {
    setPrevious(voter);
    setHeld(pickHeldVoter(previous, voter, isDouzePlaying));
  } else if (held && (!isDouzePlaying || isListOpen)) {
    setHeld(null);
  }

  useEffect(() => {
    if (!held) return;

    const timerId = setTimeout(() => setHeld(null), MAX_HOLD_MS);

    return () => clearTimeout(timerId);
  }, [held]);

  return held ?? voter;
};
