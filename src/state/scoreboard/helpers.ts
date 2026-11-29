import { shallow } from 'zustand/shallow';

import { Country, EventStage, StageVotingMode } from '../../models';

import { getFinalRevealPlaces } from './finalRevealPlaces';
import {
  buildStageTiebreak,
  createTiebreakComparator,
  StageTiebreak,
  StageVotesLike,
  TiebreakEntry,
} from './tiebreak';

/**
 * Reuses the previous country objects (and the previous array, when nothing
 * changed at all) for entries whose fields did not change. Values are
 * untouched — this only restores reference equality so that
 * `React.memo(CountryItem)` can bail out for countries an award didn't affect.
 * Assumes `next` is an index-aligned rewrite of `previous` (which every award
 * path produces via `countries.map(...)`).
 */
export const stabilizeCountries = (
  previous: Country[],
  next: Country[],
): Country[] => {
  let changed = previous.length !== next.length;

  const stabilized = next.map((country, index) => {
    const previousCountry = previous[index];

    if (
      previousCountry &&
      previousCountry.code === country.code &&
      shallow(previousCountry, country)
    ) {
      return previousCountry;
    }

    changed = changed || previousCountry !== country;

    return country;
  });

  return changed ? stabilized : previous;
};

/** What the board's ranking reads of an entry. */
export type RankedEntry = TiebreakEntry & { name: string };

/**
 * The board's ranking, used everywhere an order or a place is shown (board,
 * winner, qualifiers, stats, final reveal): total points, then televote
 * points, then the ballots (`tiebreak.ts`: points from more countries, then
 * more 12s, 10s …), then the running order (earlier wins). The name only
 * settles entries missing from the running order.
 */
export const createCountriesComparator = (
  runningOrder?: string[],
  tiebreak?: StageTiebreak | null,
) => {
  const orderMap =
    runningOrder && runningOrder.length > 0
      ? new Map(runningOrder.map((code, idx) => [code, idx]))
      : null;
  const compareBallots = createTiebreakComparator(tiebreak);

  return (a: RankedEntry, b: RankedEntry) => {
    const pointsComparison = b.points - a.points;

    if (pointsComparison !== 0) {
      return pointsComparison;
    }

    const televoteComparison = b.televotePoints - a.televotePoints;

    if (televoteComparison !== 0) {
      return televoteComparison;
    }

    const ballotsComparison = compareBallots ? compareBallots(a, b) : 0;

    if (ballotsComparison !== 0) {
      return ballotsComparison;
    }

    if (orderMap) {
      const aIdx = orderMap.get(a.code);
      const bIdx = orderMap.get(b.code);

      if (aIdx !== undefined && bIdx !== undefined && aIdx !== bIdx) {
        // Earlier in running order wins as last resort
        return aIdx - bIdx;
      }
    }

    // Safety fallback when running order is missing/unknown
    return a.name.localeCompare(b.name);
  };
};

/** The stage's fields the ranking needs. */
export type RankedStage = Pick<EventStage, 'runningOrder' | 'votingMode'>;

/**
 * The board's ranking for one stage, with its ballots
 * (`predefinedVotes[stage.id]`) for the tie-break.
 */
export const createStageComparator = (
  stage: RankedStage | null | undefined,
  stageVotes: StageVotesLike,
) =>
  createCountriesComparator(
    stage?.runningOrder,
    buildStageTiebreak(stage?.votingMode, stageVotes),
  );

export const compareCountriesByPoints = (a: Country, b: Country) => {
  return createCountriesComparator()(a, b);
};

export const getRemainingCountries = (
  countries: Country[],
  countryCode: string | undefined,
) =>
  countries.filter(
    (country) => !country.isVotingFinished && country.code !== countryCode,
  );

export const getLastCountryCodeByPoints = (
  remainingCountries: Country[],
  runningOrder?: string[],
) =>
  remainingCountries.length
    ? remainingCountries.slice().sort(createCountriesComparator(runningOrder))[
        remainingCountries.length - 1
      ]?.code
    : '';

export const getLastCountryIndexByPoints = (
  countries: Country[],
  countryCode: string,
) => countries.findIndex((country) => country.code === countryCode) || 0;

export const isVotingOver = (lastCountryIndexByPoints: number) =>
  lastCountryIndexByPoints === -1;

