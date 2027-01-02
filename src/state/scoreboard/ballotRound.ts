import { useShallow } from 'zustand/shallow';

import type { PointsItem } from '../../models';
import { useGeneralStore } from '../generalStore';
import { useScoreboardStore } from '../scoreboardStore';

import { resolveStagePointsSystem } from './stageOverrides';
import {
  getBallotChannel,
  getLastBallotChannel,
  TelevoteChoice,
} from './televoteGiving';
import type { ScoreboardState } from './types';
import type { VoteChannel } from './voterChannels';

/*
 * The round of ballots on the board (docs/televote-by-country.md): the juries,
 * a combined stage's voters, or the televote country by country. Everything
 * that means "a voter is giving points" asks here. `stage.isJuryVoting` only
 * says which phase the stage is in.
 */

const readChoice = ({
  settings,
}: ReturnType<typeof useGeneralStore.getState>): TelevoteChoice => ({
  televoteGiving: settings.televoteGiving,
  enableClassicSimulationLayout: settings.enableClassicSimulationLayout,
  isPickQualifiersMode: settings.isPickQualifiersMode,
});

/**
 * The state's own stage: `getCurrentStage` reads the store as it is now, and
 * a subscriber asks about the state before too.
 */
const stageOf = ({
  eventStages,
  currentStageId,
}: Pick<ScoreboardState, 'eventStages' | 'currentStageId'>) =>
  currentStageId
    ? eventStages.find((stage) => stage.id === currentStageId)
    : undefined;

/** Whose ballots are given now, or null. */
export const readBallotChannel = (
  state: ScoreboardState = useScoreboardStore.getState(),
): VoteChannel | null =>
  getBallotChannel(
    stageOf(state),
    readChoice(useGeneralStore.getState()),
    state.typedTelevote,
  );

/** The same, for components: it follows the settings too. */
export const useBallotChannel = (): VoteChannel | null => {
  const choice = useGeneralStore(useShallow(readChoice));

  return useScoreboardStore((state) =>
    getBallotChannel(stageOf(state), choice, state.typedTelevote),
  );
};

/**
 * How many voters of the round are done, and so whose turn it is. The
 * televote counts in `televotingProgress`: `votingCountryIndex` still points
 * at the entry its totals would start with.
 */
export const getVoterIndex = (
  state: Pick<ScoreboardState, 'votingCountryIndex' | 'televotingProgress'>,
  channel: VoteChannel | null,
): number =>
  channel === 'televote' ? state.televotingProgress : state.votingCountryIndex;

export const useVoterIndex = (): number => {
  const channel = useBallotChannel();

  return useScoreboardStore((state) => getVoterIndex(state, channel));
};

/** The points a voter of the channel gives on the current stage. */
export const readBallotPoints = (
  channel: VoteChannel | null,
  state: ScoreboardState = useScoreboardStore.getState(),
): { pointsSystem: PointsItem[]; allowMultiplePointsToSameEntry: boolean } => {
  const resolved = resolveStagePointsSystem(
    stageOf(state),
    useGeneralStore.getState(),
  );

  return {
    pointsSystem:
      channel === 'televote'
        ? resolved.televotePointsSystem
        : resolved.pointsSystem,
    allowMultiplePointsToSameEntry: resolved.allowMultiplePointsToSameEntry,
  };
};

const useChannelPointsSystem = (current: VoteChannel | null): PointsItem[] => {
  const general = useGeneralStore(
    useShallow((state) => ({
      pointsSystem: state.pointsSystem,
      televotePointsSystem: state.televotePointsSystem,
      settings: state.settings,
    })),
  );

  return useScoreboardStore((state) => {
    const stage = stageOf(state);
    const channel = current ?? getLastBallotChannel(stage);
    const { pointsSystem, televotePointsSystem } = resolveStagePointsSystem(
      stage,
      general,
    );

    return channel === 'televote' ? televotePointsSystem : pointsSystem;
  });
};

/** The points that are given now; once nobody gives any, the last ones. */
export const useBallotPointsSystem = (): PointsItem[] =>
  useChannelPointsSystem(useBallotChannel());

/**
 * The points on the board came from these: the last jury's 12 still plays
 * when the televote's round has begun.
 */
export const useGivenPointsSystem = (): PointsItem[] =>
  useChannelPointsSystem(null);
