import { useEffect } from 'react';

import { useShallow } from 'zustand/shallow';

import { useContinueToNextPhase } from '../hooks/useContinueToNextPhase';

import { useNextEventName } from '@/hooks/useNextEventName';
import { getWinnerCountry } from '@/state/scoreboard/helpers';
import { useScoreboardStore } from '@/state/scoreboardStore';

/**
 * What the results state offers once a stage is over (the column layout's
 * counterpart of `PhaseActions`): the winner of the viewed stage, the stage
 * select and the non-qualifiers toggle after the final, and Continue.
 */
export const usePhaseResults = () => {
  const {
    winnerCountry,
    showAllParticipants,
    eventStages,
    viewedStageId,
    currentStage,
  } = useScoreboardStore(
    useShallow((state) => ({
      winnerCountry: state.winnerCountry,
      showAllParticipants: state.showAllParticipants,
      eventStages: state.eventStages,
      viewedStageId: state.viewedStageId,
      currentStage: state.getCurrentStage(),
    })),
  );
  const toggleShowAllParticipants = useScoreboardStore(
    (state) => state.toggleShowAllParticipants,
  );
  const setViewedStageId = useScoreboardStore(
    (state) => state.setViewedStageId,
  );
  const viewedStageVotes = useScoreboardStore((state) => {
    const stageId = state.viewedStageId ?? state.currentStageId;

    return stageId ? state.predefinedVotes[stageId] : undefined;
  });

  const { nextPhase } = useNextEventName();
  const { handleContinue, openStageSetup } = useContinueToNextPhase();
  const isRealShow = useScoreboardStore((state) => state.realShow !== null);

  const isVotingOver = !!currentStage?.isOver;
  const isLastStage = !!currentStage?.isLastStage;
  const currentStageId = currentStage?.id;

  const viewedStage =
    eventStages.find((s) => s.id === viewedStageId) || currentStage;
  const isAnotherStageDisplayed =
    !!viewedStageId && viewedStageId !== currentStageId;

  const isEventOver =
    eventStages.length > 1 && isVotingOver && isLastStage && !!winnerCountry;

  // Same as PhaseActions: once the whole event is over, the select starts on
  // the final.
  useEffect(() => {
    if (isEventOver && !viewedStageId) {
      setViewedStageId(currentStageId ?? '');
    }
  }, [isEventOver, viewedStageId, currentStageId, setViewedStageId]);

  // The show's winner is only set by the last stage; any other stage has its
  // own, the first on its board (nobody without points: picked qualifiers).
  let winner = winnerCountry;

  if (viewedStage && (isAnotherStageDisplayed || !isLastStage)) {
    const first = getWinnerCountry(
      viewedStage.countries ?? [],
      viewedStage,
      viewedStageVotes,
    );

    winner = first && first.points > 0 ? first : null;
  }

  const selectStage = (stageId: string) => {
    if (showAllParticipants) toggleShowAllParticipants();

    setViewedStageId(stageId);
  };

  return {
    isVotingOver,
    isLastStage,
    viewedStage,
    /** Who won the stage on screen; null when nobody got a point. */
    winner,
    eventStages,
    showStageSelect: isEventOver,
    showNonQualifiersToggle: isEventOver && !isAnotherStageDisplayed,
    showAllParticipants,
    toggleShowAllParticipants,
    selectStage,
    canContinue: isVotingOver && !isLastStage,
    nextPhase,
    handleContinue,
    /** The next stage's setup; a real show has nothing to set up. */
    openStageSetup: isRealShow ? undefined : openStageSetup,
  };
};
