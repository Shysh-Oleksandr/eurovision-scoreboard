import { editionStages, hasEditionLineup } from './compare';

import { useFirstVisitStore } from '@/firstVisit/store';
import type { EventStage } from '@/models';
import { isSeasonOpen } from '@/seasons/seasonStore';
import { useCountriesStore } from '@/state/countriesStore';
import { INITIAL_YEAR, useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { getHostingCountryByYear } from '@/theme/hosting';

/** The order is A–Z, as Start used to save it when nobody had set one. */
const isAlphabetical = (order: readonly string[]) => {
  const names = new Map(
    useCountriesStore
      .getState()
      .getAllCountries()
      .map((c) => [c.code, c.name]),
  );
  const nameOf = (code: string) => names.get(code) ?? code;

  return order.every(
    (code, i) =>
      i === 0 || nameOf(order[i - 1]).localeCompare(nameOf(code)) <= 0,
  );
};

const isUntouched = (stage: EventStage, expected: EventStage) =>
  stage.id === expected.id &&
  stage.votingMode === expected.votingMode &&
  !stage.combineBy &&
  !stage.votingCountries?.length &&
  !stage.voterChannels &&
  !stage.overrides?.pointsSystem &&
  stage.firstHalfSize === undefined &&
  JSON.stringify(stage.qualifiesTo ?? []) ===
    JSON.stringify(expected.qualifiesTo ?? []) &&
  isAlphabetical(stage.runningOrder ?? []);

/**
 * Once per device: an edition that was open before the real setup existed,
 * and that nobody changed, gets it (docs/first-visit.md §1). Saved
 * contests, changed setups and shows on the board are left alone. Runs once
 * the lineup is there; waits for another launch while a show is up.
 */
export const adoptRealSetup = () => {
  const { realSetupAdopted, noteRealSetupAdopted } =
    useFirstVisitStore.getState();
  const {
    configuredEventStages,
    eventAssignments,
    isFromScratch,
    lineupReal,
    usesRealSetup,
  } = useCountriesStore.getState();
  const { activeContest, settings, year } = useGeneralStore.getState();

  if (
    realSetupAdopted ||
    lineupReal.year !== year ||
    configuredEventStages.length === 0 ||
    Object.keys(eventAssignments).length === 0 ||
    useScoreboardStore.getState().eventStages.length > 0
  ) {
    return;
  }

  noteRealSetupAdopted();

  if (
    usesRealSetup ||
    activeContest ||
    isFromScratch ||
    isSeasonOpen() ||
    settings.contestYear?.trim() !== year
  ) {
    return;
  }

  // Before, every new device hosted INITIAL_YEAR in Switzerland.
  if (
    year === INITIAL_YEAR &&
    settings.contestType === 'esc' &&
    settings.hostingCountryCode === 'CH'
  ) {
    useGeneralStore.getState().setSettings({
      hostingCountryCode: getHostingCountryByYear(INITIAL_YEAR, 'esc').code,
    });
  }

  if (!lineupReal.setup) return;

  const old = editionStages(null);
  const stages = [...configuredEventStages].sort((a, b) => a.order - b.order);

  if (
    stages.length !== old.length ||
    !stages.every((stage, i) => isUntouched(stage, old[i])) ||
    !hasEditionLineup(old)
  ) {
    return;
  }

  useCountriesStore.setState({
    configuredEventStages: editionStages(lineupReal.setup).map((stage) => {
      const own = stages.find((s) => s.id === stage.id)?.overrides;
      const overrides = { ...own, ...stage.overrides };

      return Object.keys(overrides).length > 0
        ? { ...stage, overrides }
        : stage;
    }),
    usesRealSetup: true,
  });
};