/**
 * Determines whether the Grand Final "final televote reveal" is eligible for the
 * given stage: last stage, televote phase, exactly one country still unfinished,
 * and that country is not already winning (so there is real tension to show).
 *
 * Returns the leader/last codes and the points the last country needs to overtake,
 * or `null` when the reveal should not be shown. This is the single source of truth
 * shared by the trigger (`Simulation.tsx`) and the televote-award guard
 * (`giveTelevotePoints`) so they can never disagree.
 */
export const getFinalRevealInfo = (
  stage: EventStage | undefined | null,
  enableFinalReveal: boolean,
  stageVotes: StageVotesLike,
): { leaderCode: string; lastCode: string; pointsNeeded: number } | null => {
  if (!enableFinalReveal) return null;
  if (!stage || !stage.isLastStage || stage.isJuryVoting || stage.isOver) {
    return null;
  }
  if (
    stage.votingMode !== StageVotingMode.TELEVOTE_ONLY &&
    stage.votingMode !== StageVotingMode.JURY_AND_TELEVOTE
  ) {
    return null;
  }

  const unfinished = stage.countries.filter((c) => !c.isVotingFinished);

  if (unfinished.length !== 1) return null;
  const [lastCountry] = unfinished;

  if (!lastCountry) return null;

  // The leader and the points to win follow the board's tiebreak, so a tie
  // on points counts as won when the last country's televote would beat the
  // leader's (GLOSSARY: Points to win).
  const places = getFinalRevealPlaces(
    stage.countries,
    lastCountry.code,
    stage.runningOrder,
    buildStageTiebreak(stage.votingMode, stageVotes),
  );

  if (!places) return null;

  const pointsNeeded = places.winAt - lastCountry.points;

  if (pointsNeeded <= 0) return null;

  return {
    leaderCode: places.leaderCode,
    lastCode: lastCountry.code,
    pointsNeeded,
  };
};

export const getWinnerCountry = (
  countries: Country[],
  stage: RankedStage | null | undefined,
  stageVotes: StageVotesLike,
) => {
  if (countries.length === 0) {
    return null;
  }

  const comparator = createStageComparator(stage, stageVotes);

  return countries.slice().sort(comparator)[0] ?? null;
};

export const handleStageEnd = (
  countries: Country[],
  currentStage: EventStage,
  /** The stage's ballots (`predefinedVotes[stage.id]`), for the tie-break. */
  stageVotes: StageVotesLike,
  isEventEnded = true,
): {
  winnerCountry: Country | null;
  showQualificationResults: boolean;
  countries: Country[];
} => {
  let winnerCountry: Country | null = null;
  const showQualificationResults = !currentStage.isLastStage;

  let updatedCountries = [...countries];

  if (currentStage.isLastStage && isEventEnded) {
    updatedCountries = updatedCountries.map((country) => ({
      ...country,
      isVotingFinished: true,
      showDouzePointsAnimation:
        currentStage.votingMode === StageVotingMode.TELEVOTE_ONLY ||
        currentStage.votingMode === StageVotingMode.JURY_AND_TELEVOTE
          ? false
          : country.showDouzePointsAnimation,
    }));
    winnerCountry = getWinnerCountry(
      updatedCountries,
      currentStage,
      stageVotes,
    );
  }

  if (showQualificationResults) {
    const sortedCountries = [...updatedCountries].sort(
      createStageComparator(currentStage, stageVotes),
    );
    const qualifiersAmount =
      currentStage.qualifiesTo?.reduce((sum, target) => {
        // If using rank ranges, calculate based on ranges
        if (target.minRank && target.maxRank) {
          return sum + (target.maxRank - target.minRank + 1);
        }

        // Amount-based (backward compatibility)
        return sum + target.amount;
      }, 0) || 0;
    const qualifiedCountries = sortedCountries.slice(0, qualifiersAmount);

    updatedCountries = updatedCountries.map((country) => ({
      ...country,
      qualifiedFromStageIds: qualifiedCountries.some(
        (c) => c.code === country.code,
      )
        ? [...(country.qualifiedFromStageIds ?? []), currentStage.id]
        : country.qualifiedFromStageIds,
    }));
  }

  const stabilizedCountries = stabilizeCountries(countries, updatedCountries);

  // Keep the winner reference-identical to its element in the stored array
  // (stabilization may have swapped the object back to the previous one).
  if (winnerCountry) {
    const winnerCode = winnerCountry.code;

    winnerCountry =
      stabilizedCountries.find((c) => c.code === winnerCode) ?? winnerCountry;
  }

  return {
    winnerCountry,
    showQualificationResults,
    countries: stabilizedCountries,
  };
};
