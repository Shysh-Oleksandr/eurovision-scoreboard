import { buildStatsAccessors, StatsVoteType } from './statsAccessors';

import {
  Country,
  EventStage,
  StageVotingMode,
  StageVotingType,
} from '@/models';
import type { StageVotes } from '@/state/scoreboard/types';

type CellPoints = (
  participantCode: string,
  voterCode: string,
) => string | number;

const toNumber = (value: string | number) =>
  typeof value === 'number' ? value : Number(value) || 0;

/** The strongest shade (a 12, or 24 in Total) is white at this %. */
const MAX_SHADE = 26;

/** White, by the points: curved, so high values stand out. */
export const matrixShade = (value: number, top: number) =>
  top > 0 ? Math.round(MAX_SHADE * (value / top) ** 1.6 * 10) / 10 : 0;

/**
 * The Breakdown's cells, entry by voter, and their top value: a 12, or 24 for
 * a jury and a televote 12 summed, whether or not anyone got both.
 */
export function buildMatrix({
  stage,
  voteType,
  rankedCountries,
  voters,
  getCellPoints,
  votes,
}: {
  stage: EventStage | undefined;
  voteType: StatsVoteType;
  rankedCountries: readonly Country[];
  voters: readonly { code: string }[];
  getCellPoints: CellPoints;
  votes: Partial<StageVotes> | null | undefined;
}) {
  const cellsOf = (lookup: CellPoints) =>
    rankedCountries.map((country) =>
      voters.map((voter) =>
        voter.code === country.code
          ? 0
          : toNumber(lookup(country.code, voter.code)),
      ),
    );
  const max = (cells: number[][]) => Math.max(0, ...cells.flat());

  const values = cellsOf(getCellPoints);
  const given = values.flat().filter((value) => value > 0);
  const isSummed =
    voteType === 'Total' &&
    stage?.votingMode === StageVotingMode.JURY_AND_TELEVOTE &&
    !!votes;
  const channelTop = (type: StageVotingType) =>
    max(cellsOf(buildStatsAccessors(stage, type, votes).getCellPoints));

  return {
    values,
    top: isSummed
      ? channelTop(StageVotingType.JURY) + channelTop(StageVotingType.TELEVOTE)
      : max(values),
    min: given.length ? Math.min(...given) : 0,
  };
}
