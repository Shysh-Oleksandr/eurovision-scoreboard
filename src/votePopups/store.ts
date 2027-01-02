import { create } from 'zustand';

import { getNewLeader, getTopValueIndex } from './rules';
import { resolveVotePopups } from './settings';
import {
  DOUZE_DELAY_MS,
  DOUZE_POPUP_MS,
  getLeaderMs,
  getSettleMs,
  MAX_SETTLE_WAIT_MS,
} from './timings';

import { getStepMs } from '@/boardScreens/pace';
import { useBoardScreensStore, watchVote } from '@/boardScreens/store';
import { EventStage } from '@/models';
import { resolveResultsSoFar } from '@/resultsSoFar/moments';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import {
  getVoterIndex,
  readBallotChannel,
  readBallotPoints,
} from '@/state/scoreboard/ballotRound';
import { isJuryTogetherPhase } from '@/state/scoreboard/juryAnnouncement';
import type { ScoreboardState } from '@/state/scoreboard/types';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { resolveThemeSpecificsForGeneralState } from '@/theme/themeSpecifics';

/*
 * The popups during the vote (docs/vote-popups.md): "New leader" once a voter
 * is done, and "12 points from …" as the 12 lands, in the voter's place.
 *
 * They say what's on the board already: they give nothing, are never saved,
 * never in the undo history and gone after a reload. They cover no rows, so
 * they never take a press either: whatever changes the vote takes them away.
 */

export interface VotePopup {
  /** One per popup. */
  key: number;
  kind: 'leader' | 'douze';
  /** Who it's about: an entry of the stage. */
  code: string;
  /** `douze`: the value, and the voter who gave it. */
  points?: number;
  voterName?: string;
}

interface VotePopupsState {
  popup: VotePopup | null;
  /**
   * Its time is over. A new leader still shows where the last voter would
   * come back otherwise (`useShownVotePopup`), until the next one takes over.
   */
  isOver: boolean;
  /** A new leader is on its way, once the rows stand still. */
  isDue: boolean;
}

const IDLE: VotePopupsState = { popup: null, isOver: false, isDue: false };

export const useVotePopupsStore = create<VotePopupsState>(() => IDLE);

const store = useVotePopupsStore;

let timers: ReturnType<typeof setTimeout>[] = [];
let stopWatching: (() => void) | null = null;
let stopWaiting: (() => void) | null = null;
let shownCount = 0;

const after = (ms: number, run: () => void) => {
  timers.push(setTimeout(run, ms));
};

const getSetting = () =>
  resolveVotePopups(useGeneralStore.getState().settings.votePopups);

/** New leader is on its way or up: a presentation and the results wait. */
export const isNewLeaderBusy = () => {
  const { popup, isOver, isDue } = store.getState();

  return isDue || (popup?.kind === 'leader' && !isOver);
};

/**
 * Runs once New leader's time is over (`isTimeOver`), or it was taken away.
 * Returns the cancel.
 */
export const afterNewLeader = (run: (isTimeOver: boolean) => void) => {
  const stop = store.subscribe(({ isOver }) => {
    if (isNewLeaderBusy()) return;

    stop();
    run(isOver);
  });

  return stop;
};

/** Takes away what's up or on its way. */
export const dropVotePopup = () => {
  timers.forEach(clearTimeout);
  timers = [];
  stopWatching?.();
  stopWatching = null;
  stopWaiting?.();
  stopWaiting = null;
  if (store.getState() !== IDLE) store.setState(IDLE);
};

const show = (popup: Omit<VotePopup, 'key'>) => {
  shownCount += 1;
  store.setState({
    popup: { ...popup, key: shownCount },
    isOver: false,
    ...(popup.kind === 'leader' && { isDue: false }),
  });
};

const showLeader = (code: string) => {
  const { isPresenting, presentationSpeedSeconds } =
    useGeneralStore.getState().presentationSettings;

  show({ kind: 'leader', code });
  after(
    getLeaderMs(isPresenting ? getStepMs(presentationSpeedSeconds) : null),
    () => store.setState({ isOver: true }),
  );
};

/** Never before the rows stand still: moves can queue up. */
const showLeaderAtRest = (code: string) => {
  const isMoving = () =>
    useScoreboardStore.getState().isBoardTeleportAnimationRunning;

  if (!isMoving()) {
    showLeader(code);

    return;
  }

  const go = () => {
    if (!stopWaiting) return;

    stopWaiting();
    stopWaiting = null;
    showLeader(code);
  };

  stopWaiting = useScoreboardStore.subscribe(() => {
    if (!isMoving()) go();
  });
  after(MAX_SETTLE_WAIT_MS, go);
};

