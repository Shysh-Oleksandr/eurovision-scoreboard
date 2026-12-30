'use client';

import { useEffect, useRef, useState } from 'react';

import dynamic from 'next/dynamic';
import { useShallow } from 'zustand/shallow';

import { usePhaseTitle } from '../../hooks/usePhaseTitle';
import Board from '../board/Board';
import BoardHeader from '../board/BoardHeader';
import ControlsPanel from '../controlsPanel/ControlsPanel';

import SimulationColumnLayout from './columnLayout/SimulationColumnLayout';
import { useSimLayout } from './columnLayout/useSimLayout';
import FinalReveal from './FinalReveal';
import { useReviewShowCounter } from './hooks/useReviewShowCounter';
import { useSimulationHaptics } from './hooks/useSimulationHaptics';
import { PhaseActions } from './PhaseActions';
import { SimulationHeader } from './SimulationHeader';
import SimulationShortcuts from './SimulationShortcuts';

import { useNoteFirstPoints } from '@/firstVisit/useFirstShow';
import {
  importJuryScaleRevealSimulation,
  importPickQualifiersSimulation,
  importPresentationPanel,
  importQualificationResultsModal,
  importWinnerConfetti,
  importWinnerModal,
} from '@/hooks/simulationChunkImports';
import { IS_NATIVE_APP } from '@/native/platform';
import { hideSplashWhenPainted } from '@/native/splash';
import { BoardSharedFlagScope } from '@/sharedFlag/SharedFlagScope';
import { useGeneralStore } from '@/state/generalStore';
import { redrawForPickSetting } from '@/state/redrawForPickSetting';
import { getFinalRevealInfo } from '@/state/scoreboard/helpers';
import { isJuryScaleRevealActive } from '@/state/scoreboard/juryScaleReveal';
import { resolveStagePickQualifiers } from '@/state/scoreboard/stageOverrides';
import { useScoreboardStore } from '@/state/scoreboardStore';
import {
  stopSimulationBackgroundThemeSound,
  syncSimulationBackgroundThemeSound,
} from '@/theme/simulationBackgroundThemeSound';

const QualificationResultsModal = dynamic(importQualificationResultsModal, {
  ssr: false,
});
const PresentationPanel = dynamic(importPresentationPanel, {
  ssr: false,
  // Mirrors the panel's outer structure and min-height so the layout does
  // not shift when the chunk arrives on a slow connection.
  loading: () => (
    <div className="w-full">
      <div className="min-h-[120px] bg-gradient-to-tr from-[30%] from-primary-950 to-primary-900 rounded-[10px]" />
    </div>
  ),
});
const PickQualifiersSimulation = dynamic(importPickQualifiersSimulation, {
  ssr: false,
});
const JuryScaleRevealSimulation = dynamic(importJuryScaleRevealSimulation, {
  ssr: false,
});
const WinnerConfetti = dynamic(importWinnerConfetti, {
  ssr: false,
});
const WinnerModal = dynamic(importWinnerModal, {
  ssr: false,
});

const REVEAL_TRIGGER_DELAY_MS = 3500;

/**
 * Mounts the qualification-results modal only once the first qualification
 * result is ready, and does so in a deferred effect (one task after the
 * stage-end commit) so the modal's mount cost never lands inside the
 * televote-finish transition commit. Once mounted it stays mounted, so the
 * modal's own open/close animations and per-stage timers are untouched — the
 * modal itself opens after its usual 3.4s `openDelay`.
 */
const QualificationResultsModalGate = () => {
  const showQualificationResults = useScoreboardStore(
    (state) => state.showQualificationResults,
  );
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (!showQualificationResults || mounted) return;

    const timerId = setTimeout(() => setMounted(true), 0);

    return () => clearTimeout(timerId);
  }, [showQualificationResults, mounted]);

  if (!mounted) return null;

  return <QualificationResultsModal />;
};

