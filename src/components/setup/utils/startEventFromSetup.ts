import { buildEventStagesFromAssignments } from './buildEventStagesFromAssignments';

import {
  getDefaultStageVoters,
  getSetupStageVoters,
} from '@/components/setup/post-setup/defaultStageVoters';
import { EventStage, StageVotingMode } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useScoreboardStore } from '@/state/scoreboardStore';

/**
 * Starts the show from the setup as it stands (the stage setup's Start):
 * the configured stages with their countries, no points, and no undo
 * history before the first vote. The first stage, whose stage setup just
 * ran, gets the voters it committed: the setup keeps none while they're the
 * defaults (`votersToKeepInSetup`). Later stages get theirs from their own
 * stage setup, once their entries are known. `withDefaultVoters` gives
 * every stage without voters the ones its stage setup would open with (a
 * season's Quick result of a national final nobody set up).
 */
export const startEventFromSetup = async ({
  withDefaultVoters = false,
}: { withDefaultVoters?: boolean } = {}) => {
  // Always the latest configured stages and assignments from the store: a
  // stage setup may have just changed the voters.
  const { configuredEventStages, eventAssignments, getAllCountries } =
    useCountriesStore.getState();

  const { eventStagesWithCountries } = buildEventStagesFromAssignments(
    getAllCountries(),
    configuredEventStages as EventStage[],
    eventAssignments || {},
  );

  // The stage the stage setup opens first (`proceedToPostSetup`).
  const firstStageId = eventStagesWithCountries.find(
    (stage) => stage.countries.length > 0,
  )?.id;

  const eventStages = eventStagesWithCountries.map((stage) => {
    const ready = {
      ...stage,
      isOver: false,
      isJuryVoting: stage.votingMode !== StageVotingMode.TELEVOTE_ONLY,
      countries: stage.countries.map((country) => ({
        ...country,
        juryPoints: 0,
        televotePoints: 0,
        points: 0,
        lastReceivedPoints: null,
      })),
    };

    if (withDefaultVoters) {
      return { ...ready, votingCountries: getDefaultStageVoters(ready) };
    }

    return stage.id === firstStageId
      ? { ...ready, votingCountries: getSetupStageVoters(ready) }
      : ready;
  });

  const { setEventStages, startEvent } = useScoreboardStore.getState();

  setEventStages(eventStages);
  // startEvent awaits the lazily-installed engine, so the history wipe must
  // wait for its state writes: clearing first would leave the whole stage
  // start undoable, walking the board back to a pre-start state.
  await startEvent();
  useScoreboardStore.temporal.getState().clear();
};
