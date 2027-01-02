import type { Country, EventStage, PointsItem } from '@/models';
import { isJuryTogetherPhase } from '@/state/scoreboard/juryAnnouncement';
import { getJuryPointsGroup } from '@/state/scoreboard/juryPointsGroup';
import type { Vote } from '@/state/scoreboard/types';
import type { VoteChannel } from '@/state/scoreboard/voterChannels';

/*
 * What the list of lower points shows (docs/lower-points-list.md): a voter's
 * first group of points, the one "Grouped" gives, before any of it is on the
 * board.
 */

export interface LowerPointsRow {
  /** The points system's item, the first one when the entry got several. */
  id: number;
  code: string;
  /** All it gets in this list: several of a voter's points add up. */
  points: number;
  /** The entry's total with them. */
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
  channel,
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
  /** Whose ballots are given now; none with totals. */
  channel: VoteChannel | null;
  /** The voter's own votes, or none when they aren't drawn yet. */
  ballot: Vote[] | undefined;
  pointsSystem: PointsItem[];
  votingPointsIndex: number;
}): LowerPointsListContent | null => {
  // Only a vote that hasn't started, from a voter who announces alone.
  if (!stage || stage.isOver || !channel || !ballot) return null;
  if (votingPointsIndex !== 0 || isJuryTogetherPhase(stage)) return null;

  const { endIndex } = getJuryPointsGroup(pointsSystem, 0);

  if (pointsSystem[0]?.showDouzePoints) return null;

  const given = pointsSystem.slice(0, endIndex + 1).flatMap((item) => {
    const vote = ballot.find((v) => v.pointsId === item.id);

    return vote
      ? [{ id: item.id, code: vote.countryCode, points: vote.points }]
      : [];
  });

  // One row per entry: ten single points read "France 4, Denmark 3".
  const received = new Map<string, Omit<LowerPointsRow, 'total'>>();

  given.forEach((row) => {
    const sofar = received.get(row.code);

    received.set(
      row.code,
      sofar ? { ...sofar, points: sofar.points + row.points } : row,
    );
  });

  if (received.size < MIN_LIST_ROWS) return null;

  const pointsNow = new Map(
    stage.countries.map((country: Country) => [country.code, country.points]),
  );
  const nextIndex = Math.min(endIndex + 1, pointsSystem.length - 1);

  return {
    rows: [...received.values()]
      .map((row) => ({
        ...row,
        total: (pointsNow.get(row.code) ?? 0) + row.points,
      }))
      .sort((a, b) => b.points - a.points),
    nextIndex,
    nextPoints: pointsSystem[nextIndex].value,
  };
};
