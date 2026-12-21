import { create } from 'zustand';

import { useGeneralStore } from './generalStore';
import { ScoreboardState } from './scoreboard/types';
import { UndoableScoreboardState, useScoreboardStore } from './scoreboardStore';

/*
 * Quick result's "Watch it anyway" (seasons spec §5): after a Quick result
 * the board shows how it ended, and the votes it ended with can still be
 * watched. This keeps the board as it was before the Quick result, for as
 * long as that result is on screen. The heavy half (running the stages)
 * is `components/simulation/quickResult/runQuickResult.ts`.
 */

export type QuickResultScope = 'stage' | 'contest';

type Watchable = {
  scope: QuickResultScope;
  /** The stage the Quick result ended on. */
  endStageId: string;
  /** The board just before the Quick result. */
  before: UndoableScoreboardState;
};

type QuickResultState = {
  watchable: Watchable | null;
};

export const useQuickResultStore = create<QuickResultState>()(() => ({
  watchable: null,
}));

let stopWatching: (() => void) | null = null;

const forget = () => {
  stopWatching?.();
  stopWatching = null;
  useQuickResultStore.setState({ watchable: null });
};

/** The result stays watchable only while it is the one on the board. */
const isResultOnTheBoard = (state: ScoreboardState, endStageId: string) => {
  const stage = state.eventStages.find((s) => s.id === endStageId);

  return state.currentStageId === endStageId && !!stage?.isOver;
};

/** Called by a Quick result once the board shows its result. */
export const rememberQuickResult = (watchable: Watchable) => {
  forget();
  useQuickResultStore.setState({ watchable });
  // Undo, Restart, Continue or leaving the show: it's no longer that result.
  stopWatching = useScoreboardStore.subscribe((state) => {
    if (!isResultOnTheBoard(state, watchable.endStageId)) forget();
  });
};

/** Whether the board now shows a Quick result that can be watched. */
export const useCanWatchQuickResult = () =>
  useQuickResultStore((state) => state.watchable !== null);

/**
 * Plays the votes the Quick result gave, from where the board was before it,
 * in presentation mode. Every stage keeps the votes it ended with, so the
 * show can't end differently.
 */
export const watchQuickResult = () => {
  const { watchable } = useQuickResultStore.getState();

  if (!watchable) return;
  forget();

  const { before, scope } = watchable;
  const { predefinedVotes, countryPoints, startCounter } =
    useScoreboardStore.getState();

  useScoreboardStore.setState({
    ...before,
    predefinedVotes: { ...before.predefinedVotes, ...predefinedVotes },
    countryPoints: { ...before.countryPoints, ...countryPoints },
    // Later stages replay their votes instead of drawing new ones.
    ...(scope === 'contest' ? { isReplayingSavedVotes: true } : {}),
    shouldShowLastPoints: false,
    shouldClearPoints: false,
    isLastSimulationAnimationFinished: true,
    isWinnerAnimationAlreadyDisplayed: false,
    showAllParticipants: false,
    viewedStageId: null,
    revealData: null,
    isRevealAnimationComplete: false,
    pendingFinalRevealTelevote: null,
    startCounter: startCounter + 1,
  });
  useGeneralStore.getState().setPresentationSettings({ isPresenting: true });
};
