import { canShowByHand } from './moments';
import { openResultsByHand, skipResults } from './store';

import { hasBoardScreen, useBoardScreensStore } from '@/boardScreens/store';
import { contendersOf, readBallotsLeft } from '@/contenders/current';
import { canShowContendersByHand } from '@/contenders/rules';
import { isDouzeComing, isLowerPointsListOpen } from '@/lowerPoints/store';
import { useGeneralStore } from '@/state/generalStore';
import {
  getVoterIndex,
  readBallotChannel,
  useBallotChannel,
} from '@/state/scoreboard/ballotRound';
import type { ScoreboardState } from '@/state/scoreboard/types';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { isVoteIntroUp } from '@/voteIntro/store';

/*
 * "Show results so far" (docs/results-so-far.md §3): the ⋯ menu and the
 * keyboard bring the screen up at any time of the jury vote. While the app is
 * in the middle of giving a vote they come after it. Near the end of a
 * final's televote the same button and key show who can still win
 * (docs/contenders.md §2).
 */

type Askable = 'during' | 'contenders';

const getAskable = (state: ScoreboardState): Askable | null => {
  const stage = state.getCurrentStage();

  // Near the end of a televote given country by country both could show.
  if (
    canShowContendersByHand(stage, state, contendersOf, readBallotsLeft(state))
  ) {
    return 'contenders';
  }

  return canShowByHand(stage, readBallotChannel(state), state)
    ? 'during'
    : null;
};

/** Asked for during a vote: listens for its end. */
let stopWaiting: (() => void) | null = null;

/** An undo: the vote they'd come after isn't given now. */
export const dropAskedResults = () => {
  stopWaiting?.();
  stopWaiting = null;
};

/**
 * The app is giving a voter's points in one go: the intro or the list of
 * lower points is up, or the 12 is next. One value at a time has no such go,
 * so there the results come in between.
 */
const isGivingVote = (): boolean => {
  const { presentationSettings, settings } = useGeneralStore.getState();
  const { isPresenting } = presentationSettings;

  if (isPresenting && settings.juryPointsReveal === 'individual') return false;

  return (
    isVoteIntroUp() ||
    isLowerPointsListOpen() ||
    isDouzeComing() ||
    (isPresenting && useScoreboardStore.getState().votingPointsIndex > 0)
  );
};

const openAfterVote = (kind: Askable) => {
  const asked = useScoreboardStore.getState();
  const channel = readBallotChannel(asked);
  const voter = getVoterIndex(asked, channel);

  stopWaiting = useScoreboardStore.subscribe((state) => {
    const isSameShow =
      state.currentStageId === asked.currentStageId &&
      state.viewedStageId === asked.viewedStageId &&
      state.startCounter === asked.startCounter &&
      state.restartCounter === asked.restartCounter &&
      // After the last jury the stop shows them, after the last voter it's over.
      readBallotChannel(state) === channel;
    const voted = getVoterIndex(state, channel);

    if (isSameShow && voted === voter) return;

    dropAskedResults();
    if (isSameShow && voted === voter + 1) openResultsByHand(kind);
  });
};

/** Brings the results up, or closes the ones that are up. */
export const toggleResultsByHand = () => {
  if (skipResults() || stopWaiting) return;

  const askable = getAskable(useScoreboardStore.getState());

  if (!hasBoardScreen() || !askable) return;

  if (readBallotChannel() && isGivingVote()) openAfterVote(askable);
  else openResultsByHand(askable);
};

/** What can be asked for now: the results so far, who can still win, nothing. */
export const useAskableResults = (): Askable | null => {
  const hasScreen = useBoardScreensStore((state) => state.hasScreen);

  // The choice of how the televote is given counts too.
  useBallotChannel();

  const askable = useScoreboardStore(getAskable);

  return hasScreen ? askable : null;
};
