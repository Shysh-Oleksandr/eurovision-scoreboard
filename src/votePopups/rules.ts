import type { Country, EventStage, PointsItem } from '@/models';
import { createStageComparator } from '@/state/scoreboard/helpers';
import type { StageVotesLike } from '@/state/scoreboard/tiebreak';
import type { Vote } from '@/state/scoreboard/types';

/*
 * When "New leader" and "12 points from …" are due (docs/vote-popups.md §1).
 * Pure.
 */

/** The first voters, who change the lead all the time: a seventh of them… */
const SKIPPED_SHARE = 7;
/** …but never more than this. */
const MAX_SKIPPED = 5;

export const getSkippedVoters = (voters: number) =>
  Math.min(MAX_SKIPPED, Math.ceil(voters / SKIPPED_SHARE));

type RankedStage = Pick<
  EventStage,
  'countries' | 'runningOrder' | 'votingMode'
>;

/** Whoever stands first on the board, also when level on points. */
const getLeader = (
  countries: Country[],
  stage: RankedStage,
  stageVotes: StageVotesLike,
) => [...countries].sort(createStageComparator(stage, stageVotes))[0]?.code;

/** Sums of decimal points (custom points systems) drift. */
const round = (points: number) => Math.round(points * 1e6) / 1e6;

/**
 * Who leads once a voter is done, if it isn't who led before they started.
 * `stage` has their points on it. The board before is worked out from it and
 * their ballot rather than remembered, so it's also right after a reload or
 * an undo in the middle of the vote.
 */
export const getNewLeader = ({
  stage,
  stageVotes,
  ballot,
  voted,
  voters,
  isTelevote = false,
}: {
  stage: RankedStage;
  stageVotes: StageVotesLike;
  ballot: readonly Vote[] | undefined;
  /** How many voters are done, this one included. */
  voted: number;
  voters: number;
  /** The ballot is the voter's televote, not its jury's. */
  isTelevote?: boolean;
}): string | null => {
  if (!ballot || voted <= getSkippedVoters(voters)) return null;

  const pointsField = isTelevote ? 'televotePoints' : 'juryPoints';
  const given = new Map<string, number>();

  ballot.forEach(({ countryCode, points }) => {
    given.set(countryCode, (given.get(countryCode) ?? 0) + points);
  });

  const before = stage.countries.map((country) => {
    const points = given.get(country.code);

    return points === undefined
      ? country
      : {
          ...country,
          points: round(country.points - points),
          [pointsField]: round(country[pointsField] - points),
        };
  });
  const leader = getLeader(stage.countries, stage, stageVotes);

  return leader && leader !== getLeader(before, stage, stageVotes)
    ? leader
    : null;
};

/**
 * Where the voter's highest value is in the points system, if it has the big
 * animation: the 12, or a custom system's own top value. -1: no popup.
 */
export const getTopValueIndex = (pointsSystem: readonly PointsItem[]) => {
  let top = -1;

  pointsSystem.forEach(({ value }, index) => {
    if (top < 0 || value >= pointsSystem[top].value) top = index;
  });

  return pointsSystem[top]?.showDouzePoints ? top : -1;
};
