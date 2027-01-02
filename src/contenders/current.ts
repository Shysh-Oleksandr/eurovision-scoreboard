import { BallotsLeft, Contender, getContenders } from './rules';

import { EventStage } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { readBallotChannel } from '@/state/scoreboard/ballotRound';
import { resolveStagePointsSystem } from '@/state/scoreboard/stageOverrides';
import type { ScoreboardState } from '@/state/scoreboard/types';
import { useScoreboardStore } from '@/state/scoreboardStore';

/** The stage's contenders, with its votes, voters and points system. */
export const contendersOf = (stage: EventStage): Contender[] => {
  const { televotePointsSystem, allowMultiplePointsToSameEntry } =
    resolveStagePointsSystem(stage, useGeneralStore.getState());
  const values = televotePointsSystem.map(({ value }) => value);
  const perVoter = allowMultiplePointsToSameEntry
    ? values.reduce((sum, value) => sum + value, 0)
    : Math.max(0, ...values);
  const { getStageVotingCountries } = useCountriesStore.getState();
  const state = useScoreboardStore.getState();
  // Country by country only who hasn't voted yet can change anything.
  const voters =
    readBallotChannel(state) === 'televote'
      ? getStageVotingCountries().slice(state.televotingProgress)
      : getStageVotingCountries(stage.id, { channel: 'televote' });

  return getContenders(
    stage,
    state.predefinedVotes[stage.id],
    // Nobody votes for their own entry.
    (code) => voters.filter((voter) => voter.code !== code).length * perVoter,
  );
};

/**
 * How many voters have still to finish a televote given country by country,
 * the one giving points now included. Null with totals.
 */
export const readBallotsLeft = (
  state: ScoreboardState = useScoreboardStore.getState(),
): BallotsLeft | null => {
  if (readBallotChannel(state) !== 'televote') return null;

  const voters = useCountriesStore.getState().getStageVotingCountries().length;

  return { voters, left: voters - state.televotingProgress };
};
