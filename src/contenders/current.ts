import { Contender, getContenders } from './rules';

import { EventStage } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { resolveStagePointsSystem } from '@/state/scoreboard/stageOverrides';
import { useScoreboardStore } from '@/state/scoreboardStore';

/** The stage's contenders, with its votes, voters and points system. */
export const contendersOf = (stage: EventStage): Contender[] => {
  const { televotePointsSystem, allowMultiplePointsToSameEntry } =
    resolveStagePointsSystem(stage, useGeneralStore.getState());
  const values = televotePointsSystem.map(({ value }) => value);
  const perVoter = allowMultiplePointsToSameEntry
    ? values.reduce((sum, value) => sum + value, 0)
    : Math.max(0, ...values);
  const voters = useCountriesStore
    .getState()
    .getStageVotingCountries(stage.id, { channel: 'televote' });

  return getContenders(
    stage,
    useScoreboardStore.getState().predefinedVotes[stage.id],
    // Nobody votes for their own entry.
    (code) => voters.filter((voter) => voter.code !== code).length * perVoter,
  );
};
