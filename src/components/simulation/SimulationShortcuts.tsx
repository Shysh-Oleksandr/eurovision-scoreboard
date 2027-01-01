'use client';
import { useCallback } from 'react';

import { useShallow } from 'zustand/shallow';

import { useSimViewStore } from './columnLayout/simViewStore';
import { useQualifierRandom } from './columnLayout/useQualifiers';
import { useQuickRandomAction } from './columnLayout/useRandomActions';
import { useVoterInfo } from './columnLayout/useVoterInfo';
import { useFullscreenToggle } from './hooks/useFullscreenToggle';
import { useSimulationActions } from './hooks/useSimulationActions';

import {
  skipFlagParade,
  skipParadeCard,
  useFlagParadeStore,
} from '@/flagParade/store';
import { useHasFinePointer } from '@/hooks/useHasFinePointer';
import {
  skipLowerPointsList,
  useLowerPointsListStore,
} from '@/lowerPoints/store';
import { IS_NATIVE_APP } from '@/native/platform';
import {
  skipQualifiersScreen,
  useQualifiersScreenStore,
} from '@/qualifiersScreen/store';
import { toggleResultsByHand, useAskableResults } from '@/resultsSoFar/byHand';
import { endResults, skipResults, useResultsStore } from '@/resultsSoFar/store';
import { useShortcut, useShortcutScope } from '@/shortcuts/registry';
import { useGeneralStore } from '@/state/generalStore';
import { isJuryTogether } from '@/state/scoreboard/juryAnnouncement';
import { resolveStagePickQualifiers } from '@/state/scoreboard/stageOverrides';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { useSettingsModalStore } from '@/state/settingsModalStore';
import { setSoundOn, useThemeSoundState } from '@/theme/sound/source';
import { skipVoteIntro, useVoteIntroStore } from '@/voteIntro/store';

interface SimulationShortcutsProps {
  /** The column layout (minimal view exists there only). */
  isColumnLayout: boolean;
  /** The jury scale reveal's own controls take Random, Finish and Continue. */
  isScaleRevealActive: boolean;
}

/**
 * The simulation's keyboard shortcuts that don't belong to one button:
 * registered once here, whichever of the column, sheet or stripe shows the
 * buttons (docs/keyboard-shortcuts.md). Continue and Stats are registered
 * by the results panels, Share by each layout, Start by the stage modal.
 * Each runs only while its button would be there and work.
 */
