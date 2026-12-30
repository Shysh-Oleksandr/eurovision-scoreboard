import { create } from 'zustand';

import { getListEntrance } from './entrances';
import { buildLowerPointsList, LowerPointsListContent } from './rows';
import {
  DOUZE_AFTER_MOVE_MS,
  LIST_LEAD_MS,
  ListTimings,
  RANDOM_TIMINGS,
} from './timings';

import {
  hasBoardScreen,
  leaveBoard,
  takeBoard,
  watchVote,
} from '@/boardScreens/store';
import { createPausableTimer } from '@/boardScreens/timer';
import { StageVotingMode } from '@/models';
import { dropResultsDuring, giveWithResults } from '@/resultsSoFar/store';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import {
  resolveStagePickQualifiers,
  resolveStagePointsSystem,
} from '@/state/scoreboard/stageOverrides';
import { hapticJuryAwards } from '@/state/scoreboard/votingHaptics';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { playThemeSoundPointsAwardedIfNonDouze } from '@/theme/playThemeSound';
import { resolveThemeSpecificsForGeneralState } from '@/theme/themeSpecifics';

/*
 * The list of lower points and its sequence (docs/lower-points-list.md):
 * open, pause, close (the points land), and for Random's whole vote the 12.
 *
 * Nothing is given while the list is up, so it's kept out of the scoreboard
 * store: it's never saved, never in the undo history, and gone after a
 * reload. Whatever changes the vote under it (undo, restart, leaving,
 * another load, All juries) cancels it: see `watchVote`.
 */

export interface OpenList extends LowerPointsListContent {
  /** One per opening: the screen plays its entrance once for each. */
  key: number;
  timings: ListTimings;
}

interface LowerPointsListState {
  /** The list on screen, or null. */
  list: OpenList | null;
  /** Counts lists that ended, closed or cancelled: a presentation goes on. */
  endedCount: number;
}

export const useLowerPointsListStore = create<LowerPointsListState>(() => ({
  list: null,
  endedCount: 0,
}));

const listStore = useLowerPointsListStore;

/** Closes the list, or gives the 12 after it: never both at once. */
const timer = createPausableTimer();
let stopWatching: (() => void) | null = null;
let openedCount = 0;
/** The points of a list are landing: the board keeps its order this long. */
let landing: { until: number; ms: number } | null = null;

/** Drops the list or the coming 12 as soon as the vote isn't the same one. */
const watchTheVote = () => {
  stopWatching?.();
  stopWatching = watchVote(cancelLowerPointsList);
};

const stop = () => {
  timer.clear();
  stopWatching?.();
  stopWatching = null;
};

const endList = () => {
  if (!listStore.getState().list) return;

  leaveBoard(cancelLowerPointsList);
  listStore.setState((state) => ({
    list: null,
    endedCount: state.endedCount + 1,
  }));
};

export const isLowerPointsListOpen = () => !!listStore.getState().list;

/** Takes the list away (and the 12 that would follow) with nothing given. */
export const cancelLowerPointsList = () => {
  stop();
  endList();
};

/**
 * How long the board waits before the rows move: a while in the old order
 * right after a list, so it's clear who got what. Null for any other award.
 */
export const getLandingDelayMs = (): number | null =>
  landing && Date.now() < landing.until ? landing.ms : null;

const nextValueIsSpecial = () => {
  const state = useScoreboardStore.getState();
  const { pointsSystem } = resolveStagePointsSystem(
    state.getCurrentStage(),
    useGeneralStore.getState(),
  );

  return !!pointsSystem[state.votingPointsIndex]?.showDouzePoints;
};

/**
 * Random's whole vote is one press: what's left of it (the 12) comes by
 * itself. A tap on a country, Undo or a presentation takes over.
 */
const giveTheRestAfter = (ms: number) => {
  const { votingPointsIndex } = useScoreboardStore.getState();

  if (votingPointsIndex === 0) return;

  watchTheVote();
  timer.set(ms, () => {
    stop();

    if (useGeneralStore.getState().presentationSettings.isPresenting) return;

    const wasSpecial = nextValueIsSpecial();

    giveWithResults(() =>
      useScoreboardStore.getState().givePredefinedJuryPointsGrouped(),
    );
    // A points system with more special values: the next one after its
    // animation.
    giveTheRestAfter(wasSpecial ? 6000 : RANDOM_TIMINGS.landedMs + 2000);
  });
};

