import { create } from 'zustand';

import { getQualifiers, hasQualifiers, Qualifiers } from './who';

import {
  hasBoardScreen,
  leaveBoard,
  takeBoard,
  useBoardScreensStore,
  watchVote,
} from '@/boardScreens/store';
import { douzeDurationScale } from '@/douze/options';
import type { EventStage } from '@/models';
import { playHaptic } from '@/native/haptics';
import { useGeneralStore } from '@/state/generalStore';
import { useQuickResultStore } from '@/state/quickResultStore';
import type { ScoreboardState } from '@/state/scoreboard/types';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { getTelevoteAnimationLeftMs } from '@/televoteAnimation/store';
import { resolveThemeSpecificsForGeneralState } from '@/theme/themeSpecifics';

/*
 * The qualifiers screen (docs/qualifiers-screen.md): who goes through, in the
 * board's place once a stage is over, until the fan goes back or on.
 *
 * It's only a view, so it's never saved, never in the undo history and gone
 * after a reload; whatever changes the stage under it takes it away.
 */

export interface OpenQualifiers extends Qualifiers {
  /** One per opening: the screen plays its entrance once for each. */
  key: number;
}

interface QualifiersScreenState {
  /** It will open by itself, once the last points have been seen. */
  isDue: boolean;
  open: OpenQualifiers | null;
}

export const useQualifiersScreenStore = create<QualifiersScreenState>(() => ({
  isDue: false,
  open: null,
}));

const store = useQualifiersScreenStore;

/** The final board stays at least this long before the screen. */
export const BOARD_FIRST_MS = 3000;
/** A 12's animation and the rows' move take at least this, as designed. */
const DOUZE_MS = 3200;
/** After the rows have come to rest. */
const SETTLE_MS = 400;
/** Rows that never do (an animation that failed) don't block it. */
const MAX_WAIT_MS = 12_000;

let timer: ReturnType<typeof setTimeout> | null = null;
let stopWatching: (() => void) | null = null;
let stopWaiting: (() => void) | null = null;
let openedCount = 0;

const currentStage = (state: ScoreboardState): EventStage | undefined =>
  state.eventStages.find((stage) => stage.id === state.currentStageId);

/** The finished stage on the board, unless another one is viewed. */
const isStageOnBoard = (state: ScoreboardState) =>
  !state.viewedStageId || state.viewedStageId === state.currentStageId;

/** For the button: the stage on the board sent someone on. */
export const canShowQualifiers = (state: ScoreboardState) =>
  isStageOnBoard(state) && hasQualifiers(currentStage(state));

const readQualifiers = (): Qualifiers | null => {
  const state = useScoreboardStore.getState();
  const stage = currentStage(state);

  if (!stage || !isStageOnBoard(state)) return null;

  return getQualifiers(
    stage,
    state.eventStages,
    state.predefinedVotes[stage.id],
  );
};

const stopWait = () => {
  if (timer) clearTimeout(timer);
  timer = null;
  stopWaiting?.();
  stopWaiting = null;
};

/** Takes it away, or keeps it from coming. */
export const closeQualifiersScreen = () => {
  const { isDue, open } = store.getState();

  if (!isDue && !open) return;

  stopWait();
  stopWatching?.();
  stopWatching = null;
  leaveBoard(closeQualifiersScreen);
  store.setState({ isDue: false, open: null });
};

/** Continue was pressed first: it doesn't open behind the next setup. */
export const dropDueQualifiers = () => {
  if (store.getState().isDue) closeQualifiersScreen();
};

/** Space goes back to the board. True if the screen was up. */
export const skipQualifiersScreen = (): boolean => {
  if (!store.getState().open) return false;

  closeQualifiersScreen();

  return true;
};

