import { useTranslations } from 'next-intl';
import { useCallback } from 'react';
import { useStore } from 'zustand';

import {
  isFlagParadeUp,
  skipFlagParade,
  useFlagParadeStore,
} from '@/flagParade/store';
import { useConfirmation } from '@/hooks/useConfirmation';
import { useConfirmRestart } from '@/hooks/useConfirmRestart';
import {
  cancelLowerPointsList,
  isLowerPointsListOpen,
  useLowerPointsListStore,
} from '@/lowerPoints/store';
import { playHaptic } from '@/native/haptics';
import { canShowQualifiers } from '@/qualifiersScreen/store';
import { dropAskedResults } from '@/resultsSoFar/byHand';
import {
  isResultsStop,
  skipResults,
  useResultsStore,
} from '@/resultsSoFar/store';
import { useCountriesStore } from '@/state/countriesStore';
import type { ScoreboardState } from '@/state/scoreboard/types';
import { useScoreboardStore } from '@/state/scoreboardStore';
import {
  cancelVoteIntro,
  isVoteIntroUp,
  useVoteIntroStore,
} from '@/voteIntro/store';

/** What the board still shows of the last award, and its 12's animation. */
const countLandingPoints = (state: ScoreboardState) =>
  // Not `getCurrentStage()`: that reads the store as it is now.
  (
    state.eventStages.find((stage) => stage.id === state.currentStageId)
      ?.countries ?? []
  ).reduce(
    (count, country) =>
      count +
      (country.lastReceivedPoints !== null ? 1 : 0) +
      (country.showDouzePointsAnimation ? 1 : 0),
    0,
  );

/**
 * The simulation-wide actions the header offers (undo, restart, cancel, open
 * setup), shared by the classic header, the column layout's ⋯ menu and the
 * keyboard shortcuts (`SimulationShortcuts`), so all keep the same
 * confirmations and haptics.
 */
export const useSimulationActions = () => {
  const tConfirm = useTranslations('confirm');
  const { confirm } = useConfirmation();
  const askToRestart = useConfirmRestart();

  const setEventSetupModalOpen = useCountriesStore(
    (state) => state.setEventSetupModalOpen,
  );
  const triggerRestartEvent = useScoreboardStore(
    (state) => state.triggerRestartEvent,
  );
  const leaveEvent = useScoreboardStore((state) => state.leaveEvent);
  const viewedStageId = useScoreboardStore((state) => state.viewedStageId);
  const currentStageId = useScoreboardStore((state) => state.currentStageId);

  // Subscribe to the undo availability instead of reading `pastStates` during
  // render: memoized headers don't re-render on every award, so a
  // non-reactive read would leave the undo button stale.
  const hasUndoablePast = useStore(
    useScoreboardStore.temporal,
    (state) =>
      state.pastStates.length > 0 &&
      !!state.pastStates[state.pastStates.length - 1].currentStageId,
  );

  // The list of lower points gave nothing yet, nor do the results so far or
  // the intro before a vote: undo takes them away.
  const isListOpen = useLowerPointsListStore((state) => state.list !== null);
  const isResultsUp = useResultsStore((state) => state.open !== null);
  const isIntroUp = useVoteIntroStore((state) => state.intro !== null);
  const isParadeUp = useFlagParadeStore((state) => state.parade !== null);
  const canUndo =
    (hasUndoablePast || isListOpen || isResultsUp || isIntroUp || isParadeUp) &&
    (!viewedStageId || viewedStageId === currentStageId);

  const undo = useCallback(() => {
    dropAskedResults();
    if (isFlagParadeUp()) {
      skipFlagParade();
      playHaptic({ id: 'undo' });

      return;
    }
    if (isVoteIntroUp()) {
      cancelVoteIntro();
      playHaptic({ id: 'undo' });

      return;
    }
    if (isLowerPointsListOpen()) {
      cancelLowerPointsList();
      playHaptic({ id: 'undo' });

      return;
    }
    if (skipResults()) {
      playHaptic({ id: 'undo' });

      return;
    }

    const { undo: undoStep } = useScoreboardStore.temporal.getState();
    const wasStop = isResultsStop();
    let before = useScoreboardStore.getState();

    undoStep();
    // The board clearing the last points is a step of its own. At the stop
    // one press takes the points themselves back.
    if (wasStop && isResultsStop()) undoStep();
    // The same once a stage is over: its qualifiers go with its last points.
    // How the board clears them, and whether it does, depends on the theme.
    for (
      let now = useScoreboardStore.getState();
      canShowQualifiers(before) &&
      canShowQualifiers(now) &&
      countLandingPoints(now) > countLandingPoints(before);
      now = useScoreboardStore.getState()
    ) {
      before = now;
      undoStep();
    }
    useScoreboardStore.getState().clearReveal();
    playHaptic({ id: 'undo' });
  }, []);

  const cancel = useCallback(() => {
    confirm({
      key: 'cancel-simulation',
      title: tConfirm('endShowTitle'),
      description: tConfirm('endShowText'),
      confirmText: tConfirm('endShow'),
      cancelText: tConfirm('keepGoing'),
      onConfirm: () => {
        leaveEvent();
      },
    });
  }, [confirm, leaveEvent, tConfirm]);

  const openSetup = useCallback(
    () => setEventSetupModalOpen(true),
    [setEventSetupModalOpen],
  );

  // Every Restart asks, the ⋯ menu's too: it sits right under Undo, and the
  // show starts over at once (no stage setup in between to back out of).
  const restart = useCallback(
    () => askToRestart(triggerRestartEvent),
    [askToRestart, triggerRestartEvent],
  );

  return {
    canUndo,
    undo,
    restart,
    cancel,
    openSetup,
  };
};
