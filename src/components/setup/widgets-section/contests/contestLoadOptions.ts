import {
  LoadContestOptions,
  SimulationLoadOptions,
} from '@/helpers/contestSnapshot';
import type { ContestLoadRequest } from '@/state/generalStore';

export type ContestLoadMode = NonNullable<ContestLoadRequest['mode']>;

/** How an opened contest with votes starts: where it stopped, replayed, or unvoted. */
export type ContestOpenChoice = 'results' | 'replay' | 'fresh';

/** Whether the saved contest has votes to show (it was simulated). */
export const hasSavedVotes = ({ contest, snapshot }: ContestLoadRequest) =>
  !!contest.isSimulationStarted && !!snapshot?.simulation;

/** Everything, as the contest was saved: what Load does. */
export const openLoadOptions = (
  request: ContestLoadRequest,
  choice: ContestOpenChoice = 'results',
): LoadContestOptions => ({
  generalInfo: true,
  theme: !!(request.contest.themeId || request.contest.standardThemeId),
  setup: true,
  simulation: hasSavedVotes(request) && choice !== 'fresh',
  simulationLoadOption:
    choice === 'replay'
      ? SimulationLoadOptions.PRESENTATION
      : SimulationLoadOptions.RESULTS,
});
