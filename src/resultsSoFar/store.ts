import { create } from 'zustand';

import {
  getResultsSize,
  getSizeByHand,
  isResultsMoment,
  resolveResultsSoFar,
} from './moments';
import {
  getTelevoteSettleMs,
  ResultsKind,
  ResultsTimings,
  resultsTimings,
} from './timings';

import { getStepMs } from '@/boardScreens/pace';
import {
  hasBoardScreen,
  leaveBoard,
  takeBoard,
  useBoardScreensStore,
  watchVote,
} from '@/boardScreens/store';
import { createPausableTimer } from '@/boardScreens/timer';
import { contendersOf, readBallotsLeft } from '@/contenders/current';
import {
  isBallotContendersMoment,
  isContendersMoment,
} from '@/contenders/rules';
import { douzeDurationScale } from '@/douze/options';
import { getExit, getListEntrance } from '@/lowerPoints/entrances';
import { LIST_LEAD_MS } from '@/lowerPoints/timings';
import { EventStage, StageVotingMode } from '@/models';
import { playHaptic } from '@/native/haptics';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { VoterKind, voterKindOf } from '@/state/jurors';
import {
  getVoterIndex,
  readBallotChannel,
} from '@/state/scoreboard/ballotRound';
import { createStageComparator } from '@/state/scoreboard/helpers';
import { isJuryTogether } from '@/state/scoreboard/juryAnnouncement';
import type { ScoreboardState } from '@/state/scoreboard/types';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { getTelevoteAnimationLeftMs } from '@/televoteAnimation/store';
import { resolveThemeSpecificsForGeneralState } from '@/theme/themeSpecifics';
import {
  afterNewLeader,
  dropVotePopup,
  isNewLeaderBusy,
} from '@/votePopups/store';

/*
 * "Results so far" (docs/results-so-far.md): the first places on a screen of
 * their own during the jury vote, and everyone after the last jury, where the
 * show stops until the televote is asked for. Near the end of a final's
 * televote the same screen shows who can still win (docs/contenders.md).
 *
 * It's only a view. The points are on the board already, and after the last
 * jury the stage is in its televote: this store just holds the controls back.
 * So it's never saved, never in the undo history, and gone after a reload;
 * whatever changes the vote under it takes it away.
 */

export interface ResultsRow {
  code: string;
  points: number;
  place: number;
  /** The contenders: it has its televote points. */
  isDone?: boolean;
  /** The contenders: what it needs to take the lead. */
  toLead?: number;
}

export interface OpenResults {
  /** One per opening: the screen plays its entrance once for each. */
  key: number;
  kind: ResultsKind;
  /** In the board's order, the leader first. */
  rows: ResultsRow[];
  /** Everyone in the stage is on it: it takes the board's columns. */
  isEveryone: boolean;
  /** How many are done. Null when asked for in the middle of a vote. */
  voted: number | null;
  voters: number;
  voterKind: VoterKind;
  /** They count televotes: each voter has given its jury's before. */
  isSecondRound: boolean;
  timings: ResultsTimings;
}

interface ResultsState {
  /**
   * Set from the last points of the vote on: first the board finishes them,
   * then the screen opens. During `stop` the televote waits.
   */
  phase: ResultsKind | null;
  open: OpenResults | null;
  /**
   * Their time is over and the rows go as they came; the board stays away
   * until they have. Nothing waits for it: the vote goes on, and cuts it.
   */
  going: OpenResults | null;
  /**
   * The stop: who's in the lead, for the voter's window. Null while the last
   * voter is still up with their 12. Not after All juries or All at once:
   * nobody saw that one vote.
   */
  leaderCode: string | null;
  /** Counts the ones that ended, however: a presentation goes on. */
  endedCount: number;
}

export const useResultsStore = create<ResultsState>(() => ({
  phase: null,
  open: null,
  going: null,
  leaderCode: null,
  endedCount: 0,
}));

const store = useResultsStore;

/** After the board has cleared the last points. */
const SETTLE_MS = 400;
/** The 12's animation and the rows' move take at least this, as designed. */
const DOUZE_MS = 3200;
/** Points that never clear (a theme's animation that failed) don't block it. */
const MAX_WAIT_MS = 12_000;
const MIN_RESUMED_MS = 1000;

/** Opens the screen, then closes it. */
const timer = createPausableTimer();
let stopWatching: (() => void) | null = null;
let stopWaiting: (() => void) | null = null;
/** Paused before the screen was up: it stays until the presentation goes on. */
let isHeld = false;
/** Asked for: it stays until a press, except in a presentation. */
let isByHand = false;
/** When a country last got its televote points: its row moves after that. */
let televotePointsAt = 0;
let openedCount = 0;

