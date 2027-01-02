import { useEffect, useRef } from 'react';

import { useShallow } from 'zustand/shallow';

import {
  getStepMs,
  MAX_SPEED_SECONDS,
  MIN_SPEED_SECONDS,
} from '@/boardScreens/pace';
import { douzeDurationScale } from '@/douze/options';
import {
  openFlagParade,
  pauseFlagParade,
  resumeFlagParade,
} from '@/flagParade/store';
import {
  dropPendingDouze,
  isLowerPointsListOpen,
  openLowerPointsList,
  pauseLowerPointsList,
  resumeLowerPointsList,
  useLowerPointsListStore,
} from '@/lowerPoints/store';
import { presentationTimings } from '@/lowerPoints/timings';
import { EventStage } from '@/models';
import {
  giveWithResults,
  isResultsBusy,
  pauseResults,
  resumeResults,
  useResultsStore,
} from '@/resultsSoFar/store';
import { useGeneralStore } from '@/state/generalStore';
import { readBallotChannel } from '@/state/scoreboard/ballotRound';
import { isJuryTogetherPhase } from '@/state/scoreboard/juryAnnouncement';
import { isJuryScaleRevealActive } from '@/state/scoreboard/juryScaleReveal';
import { resolveStagePickQualifiers } from '@/state/scoreboard/stageOverrides';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { getTelevoteAnimationLeftMs } from '@/televoteAnimation/store';
import { resolveThemeSpecificsForGeneralState } from '@/theme/themeSpecifics';
import useThemeSpecifics from '@/theme/useThemeSpecifics';
import { cancelVoteIntro, openVoteIntro } from '@/voteIntro/store';
import { afterNewLeader, isNewLeaderBusy } from '@/votePopups/store';

export { MAX_SPEED_SECONDS, MIN_SPEED_SECONDS };

/** The next country lights up once the last one is done, then gets its points. */
const NEXT_COUNTRY_MS = 500;

/**
 * Whether the scale-countdown reveal owns this stage's jury vote. Read from the
 * stores at call time so the auto-presentation loop and the rendered board can
 * never disagree about which flow drives the next award.
 */
const isScaleRevealRunning = (stage: EventStage): boolean => {
  const { settings } = useGeneralStore.getState();
  const {
    juryScaleReveal,
    votingCountryIndex,
    votingPointsIndex,
    viewedStageId,
    showAllParticipants,
  } = useScoreboardStore.getState();

  return isJuryScaleRevealActive({
    stage,
    enableJuryScaleReveal: settings.enableJuryScaleReveal,
    isPickQualifiersMode: settings.isPickQualifiersMode,
    juryScaleReveal,
    votingCountryIndex,
    votingPointsIndex,
    viewedStageId,
    showAllParticipants,
  });
};

/**
 * The auto-presentation engine: while `presentationSettings.isPresenting` is
 * on, awards the next predefined point (or group, televote entry, qualifier)
 * and reschedules itself with the speed read at schedule time. Mount it once,
 * in whichever layout renders the presentation controls.
 */
