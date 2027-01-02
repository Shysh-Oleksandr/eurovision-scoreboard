import { create } from 'zustand';

import { readBallotChannel } from '@/state/scoreboard/ballotRound';
import { useScoreboardStore } from '@/state/scoreboardStore';

/*
 * Screens that take the board's place for a while: the list of lower points
 * (docs/lower-points-list.md), the results so far (docs/results-so-far.md),
 * the intro before each vote (docs/vote-intro.md) and the qualifiers
 * (docs/qualifiers-screen.md). What they all need: whether there's a board to
 * stand in for, one at a time, and going as soon as the vote changes under
 * them.
 */

interface BoardScreensState {
  /** A board that can give its place is mounted (the column layout's). */
  hasScreen: boolean;
}

export const useBoardScreensStore = create<BoardScreensState>(() => ({
  hasScreen: false,
}));

export const hasBoardScreen = () => useBoardScreensStore.getState().hasScreen;

/** Takes the screen that has the board's place away. */
let cancelHolder: (() => void) | null = null;

/** One screen at a time: whatever has the board's place goes. */
export const takeBoard = (cancel: () => void) => {
  if (cancelHolder !== cancel) cancelHolder?.();
  cancelHolder = cancel;
};

export const leaveBoard = (cancel: () => void) => {
  if (cancelHolder === cancel) cancelHolder = null;
};

/** The board that shows the screens mounts and unmounts. */
export const setBoardScreen = (hasScreen: boolean) => {
  if (!hasScreen) cancelHolder?.();
  useBoardScreensStore.setState({ hasScreen });
};

/** Whose vote it is and how far it is: a change of any part is another vote. */
const readVote = () => {
  const state = useScoreboardStore.getState();
  const stage = state.getCurrentStage();

  return [
    stage?.id,
    stage?.isJuryVoting,
    stage?.isOver,
    readBallotChannel(state),
    state.votingCountryIndex,
    state.votingPointsIndex,
    // The televote revealed from the lowest points up can stay on one index.
    state.televotingProgress,
    state.viewedStageId,
    state.restartCounter,
    state.startCounter,
    stage ? state.predefinedVotes[stage.id] : undefined,
  ];
};

/**
 * Calls `onChange` as soon as the vote isn't the one it is now: undo,
 * restart, leaving, loading, a country tapped, All juries. Returns the stop.
 */
export const watchVote = (onChange: () => void) => {
  const vote = readVote();

  return useScoreboardStore.subscribe(() => {
    if (readVote().some((part, i) => part !== vote[i])) onChange();
  });
};
