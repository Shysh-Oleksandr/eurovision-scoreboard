import type { WithdrawalLabel } from '@/models';
import type { ScoreboardState } from '@/state/scoreboard/types';
import {
  getWithdrawableStages,
  needsQualifiersSent,
  stagesWithQualifiersSent,
  withdrawEntry,
  type WithdrawResult,
} from '@/state/scoreboard/withdrawal';
import {
  partializeUndoable,
  useScoreboardStore,
} from '@/state/scoreboardStore';

/*
 * Withdraw or disqualify on the running show (docs/withdrawals.md): the pure
 * rules in `scoreboard/withdrawal.ts`, written to the store as one undo
 * step.
 */

/**
 * Whether entries can be taken out at all: a show is running, and it isn't
 * a replay (a saved contest's or a real show's votes are fixed).
 */
export const canWithdrawOnBoard = (state: ScoreboardState): boolean =>
  !!state.currentStageId &&
  state.realShow === null &&
  !state.isReplayingSavedVotes;

/** The stages an entry can be taken out of now, with the qualifiers of a finished stage already in. */
export const getWithdrawableStagesOnBoard = (state: ScoreboardState) =>
  canWithdrawOnBoard(state)
    ? getWithdrawableStages(
        stagesWithQualifiersSent(state),
        state.currentStageId,
      )
    : [];

export interface WithdrawOnBoardInput {
  stageId: string;
  code: string;
  label: WithdrawalLabel;
  replace: boolean;
  votes: boolean;
}

export interface WithdrawOnBoardResult extends WithdrawResult {
  /** Takes it back, while nothing else changed on the board since. */
  undo: () => boolean;
}

export const withdrawEntryOnBoard = (
  input: WithdrawOnBoardInput,
): WithdrawOnBoardResult | null => {
  const store = useScoreboardStore;
  const state = store.getState();

  if (
    !getWithdrawableStagesOnBoard(state).some((s) => s.id === input.stageId)
  ) {
    return null;
  }

  const { temporal } = store;
  const before = partializeUndoable(state);
  let result: WithdrawResult | null = null;

  temporal.getState().pause();

  try {
    // As Continue would: the finished stage's qualifiers go on first.
    if (needsQualifiersSent(state)) state.prepareForNextStage();

    const now = store.getState();

    result = withdrawEntry({
      ...input,
      stages: now.eventStages,
      predefinedVotes: now.predefinedVotes,
      qualificationOrder: now.qualificationOrder,
    });

    if (result) {
      store.setState({
        eventStages: result.stages,
        qualificationOrder: result.qualificationOrder,
      });
    }
  } finally {
    temporal.getState().resume();
  }

  if (!result) return null;

  temporal.setState((history) => ({
    pastStates: [...history.pastStates, before].slice(-100),
    futureStates: [],
  }));

  const after = result.stages;

  return {
    ...result,
    undo: () => {
      if (store.getState().eventStages !== after) return false;
      temporal.getState().undo();

      return true;
    },
  };
};
