import type { Country, EventStage, PointsItem } from '@/models';
import { isJuryTogether } from '@/state/scoreboard/juryAnnouncement';
import { getJuryPointsGroup } from '@/state/scoreboard/juryPointsGroup';
import type { Vote } from '@/state/scoreboard/types';

/*
 * What the list of lower points shows (docs/lower-points-list.md): a voter's
 * first group of points, the one "Grouped" gives, before any of it is on the
 * board.
 */

export interface LowerPointsRow {
  /** The points system's item: an entry may hold several. */
  id: number;
  code: string;
  points: number;
  /** The entry's total with all it gets in this list. */
  total: number;
}

export interface LowerPointsListContent {
  /** Highest value first. */
  rows: LowerPointsRow[];
  /** Index of the value given after the list: the strip lights it up. */
  nextIndex: number;
  nextPoints: number;
}

/** With fewer the points go straight to the board: a list of two is a flash. */
export const MIN_LIST_ROWS = 3;

export const buildLowerPointsList = ({
  stage,
  ballot,
  pointsSystem,
  votingPointsIndex,
}: {
  stage:
    | Pick<
        EventStage,
        'countries' | 'isJuryVoting' | 'isOver' | 'overrides' | 'votingMode'
      >
    | undefined;
  /** The voter's own votes, or none when they aren't drawn yet. */
  ballot: Vote[] | undefined;
  pointsSystem: PointsItem[];
  votingPointsIndex: number;
}): LowerPointsListContent | null => {
  // Only a vote that hasn't started, from a voter who announces alone.
  if (!stage?.isJuryVoting || stage.isOver || !ballot) return null;
  if (votingPointsIndex !== 0 || isJuryTogether(stage)) return null;

  const { endIndex } = getJuryPointsGroup(pointsSystem, 0);

  if (pointsSystem[0]?.showDouzePoints) return null;

  const given = pointsSystem.slice(0, endIndex + 1).flatMap((item) => {
    const vote = ballot.find((v) => v.pointsId === item.id);

    return vote
      ? [{ id: item.id, code: vote.countryCode, points: vote.points }]
      : [];
  });

  if (given.length < MIN_LIST_ROWS) return null;

  const pointsNow = new Map(
    stage.countries.map((country: Country) => [country.code, country.points]),
  );
  const received = new Map<string, number>();

  given.forEach(({ code, points }) =>
    received.set(code, (received.get(code) ?? 0) + points),
  );

  const nextIndex = Math.min(endIndex + 1, pointsSystem.length - 1);

  return {
    rows: given
      .map((row) => ({
        ...row,
        total: (pointsNow.get(row.code) ?? 0) + (received.get(row.code) ?? 0),
      }))
      .sort((a, b) => b.points - a.points),
    nextIndex,
    nextPoints: pointsSystem[nextIndex].value,
  };
};
