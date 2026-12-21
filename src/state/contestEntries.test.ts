import fs from 'node:fs';
import path from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  addContestEntry,
  removeContestEntry,
  saveContestEntryToAccount,
  updateContestEntry,
} from './contestEntries';

import { api } from '@/api/client';
import {
  applyContestSnapshotToStores,
  buildContestSnapshotFromStores,
} from '@/helpers/contestSnapshot';
import { EventStage, StageVotingMode } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import type { Contest } from '@/types/contest';
import type { ContestSnapshot } from '@/types/contestSnapshot';

/*
 * A national final's entries live in its contest (ADR 0002): creating,
 * editing and removing one changes the open contest only, never the
 * account's custom entries, and the contest's snapshot carries them.
 */

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));

const final: EventStage = {
  id: 'GF',
  name: 'Final',
  order: 0,
  votingMode: StageVotingMode.JURY_AND_TELEVOTE,
  countries: [],
  isOver: false,
  isJuryVoting: true,
};

/** `fetch` answering with the real lineup files from `public/`. */
const serveLineupFiles = () =>
  vi.stubGlobal('fetch', async (url: string) => {
    const file = path.join(
      process.cwd(),
      'public',
      url.split('?')[0].replace(/^https?:\/\/[^/]+/, ''),
    );

    return fs.existsSync(file)
      ? new Response(fs.readFileSync(file, 'utf8'), { status: 200 })
      : new Response('', { status: 404 });
  });

const snapshot = () => buildContestSnapshotFromStores() as ContestSnapshot;

const reload = async (saved: ContestSnapshot) => {
  // Another contest's own entries go when this one's setup loads.
  useGeneralStore.setState({ importedCustomEntries: [] });
  useCountriesStore.setState({ customCountries: [] });
  await applyContestSnapshotToStores(saved, { _id: 'nf' } as Contest, false, {
    generalInfo: false,
    theme: false,
    setup: true,
    simulation: false,
  });
};

describe('contest entries', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    serveLineupFiles();
    useGeneralStore.setState({ importedCustomEntries: [] });
    useCountriesStore.setState({
      customCountries: [],
      configuredEventStages: [final],
      eventAssignments: {},
      contestSongs: {},
    });
    useScoreboardStore.setState({ eventStages: [], winnerCountry: null });
  });

  it('a new entry is the contest own: saved with it, never in the account', async () => {
    const post = vi.spyOn(api, 'post');
    const code = addContestEntry({
      name: 'Alva Lindqvist',
      flag: '/flags/se.svg',
      song: 'Glasögon',
    });

    useCountriesStore.getState().setEventAssignments({ [code]: 'GF' });
    const saved = snapshot();

    expect(saved.customEntriesUsed).toEqual([
      { code, name: 'Alva Lindqvist', flag: '/flags/se.svg' },
    ]);
    expect(saved.setup.entrySongs?.[code]).toEqual({ song: 'Glasögon' });
    expect(post).not.toHaveBeenCalled();

    await reload(saved);
    const back = useCountriesStore
      .getState()
      .customCountries.find((c) => c.code === code);

    expect(back).toMatchObject({ name: 'Alva Lindqvist', isImported: true });
  });

  it('keeps an entry waiting in the pool with the contest', () => {
    const code = addContestEntry({
      name: 'Ingrid Vold',
      flag: '/flags/no.svg',
    });

    expect(snapshot().customEntriesUsed.map((e) => e.code)).toEqual([code]);
  });

  it('an edit changes the setup, the running show and its song', () => {
    const code = addContestEntry({
      name: 'Alva',
      flag: '/flags/se.svg',
      song: 'Glas',
    });
    const copy = {
      code,
      name: 'Alva',
      flag: '/flags/se.svg',
      juryPoints: 0,
      televotePoints: 0,
      points: 12,
      lastReceivedPoints: null,
    };

    useScoreboardStore.setState({
      eventStages: [{ ...final, countries: [copy] }],
      winnerCountry: copy,
    });

    updateContestEntry(code, {
      name: 'Alva Lindqvist',
      flag: '/flags/world.svg',
      song: 'Glasögon',
    });

    expect(snapshot().customEntriesUsed).toEqual([
      { code, name: 'Alva Lindqvist', flag: '/flags/world.svg' },
    ]);
    expect(useCountriesStore.getState().contestSongs[code]).toEqual({
      song: 'Glasögon',
    });
    const { eventStages, winnerCountry } = useScoreboardStore.getState();

    expect(eventStages[0].countries[0]).toMatchObject({
      name: 'Alva Lindqvist',
      flag: '/flags/world.svg',
      points: 12,
    });
    expect(winnerCountry?.name).toBe('Alva Lindqvist');
  });

  it('a removed entry leaves the lineup and the contest', () => {
    const kept = addContestEntry({ name: 'Kept', flag: '/flags/se.svg' });
    const gone = addContestEntry({
      name: 'Gone',
      flag: '/flags/se.svg',
      song: 'Bye',
    });

    useCountriesStore
      .getState()
      .setEventAssignments({ [kept]: 'GF', [gone]: 'GF' });
    removeContestEntry(gone);
    const saved = snapshot();

    expect(saved.customEntriesUsed.map((e) => e.code)).toEqual([kept]);
    expect(saved.setup.stages[0].participants).toEqual([kept]);
    expect(saved.setup.entrySongs?.[gone]).toBeUndefined();
  });

  it('Save to my entries copies one; the contest keeps its own', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({
      data: { _id: 'abc', name: 'Alva' },
      status: 201,
      headers: {},
    } as Awaited<ReturnType<typeof api.post>>);
    const code = addContestEntry({
      name: 'Alva',
      flag: '/flags/se.svg',
      shortCode: 'ALV',
      song: 'Glasögon',
    });

    await saveContestEntryToAccount(code);

    expect(post).toHaveBeenCalledWith('/custom-entries', {
      name: 'Alva',
      flagUrl: '/flags/se.svg',
      shortCode: 'ALV',
    });
    expect(snapshot().customEntriesUsed.map((e) => e.code)).toEqual([code]);
  });
});
