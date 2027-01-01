import { noteShowStart } from '@/brandMark/store';
import { Year } from '@/config';
import { CONTEST_TYPE_NAMES } from '@/data/contestTypes';
import { PREDEFINED_SYSTEMS_MAP } from '@/data/data';
import { fetchEditionHistory } from '@/data/history/editionHistory';
import {
  buildRealShowSnapshot,
  isWhatIf,
} from '@/data/history/realShowSnapshot';
import {
  applyContestSnapshotToStores,
  SimulationLoadOptions,
} from '@/helpers/contestSnapshot';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import type { RealShow } from '@/state/scoreboard/types';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { getHostingCountryByYear } from '@/theme/hosting';
import { applyThemeForContestYear } from '@/theme/syncThemeToContest';

/**
 * Replays the real Eurovision show of `year` with its real votes
 * (docs/edition-history.md §6): the edition becomes the setup's, as picking
 * it in the header does, then the show starts from the first stage, ready to
 * present, the way a saved contest's Replay starts. Grand Final only replays
 * just the final. A what-if (§7) replays the final alone, with the ballots
 * it leaves out gone.
 *
 * Throws when the results can't be loaded, before anything has changed.
 */
export async function startRealShow({ year, whatIf }: RealShow) {
  const history = await fetchEditionHistory(year);
  const general = useGeneralStore.getState();
  const editionYear = String(year) as Year;

  general.setSettings({
    contestName: CONTEST_TYPE_NAMES.esc,
    contestType: 'esc',
  });
  // Leaves any show, drops the open contest and loads the lineup with the
  // names and flags a new edition starts with (historical names included).
  await general.setYear(editionYear);
  applyThemeForContestYear();

  const { allCountriesForYear, lineupVoters, entryOverrides } =
    useCountriesStore.getState();
  const { contest, snapshot } = buildRealShowSnapshot({
    history,
    lineup: allCountriesForYear,
    lineupVoters: lineupVoters.voters,
    isGfOnly: useGeneralStore.getState().isGfOnly,
    pointsSystem: PREDEFINED_SYSTEMS_MAP.default,
    entryOverrides,
    hostingCountryCode: getHostingCountryByYear(editionYear, 'esc').code,
    whatIf,
  });

  noteShowStart();
  await applyContestSnapshotToStores(snapshot, contest, false, {
    generalInfo: true,
    theme: false,
    setup: true,
    simulation: true,
    simulationLoadOption: SimulationLoadOptions.PRESENTATION,
  });

  useScoreboardStore.setState((state) => ({
    realShow: isWhatIf(whatIf) ? { year, whatIf } : { year },
    // Its votes are there to be seen: Settings' Pick the qualifiers doesn't
    // reach it. On the board only, so a contest started later still asks.
    eventStages: state.eventStages.map((stage) => ({
      ...stage,
      overrides: { ...stage.overrides, pickQualifiers: false },
    })),
  }));
  // Undo starts at the first award, not inside the show this replaced.
  useScoreboardStore.temporal.getState().clear();
}
