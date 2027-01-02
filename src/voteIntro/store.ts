import { create } from 'zustand';

import {
  DEFAULT_VOTE_INTRO,
  pickVoteIntroLook,
  resolveVoteIntro,
  VoteIntroLook,
} from './looks';
import { BOARD_BACK_MS, getIntroSpeed, LOOK_TIMES } from './timings';

import {
  hasBoardScreen,
  leaveBoard,
  takeBoard,
  useBoardScreensStore,
  watchVote,
} from '@/boardScreens/store';
import { hasLowerPointsList } from '@/lowerPoints/store';
import { StageVotingMode } from '@/models';
import type { EventStage, VotingCountry } from '@/models';
import { playHaptic } from '@/native/haptics';
import { dropResultsDuring } from '@/resultsSoFar/store';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import {
  readBallotChannel,
  useBallotChannel,
} from '@/state/scoreboard/ballotRound';
import { isJuryTogetherPhase } from '@/state/scoreboard/juryAnnouncement';
import { resolveStagePickQualifiers } from '@/state/scoreboard/stageOverrides';
import type { ScoreboardState } from '@/state/scoreboard/types';
import type { VoteChannel } from '@/state/scoreboard/voterChannels';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { resolveThemeSpecificsForGeneralState } from '@/theme/themeSpecifics';

/*
 * The intro before each vote and its sequence (docs/vote-intro.md §3): the
 * first step of a voter's vote, in the board's place, then the list of lower
 * points or the board.
 *
 * It gives nothing and is never saved, never in the undo history and gone
 * after a reload. Whatever changes the vote under it takes it away.
 */

export interface OpenIntro {
  /** One per opening: the screen plays it once for each. */
  key: number;
  voter: VotingCountry;
  look: VoteIntroLook;
  speed: number;
  /** What it uncovers: the voter's list of lower points, or the board. */
  toList: boolean;
  /** The voter's second turn: "Televote" stands under the name. */
  isSecondRound: boolean;
}

interface VoteIntroState {
  intro: OpenIntro | null;
  /** How the last one ended: played (or skipped), or taken away. */
  outcome: 'done' | 'dropped';
  /** The voter whose turn it is has had theirs. */
  introduced: boolean;
}

export const useVoteIntroStore = create<VoteIntroState>(() => ({
  intro: null,
  outcome: 'done',
  introduced: false,
}));

const store = useVoteIntroStore;

/** `done`: the vote goes on. Otherwise it was taken away, nothing follows. */
type OnEnd = (done: boolean) => void;

let timer: ReturnType<typeof setTimeout> | null = null;
let stopWatching: (() => void) | null = null;
let onEnd: OnEnd | null = null;
/** Played, and the board is on its way back: the points come after it. */
let goOn: (() => void) | null = null;
let openedCount = 0;

const clearTimer = () => {
  if (timer) clearTimeout(timer);
  timer = null;
};

/** On screen, or just gone with the points still to come. */
export const isVoteIntroUp = () => !!store.getState().intro || !!goOn;

const end = (done: boolean) => {
  const callback = onEnd;

  onEnd = null;
  goOn = null;
  callback?.(done);
};

/**
 * Takes it away with nothing following: Pause, Undo. It plays again when the
 * vote is started again, unless it had already played.
 */
export const cancelVoteIntro = () => {
  if (!isVoteIntroUp()) return;

  clearTimer();
  leaveBoard(cancelVoteIntro);
  if (store.getState().intro) {
    store.setState({ intro: null, outcome: 'dropped' });
    stopWatching?.();
    stopWatching = null;
  }
  end(false);
};

/** Another vote now: its voter hasn't been introduced. */
const onVoteChanged = () => {
  stopWatching?.();
  stopWatching = null;
  cancelVoteIntro();
  store.setState({ introduced: false });
};

/** It leaves, and what follows comes in: at its end, or on a tap. */
const finish = () => {
  const { intro } = store.getState();

  if (!intro) return;

  clearTimer();
  leaveBoard(cancelVoteIntro);
  store.setState({ intro: null, outcome: 'done', introduced: true });

  if (intro.toList) {
    end(true);

    return;
  }

  goOn = () => {
    clearTimer();
    end(true);
  };
  timer = setTimeout(goOn, BOARD_BACK_MS / intro.speed);
};