const getSetting = () =>
  resolveResultsSoFar(useGeneralStore.getState().settings.resultsSoFar);

const isPresenting = () =>
  useGeneralStore.getState().presentationSettings.isPresenting;

export const isResultsStop = () => store.getState().phase === 'stop';

/** On its way or on screen: a presentation waits for its end. */
export const isResultsBusy = () => store.getState().phase !== null;

const stop = () => {
  timer.clear();
  stopWatching?.();
  stopWatching = null;
  stopWaiting?.();
  stopWaiting = null;
  isHeld = false;
};

/** Takes it away; the vote stays as it is. At the stop the televote starts. */
export const endResults = () => {
  if (!isResultsBusy()) return;

  // The televote takes the voter's place.
  if (isResultsStop()) dropVotePopup();

  stop();
  leaveBoard(endResults);
  store.setState((state) => ({
    phase: null,
    open: null,
    leaderCode: null,
    endedCount: state.endedCount + 1,
  }));
};

/** The rows have gone, or something else wants the board's place. */
const endGoing = () => {
  if (!store.getState().going) return;

  stop();
  leaveBoard(endGoing);
  store.setState({ going: null });
};

const getOpenEntrance = (open: OpenResults) =>
  getListEntrance(
    resolveThemeSpecificsForGeneralState(useGeneralStore.getState())
      .douzePointsAnimationMode,
    open.rows.length,
  );

/** Their time is over: as `endResults`, but the rows go as they came. */
const endByThemselves = () => {
  const { open } = store.getState();

  endResults();
  if (!open || !hasBoardScreen()) return;

  takeBoard(endGoing);
  store.setState({ going: open });
  stopWatching = watchVote(endGoing);
  timer.set(
    getExit(getOpenEntrance(open)).durationMs(
      open.rows.length,
      open.timings.speed,
    ),
    endGoing,
  );
};

/** The next vote starts: results that haven't come up yet don't. */
export const dropResultsDuring = () => {
  const { phase } = store.getState();

  if (phase === 'during' || phase === 'contenders') endResults();
};

/** Random or Space while they're up only closes them. True if they were. */
export const skipResults = (): boolean => {
  const { phase, open } = store.getState();

  if (phase === 'stop' || !open) return false;

  endResults();

  return true;
};

/** The stage's entries in the board's order. */
const sortEntries = (state: ScoreboardState, stage: EventStage) =>
  [...stage.countries].sort(
    createStageComparator(stage, state.predefinedVotes[stage.id]),
  );

const getPresentationStepMs = () =>
  isPresenting()
    ? getStepMs(
        useGeneralStore.getState().presentationSettings
          .presentationSpeedSeconds,
      )
    : null;

const buildContenders = (stage: EventStage): OpenResults => {
  const rows = contendersOf(stage);

  openedCount += 1;

  return {
    key: openedCount,
    kind: 'contenders',
    rows,
    isEveryone: false,
    voted: null,
    voters: 0,
    voterKind: 'countries',
    isSecondRound: false,
    timings: resultsTimings('contenders', rows.length, getPresentationStepMs()),
  };
};

const buildResults = (kind: ResultsKind): OpenResults | null => {
  const state = useScoreboardStore.getState();
  const stage = state.getCurrentStage();
  const sizeDuring = isByHand
    ? getSizeByHand(getSetting())
    : getResultsSize(getSetting());
  const size = kind === 'stop' ? Infinity : sizeDuring;

  if (stage && kind === 'contenders') return buildContenders(stage);
  if (!stage || size === null) return null;

  const channel = readBallotChannel(state);
  // At the stop the televote may be the round already.
  const voters = useCountriesStore
    .getState()
    .getStageVotingCountries(
      undefined,
      kind === 'stop' ? { channel: 'jury' } : undefined,
    );
  const rows = sortEntries(state, stage)
    .slice(0, size)
    .map(({ code, points }, i) => ({ code, points, place: i + 1 }));

  openedCount += 1;

  let voted: number | null = voters.length;

  if (kind === 'during') {
    voted = state.votingPointsIndex > 0 ? null : getVoterIndex(state, channel);
  }

  return {
    key: openedCount,
    kind,
    rows,
    isEveryone: size === Infinity,
    voted,
    voters: voters.length,
    voterKind: voterKindOf(voters),
    isSecondRound:
      kind === 'during' &&
      channel === 'televote' &&
      stage.votingMode === StageVotingMode.JURY_AND_TELEVOTE,
    timings: resultsTimings(kind, rows.length, getPresentationStepMs()),
  };
};

/** Closes the open screen by itself after `ms`. */
const closeAfter = (ms: number) => timer.set(ms, endByThemselves);

