import { changedEntries } from './seasonCountries';
import type {
  ContestSeason,
  SeasonContestSummary,
  SeasonCountry,
} from './types';

import type { ContestSongs, EntrySongs } from '@/data/countries/entrySongs';
import { getHostingCountryLogo } from '@/theme/hosting';
import type { LineupSummary } from '@/types/lineupLibrary';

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
  const countries = Object.values(season.countries ?? {});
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

/**
 * The library's official lineups this season can take: one per country of
 * the main contest that isn't withdrawn and has no national final yet.
 */
export const availableLibraryFinals = <T extends LineupSummary>(
  season: ContestSeason,
  lineups: T[],
): T[] => {
  const taken = new Set<string>();

  return lineups.filter(({ countryCode }) => {
    const country = season.countries[countryCode];

    if (
      !country ||
      country.selection === 'withdrawn' ||
      country.contestId ||
      taken.has(countryCode)
    )
      return false;
    taken.add(countryCode);

    return true;
  });
};

type TileState = 'progress' | 'unset' | 'finished' | 'withdrawn';

export interface FinalTile {
  code: string;
  country: SeasonCountry;
  contest?: SeasonContestSummary;
  state: TileState;
}

const TILE_ORDER: TileState[] = ['progress', 'unset', 'finished', 'withdrawn'];

/** The national finals in the row's order: in progress, not set up, finished, withdrawn. */
export const finalTiles = (season: ContestSeason): FinalTile[] =>
  Object.entries(season.countries ?? {})
    .filter(
      ([, c]) =>
        c.selection === 'national-final' ||
        (c.selection === 'withdrawn' && !!c.contestId),
    )
    .map(([code, country]) => {
      const contest = finalOf(season, country);
      const state: TileState =
        country.selection === 'withdrawn'
          ? 'withdrawn'
          : !contest
          ? 'unset'
          : contest.winner
          ? 'finished'
          : 'progress';

      return { code, country, contest, state };
    })
    .sort(
      (a, b) =>
        TILE_ORDER.indexOf(a.state) - TILE_ORDER.indexOf(b.state) ||
        (a.contest?.name ?? a.code).localeCompare(b.contest?.name ?? b.code),
    );

/**
 * The national final after the open one (`currentId`), in the row's order:
 * set up, not finished, not withdrawn ("Next: Vidbir" when a final ends).
 */
export const nextUnfinishedFinal = (
  season: ContestSeason,
  currentId: string,
): SeasonContestSummary | undefined =>
  finalTiles(season).find(
    (tile) => tile.state === 'progress' && tile.contest?._id !== currentId,
  )?.contest;