export const usePresentationLoop = () => {
  const { boardAnimationMode } = useThemeSpecifics();

  // The loop only schedules from these stage facts; subscribing to them
  // (rather than to a parent-driven `getCurrentStage()` call) keeps the host
  // out of per-award commits while still restarting the loop at stage/phase
  // changes.
  const { stageId, stageIsJuryVoting, stageIsOver } = useScoreboardStore(
    useShallow((state) => {
      const stage = state.getCurrentStage();

      return {
        stageId: stage?.id,
        stageIsJuryVoting: stage?.isJuryVoting,
        stageIsOver: stage?.isOver,
      };
    }),
  );

  const {
    getCurrentStage,
    givePredefinedJuryPoint,
    givePredefinedJuryPointsGrouped,
    givePredefinedTelevotePoints,
    openSplitScreenQualifierModal,
    pickQualifierFromSplitScreenCandidatesRandomly,
    pickQualifierRandomly,
  } = useScoreboardStore(
    useShallow((state) => ({
      getCurrentStage: state.getCurrentStage,
      givePredefinedJuryPoint: state.givePredefinedJuryPoint,
      givePredefinedJuryPointsGrouped: state.givePredefinedJuryPointsGrouped,
      givePredefinedTelevotePoints: state.givePredefinedTelevotePoints,
      openSplitScreenQualifierModal: state.openSplitScreenQualifierModal,
      pickQualifierFromSplitScreenCandidatesRandomly:
        state.pickQualifierFromSplitScreenCandidatesRandomly,
      pickQualifierRandomly: state.pickQualifierRandomly,
    })),
  );

  const {
    isPresenting,
    isPickQualifiersMode,
    enableSplitScreenQualifierRevealMode,
  } = useGeneralStore(
    useShallow((s) => ({
      isPresenting: s.presentationSettings.isPresenting,
      isPickQualifiersMode: s.settings.isPickQualifiersMode,
      enableSplitScreenQualifierRevealMode:
        s.settings.enableSplitScreenQualifierRevealMode,
    })),
  );

  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!isPresenting) {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }

      return;
    }

    if (!stageId || stageIsOver) {
      return;
    }

    let isActive = true;
    let stopWaiting: (() => void) | null = null;

    // Single-step executor that reschedules itself after completion
    const runOnce = () => {
      const latestStage = getCurrentStage();
      const generalStore = useGeneralStore.getState();

      const { presentationSpeedSeconds, pauseAfterAnimatedPoints } =
        generalStore.presentationSettings;
      const { juryPointsReveal } = generalStore.settings;

      if (!latestStage || latestStage.isOver) return;

      // The results so far (docs/results-so-far.md) come and go by
      // themselves; the loop goes on once they have (the subscription below).
      if (isResultsBusy()) {
        resumeResults();
        timeoutRef.current = null;

        return;
      }

      // A new leader has the voter's place for a while (docs/vote-popups.md):
      // the next points come once its time is over.
      if (isNewLeaderBusy()) {
        timeoutRef.current = null;
        stopWaiting?.();
        stopWaiting = afterNewLeader((isTimeOver) => {
          stopWaiting = null;
          // Taken away by an undo: a pause first, as after any step.
          timeoutRef.current = setTimeout(
            runOnce,
            isTimeOver ? 0 : getStepMs(presentationSpeedSeconds),
          );
        });

        return;
      }

      let isScaleRevealStep = false;

      // Before anything is given: everyone who's in it (docs/flag-parade.md).
      if (
        openFlagParade((done) => {
          if (!isActive) return;
          if (done) runOnce();
          else {
            timeoutRef.current = setTimeout(
              runOnce,
              getStepMs(presentationSpeedSeconds),
            );
          }
        })
      ) {
        timeoutRef.current = null;

        return;
      }

      const getNextDelayMs = (awardedAnimated: boolean) => {
        const baseSeconds = MAX_SPEED_SECONDS - presentationSpeedSeconds;
        // A theme that slows its douze animation down ("Customize
        // animation") gets a longer pause, so the next point waits for it.
        const douzeStretch = Math.max(
          1,
          douzeDurationScale(
            resolveThemeSpecificsForGeneralState(generalStore).douzeOptions,
          ),
        );
        const delayAfterAnimation = pauseAfterAnimatedPoints
          ? Math.max(
              (boardAnimationMode === 'teleport' ? 6 : 4.5) * douzeStretch,
              baseSeconds,
            )
          : baseSeconds;
        const nextDelaySeconds = awardedAnimated
          ? delayAfterAnimation
          : baseSeconds;

        return Math.max(MIN_SPEED_SECONDS, nextDelaySeconds) * 1000;
      };

      if (resolveStagePickQualifiers(latestStage, generalStore.settings)) {
        const isSplitScreenEnabled =
          generalStore.settings.enableSplitScreenQualifierRevealMode;

        if (isSplitScreenEnabled) {
          const didOpenModal = openSplitScreenQualifierModal();
          const nextDelay = getNextDelayMs(false);

          if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
          }

          if (!didOpenModal) {
            pickQualifierRandomly();
            timeoutRef.current = setTimeout(runOnce, nextDelay);

            return;
          }

          timeoutRef.current = setTimeout(() => {
            pickQualifierFromSplitScreenCandidatesRandomly();

            timeoutRef.current = setTimeout(runOnce, nextDelay);
          }, nextDelay);

          return;
        }

        pickQualifierRandomly();
      } else if (isScaleRevealRunning(latestStage)) {
        useScoreboardStore.getState().advanceJuryScaleReveal();
        isScaleRevealStep = true;
      } else if (isJuryTogetherPhase(latestStage)) {
        // All at once (docs/jurors.md): the whole jury is one step.
        useScoreboardStore
          .getState()
          .finishJuryVotingRandomly({ together: true });
      } else if (readBallotChannel()) {
        // The voter's intro first (docs/vote-intro.md), then the vote.
        // Taken away by an undo, it's the step to come again.
        if (
          openVoteIntro({
            stepMs: getNextDelayMs(false),
            onEnd: (done) => {
              if (!isActive) return;
              if (done) runOnce();
              else {
                timeoutRef.current = setTimeout(runOnce, getNextDelayMs(false));
              }
            },
          })
        ) {
          timeoutRef.current = null;

          return;
        }

        // The list of lower points (docs/lower-points-list.md) closes by
        // itself; the loop goes on once it has (the subscription below).
        if (
          isLowerPointsListOpen() ||
          (juryPointsReveal === 'list' &&
            openLowerPointsList(presentationTimings(getNextDelayMs(false))))
        ) {
          resumeLowerPointsList();
          timeoutRef.current = null;

          return;
        }

        giveWithResults(() => {
          if (juryPointsReveal === 'individual') givePredefinedJuryPoint();
          else givePredefinedJuryPointsGrouped();
        });
      } else {
        givePredefinedTelevotePoints();
      }

      // Schedule next cycle with the latest speed read at schedule time
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      // If the just-awarded batch contains an animated point, add +2s delay.
      // The scale reveal never sets `showDouzePointsAnimation` (it renders its
      // own overlay), so its douze steps are detected from the reveal phase.
      const scoreboardState = useScoreboardStore.getState();
      const awardedAnimated = isScaleRevealStep
        ? scoreboardState.juryScaleReveal?.phase !== 'scale'
        : scoreboardState
            .getCurrentStage()
            ?.countries?.some((c) => c.showDouzePointsAnimation);
      // Televote points wait for as long as their animation needs, not the
      // 12's fixed pause: it's every step (docs/televote-animation.md §4).
      const televoteLeftMs = pauseAfterAnimatedPoints
        ? getTelevoteAnimationLeftMs()
        : 0;
      const nextDelay = Math.max(
        getNextDelayMs(!!awardedAnimated),
        televoteLeftMs && televoteLeftMs + NEXT_COUNTRY_MS,
      );

      timeoutRef.current = setTimeout(runOnce, nextDelay);
    };

    // Start the loop
    const initialDelay = 1000;

    // Random's own 12 after a list: the presentation gives it.
    dropPendingDouze();
    // And its intro: the presentation plays its own.
    cancelVoteIntro();
    // Paused on a card, or started by hand: it goes on.
    resumeFlagParade();
    timeoutRef.current = setTimeout(runOnce, initialDelay);

    const goOnAfterScreen = (
      now: { endedCount: number },
      before: { endedCount: number },
    ) => {
      if (now.endedCount === before.endedCount) return;

      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(
        runOnce,
        getStepMs(
          useGeneralStore.getState().presentationSettings
            .presentationSpeedSeconds,
        ),
      );
    };
    const unsubscribeList = useLowerPointsListStore.subscribe(goOnAfterScreen);
    const unsubscribeResults = useResultsStore.subscribe(goOnAfterScreen);

    return () => {
      isActive = false;
      stopWaiting?.();
      // Paused: the board comes back, and Present plays it again.
      cancelVoteIntro();
      unsubscribeList();
      unsubscribeResults();
      // Paused: the screen stays up until Present, or a tap on it.
      pauseFlagParade();
      pauseLowerPointsList();
      pauseResults();
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isPresenting,
    stageId,
    stageIsJuryVoting,
    isPickQualifiersMode,
    enableSplitScreenQualifierRevealMode,
    boardAnimationMode,
  ]);
};