const openResults = () => {
  // A new leader comes first (docs/vote-popups.md).
  if (isNewLeaderBusy()) {
    stopWaiting?.();
    stopWaiting = afterNewLeader(() => {
      stopWaiting = null;
      openResults();
    });

    return;
  }

  const { phase } = store.getState();
  const open = phase && hasBoardScreen() ? buildResults(phase) : null;

  if (!open) {
    endResults();

    return;
  }

  takeBoard(endResults);
  store.setState({
    open,
    leaderCode: open.kind === 'stop' ? open.rows[0]?.code ?? null : null,
  });
  playHaptic({ id: 'snap' });

  // Without a presentation the stop waits, and so do the ones asked for or
  // paused on the way here.
  if (!isPresenting() && (open.kind === 'stop' || isHeld || isByHand)) return;

  closeAfter(
    LIST_LEAD_MS +
      getOpenEntrance(open).durationMs(open.rows.length, open.timings.speed) +
      open.timings.holdMs,
  );
};

const isBoardAtRest = (state: ScoreboardState) => {
  // In the middle of a vote its points stay on the board until the last ones.
  const isMidVote = state.votingPointsIndex > 0;

  return (
    !state.isBoardTeleportAnimationRunning &&
    !state
      .getCurrentStage()
      ?.countries.some(
        (country) =>
          country.showDouzePointsAnimation ||
          (!isMidVote && country.lastReceivedPoints !== null),
      )
  );
};

/** Opens it once the board is done with the last points. */
const openAtRest = () => {
  const douzeScale = Math.max(
    1,
    douzeDurationScale(
      resolveThemeSpecificsForGeneralState(useGeneralStore.getState())
        .douzeOptions,
    ),
  );
  const hasDouze = useScoreboardStore
    .getState()
    .getCurrentStage()
    ?.countries.some((country) => country.showDouzePointsAnimation);
  const notBefore = Date.now() + (hasDouze ? DOUZE_MS * douzeScale : 0);
  const openSoon = () => {
    stopWaiting?.();
    stopWaiting = null;
    timer.set(Math.max(0, notBefore - Date.now()) + SETTLE_MS, openResults);
  };

  if (isBoardAtRest(useScoreboardStore.getState())) {
    // Asked for with nothing to wait for: a press is answered at once.
    if (isByHand) timer.set(0, openResults);
    else openSoon();

    return;
  }

  timer.set(MAX_WAIT_MS * douzeScale, openResults);
  stopWaiting = useScoreboardStore.subscribe((state) => {
    if (isBoardAtRest(state)) openSoon();
  });
};

/**
 * The contenders: a country's televote points stay on the board, so there's
 * no clearing to wait for, only the row on its way up.
 */
const openAfterMove = () => {
  const settleMs = getTelevoteSettleMs(getPresentationStepMs());
  const sinceMs = Date.now() - televotePointsAt;

  // The theme's animation for the points can take longer than the move.
  const waitMs = Math.max(0, settleMs - sinceMs, getTelevoteAnimationLeftMs());

  timer.set(waitMs, () => {
    const isMoving = () =>
      useScoreboardStore.getState().isBoardTeleportAnimationRunning;
    const openSoon = () => {
      stopWaiting?.();
      stopWaiting = null;
      timer.set(SETTLE_MS, openResults);
    };

    if (!isMoving()) {
      openResults();

      return;
    }

    timer.set(MAX_WAIT_MS, openResults);
    stopWaiting = useScoreboardStore.subscribe(() => {
      if (!isMoving()) openSoon();
    });
  });
};

interface ArmOptions {
  leaderCode?: string | null;
  byHand?: boolean;
}

const arm = (
  kind: ResultsKind,
  { leaderCode = null, byHand = false }: ArmOptions = {},
) => {
  stop();
  isByHand = byHand;
  store.setState({ phase: kind, open: null, going: null, leaderCode });
  stopWatching = watchVote(endResults);
  // Country by country each vote ends as a jury's does.
  if (kind === 'contenders' && readBallotChannel() === null) openAfterMove();
  else openAtRest();
};

/** Asked for (docs/results-so-far.md §3): `byHand.ts` says when it can be. */
export const openResultsByHand = (
  kind: Exclude<ResultsKind, 'stop'> = 'during',
) => {
  if (!isResultsBusy()) arm(kind, { byHand: true });
};

/**
 * Gives points the app's own way (a presentation, Random's whole vote). If
 * they were a voter's last ones at the right moment, the results follow.
 */
