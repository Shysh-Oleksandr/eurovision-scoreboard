import type { ScoreboardState } from './types';

/**
 * Whether the show on the board has votes that starting over would lose.
 * From the board, not the undo history: that one is gone after a reload, and
 * Start clears it. A finished stage counts even once the next one is fresh.
 */
export const hasVotesToLose = ({
  eventStages,
  currentStageId,
  votingPointsIndex,
  televotingProgress,
}: Pick<
  ScoreboardState,
  'eventStages' | 'currentStageId' | 'votingPointsIndex' | 'televotingProgress'
>): boolean =>
  !!currentStageId &&
  (votingPointsIndex > 0 ||
    televotingProgress > 0 ||
    eventStages.some(
      ({ isOver, countries }) =>
        isOver ||
        countries.some(
          ({ points, juryPoints, televotePoints, isVotingFinished }) =>
            !!points || !!juryPoints || !!televotePoints || !!isVotingFinished,
        ),
    ));
