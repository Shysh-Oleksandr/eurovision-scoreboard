import { isInRealOrder } from './order';
import { buildEditionStages, editionGroupOf, realChannels } from './stages';

import { PREDEFINED_SYSTEMS_MAP } from '@/data/data';
import { isDefaultPointsSystem } from '@/helpers/pointsSystem';
import {
  CountryAssignmentGroup,
  EventStage,
  PointsItem,
  QualifierTarget,
  RealSetup,
  RealSetupStage,
  VotingCountry,
} from '@/models';
import { isSeasonOpen } from '@/seasons/seasonStore';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { resolveStagePointsSystem } from '@/state/scoreboard/stageOverrides';
import { normalizeVoterChannels } from '@/state/scoreboard/voterChannels';

/** The setup compared with its edition's: as the real show, or changed. */
export type SetupKind = 'real' | 'own';

const byOrder = (stages: readonly EventStage[]) =>
  [...stages].sort((a, b) => a.order - b.order);

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((code, i) => code === b[i]);

const targetsOf = (targets: QualifierTarget[] | undefined) =>
  JSON.stringify(
    (targets ?? []).map((t) => [
      t.targetStageId,
      t.amount,
      t.minRank ?? null,
      t.maxRank ?? null,
    ]),
  );

const valuesOf = (points: readonly PointsItem[]) => points.map((p) => p.value);

/** The stages an edition opens with now, from the stores. */
export const editionStages = (real: RealSetup | null) => {
  const { allCountriesForYear, semiFinalVotingMode } =
    useCountriesStore.getState();
  const { isGfOnly } = useGeneralStore.getState();

  return buildEditionStages({
    countries: allCountriesForYear,
    semiFinalVotingMode,
    isGfOnly,
    real,
  });
};

/** Every country where the edition puts it, given its stages. */
export const editionAssignments = (stages: readonly EventStage[]) => {
  const { allCountriesForYear, getAllCountries } = useCountriesStore.getState();
  const { isGfOnly } = useGeneralStore.getState();
  const lineup = new Map(allCountriesForYear.map((c) => [c.code, c]));

  return Object.fromEntries(
    getAllCountries().map((c) => [
      c.code,
      editionGroupOf(lineup.get(c.code), stages, isGfOnly),
    ]),
  );
};

/** Whether every country is where the edition puts it. */
export const hasEditionLineup = (stages: readonly EventStage[]) => {
  const { eventAssignments } = useCountriesStore.getState();
  const none = CountryAssignmentGroup.NOT_PARTICIPATING;

  return Object.entries(editionAssignments(stages)).every(
    ([code, group]) => (eventAssignments[code] ?? none) === group,
  );
};

/** The stage gives the expected points; Settings' count when it has none. */
export const givesPoints = (
  stage: EventStage,
  expected: EventStage | undefined,
) => {
  const { settings, settingsPointsSystem, settingsTelevotePointsSystem } =
    useGeneralStore.getState();
  const { default: standard } = PREDEFINED_SYSTEMS_MAP;
  const system = resolveStagePointsSystem(stage, {
    settings,
    pointsSystem: settingsPointsSystem.length ? settingsPointsSystem : standard,
    televotePointsSystem: settingsTelevotePointsSystem.length
      ? settingsTelevotePointsSystem
      : standard,
  });
  const jury = system.pointsSystem;
  // Settings keep a televote system that counts only while they're split.
  const televote = system.splitPointsSystem
    ? system.televotePointsSystem
    : jury;
  const real = expected?.overrides?.pointsSystem;

  if (
    system.allowMultiplePointsToSameEntry !==
    !!real?.allowMultiplePointsToSameEntry
  ) {
    return false;
  }
  if (real) {
    return [jury, televote].every((points) =>
      sameList(
        valuesOf(points).map(String),
        valuesOf(real.pointsSystem).map(String),
      ),
    );
  }

  return isDefaultPointsSystem(jury) && isDefaultPointsSystem(televote);
};

const followsRealStage = (
  stage: EventStage,
  expected: EventStage,
  real: RealSetupStage | undefined,
) => {
  const voters = real?.voters?.map((code) => ({ code } as VotingCountry)) ?? [];
  const channels = (own: EventStage['voterChannels']) =>
    JSON.stringify(
      Object.entries(normalizeVoterChannels(voters, own) ?? {}).sort(),
    );
  const order = stage.runningOrder ?? [];
  const realOrder = real?.runningOrder ?? [];

  return (
    stage.votingMode === expected.votingMode &&
    (stage.combineBy ?? 'ranks') === (expected.combineBy ?? 'ranks') &&
    targetsOf(stage.qualifiesTo) === targetsOf(expected.qualifiesTo) &&
    stage.firstHalfSize === undefined &&
    order.every((code) => realOrder.includes(code)) &&
    isInRealOrder(order, realOrder) &&
    (!stage.votingCountries?.length ||
      !real?.voters ||
      sameList(
        stage.votingCountries.map((v) => v.code),
        real.voters,
      )) &&
    channels(
      stage.voterChannels ??
        (real?.televoteByBallot ? realChannels(real) : undefined),
    ) === channels(expected.voterChannels) &&
    givesPoints(stage, expected)
  );
};

/**
 * Whether the open contest is set up like its edition's real show, worked
 * out from the setup each time (docs/first-visit.md §2). Null when there is
 * nothing to compare: a saved or season contest, another year's, one
 * started empty, or an edition without a real setup or with only part of it.
 *
 * Only countries, stages, voters, running order, voting system and points
 * count. The theme, odds, songs, names and flags never do.
 */
export const getSetupKind = (): SetupKind | null => {
  const { configuredEventStages, isFromScratch, jurors, lineupReal } =
    useCountriesStore.getState();
  const { activeContest, settings, year } = useGeneralStore.getState();

  if (
    !lineupReal.setup ||
    lineupReal.setup.partial ||
    lineupReal.year !== year ||
    settings.contestYear?.trim() !== year ||
    activeContest ||
    isFromScratch ||
    isSeasonOpen() ||
    configuredEventStages.length === 0
  ) {
    return null;
  }

  const expected = editionStages(lineupReal.setup);
  const stages = byOrder(configuredEventStages);

  return stages.length === expected.length &&
    stages.every(
      (stage, i) =>
        stage.id === expected[i].id &&
        followsRealStage(
          stage,
          expected[i],
          lineupReal.setup?.stages.find((real) => real.id === stage.id),
        ),
    ) &&
    // The edition's jurors vote while the contest has them.
    (lineupReal.setup.jurors ?? []).every((real) =>
      jurors.some((juror) => juror.code === real.code),
    ) &&
    hasEditionLineup(expected)
    ? 'real'
    : 'own';
};

/** `getSetupKind`, following the setup. */
export const useSetupKind = (): SetupKind | null => {
  // Both stores feed it; the scoreboard doesn't, so votes never run it.
  useGeneralStore(getSetupKind);

  return useCountriesStore(getSetupKind);
};