/** Closes the list now: its points land on the board. */
export const closeLowerPointsList = () => {
  const { list } = listStore.getState();

  if (!list) return;

  stop();

  const { landedMs } = list.timings;

  landing = { until: Date.now() + landedMs, ms: landedMs };
  // Before the list goes: the board has the points when it's back.
  giveWithResults(() =>
    useScoreboardStore
      .getState()
      .givePredefinedJuryPointsGrouped({ silent: true }),
  );
  endList();

  if (!useGeneralStore.getState().presentationSettings.isPresenting) {
    if (list.timings === RANDOM_TIMINGS) {
      giveTheRestAfter(landedMs + DOUZE_AFTER_MOVE_MS);
    }
  }
};

/** The list the voter's points would open now, or null when there's none. */
const readList = (): LowerPointsListContent | null => {
  const state = useScoreboardStore.getState();
  const general = useGeneralStore.getState();
  const stage = state.getCurrentStage();

  if (!hasBoardScreen() || !stage) return null;
  if (state.viewedStageId && state.viewedStageId !== stage.id) return null;
  if (resolveStagePickQualifiers(stage, general.settings)) return null;

  const voter = useCountriesStore.getState().getVotingCountry();
  const votes = state.predefinedVotes[stage.id];
  const ballots =
    stage.votingMode === StageVotingMode.COMBINED
      ? votes?.combined
      : votes?.jury;

  return buildLowerPointsList({
    stage,
    ballot: voter && ballots?.[voter.code],
    pointsSystem: resolveStagePointsSystem(stage, general).pointsSystem,
    votingPointsIndex: state.votingPointsIndex,
  });
};

/** Whether the voter's points would open a list now. */
export const hasLowerPointsList = () => readList() !== null;

/** Opens the voter's list. False when it has none (see `readList`). */
export const openLowerPointsList = (timings: ListTimings): boolean => {
  if (isLowerPointsListOpen()) return true;

  const content = readList();

  if (!content) return false;

  // After a reload the engine may not be there yet; the points need it.
  void ensureScoreboardEngine();
  stop();
  dropResultsDuring();
  takeBoard(cancelLowerPointsList);
  openedCount += 1;

  const general = useGeneralStore.getState();
  const { pointsSystem } = resolveStagePointsSystem(
    useScoreboardStore.getState().getCurrentStage(),
    general,
  );
  const entrance = getListEntrance(
    resolveThemeSpecificsForGeneralState(general).douzePointsAnimationMode,
  );

  // Once, here: the points land without them.
  playThemeSoundPointsAwardedIfNonDouze(false);
  hapticJuryAwards([...content.rows].reverse(), pointsSystem);

  listStore.setState({ list: { ...content, key: openedCount, timings } });
  watchTheVote();
  timer.set(
    LIST_LEAD_MS +
      entrance.durationMs(content.rows.length, timings.speed) +
      timings.holdMs,
    closeLowerPointsList,
  );

  return true;
};

/** A presentation paused: the list stays up until it goes on (or a tap). */
export const pauseLowerPointsList = () => {
  if (isLowerPointsListOpen()) timer.pause();
};

/** A presentation goes on with the list that's up. */
export const resumeLowerPointsList = () => {
  if (isLowerPointsListOpen()) timer.resume(1000);
};

/** Random's whole vote has its list behind it, and gives the 12 next. */
export const isDouzeComing = () => !isLowerPointsListOpen() && timer.isSet();

/** Random's coming 12 is off: a presentation gives it. */
export const dropPendingDouze = () => {
  if (!isLowerPointsListOpen()) stop();
};

/** Random or Space while the list is up only closes it. True if it was up. */
export const skipLowerPointsList = (): boolean => {
  if (!isLowerPointsListOpen()) return false;

  closeLowerPointsList();

  return true;
};

/**
 * Random's whole vote with "List first": the list, the points, the 12. A
 * vote that already started, or one without a list, goes straight to the
 * board. The classic layout has no list: it gives the points grouped.
 */
export const giveWholeVoteListFirst = () => {
  if (openLowerPointsList(RANDOM_TIMINGS)) return;

  giveWithResults(() =>
    useScoreboardStore.getState().givePredefinedJuryPointsGrouped(),
  );

  if (hasBoardScreen()) {
    giveTheRestAfter(500 + DOUZE_AFTER_MOVE_MS);
  }
};