/** A tap, Space or Random: straight to what follows. True if it was up. */
export const skipVoteIntro = (): boolean => {
  if (store.getState().intro) finish();
  else if (goOn) goOn();
  else return false;

  return true;
};

const getSetting = () =>
  resolveVoteIntro(useGeneralStore.getState().settings.voteIntro);

/** A round with one voter at a time, and nothing given by this one. */
const isVoteStart = (
  state: Pick<ScoreboardState, 'votingPointsIndex' | 'viewedStageId'>,
  stage: EventStage | undefined,
  channel: VoteChannel | null,
): boolean =>
  !!stage &&
  channel !== null &&
  state.votingPointsIndex === 0 &&
  (!state.viewedStageId || state.viewedStageId === stage.id) &&
  !isJuryTogetherPhase(stage);

/**
 * Plays the intro of the voter whose turn it is. False when there's none:
 * turned off, already played, the vote has started, or no board to stand in
 * for (the classic layout, the JESC 2024 reveal, Pick qualifiers).
 *
 * `stepMs`: a presentation's pace; null for Random's whole vote.
 */
export const openVoteIntro = ({
  stepMs,
  onEnd: callback,
}: {
  stepMs: number | null;
  onEnd: OnEnd;
}): boolean => {
  const setting = getSetting();

  if (setting === 'off' || (stepMs === null && setting !== 'random')) {
    return false;
  }
  if (isVoteIntroUp()) return true;
  if (!hasBoardScreen() || store.getState().introduced) return false;

  const general = useGeneralStore.getState();
  const state = useScoreboardStore.getState();
  const stage = state.getCurrentStage();
  const voter = useCountriesStore.getState().getVotingCountry();
  const channel = readBallotChannel(state);

  if (!voter || !isVoteStart(state, stage, channel)) return false;
  if (resolveStagePickQualifiers(stage, general.settings)) return false;

  const look = pickVoteIntroLook(
    general.settings.voteIntroLook,
    resolveThemeSpecificsForGeneralState(general).voteIntroLook,
  );
  const speed = getIntroSpeed(stepMs);

  dropResultsDuring();
  takeBoard(cancelVoteIntro);
  openedCount += 1;
  onEnd = callback;
  store.setState({
    intro: {
      key: openedCount,
      voter,
      look,
      speed,
      toList:
        general.settings.juryPointsReveal === 'list' && hasLowerPointsList(),
      isSecondRound:
        channel === 'televote' &&
        stage?.votingMode === StageVotingMode.JURY_AND_TELEVOTE,
    },
  });
  playHaptic({ id: 'snap' });
  stopWatching?.();
  stopWatching = watchVote(onVoteChanged);
  timer = setTimeout(finish, LOOK_TIMES[look].exitMs / speed);

  return true;
};

/** Turned off while it's up: the vote goes on without it. */
useGeneralStore.subscribe((state, before) => {
  if (state.settings.voteIntro === before.settings.voteIntro) return;
  if (getSetting() === 'off') skipVoteIntro();
});

/**
 * A presentation is about to introduce the voter whose turn it is: the
 * window, the sheet and the stripe keep the last one until it does.
 */
export const useAwaitsVoteIntro = (): boolean => {
  const presentsWithIntro = useGeneralStore(
    (state) =>
      state.presentationSettings.isPresenting &&
      (state.settings.voteIntro ?? DEFAULT_VOTE_INTRO) !== 'off',
  );
  const hasScreen = useBoardScreensStore((state) => state.hasScreen);
  const isDue = useVoteIntroStore((state) => !state.intro && !state.introduced);
  const channel = useBallotChannel();
  const startsVote = useScoreboardStore((state) =>
    isVoteStart(state, state.getCurrentStage(), channel),
  );

  return presentsWithIntro && hasScreen && isDue && startsVote;
};
