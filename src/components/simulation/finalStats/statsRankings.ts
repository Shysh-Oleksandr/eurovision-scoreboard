import { Country, EventStage, StageVotingMode } from '@/models';
import { hasHalves } from '@/state/scoreboard/combinedBallot';
import type { StageVotes } from '@/state/scoreboard/types';

type GetPoints = (
  country: Country,
  type?: 'jury' | 'televote' | 'combined',
) => number;

export interface StageRankings {
  /** The stage has separate jury and televote results to compare. */
  hasSplit: boolean;
  byTotal: Country[];
  byJury: Country[];
  byTelevote: Country[];
  juryPlace: Map<string, number>;
  televotePlace: Map<string, number>;
  /** The winner's total: the full length of the Summary's split bars. */
  maxTotal: number;
}

/**
 * Whether the stage has a jury and a televote result to compare: Jury and
 * televote, or a combined stage whose ballots came from its halves (not one
 * whose ballots were made directly, a replay or a contest saved before
 * ADR 0004).
 */
export const stageHasSplit = (
  stage: EventStage | undefined,
  votes: Partial<StageVotes> | null | undefined,
): boolean =>
  !!stage &&
  (stage.votingMode === StageVotingMode.JURY_AND_TELEVOTE ||
    hasHalves(votes, stage.votingMode));

/**
 * The stage's rankings for the Summary and Split views: by total (the
 * board's order, `compareTotal`; without it ties go to the televote, then the
 * running order), and by jury and by televote alone (ties go to the running
 * order). Independent of the Breakdown's channel switch, which re-ranks
 * `useFinalStats`'s `rankedCountries`.
 */
export function buildStageRankings(
  stage: EventStage | undefined,
  countries: readonly Country[],
  getPoints: GetPoints,
  compareTotal?: (a: Country, b: Country) => number,
  votes?: Partial<StageVotes> | null,
): StageRankings {
  const runningOrder = stage?.runningOrder ?? [];
  const order = new Map(runningOrder.map((code, index) => [code, index]));

  const byRunningOrder = (a: Country, b: Country) => {
    const aIndex = order.get(a.code);
    const bIndex = order.get(b.code);

    if (aIndex !== undefined && bIndex !== undefined && aIndex !== bIndex) {
      return aIndex - bIndex;
    }

    return a.name.localeCompare(b.name);
  };

  const byChannel = (type: 'jury' | 'televote') =>
    [...countries].sort(
      (a, b) => getPoints(b, type) - getPoints(a, type) || byRunningOrder(a, b),
    );

  const byTotal = [...countries].sort(
    compareTotal ??
      ((a, b) =>
        getPoints(b, 'combined') - getPoints(a, 'combined') ||
        getPoints(b, 'televote') - getPoints(a, 'televote') ||
        byRunningOrder(a, b)),
  );

  const hasSplit = stageHasSplit(stage, votes);
  const byJury = hasSplit ? byChannel('jury') : [];
  const byTelevote = hasSplit ? byChannel('televote') : [];

  const places = (list: Country[]) =>
    new Map(list.map((country, index) => [country.code, index + 1]));

  return {
    hasSplit,
    byTotal,
    byJury,
    byTelevote,
    juryPlace: places(byJury),
    televotePlace: places(byTelevote),
    maxTotal: byTotal.length ? getPoints(byTotal[0], 'combined') : 0,
  };
}
