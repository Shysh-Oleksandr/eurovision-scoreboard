import { changedEntries } from './seasonCountries';
import type {
  ContestSeason,
  SeasonContestSummary,
  SeasonCountry,
} from './types';

import type { ContestSongs, EntrySongs } from '@/data/countries/entrySongs';
import { getHostingCountryLogo } from '@/theme/hosting';

/*
 * The plain facts the season's header, row, board and card show
 * ("9 of 14 national finals finished", "12 of 37 entries decided").
 */

export const finalOf = (
  season: ContestSeason,
  country: SeasonCountry | undefined,
): SeasonContestSummary | undefined =>
  country?.contestId
    ? season.contests.find((c) => c._id === country.contestId)
    : undefined;

/** An entry is decided when it's the season's own choice or a real one. */
export const isDecided = (season: ContestSeason, country: SeasonCountry) =>
  country.selection !== 'withdrawn' &&
  (country.entrySource === 'season' ||
    country.entrySource === 'official' ||
    country.entrySource === 'edition' ||
    (country.selection === 'national-final' &&
      !!finalOf(season, country)?.winner));

export const seasonFacts = (season: ContestSeason) => {
  const countries = Object.values(season.countries);
  const finals = countries.filter((c) => !!c.contestId);
  const finished = finals.filter((c) => !!finalOf(season, c)?.winner);
  const inContest = countries.filter((c) => c.selection !== 'withdrawn');

  return {
    finals: finals.length,
    finishedFinals: finished.length,
    countries: inContest.length,
    decided: inContest.filter((c) => isDecided(season, c)).length,
    unfinishedFinals: finals.filter(
      (c) => c.selection !== 'withdrawn' && !finalOf(season, c)?.winner,
    ),
  };
};

/** A contest's title as the card shows it: its name, then its year unless the name has it. */
export const contestTitle = (contest: { name: string; year?: number }) =>
  contest.year && !contest.name.includes(String(contest.year))
    ? `${contest.name} ${contest.year}`
    : contest.name;

/** The season's logo, else its main contest's host heart. */
export const seasonLogo = (
  logoUrl: string | undefined,
  mainHostCode: string | undefined,
  white2026 = false,
) =>
  logoUrl
    ? { logo: logoUrl, isExisting: false }
    : getHostingCountryLogo(mainHostCode ?? 'WW', true, white2026);

/** The main contest's summary in the season. */
export const mainOf = (season: ContestSeason) =>
  season.contests.find((c) => c._id === season.mainContestId);

/**
 * A finished main contest's countries whose entry changed since (spec §4,
 * "Entries changed since this result"); none before it has a result.
 */
export const changedSinceResult = (
  season: ContestSeason,
  editionSongs: EntrySongs,
  ranWith: ContestSongs | null,
): string[] =>
  mainOf(season)?.winner && ranWith
    ? changedEntries(season.countries, editionSongs, ranWith)
    : [];
