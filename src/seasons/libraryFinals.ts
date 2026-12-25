import { fromOfficialLineup } from './nationalFinalSetups';
import {
  addNationalFinals,
  removeNationalFinals,
  seasonContestCopy,
} from './seasonActions';
import { availableLibraryFinals } from './seasonFacts';
import { useSeasonStore } from './seasonStore';

import { fetchOfficialLineup } from '@/api/lineupLibrary';
import type { LineupSummary } from '@/types/lineupLibrary';

/*
 * "Use the library's national finals" (the countries board's For every
 * country menu, and the link in a new season's empty row): every country
 * with an official lineup that year gets its national final, with one Undo.
 */

export interface AddedLibraryFinal {
  id: string;
  /** The country picked internally before; Undo puts that back. */
  wasInternal: boolean;
}

const get = useSeasonStore.getState;
const set = useSeasonStore.setState;

/**
 * Adds the library's national finals the open season can take, all or none:
 * their lineups are fetched together, then saved in one go. Nothing is
 * added when the fan has left the season meanwhile.
 */
export const addLibraryFinals = async (
  lineups: LineupSummary[],
): Promise<AddedLibraryFinal[]> => {
  const { season, addingFinals } = get();

  if (!season || addingFinals) return [];
  const available = availableLibraryFinals(season, lineups);

  if (available.length === 0) return [];
  set({ addingFinals: available.length });
  try {
    const [main, ...full] = await Promise.all([
      seasonContestCopy(season.mainContestId),
      ...available.map((l) => fetchOfficialLineup(l._id)),
    ] as const);
    const { season: current } = get();

    if (current?._id !== season._id) return [];
    // A country may have got its own or withdrawn while they were fetched.
    const finals = availableLibraryFinals(current, full).map((lineup) => ({
      countryCode: lineup.countryCode,
      ...fromOfficialLineup(lineup, {
        themeId: main?.meta.themeId,
        standardThemeId: main?.meta.standardThemeId,
      }),
    }));

    if (finals.length === 0) return [];
    const ids = await addNationalFinals(finals);

    return finals.map(({ countryCode: code }, i) => ({
      id: ids[i],
      wasInternal: current.countries[code].selection === 'internal',
    }));
  } finally {
    set({ addingFinals: null });
  }
};

/**
 * Takes them out again, in the season they were added to. One the fan has
 * opened or started since stays.
 */
export const undoLibraryFinals = async (
  seasonId: string,
  added: AddedLibraryFinal[],
) => {
  const { season, openContestId } = get();

  if (season?._id !== seasonId) throw new Error('season_closed');
  const started = new Set(
    season.contests
      .filter((c) => c.currentStageIndex !== undefined)
      .map((c) => c._id),
  );

  await removeNationalFinals(
    added
      .filter(({ id }) => id !== openContestId && !started.has(id))
      .map(({ id, wasInternal }) => ({
        id,
        ...(wasInternal ? { selection: 'internal' as const } : {}),
      })),
  );
};