const SimulationShortcuts = ({
  isColumnLayout,
  isScaleRevealActive,
}: SimulationShortcutsProps) => {
  useShortcutScope();

  const { isPresenting, presentationModeEnabled, isPickQualifiersMode } =
    useGeneralStore(
      useShallow((state) => ({
        isPresenting: state.presentationSettings.isPresenting,
        presentationModeEnabled: state.settings.presentationModeEnabled,
        isPickQualifiersMode: state.settings.isPickQualifiersMode,
      })),
    );
  const { hasStage, isOver, isPickingQualifiers } = useScoreboardStore(
    useShallow((state) => {
      const stage = state.getCurrentStage();

      return {
        hasStage: !!stage,
        isOver: !!stage?.isOver,
        isPickingQualifiers: resolveStagePickQualifiers(stage, {
          isPickQualifiersMode,
        }),
      };
    }),
  );
  const setPresentationSettings = useGeneralStore(
    (state) => state.setPresentationSettings,
  );

  // ── At random ────────────────────────────────────────────────────────────
  const voter = useVoterInfo();
  const { actions, quick } = useQuickRandomAction(voter);
  const qualifierRandom = useQualifierRandom();
  const finishJuryVotingRandomly = useScoreboardStore(
    (state) => state.finishJuryVotingRandomly,
  );
  const finishTelevoteVotingRandomly = useScoreboardStore(
    (state) => state.finishTelevoteVotingRandomly,
  );

  // The hand controls are there: a stage runs, nobody presents.
  // After the last jury the televote waits (docs/results-so-far.md).
  const { isStop, isResultsUp } = useResultsStore(
    useShallow((state) => ({
      isStop: state.phase === 'stop',
      isResultsUp: state.open !== null,
    })),
  );
  // Everyone comes by first (docs/flag-parade.md): nothing is given under it.
  const isParadeUp = useFlagParadeStore((state) => state.parade !== null);
  const canVote =
    hasStage &&
    !isOver &&
    !isPresenting &&
    !isScaleRevealActive &&
    !isStop &&
    !isParadeUp;
  const isListOpen = useLowerPointsListStore((state) => state.list !== null);
  const isIntroUp = useVoteIntroStore((state) => state.intro !== null);
  const isQualifiersUp = useQualifiersScreenStore(
    (state) => state.open !== null,
  );
  const runScope = (id: 'next' | 'voter') =>
    actions.find((action) => action.id === id)?.run();

  useShortcut(
    'random',
    () => {
      // A screen in the board's place closes on it, in a presentation too.
      if (
        skipParadeCard() ||
        skipVoteIntro() ||
        skipLowerPointsList() ||
        skipResults() ||
        skipQualifiersScreen()
      ) {
        return;
      }
      if (isStop) {
        endResults();

        return;
      }
      if (isPickingQualifiers) qualifierRandom.next();
      else quick.run();
    },
    // At the stop only once everyone has seen it: Space pressed again and
    // again during the last 12 doesn't skip it.
    canVote ||
      isParadeUp ||
      isListOpen ||
      isResultsUp ||
      isIntroUp ||
      isQualifiersUp,
  );
  useShortcut('continue', endResults, isStop);
  useShortcut('continue', skipFlagParade, isParadeUp);
  useShortcut(
    'randomNext',
    () => (isPickingQualifiers ? qualifierRandom.next() : runScope('next')),
    canVote,
  );
  useShortcut(
    'randomVoter',
    () => runScope('voter'),
    canVote && !isPickingQualifiers && voter.phase === 'jury',
  );

  const finishAll = useCallback(() => {
    // Read fresh: the round may have changed since the last render.
    const stage = useScoreboardStore.getState().getCurrentStage();

    if (!stage || stage.isOver) return;

    if (isPickingQualifiers) qualifierRandom.all();
    else if (stage.isJuryVoting)
      finishJuryVotingRandomly({ together: isJuryTogether(stage) });
    else finishTelevoteVotingRandomly();
  }, [
    isPickingQualifiers,
    qualifierRandom,
    finishJuryVotingRandomly,
    finishTelevoteVotingRandomly,
  ]);

  useShortcut('randomAll', finishAll, canVote);

  // Up they close on it. In a presentation too, which waits for them.
  useShortcut(
    'resultsSoFar',
    toggleResultsByHand,
    useAskableResults() !== null,
  );

  // ── Presentation and view ────────────────────────────────────────────────
  useShortcut(
    'present',
    () => setPresentationSettings({ isPresenting: !isPresenting }),
    hasStage &&
      !isOver &&
      // The classic layout keeps this key off during the scale reveal.
      (isColumnLayout || !isScaleRevealActive) &&
      (presentationModeEnabled || isPresenting),
  );

  const toggleMinimalView = useCallback(() => {
    const { minimalView, setMinimalView } = useSimViewStore.getState();

    setMinimalView(!minimalView);
  }, []);

  useShortcut('minimalView', toggleMinimalView, isColumnLayout);

  // The sound button's switch: for the kind of theme on screen.
  const { hasSound, isOn: isSoundOn } = useThemeSoundState();

  useShortcut('sound', () => setSoundOn(!isSoundOn), hasSound);

  const fullscreen = useFullscreenToggle();

  useShortcut('fullscreen', fullscreen.toggle, fullscreen.supported);

  // ── Header actions ───────────────────────────────────────────────────────
  const { canUndo, undo, confirmRestart, cancel, openSetup } =
    useSimulationActions();

  useShortcut('undo', undo, canUndo);
  useShortcut('restart', confirmRestart, hasStage);
  useShortcut('setup', openSetup);
  useShortcut('cancel', cancel, hasStage);

  // ? opens the shortcuts' own settings, which exist with a mouse or trackpad.
  const hasFinePointer = useHasFinePointer();
  const openShortcutsSettings = useCallback(
    () => useSettingsModalStore.getState().openGroup('shortcuts'),
    [],
  );

  useShortcut(
    'shortcutsHelp',
    openShortcutsSettings,
    hasFinePointer && !IS_NATIVE_APP,
  );

  return null;
};

export default SimulationShortcuts;