const start = (
  douze: Omit<VotePopup, 'key' | 'kind'> | null,
  leader: string | null,
  settleMs: number,
) => {
  dropVotePopup();
  stopWatching = watchVote(dropVotePopup);

  if (leader) {
    store.setState({ ...IDLE, isDue: true });
    after(Math.max(settleMs, douze ? DOUZE_DELAY_MS + DOUZE_POPUP_MS : 0), () =>
      showLeaderAtRest(leader),
    );
  }
  if (douze) {
    after(DOUZE_DELAY_MS, () => show({ kind: 'douze', ...douze }));
    // With a new leader to come it stays until then.
    if (!leader) {
      after(DOUZE_DELAY_MS + DOUZE_POPUP_MS, () =>
        store.setState({ isOver: true }),
      );
    }
  }
};

const currentStage = (state: ScoreboardState): EventStage | undefined =>
  state.eventStages.find((stage) => stage.id === state.currentStageId);

/**
 * Points were given, whichever way: read from the board before and after, so
 * no action has to know about the popups. One voter's only: All juries jumps
 * over voters, All at once is excluded, a loaded show brings its own voters,
 * and an undo goes backwards.
 */
const onBoardChanged = (state: ScoreboardState, before: ScoreboardState) => {
  if (state.eventStages === before.eventStages) return;

  const setting = getSetting();
  const stage = currentStage(state);
  const previous = currentStage(before);
  // Whose ballot these points were from.
  const channel = readBallotChannel(before);

  if (
    !channel ||
    setting === 'off' ||
    !stage ||
    previous?.id !== stage.id ||
    // The round's last voter when nobody votes after it: the winner follows.
    stage.isOver ||
    previous.votingCountries !== stage.votingCountries ||
    (state.viewedStageId && state.viewedStageId !== stage.id) ||
    isJuryTogetherPhase(previous)
  ) {
    return;
  }

  const general = useGeneralStore.getState();
  // The juries' even when their last points have just ended their round.
  const voters = useCountriesStore
    .getState()
    .getStageVotingCountries(
      stage.id,
      channel === 'jury' ? { channel } : undefined,
    );
  const index = getVoterIndex(before, channel);
  const isSameRound = readBallotChannel(state) === channel;
  const voter = voters[index];
  // The last jury: only with the stop before the televote, or the window is
  // the televote's right away.
  const isVoterDone = isSameRound
    ? getVoterIndex(state, channel) === index + 1
    : index === voters.length - 1 &&
      resolveResultsSoFar(general.settings.resultsSoFar) !== 'off';
  const isSameVoter =
    isSameRound &&
    getVoterIndex(state, channel) === index &&
    state.votingPointsIndex > before.votingPointsIndex;

  if (!voter || (!isVoterDone && !isSameVoter)) return;

  const stageVotes = state.predefinedVotes[stage.id];
  const ballot = stageVotes?.[channel]?.[voter.code];
  const { pointsSystem } = readBallotPoints(channel, state);
  const topIndex =
    setting === 'leaderAndDouze' ? getTopValueIndex(pointsSystem) : -1;
  const isTopGiven =
    topIndex >= before.votingPointsIndex &&
    (isVoterDone || topIndex < state.votingPointsIndex);
  const top = isTopGiven
    ? ballot?.find((vote) => vote.pointsId === pointsSystem[topIndex].id)
    : undefined;
  const leader = isVoterDone
    ? getNewLeader({
        stage,
        stageVotes,
        ballot,
        voted: index + 1,
        voters: voters.length,
        isTelevote: channel === 'televote',
      })
    : null;

  if (!top && !leader) return;

  start(
    top
      ? { code: top.countryCode, points: top.points, voterName: voter.name }
      : null,
    leader,
    getSettleMs(
      stage.countries.some((country) => country.showDouzePointsAnimation),
      resolveThemeSpecificsForGeneralState(general),
    ),
  );
};

let stopListening: (() => void) | null = null;

/** Only while there's a board of the column layout, and rows on it. */
useBoardScreensStore.subscribe(({ hasScreen }, before) => {
  if (hasScreen === before.hasScreen) return;

  stopListening?.();
  stopListening = hasScreen
    ? useScoreboardStore.subscribe(onBoardChanged)
    : null;
  if (!hasScreen) dropVotePopup();
});

/** Turned off, or down to New leader, while one is on its way or up. */
useGeneralStore.subscribe((state, before) => {
  if (state.settings.votePopups === before.settings.votePopups) return;

  const setting = getSetting();

  if (
    setting === 'off' ||
    (setting === 'leader' && store.getState().popup?.kind === 'douze')
  ) {
    dropVotePopup();
  }
});
