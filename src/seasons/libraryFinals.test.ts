import { beforeEach, describe, expect, it, vi } from 'vitest';

import { addLibraryFinals, undoLibraryFinals } from './libraryFinals';
import { addNationalFinals, removeNationalFinals } from './seasonActions';
import { useSeasonStore } from './seasonStore';
import type { ContestSeason, SeasonContestSummary } from './types';

import { fetchOfficialLineup } from '@/api/lineupLibrary';
import type { LineupSummary, OfficialLineup } from '@/types/lineupLibrary';

vi.mock('./seasonActions', () => ({
  addNationalFinals: vi.fn(async (finals: unknown[]) =>
    finals.map((_, i) => `new-${i}`),
  ),
  removeNationalFinals: vi.fn(async () => undefined),
  seasonContestCopy: vi.fn(async () => undefined),
}));
vi.mock('./nationalFinalSetups', () => ({
  fromOfficialLineup: (lineup: LineupSummary) => ({
    meta: { name: lineup.name },
    snapshot: {},
  }),
}));
vi.mock('@/api/lineupLibrary', () => ({ fetchOfficialLineup: vi.fn() }));

const lineups = [
  { _id: 'mf', countryCode: 'SE', name: 'Melodifestivalen' },
  { _id: 'mgp', countryCode: 'NO', name: 'Melodi Grand Prix' },
] as LineupSummary[];

const openSeason = (contests: Partial<SeasonContestSummary>[] = []) =>
  useSeasonStore.setState({
    season: {
      _id: 's1',
      mainContestId: 'main',
      countries: {
        SE: { selection: 'internal', entrySource: 'edition' },
        NO: { selection: 'national-final', entrySource: 'made-up' },
      },
      contests,
    } as unknown as ContestSeason,
    openContestId: 'main',
    addingFinals: null,
  });

describe("the library's national finals", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchOfficialLineup).mockImplementation(
      async (id) => lineups.find((l) => l._id === id) as OfficialLineup,
    );
    openSeason();
  });

  it('go in with one save', async () => {
    const added = await addLibraryFinals(lineups);

    expect(addNationalFinals).toHaveBeenCalledTimes(1);
    expect(
      vi.mocked(addNationalFinals).mock.calls[0][0].map((f) => f.countryCode),
    ).toEqual(['SE', 'NO']);
    expect(added).toEqual([
      { id: 'new-0', wasInternal: true },
      { id: 'new-1', wasInternal: false },
    ]);
    expect(useSeasonStore.getState().addingFinals).toBeNull();
  });

  it('stay out when the fan leaves the season while they load', async () => {
    const adding = addLibraryFinals(lineups);

    useSeasonStore.setState({ season: null });

    expect(await adding).toEqual([]);
    expect(addNationalFinals).not.toHaveBeenCalled();
  });

  it('add nothing when a lineup fails to load, and can be tried again', async () => {
    vi.mocked(fetchOfficialLineup).mockRejectedValueOnce(new Error('offline'));

    await expect(addLibraryFinals(lineups)).rejects.toThrow('offline');
    expect(addNationalFinals).not.toHaveBeenCalled();
    expect(await addLibraryFinals(lineups)).toHaveLength(2);
  });

  it('come out together, but not one opened or started since', async () => {
    const added = ['a', 'b', 'started', 'open'].map((id) => ({
      id,
      wasInternal: id === 'a',
    }));

    openSeason([{ _id: 'a' }, { _id: 'started', currentStageIndex: 0 }]);
    useSeasonStore.setState({ openContestId: 'open' });
    await undoLibraryFinals('s1', added);

    expect(removeNationalFinals).toHaveBeenCalledWith([
      { id: 'a', selection: 'internal' },
      { id: 'b' },
    ]);
    await expect(undoLibraryFinals('another', added)).rejects.toThrow();
  });
});
