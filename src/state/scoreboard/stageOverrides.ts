import { EventStage, PointsItem, StageVotingMode } from '@/models';
import type { CountryOdds } from '@/state/countriesStore';
import { GeneralState } from '@/state/generalStore';
import {
  getQualifiersAmount,
  isFinalStage,
} from '@/state/scoreboard/qualifiersAmount';

export interface ResolvedPointsSystem {
  pointsSystem: PointsItem[];
  televotePointsSystem: PointsItem[];
  splitPointsSystem: boolean;
  allowMultiplePointsToSameEntry: boolean;
}

const resolveStoredPointsSystem = (
  stage: EventStage | undefined,
  general: Pick<
    GeneralState,
    'pointsSystem' | 'televotePointsSystem' | 'settings'
  >,
): ResolvedPointsSystem => {
  const o = stage?.overrides?.pointsSystem;

  if (o) {
    return {
      pointsSystem: o.pointsSystem,
      televotePointsSystem: o.splitPointsSystem
        ? o.televotePointsSystem
        : o.pointsSystem,
      splitPointsSystem: o.splitPointsSystem,
      allowMultiplePointsToSameEntry: o.allowMultiplePointsToSameEntry,
    };
  }

  const { splitPointsSystem, allowMultiplePointsToSameEntry } =
    general.settings;

  return {
    pointsSystem: general.pointsSystem,
    televotePointsSystem: splitPointsSystem
      ? general.televotePointsSystem
      : general.pointsSystem,
    splitPointsSystem,
    allowMultiplePointsToSameEntry,
  };
};

/**
 * The points a stage gives: its own (overrides), else Settings'. A combined
 * stage uses one system for both halves and its ballots, with each entry
 * given one slot (docs/combined-voting.md); its stored split and several-
 * points settings are kept for when it switches back.
 */
export const resolveStagePointsSystem = (
  stage: EventStage | undefined,
  general: Pick<
    GeneralState,
    'pointsSystem' | 'televotePointsSystem' | 'settings'
  >,
): ResolvedPointsSystem => {
  const resolved = resolveStoredPointsSystem(stage, general);

  return stage?.votingMode === StageVotingMode.COMBINED
    ? {
        pointsSystem: resolved.pointsSystem,
        televotePointsSystem: resolved.pointsSystem,
        splitPointsSystem: false,
        allowMultiplePointsToSameEntry: false,
      }
    : resolved;
};

export interface ResolvedStageOdds {
  countryOdds: CountryOdds;
  randomnessLevel: number;
  pointsSpread: number;
}

/**
 * Resolves the odds configuration a stage uses during simulation. When the stage
 * carries an `odds` override, its per-country odds are merged over the global map
 * (override wins for the stage's countries) and its randomness/spread replace the
 * globals. Otherwise the passed-in globals are returned unchanged.
 */
export const resolveStageOdds = (
  stage: EventStage | undefined,
  globals: {
    countryOdds: CountryOdds;
    randomnessLevel: number;
    pointsSpread: number;
  },
): ResolvedStageOdds => {
  const o = stage?.overrides?.odds;

  if (o) {
    return {
      countryOdds: { ...globals.countryOdds, ...o.countryOdds },
      randomnessLevel: o.randomnessLevel,
      pointsSpread: o.pointsSpread,
    };
  }

  return globals;
};

/**
 * Whether the stage's qualifiers are picked by hand (or Choose randomly)
 * instead of voted for: its own choice, else Settings'. A stage that sends
 * nobody on (a final, whatever its id) is never picked.
 */
export const resolveStagePickQualifiers = (
  stage: Pick<EventStage, 'qualifiesTo' | 'overrides'> | undefined,
  settings: { isPickQualifiersMode: boolean },
): boolean => {
  if (!stage || isFinalStage(stage)) return false;

  return stage.overrides?.pickQualifiers ?? settings.isPickQualifiersMode;
};

/** The last place a stage sends on (its deepest qualifying rank). */
const deepestQualifyingPlace = (stage: Pick<EventStage, 'qualifiesTo'>) =>
  Math.max(
    getQualifiersAmount(stage.qualifiesTo),
    ...(stage.qualifiesTo ?? []).map((target) => target.maxRank ?? 0),
  );

/**
 * The points a stage's votes are drawn with. A picked stage's votes stay out
 * of sight and only rank its entries, so when one ballot can't reach the
 * last place it sends on (Romania's 67-entry selection: places 11–15 to a
 * wildcard, Eurovision's 10 values), every ballot ranks all its entries,
 * N…1, or those places would go by running order. Anything else draws with
 * its own points (`resolveStagePointsSystem`).
 */
export const resolveStageDrawPoints = (
  stage: EventStage,
  general: Pick<
    GeneralState,
    'pointsSystem' | 'televotePointsSystem' | 'settings'
  >,
): ResolvedPointsSystem => {
  const resolved = resolveStagePointsSystem(stage, general);

  if (!resolveStagePickQualifiers(stage, general.settings)) return resolved;

  const reach = resolved.allowMultiplePointsToSameEntry
    ? 1
    : Math.max(
        resolved.pointsSystem.length,
        resolved.televotePointsSystem.length,
      );

  if (deepestQualifyingPlace(stage) <= reach) return resolved;

  const ranked: PointsItem[] = stage.countries.map((_, id) => ({
    id,
    value: id + 1,
    showDouzePoints: false,
  }));

  return {
    pointsSystem: ranked,
    televotePointsSystem: ranked,
    splitPointsSystem: false,
    allowMultiplePointsToSameEntry: false,
  };
};
