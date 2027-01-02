import { StageVotingMode } from '../../models';
import type { EventStage } from '../../models';

import { resolveStagePickQualifiers } from './stageOverrides';
import type { TypedTelevoteByStage } from './typedTelevote';
import type { VoteChannel } from './voterChannels';

/*
 * How a stage's televote is given (docs/televote-by-country.md): as one total
 * per entry, or country by country, each giving 1 to 12 like a jury. And from
 * that, whose ballots are being given right now. Pure.
 */

/** `settings.televoteGiving`; a stage can have its own (`overrides`). */
export type TelevoteGiving = 'total' | 'country';

export const TELEVOTE_GIVING_OPTIONS: TelevoteGiving[] = ['total', 'country'];

export const DEFAULT_TELEVOTE_GIVING: TelevoteGiving = 'total';

/** A value this version doesn't know (a newer one synced it): the default. */
export const resolveTelevoteGiving = (value: unknown): TelevoteGiving =>
  TELEVOTE_GIVING_OPTIONS.includes(value as TelevoteGiving)
    ? (value as TelevoteGiving)
    : DEFAULT_TELEVOTE_GIVING;

/** The settings it depends on. */
export interface TelevoteChoice {
  televoteGiving: unknown;
  enableClassicSimulationLayout: boolean;
  isPickQualifiersMode: boolean;
}

/** The modes with a televote of their own; a combined one is half a ballot. */
export const hasTelevoteRound = (votingMode: StageVotingMode): boolean =>
  votingMode === StageVotingMode.JURY_AND_TELEVOTE ||
  votingMode === StageVotingMode.TELEVOTE_ONLY;

/**
 * Whether the stage's televote is given country by country. Until its first
 * points the choice decides, so it can still change; after them the stage
 * goes on as it started. A replay whose televote was typed as totals has
 * nobody to give it.
 */
export const isTelevoteByCountry = (
  stage: EventStage | null | undefined,
  choice: TelevoteChoice,
  typedTelevote: TypedTelevoteByStage = {},
): boolean => {
  if (!stage || !hasTelevoteRound(stage.votingMode)) return false;
  if (stage.televoteByCountry) return true;

  const hasTotals =
    !stage.isJuryVoting && stage.countries.some((c) => c.isVotingFinished);

  if (
    hasTotals ||
    choice.enableClassicSimulationLayout ||
    typedTelevote[stage.id] ||
    resolveStagePickQualifiers(stage, choice)
  ) {
    return false;
  }

  return (
    stage.overrides?.televoteByCountry ??
    resolveTelevoteGiving(choice.televoteGiving) === 'country'
  );
};

/**
 * Whose ballots are given now, voter by voter: the juries', a combined
 * stage's, the televote's. Null when nobody gives one: totals, or it's over.
 */
export const getBallotChannel = (
  stage: EventStage | null | undefined,
  choice: TelevoteChoice,
  typedTelevote?: TypedTelevoteByStage,
): VoteChannel | null => {
  if (!stage || stage.isOver) return null;

  if (stage.isJuryVoting) {
    return stage.votingMode === StageVotingMode.COMBINED ? 'combined' : 'jury';
  }

  return isTelevoteByCountry(stage, choice, typedTelevote) ? 'televote' : null;
};

/** The ballots the points on the board came from last, also once it's over. */
export const getLastBallotChannel = (
  stage: EventStage | null | undefined,
): VoteChannel => {
  if (stage?.votingMode === StageVotingMode.COMBINED) return 'combined';

  return stage?.televoteByCountry ? 'televote' : 'jury';
};