const watchStage = () => {
  stopWatching?.();

  const stopVote = watchVote(closeQualifiersScreen);
  // An entry withdrawn meanwhile (docs/withdrawals.md) isn't on it any more.
  const stopEntries = useScoreboardStore.subscribe((state, before) => {
    const { open } = store.getState();

    if (!open || state.eventStages === before.eventStages) return;

    const now = readQualifiers();

    if (!now) closeQualifiersScreen();
    else if (JSON.stringify(now.groups) !== JSON.stringify(open.groups)) {
      store.setState({ open: { ...now, key: open.key } });
    }
  });

  stopWatching = () => {
    stopVote();
    stopEntries();
  };
};

/** By itself, or with the button (also before it has come by itself). */
export const openQualifiersScreen = () => {
  if (store.getState().open) return;

  const qualifiers = hasBoardScreen() ? readQualifiers() : null;

  stopWait();
  if (!qualifiers) {
    closeQualifiersScreen();

    return;
  }

  takeBoard(closeQualifiersScreen);
  watchStage();
  openedCount += 1;
  store.setState({ isDue: false, open: { ...qualifiers, key: openedCount } });
  playHaptic({ id: 'snap' });
};

const openByItself = () => {
  // A Quick result is asked for to see the board right away. It says so only
  // once it's done, which is why this isn't asked when the stage ends.
  if (useQuickResultStore.getState().watchable) closeQualifiersScreen();
  else openQualifiersScreen();
};

/**
 * Once the final board has been seen and stands still. Not once its last
 * points are cleared, as the results so far do: with rows that slide nobody
 * clears them after the end, the finished board just doesn't show them.
 */
const openAfterTheBoard = () => {
  const isMoving = () =>
    useScoreboardStore.getState().isBoardTeleportAnimationRunning;
  const hasDouze = currentStage(useScoreboardStore.getState())?.countries.some(
    (country) => country.showDouzePointsAnimation,
  );
  const douzeMs = hasDouze
    ? DOUZE_MS *
      Math.max(
        1,
        douzeDurationScale(
          resolveThemeSpecificsForGeneralState(useGeneralStore.getState())
            .douzeOptions,
        ),
      )
    : 0;
  const firstMs = Math.max(
    BOARD_FIRST_MS,
    douzeMs,
    getTelevoteAnimationLeftMs(),
  );

  stopWait();
  watchStage();
  store.setState({ isDue: true, open: null });

  // The board starts moving in an effect, after the points are in: whether it
  // does is asked at the end of the wait.
  timer = setTimeout(() => {
    if (!isMoving()) {
      openByItself();

      return;
    }

    timer = setTimeout(openByItself, MAX_WAIT_MS);
    stopWaiting = useScoreboardStore.subscribe(() => {
      if (isMoving()) return;

      stopWait();
      timer = setTimeout(openByItself, SETTLE_MS);
    });
  }, firstMs);
};

/**
 * The end is recognised from the stage itself, so every way to end it brings
 * the screen: by hand, Random, a presentation, All countries. The same voters
 * say it's the same show (a loaded contest brings its own).
 */
const watchForTheEnd = () =>
  useScoreboardStore.subscribe((state, before) => {
    if (state.eventStages === before.eventStages) return;

    const stage = currentStage(state);
    const previous = currentStage(before);

    if (
      stage &&
      previous?.id === stage.id &&
      !previous.isOver &&
      stage.isOver &&
      previous.votingCountries === stage.votingCountries &&
      canShowQualifiers(state) &&
      useGeneralStore.getState().settings.showQualificationModal
    ) {
      openAfterTheBoard();
    }
  });

let stopWatchingShow: (() => void) | null = null;

useBoardScreensStore.subscribe(({ hasScreen }, before) => {
  if (hasScreen === before.hasScreen) return;

  stopWatchingShow?.();
  stopWatchingShow = hasScreen ? watchForTheEnd() : null;
  if (!hasScreen) closeQualifiersScreen();
});

/** Turned off while it's on its way. */
useGeneralStore.subscribe((state, before) => {
  if (
    before.settings.showQualificationModal &&
    !state.settings.showQualificationModal
  ) {
    dropDueQualifiers();
  }
});