const Simulation = () => {
  const {
    showQualificationModal,
    isPickQualifiersMode,
    showWinnerConfetti,
    showWinnerModal,
    presentationModeEnabled,
    enableJuryScaleReveal,
  } = useGeneralStore(
    useShallow((state) => ({
      showQualificationModal: state.settings.showQualificationModal,
      isPickQualifiersMode: state.settings.isPickQualifiersMode,
      showWinnerConfetti: state.settings.showWinnerConfetti,
      showWinnerModal: state.settings.showWinnerModal,
      presentationModeEnabled: state.settings.presentationModeEnabled,
      enableJuryScaleReveal: state.settings.enableJuryScaleReveal,
    })),
  );

  const eventStages = useScoreboardStore((state) => state.eventStages);
  const getCurrentStage = useScoreboardStore((state) => state.getCurrentStage);
  const {
    juryScaleReveal,
    votingCountryIndex,
    votingPointsIndex,
    viewedStageId,
    showAllParticipants,
  } = useScoreboardStore(
    useShallow((state) => ({
      juryScaleReveal: state.juryScaleReveal,
      votingCountryIndex: state.votingCountryIndex,
      votingPointsIndex: state.votingPointsIndex,
      viewedStageId: state.viewedStageId,
      showAllParticipants: state.showAllParticipants,
    })),
  );
  const enableFinalReveal = useGeneralStore(
    (state) => state.settings.enableFinalReveal,
  );
  const themeAmbienceVolume = useGeneralStore(
    (state) => state.settings.themeAmbienceVolume,
  );
  const disableAllThemeAudio = useGeneralStore(
    (state) => state.settings.disableAllThemeAudio,
  );
  const simulationBackgroundUrl = useGeneralStore(
    (state) => state.customTheme?.themeSounds?.simulationBackground?.url,
  );

  // A launch into a running simulation: the board is the first screen.
  useEffect(() => {
    if (IS_NATIVE_APP) void hideSplashWhenPainted();
  }, []);

  useEffect(() => {
    syncSimulationBackgroundThemeSound(eventStages.length > 0);
  }, [
    eventStages.length,
    themeAmbienceVolume,
    simulationBackgroundUrl,
    disableAllThemeAudio,
  ]);

  useEffect(() => {
    return () => {
      stopSimulationBackgroundThemeSound();
    };
  }, []);

  // Pick qualifiers switched mid-stage: the stage on the board is drawn
  // again when the switch changes how it draws (`redrawForPickSetting`).
  const wasPickingRef = useRef(isPickQualifiersMode);

  useEffect(() => {
    if (wasPickingRef.current === isPickQualifiersMode) return;

    const wasPicking = wasPickingRef.current;

    wasPickingRef.current = isPickQualifiersMode;
    void redrawForPickSetting(wasPicking);
  }, [isPickQualifiersMode]);

  const currentStage = getCurrentStage();

  // The stage's qualifiers are picked, not voted for (its own choice or
  // Settings'; never a stage that sends nobody on).
  const isPickingQualifiers = resolveStagePickQualifiers(currentStage, {
    isPickQualifiersMode,
  });

  const isScaleRevealActive = isJuryScaleRevealActive({
    stage: currentStage,
    enableJuryScaleReveal,
    isPickQualifiersMode,
    juryScaleReveal,
    votingCountryIndex,
    votingPointsIndex,
    viewedStageId,
    showAllParticipants,
  });

  const phaseTitle = usePhaseTitle();
  const simLayout = useSimLayout();

  // ── Final televote reveal ─────────────────────────────────────────────────

  // Derive the single pending country code when we should show the reveal panel.
  // `getFinalRevealInfo` is the shared source of truth (also used by the
  // `giveTelevotePoints` guard) so the trigger and the guard never disagree.
  const currentStageVotes = useScoreboardStore((state) =>
    currentStage ? state.predefinedVotes[currentStage.id] : undefined,
  );
  const lastPendingCountryCode =
    getFinalRevealInfo(currentStage, enableFinalReveal, currentStageVotes)
      ?.lastCode ?? null;

  const revealData = useScoreboardStore((state) => state.revealData);
  const isRevealAnimationComplete = useScoreboardStore(
    (state) => state.isRevealAnimationComplete,
  );
  const setRevealData = useScoreboardStore((state) => state.setRevealData);
  const setIsRevealAnimationComplete = useScoreboardStore(
    (state) => state.setIsRevealAnimationComplete,
  );

  const triggerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!lastPendingCountryCode || revealData) return;

    triggerTimerRef.current = setTimeout(() => {
      // Re-check against fresh state before committing: the condition may have
      // changed during the delay (e.g. the stage advanced).
      const state = useScoreboardStore.getState();
      const stage = state.getCurrentStage();
      const info = getFinalRevealInfo(
        stage,
        enableFinalReveal,
        stage ? state.predefinedVotes[stage.id] : undefined,
      );

      if (!info) return;

      setRevealData({
        leaderCode: info.leaderCode,
        lastCode: info.lastCode,
        pointsNeeded: info.pointsNeeded,
        style:
          useGeneralStore.getState().settings.finalRevealStyle === 'bar'
            ? 'bar'
            : 'ladder',
      });
    }, REVEAL_TRIGGER_DELAY_MS);

    return () => {
      if (triggerTimerRef.current) {
        clearTimeout(triggerTimerRef.current);
      }
    };
  }, [lastPendingCountryCode, revealData, setRevealData, enableFinalReveal]);

  const handleRevealComplete = () => {
    setIsRevealAnimationComplete(true);
  };

  const handleBackToScoreboard = () => {
    setRevealData(null);
    setIsRevealAnimationComplete(false);
  };

  // ─────────────────────────────────────────────────────────────────────────

  // Same gate as the winner modal and the confetti below.
  const celebrationOpen = isRevealAnimationComplete || revealData === null;

  useSimulationHaptics(celebrationOpen);
  useReviewShowCounter(celebrationOpen);
  useNoteFirstPoints();

  if (eventStages.length === 0) {
    return null;
  }

  const showRevealPanel = revealData !== null;

  // The column layout is the default (see useSimLayout).
  const useColumnLayout = simLayout === 'column';
  let columnMode: 'vote' | 'qualifiers' | 'scale' = 'vote';

  if (isPickingQualifiers) columnMode = 'qualifiers';
  else if (isScaleRevealActive) columnMode = 'scale';

  const celebrationModals = (
    <>
      {showWinnerModal && (isRevealAnimationComplete || !showRevealPanel) && (
        <WinnerModal />
      )}
      {/* The column layout has a screen of its own for them, in the board's
          place (docs/qualifiers-screen.md). */}
      {showQualificationModal && !useColumnLayout && (
        <QualificationResultsModalGate />
      )}
    </>
  );

  const shortcuts = (
    <SimulationShortcuts
      isColumnLayout={useColumnLayout}
      isScaleRevealActive={isScaleRevealActive}
    />
  );

  if (useColumnLayout) {
    return (
      <BoardSharedFlagScope>
        {shortcuts}
        <SimulationColumnLayout
          mode={columnMode}
          revealData={revealData}
          isRevealAnimationComplete={isRevealAnimationComplete}
          onRevealComplete={handleRevealComplete}
          onBackToScoreboard={handleBackToScoreboard}
        />
        {celebrationModals}
        {showWinnerConfetti &&
          (isRevealAnimationComplete || !showRevealPanel) && <WinnerConfetti />}
      </BoardSharedFlagScope>
    );
  }

  return (
    <BoardSharedFlagScope>
      {shortcuts}
      <div className="lg:pt-8 md:pt-6 xs:pt-4 pt-2">
        <div className="sm:w-[min(90%,1024px)] xl:w-[min(88%,1100px)] w-[93%] mx-auto lg:pb-16 md:pb-12 pb-8 lg:pt-5 sm:pt-4 pt-2">
          <SimulationHeader phaseTitle={phaseTitle} />
          <PhaseActions
            onBackToScoreboard={
              showRevealPanel && isRevealAnimationComplete
                ? handleBackToScoreboard
                : undefined
            }
          />
          {isPickingQualifiers ? (
            <PickQualifiersSimulation />
          ) : isScaleRevealActive ? (
            <JuryScaleRevealSimulation />
          ) : (
            <div className="pt-2 md:pt-1 lg:pt-0 w-full flex md:flex-row flex-col lg:gap-6 md:gap-4 gap-3">
              <div className="flex-1 flex flex-col min-w-0">
                <BoardHeader
                  revealActive={showRevealPanel}
                  revealAnimationComplete={isRevealAnimationComplete}
                  onBackToScoreboard={handleBackToScoreboard}
                />
                {showRevealPanel && revealData ? (
                  <FinalReveal
                    style={revealData.style}
                    leaderCountryCode={revealData.leaderCode}
                    lastCountryCode={revealData.lastCode}
                    pointsNeeded={revealData.pointsNeeded}
                    onRevealComplete={handleRevealComplete}
                  />
                ) : (
                  <Board />
                )}
              </div>
              {!currentStage?.isOver && (
                <div className="mb-[6px] md:min-w-[180px] w-full md:max-w-[240px] lg:max-w-[258px] xl:max-w-[335px] flex md:flex-col xs:flex-row flex-col gap-2">
                  <ControlsPanel />
                  {presentationModeEnabled && <PresentationPanel />}
                </div>
              )}
            </div>
          )}

          {celebrationModals}
        </div>
      </div>

      {showWinnerConfetti &&
        (isRevealAnimationComplete || !showRevealPanel) && <WinnerConfetti />}
    </BoardSharedFlagScope>
  );
};

export default Simulation;
