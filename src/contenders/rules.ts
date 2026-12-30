import { EventStage, StageVotingMode } from '@/models';
import { getFinalRevealPlaces } from '@/state/scoreboard/finalRevealPlaces';
import { createStageComparator } from '@/state/scoreboard/helpers';
import { isFinalStage } from '@/state/scoreboard/qualifiersAmount';
import {
  buildStageTiebreak,
  StageVotesLike,
} from '@/state/scoreboard/tiebreak';
import type { ScoreboardState } from '@/state/scoreboard/types';

/*
 * "Who can still win?" (docs/contenders.md §1): near the end of a final's
 * televote, the entries that can still win it. Pure, and only from what's on
 * the board: never from the points that are still to come.
 */

/** They show once no more than this many can win. */
export const MAX_CONTENDERS = 4;
/** In a smaller final four entries are half of it, or all. */
const MIN_ENTRIES = 8;
/** Asked for by hand: with more still waiting it would be the whole board. */
const MAX_WAITING_BY_HAND = 9;

export interface Contender {
  code: string;
  points: number;
  /** On the whole board, from 1. */
  place: number;
  /** It has its televote points: its total won't change. */
  isDone: boolean;
  /** What it needs to take the lead as the board is now; 0 for the leader. */
  toLead: number;
}

type ContendersStage = Pick<
  EventStage,
  'countries' | 'runningOrder' | 'votingMode'
>;

/**
 * Whoever leads, and everyone who still waits for the televote and could pass
 * the leader with it, in the board's order. An entry that has its points and
 * doesn't lead can't win any more. `maxTelevote`: the most an entry can get.
 */
export const getContenders = (
  stage: ContendersStage,
  stageVotes: StageVotesLike,
  maxTelevote: (code: string) => number,
): Contender[] => {
  const ranked = [...stage.countries].sort(
    createStageComparator(stage, stageVotes),
  );
  const tiebreak = buildStageTiebreak(stage.votingMode, stageVotes);

  return ranked.flatMap((country, i): Contender[] => {
    const isLeader = i === 0;
    const isDone = !!country.isVotingFinished;

    if (isDone && !isLeader) return [];

    const winAt = isLeader
      ? country.points
      : getFinalRevealPlaces(
          stage.countries,
          country.code,
          stage.runningOrder,
          tiebreak,
        )?.winAt ?? country.points;
    const toLead = Math.max(0, winAt - country.points);

    if (!isLeader && toLead > maxTelevote(country.code)) return [];

    return [
      {
        code: country.code,
        points: country.points,
        place: i + 1,
        isDone,
        toLead,
      },
    ];
  });
};

const countWaiting = ({ countries }: Pick<EventStage, 'countries'>) =>
  countries.filter((country) => !country.isVotingFinished).length;

/**
 * Whether a stage can have them at all: a final's televote, with more to come
 * than the last country (the final reveal has that one).
 */
export const hasContenders = (stage: EventStage): boolean =>
  !stage.isJuryVoting &&
  !stage.isOver &&
  (stage.votingMode === StageVotingMode.JURY_AND_TELEVOTE ||
    stage.votingMode === StageVotingMode.TELEVOTE_ONLY) &&
  isFinalStage(stage) &&
  countWaiting(stage) >= 2;

/** Whether they can be asked for: near the end, and nobody has won yet. */
export const canShowContendersByHand = (
  stage: EventStage | null | undefined,
  { viewedStageId }: Pick<ScoreboardState, 'viewedStageId'>,
  contendersOf: (stage: EventStage) => Contender[],
): boolean =>
  !!stage &&
  (!viewedStageId || viewedStageId === stage.id) &&
  hasContenders(stage) &&
  countWaiting(stage) <= MAX_WAITING_BY_HAND &&
  contendersOf(stage).length >= 2;

/**
 * The points that brought it down to a few: `before` and `after` are the
 * stage around one country's televote points.
 */
export const isContendersMoment = (
  before: EventStage,
  after: EventStage,
  contendersOf: (stage: EventStage) => Contender[],
): boolean => {
  if (!hasContenders(after)) return false;
  if (after.countries.length < MIN_ENTRIES) return false;
  if (countWaiting(before) !== countWaiting(after) + 1) return false;

  const { length } = contendersOf(after);

  return (
    length >= 2 &&
    length <= MAX_CONTENDERS &&
    contendersOf(before).length > MAX_CONTENDERS
  );
};
