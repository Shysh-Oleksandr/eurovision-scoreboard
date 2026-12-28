import { Country, EventStage, QualifierTarget } from '../../models';

import { createCountriesComparator, createStageComparator } from './helpers';
import { getQualifiersAmount } from './qualifiersAmount';
import { StageVotesLike } from './tiebreak';

/*
 * Who goes through from a finished stage, and into which stage: the one
 * rule the board (`prepareForNextStage`) and Quick result (`simulate.ts`)
 * share, so a stage run either way sends the same entries on.
 */

/** An entry as it starts its next stage: no points yet. */
export const asNewEntry = (country: Country): Country => ({
  ...country,
  juryPoints: 0,
  televotePoints: 0,
  points: 0,
  lastReceivedPoints: null,
  isVotingFinished: false,
});

const addEntries = (target: EventStage, picked: Country[]): EventStage => {
  // An entry taken out of the stage stays out: a saved contest replayed
  // sends its qualifiers on again (docs/withdrawals.md).
  const withdrawn = new Set((target.withdrawals ?? []).map((w) => w.code));
  const entries = picked.filter((entry) => !withdrawn.has(entry.code));
  const existingRunningOrder = target.runningOrder ?? [];
  const runningOrder = [
    ...existingRunningOrder,
    ...entries
      .map((c) => c.code)
      .filter((code) => !existingRunningOrder.includes(code)),
  ];

  return {
    ...target,
    runningOrder,
    countries: [...(target.countries || []), ...entries]
      .filter(
        (entry, index, all) =>
          index === all.findIndex((other) => other.code === entry.code),
      )
      .sort(createCountriesComparator(runningOrder)),
  };
};

/** The entries each target stage gets, by its places or by its amount. */
const pickQualifiers = (
  ranked: Country[],
  qualifiesTo: QualifierTarget[],
): Map<string, Country[]> => {
  const picks = new Map<string, Country[]>();
  const byRank = qualifiesTo.some((target) => target.minRank || target.maxRank);
  let next = 0;

  for (const target of qualifiesTo) {
    let entries: Country[] = [];

    if (byRank) {
      if (target.minRank && target.maxRank) {
        entries = ranked.slice(target.minRank - 1, target.maxRank);
      } else if (target.minRank) {
        entries = ranked.slice(target.minRank - 1);
      }
    } else {
      entries = ranked.slice(next, next + target.amount);
      next += target.amount;
    }

    picks.set(target.targetStageId, [
      ...(picks.get(target.targetStageId) ?? []),
      ...entries,
    ]);
  }

  return picks;
};

/**
 * The entries marked as qualified ahead of the rest, each in rank order.
 * The marks are the top places already, except when hand-picked qualifiers
 * are level with the others on every vote: the picks stand, not the running
 * order. Marks that don't fill the places exactly are left out of it.
 */
const qualifiedFirst = (ranked: Country[], from: EventStage): Country[] => {
  const places = getQualifiersAmount(from.qualifiesTo);
  const isMarked = (country: Country) =>
    !!country.qualifiedFromStageIds?.includes(from.id);
  // Places that start below the first (11–15 only) aren't the top ones.
  const areTopPlaces = (from.qualifiesTo ?? []).every(
    (target) => (target.maxRank ?? 0) <= places,
  );

  if (!areTopPlaces || ranked.filter(isMarked).length !== places) {
    return ranked;
  }

  return [
    ...ranked.filter(isMarked),
    ...ranked.filter((country) => !isMarked(country)),
  ];
};

/**
 * Sends the qualifiers of the finished stage `fromStageId` (ranked as the
 * board ranks it, `stageVotes` breaking ties) to the stages it qualifies to,
 * after the entries those stages already hold. Returns a new array; the
 * stages it doesn't change keep their objects.
 */
export const distributeQualifiers = (
  stages: EventStage[],
  fromStageId: string,
  stageVotes: StageVotesLike,
): EventStage[] => {
  const from = stages.find((s) => s.id === fromStageId);
  const qualifiesTo = from?.qualifiesTo ?? [];

  if (!from || qualifiesTo.length === 0) return stages;

  const ranked = qualifiedFirst(
    [...from.countries].sort(createStageComparator(from, stageVotes)),
    from,
  );
  const picks = pickQualifiers(ranked, qualifiesTo);

  return stages.map((stage) => {
    const entries = picks.get(stage.id);

    return entries ? addEntries(stage, entries.map(asNewEntry)) : stage;
  });
};
