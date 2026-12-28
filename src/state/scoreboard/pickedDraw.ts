import { createStageComparator } from './helpers';
import type { ResolvedPointsSystem } from './stageOverrides';
import type { CountryPoints, StageVotes } from './types';

import { getQualifierSections } from '@/helpers/qualifierTargetResolution';
import { Country, EventStage, PointsItem, StageVotingMode } from '@/models';

/*
 * A picked stage's hidden votes. They are drawn with the stage's own points,
 * since the stats show them once the stage is over. But they also decide who
 * takes the places nobody picked, so they have to rank the entries down to
 * the last place sent on. A few ballots can't always do that (Romania's
 * 67-entry selection: one ballot of 10 values, places 11–15 to a wildcard).
 * Then every ballot ranks all the entries, N…1 (a ranking draw), or those
 * places would go by running order.
 */

/** Draws of each kind before the next is used. */
export const DRAW_TRIES = 5;

/** The points of a ranking draw: one value per entry, 1…N. */
export const rankingPoints = (
  stage: Pick<EventStage, 'countries'>,
): PointsItem[] =>
  stage.countries.map((_, id) => ({
    id,
    value: rankingPointsValue(id),
    showDouzePoints: false,
  }));

/** What a ranking draw's points id is worth (saves keep only the id). */
export const rankingPointsValue = (pointsId: number) => pointsId + 1;

const CHANNELS = ['jury', 'televote', 'combined'] as const;

/** Whether a stage's votes are a ranking draw, not its own points. */
export const isRankingDraw = (
  votes: Partial<StageVotes> | null | undefined,
  own: Pick<ResolvedPointsSystem, 'pointsSystem' | 'televotePointsSystem'>,
): boolean =>
  CHANNELS.some((channel) => {
    const system =
      channel === 'televote' ? own.televotePointsSystem : own.pointsSystem;
    const values = new Map(system.map((item) => [item.id, item.value]));

    return Object.values(votes?.[channel] ?? {}).some((ballot) =>
      ballot.some((vote) => values.get(vote.pointsId) !== vote.points),
    );
  });

/** The entry with a stage's points, as the board holds them when it's over. */
const withPoints = (
  stage: EventStage,
  country: Country,
  points: CountryPoints | undefined,
): Country => {
  const jury =
    stage.votingMode === StageVotingMode.COMBINED
      ? points?.combinedPoints
      : stage.votingMode === StageVotingMode.TELEVOTE_ONLY
      ? 0
      : points?.juryPoints;
  const televote =
    stage.votingMode === StageVotingMode.COMBINED ||
    stage.votingMode === StageVotingMode.JURY_ONLY
      ? 0
      : points?.televotePoints;

  return {
    ...country,
    juryPoints: jury ?? 0,
    televotePoints: televote ?? 0,
    points: (jury ?? 0) + (televote ?? 0),
  };
};

/**
 * Whether the votes alone, without the running order, say who takes each
 * target stage's places: the last entry of each is ahead of the next one. A
 * pick from outside swaps votes with an entry inside, so with a full tie
 * there the swap would change nothing and the picked entry could stay out.
 */
export const settlesQualifiers = (
  stage: EventStage,
  votes: Partial<StageVotes>,
  countryPoints: Record<string, CountryPoints>,
): boolean => {
  const ranked = stage.countries
    .map((country) => withPoints(stage, country, countryPoints[country.code]))
    .sort(createStageComparator(stage, votes));

  return getQualifierSections(stage.qualifiesTo, []).every((section) => {
    const last = ranked[section.start + section.size - 1];
    const next = ranked[section.start + section.size];

    if (!last || !next) return true;

    // Still ahead when the running order speaks for the other one.
    return (
      createStageComparator(
        {
          votingMode: stage.votingMode,
          runningOrder: [next.code, last.code],
        },
        votes,
      )(last, next) < 0
    );
  });
};
