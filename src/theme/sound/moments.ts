import { holdSound, playSound, resumeSound, stopSound } from './player';

import { getDouzeSpec } from '@/douze/registry';
import { useFlagParadeStore } from '@/flagParade/store';
import type { EventStage } from '@/models';
import { useResultsStore } from '@/resultsSoFar/store';
import { useGeneralStore } from '@/state/generalStore';
import type { ScoreboardState } from '@/state/scoreboard/types';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { resolveThemeSpecificsForGeneralState } from '@/theme/themeSpecifics';
import { useVoteIntroStore } from '@/voteIntro/store';
import { useVotePopupsStore } from '@/votePopups/store';

/*
 * The sounds of the moments that have a screen or a popup of their own,
 * read from their stores, so none of them has to know about sound
 * (docs/sound-library.md §4).
 */

/** The last card is leaving: the parade's track goes with it. */
const PARADE_FADE_MS = 1200;
const INTRO_FADE_MS = 500;
/** The 12's sound rings on a little after its animation. */
const DOUZE_TAIL_MS = 1000;
const DOUZE_FADE_MS = 1500;
/** Points that never clear don't keep the jury vote's end waiting. */
const MAX_SETTLE_MS = 6000;

const watchParade = () =>
  useFlagParadeStore.subscribe((state, before) => {
    const isPlaying = !!state.parade && state.phase === 'cards';
    const wasPlaying = !!before.parade && before.phase === 'cards';

    if (isPlaying && state.parade?.key !== before.parade?.key) {
      playSound('flagParade');
    } else if (!isPlaying && wasPlaying) {
      stopSound('flagParade', PARADE_FADE_MS);
    } else if (isPlaying && state.isHeld !== before.isHeld) {
      if (state.isHeld) holdSound('flagParade');
      else resumeSound('flagParade');
    }
  });

const watchIntro = () =>
  useVoteIntroStore.subscribe((state, before) => {
    if (state.intro?.key === before.intro?.key) return;
    if (state.intro) playSound('voteIntro');
    else stopSound('voteIntro', INTRO_FADE_MS);
  });

const watchNewLeader = () =>
  useVotePopupsStore.subscribe(({ popup }, before) => {
    if (popup?.kind === 'leader' && popup.key !== before.popup?.key) {
      playSound('newLeader');
    }
  });

const currentStage = (state: ScoreboardState): EventStage | undefined =>
  state.eventStages.find((stage) => stage.id === state.currentStageId);

const isJuryVoteOver = (state: ScoreboardState, stageId: string) => {
  const stage = currentStage(state);

  return stage?.id === stageId && !stage.isJuryVoting && !stage.isOver;
};

const isBoardAtRest = (state: ScoreboardState) =>
  !state.isBoardTeleportAnimationRunning &&
  !currentStage(state)?.countries.some(
    (country) =>
      country.lastReceivedPoints !== null || country.showDouzePointsAnimation,
  );

/**
 * The last jury is done and a televote follows. With the stop before the
 * televote it plays as everyone's places come up, without it once the last
 * points have cleared.
 */
const watchJuryVote = () => {
  let stopWaiting: (() => void) | null = null;

  const wait = (stageId: string, televoteAt: number) => {
    const settle = () => {
      stopWaiting?.();
      playSound('juryVoteOver');
    };
    const timer = setTimeout(settle, MAX_SETTLE_MS);
    const check = () => {
      const state = useScoreboardStore.getState();
      const { phase, open } = useResultsStore.getState();

      if (
        !isJuryVoteOver(state, stageId) ||
        state.votingCountryIndex !== televoteAt ||
        currentStage(state)?.televoteByCountry
      ) {
        // The televote has started, an undo, a Quick result.
        stopWaiting?.();
      } else if (phase === 'stop' ? open : isBoardAtRest(state)) {
        settle();
      }
    };
    const stopBoard = useScoreboardStore.subscribe(check);
    const stopResults = useResultsStore.subscribe(check);

    stopWaiting = () => {
      clearTimeout(timer);
      stopBoard();
      stopResults();
      stopWaiting = null;
    };
  };

  const stopVote = useScoreboardStore.subscribe((state, before) => {
    if (state.eventStages === before.eventStages) return;

    const stage = currentStage(state);
    const previous = currentStage(before);

    if (
      stage &&
      previous?.id === stage.id &&
      previous.isJuryVoting &&
      isJuryVoteOver(state, stage.id) &&
      // A loaded show brings its own voters.
      previous.votingCountries === stage.votingCountries
    ) {
      stopWaiting?.();
      wait(stage.id, state.votingCountryIndex);
    }
  });

  return () => {
    stopVote();
    stopWaiting?.();
  };
};

const hasDouzeAnimation = (state: ScoreboardState) =>
  !!currentStage(state)?.countries.some(
    (country) => country.showDouzePointsAnimation,
  );

/** How long the theme's animation runs; its flag can clear before that. */
const getDouzeMs = () => {
  const { douzePointsAnimationMode, douzeOptions } =
    resolveThemeSpecificsForGeneralState(useGeneralStore.getState());

  return getDouzeSpec(douzePointsAnimationMode, douzeOptions)?.durationMs ?? 0;
};

/** The 12 points animation is over: a longer sound fades. */
const watchDouze = () => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let startedAt = 0;

  const stop = useScoreboardStore.subscribe((state, before) => {
    if (state.eventStages === before.eventStages) return;

    const isAnimating = hasDouzeAnimation(state);

    if (isAnimating === hasDouzeAnimation(before)) return;
    clearTimeout(timer);
    if (isAnimating) {
      startedAt = Date.now();
    } else {
      const leftMs = Math.max(0, startedAt + getDouzeMs() - Date.now());

      timer = setTimeout(
        () => stopSound('douzePoints', DOUZE_FADE_MS),
        leftMs + DOUZE_TAIL_MS,
      );
    }
  });

  return () => {
    clearTimeout(timer);
    stop();
  };
};

/** Watches while a show is on screen. Returns the stop. */
export const watchSoundMoments = () => {
  const stops = [
    watchParade(),
    watchIntro(),
    watchNewLeader(),
    watchJuryVote(),
    watchDouze(),
  ];

  return () => stops.forEach((stop) => stop());
};
