import { mainContestSongs } from './songResolver';
import type {
  SeasonContestMeta,
  SeasonContestSummary,
  SeasonCountries,
  SeasonCountry,
  SeasonRole,
} from './types';

import {
  ContestSongs,
  EntrySongs,
  sameEntrySong,
} from '@/data/countries/entrySongs';
import type { ContestSnapshot } from '@/types/contestSnapshot';

/*
 * Pure helpers over a season's countries and its contests' snapshots.
 * The countries are the main contest's lineup (spec §2): adding or
 * withdrawing one edits that lineup, and a withdrawn country's national
 * final stays in the season.
 */

/** The main contest's countries in its own order: its stages, then any waiting for the draw. */
export const snapshotLineupCodes = (snapshot: ContestSnapshot): string[] => {
  const codes: string[] = [];

  [...(snapshot.setup?.stages ?? [])]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .forEach((stage) =>
      stage.participants.forEach((code) => {
        if (!codes.includes(code)) codes.push(code);
      }),
    );
  (snapshot.setup?.toBeDrawn ?? []).forEach((code) => {
    if (!codes.includes(code)) codes.push(code);
  });

  return codes;
};

/**
 * The countries map after the main contest's lineup changed: a new country
 * gets an internal selection (its song filled in later), one gone from the
 * lineup is withdrawn, and one back in it picks as it did before.
 */
export const reconcileCountries = (
  countries: SeasonCountries,
  lineupCodes: readonly string[],
): SeasonCountries => {
  const inLineup = new Set(lineupCodes);
  const next: SeasonCountries = {};
  let changed = false;

  for (const [code, country] of Object.entries(countries)) {
    if (!inLineup.has(code) && country.selection !== 'withdrawn') {
      next[code] = { ...country, selection: 'withdrawn' };
      changed = true;
    } else if (inLineup.has(code) && country.selection === 'withdrawn') {
      next[code] = {
        ...country,
        selection: country.contestId ? 'national-final' : 'internal',
      };
      changed = true;
    } else {
      next[code] = country;
    }
  }
  for (const code of lineupCodes) {
    if (!next[code]) {
      next[code] = { selection: 'internal', entrySource: 'made-up' };
      changed = true;
    }
  }

  return changed ? next : countries;
};

/** A custom entry's name and flag (a national final's entries are its own). */
const winnerEntry = (snapshot: ContestSnapshot, code: string) => {
  const entry = snapshot.customEntriesUsed?.find((e) => e.code === code);

  return entry
    ? { name: entry.name, ...(entry.flag ? { flag: entry.flag } : {}) }
    : {};
};

/** A contest's tile facts from its snapshot (device contests, and before a sync answers). */
export const summaryFromSnapshot = (
  id: string,
  role: SeasonRole,
  meta: SeasonContestMeta,
  snapshot: ContestSnapshot,
  base?: Partial<SeasonContestSummary>,
): SeasonContestSummary => {
  const stages = [...(snapshot.setup?.stages ?? [])].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0),
  );
  const results = snapshot.simulation?.results;
  const index = results?.currentStageId
    ? stages.findIndex((s) => s.id === results.currentStageId)
    : -1;

  return {
    ...base,
    _id: id,
    name: meta.name,
    year: meta.year,
    seasonRole: role,
    hostingCountryCode: meta.hostingCountryCode,
    logoUrl: meta.logoUrl ?? base?.logoUrl,
    standardThemeId: meta.standardThemeId,
    themeId: meta.themeId,
    stageNames: stages.map((s) => s.name),
    currentStageIndex: index >= 0 ? index : undefined,
    isSimulationStarted: !!snapshot.simulation,
    winner: results?.winnerCountryCode
      ? {
          code: results.winnerCountryCode,
          ...winnerEntry(snapshot, results.winnerCountryCode),
        }
      : undefined,
  };
};

/**
 * Countries whose entry differs from what a finished main contest ran with.
 * A country that ran with no song at all and now only has a made-up
 * stand-in hasn't changed: a finished 2027 contest made a season gets
 * stand-ins for everyone, and that's no reason to run it again.
 */
export const changedEntries = (
  countries: SeasonCountries,
  editionSongs: EntrySongs,
  ranWith: ContestSongs,
): string[] => {
  const now = mainContestSongs(countries, editionSongs);

  return Object.keys(countries).filter((code) => {
    if (countries[code].selection === 'withdrawn') return false;
    const before = ranWith[code] ?? editionSongs[code];
    const after = now[code] ?? editionSongs[code];

    if (!before && countries[code].entrySource === 'made-up') return false;

    return !sameEntrySong(before ?? null, after ?? null);
  });
};

export const withCountry = (
  countries: SeasonCountries,
  code: string,
  patch: Partial<SeasonCountry>,
): SeasonCountries => ({
  ...countries,
  [code]: {
    ...(countries[code] ?? { selection: 'internal', entrySource: 'made-up' }),
    ...patch,
  },
});
