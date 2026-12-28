import type { FlagParade } from './settings';

import type { Country, EventStage } from '@/models';
import { sharesOneFlag } from '@/sharedFlag/sharesOneFlag';
import { createCountriesComparator } from '@/state/scoreboard/helpers';
import { isFinalStage } from '@/state/scoreboard/qualifiersAmount';
import type { ScoreboardState } from '@/state/scoreboard/types';

/*
 * When the flag parade plays and who is in it, in which order
 * (docs/flag-parade.md §1–2). Pure.
 */

/** National finals' superfinals have 3 to 5 entries, all just on screen. */
const MIN_ENTRIES = 6;
/** Asked for by hand it plays for any line-up. */
const MIN_ENTRIES_BY_HAND = 2;

export interface NumberedEntry {
  entry: Country;
  /** Its place in the running order; none without one. */
  number: number | null;
}

/**
 * The stage's entries in the board's order at 0 points: the running order,
 * then whoever isn't in it, by name. Without a running order nobody has a
 * number: A–Z says nothing about who sings when.
 */
export const getParadeEntries = ({
  countries,
  runningOrder,
}: Pick<EventStage, 'countries' | 'runningOrder'>): NumberedEntry[] => {
  const inOrder = new Set(runningOrder);
  const compare = createCountriesComparator(runningOrder);
  const [first, last] = [true, false].map((has) =>
    countries.filter(({ code }) => inOrder.has(code) === has).sort(compare),
  );

  return [
    ...first.map((entry, i) => ({ entry, number: i + 1 })),
    ...last.map((entry) => ({ entry, number: null })),
  ];
};

type Vote = Pick<
  ScoreboardState,
  'votingCountryIndex' | 'votingPointsIndex' | 'televotingProgress'
>;

/**
 * Nothing has been given in the stage yet. Not from the voter's index alone:
 * a televote-only stage starts at the last country.
 */
export const hasNoPoints = (stage: EventStage, vote: Vote): boolean =>
  !stage.isOver &&
  vote.votingPointsIndex === 0 &&
  vote.televotingProgress === 0 &&
  (!stage.isJuryVoting || vote.votingCountryIndex === 0) &&
  stage.countries.every(
    ({ points, juryPoints, televotePoints }) =>
      !points && !juryPoints && !televotePoints,
  );

/** Whether a presentation of the stage starts with it. */
export const startsByItself = (
  setting: FlagParade,
  stage: EventStage,
  realShow: ScoreboardState['realShow'],
): boolean =>
  setting !== 'off' &&
  (setting === 'all' || isFinalStage(stage)) &&
  stage.countries.length >= MIN_ENTRIES &&
  // A what-if's final has usually just been on screen.
  !realShow?.whatIf &&
  // The same colours again and again: a national final.
  !sharesOneFlag(stage.countries);

/** Whether "Play the flag parade" is offered: before the first points. */
export const canPlayByHand = (
  stage: EventStage | null | undefined,
  vote: Vote & Pick<ScoreboardState, 'viewedStageId'>,
): stage is EventStage =>
  !!stage &&
  stage.countries.length >= MIN_ENTRIES_BY_HAND &&
  (!vote.viewedStageId || vote.viewedStageId === stage.id) &&
  hasNoPoints(stage, vote);