export const giveWithResults = (give: () => void) => {
  const before = useScoreboardStore.getState();
  const stageId = before.currentStageId;
  const channel = readBallotChannel(before);
  const voter = getVoterIndex(before, channel);

  give();

  const after = useScoreboardStore.getState();
  const voted = getVoterIndex(after, channel);
  const isNextVoter =
    after.currentStageId === stageId &&
    channel !== null &&
    readBallotChannel(after) === channel &&
    voted === voter + 1;

  if (
    isNextVoter &&
    // Asked for during this vote: on its way already.
    !isResultsBusy() &&
    hasBoardScreen() &&
    getResultsSize(getSetting()) !== null &&
    isResultsMoment(
      voted,
      useCountriesStore.getState().getVotingCountriesLength(),
    )
  ) {
    arm('during');
  }
};

const currentStage = (state: ScoreboardState): EventStage | undefined =>
  state.eventStages.find((stage) => stage.id === state.currentStageId);

/**
 * The stop is recognised from the stage itself, so every way to end the jury
 * vote has it: by hand, Random, a presentation, All juries, All at once. The
 * same voters say it's the same show (a loaded contest brings its own). A
 * Quick result ends the televote right after, which takes the stop away.
 */
const watchForTheStop = () =>
  useScoreboardStore.subscribe((state, before) => {
    if (state.eventStages === before.eventStages) return;

    const stage = currentStage(state);
    const previous = currentStage(before);

    if (
      stage &&
      previous?.id === stage.id &&
      previous.isJuryVoting &&
      !stage.isJuryVoting &&
      !stage.isOver &&
      stage.votingMode === StageVotingMode.JURY_AND_TELEVOTE &&
      previous.votingCountries === stage.votingCountries &&
      getSetting() !== 'off'
    ) {
      // One voter's points, or everyone's who was left at once?
      const lastVoterSpoke =
        before.votingCountryIndex ===
          useCountriesStore
            .getState()
            .getStageVotingCountries(undefined, { channel: 'jury' }).length -
            1 && !isJuryTogether(stage);

      arm('stop', {
        leaderCode: lastVoterSpoke
          ? null
          : sortEntries(state, stage)[0]?.code ?? null,
      });
    }
  });

/**
 * As the stop, from the stage itself: a country's televote points, however
 * they were given, that leave only a few who can win.
 */
const watchForContenders = () =>
  useScoreboardStore.subscribe((state, before) => {
    if (state.eventStages === before.eventStages) return;
    if (state.televotingProgress !== before.televotingProgress) {
      televotePointsAt = Date.now();
    }
    if (!useGeneralStore.getState().settings.showContenders) return;

    const stage = currentStage(state);
    const previous = currentStage(before);

    if (
      stage &&
      previous?.id === stage.id &&
      !previous.isJuryVoting &&
      previous.votingCountries === stage.votingCountries &&
      (isContendersMoment(previous, stage, contendersOf) ||
        isBallotContendersMoment(
          stage,
          readBallotsLeft(before),
          readBallotsLeft(state),
          contendersOf,
        ))
    ) {
      arm('contenders');
    }
  });

let stopWatchingShow: (() => void) | null = null;

useBoardScreensStore.subscribe(({ hasScreen }, before) => {
  if (hasScreen === before.hasScreen) return;

  stopWatchingShow?.();
  stopWatchingShow = null;
  if (hasScreen) {
    const watchers = [watchForTheStop(), watchForContenders()];

    stopWatchingShow = () => watchers.forEach((stopOne) => stopOne());
  }
  if (!hasScreen) endResults();
});

/** Turned off, or down to the stop, while it's on its way or up. */
useGeneralStore.subscribe((state, before) => {
  if (state.settings.resultsSoFar === before.settings.resultsSoFar) return;

  const { phase } = store.getState();

  if (phase === 'stop' && getSetting() === 'off') endResults();
  if (
    phase === 'during' &&
    !isByHand &&
    getResultsSize(getSetting()) === null
  ) {
    endResults();
  }
});

useGeneralStore.subscribe((state, before) => {
  if (state.settings.showContenders === before.settings.showContenders) return;
  if (store.getState().phase === 'contenders' && !isByHand) endResults();
});

/** A presentation paused: the screen stays until it goes on (or a press). */
export const pauseResults = () => {
  const { phase, open } = store.getState();

  if (open) timer.pause();
  else if (phase) isHeld = true;
};

/** A presentation goes on, or starts, with the screen on its way or up. */
export const resumeResults = () => {
  const { open } = store.getState();

  isHeld = false;
  if (!open) return;

  timer.resume(MIN_RESUMED_MS);
  // The stop that waited for a press: now it goes on by itself.
  if (!timer.isSet()) closeAfter(open.timings.holdMs);
};
