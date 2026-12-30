import fs from 'node:fs';
import path from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Year } from '@/config';
import { effectiveEntrySong } from '@/data/countries/entrySongs';
import { titleWords } from '@/data/songGenerator/generator';
import {
  applyContestSnapshotToStores,
  buildContestSnapshotFromStores,
} from '@/helpers/contestSnapshot';
import {
  keepEntrySongs,
  makeUpNextYearSongs,
  shownEntrySongs,
} from '@/state/contestSongs';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';

/*
 * The lineup files' artists and songs: kept beside the countries, not on
 * them, and dropped with the lineup they came from.
 */

/** `fetch` answering with the real lineup files from `public/`, 404 if none. */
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

const shownFor = (code: string) =>
  effectiveEntrySong(
    useCountriesStore.getState().lineupSongs,
    useCountriesStore.getState().contestSongs,
    useGeneralStore.getState().settings.contestYear,
    code,
  );

describe('lineup songs in the countries store', () => {
  beforeEach(() => {
    serveLineupFiles();
    useGeneralStore.setState((state) => ({
      settings: { ...state.settings, contestType: 'esc', contestYear: '2023' },
    }));
    useCountriesStore.setState({ contestSongs: {} });
  });

  it('keeps the songs beside the countries', async () => {
    await useCountriesStore.getState().updateCountriesForYear('2023' as Year);

    const { allCountriesForYear, lineupSongs } = useCountriesStore.getState();

    expect(allCountriesForYear.length).toBeGreaterThan(30);
    expect(allCountriesForYear.some((country) => 'artist' in country)).toBe(
      false,
    );
    expect(lineupSongs.year).toBe('2023');
    expect(shownFor('SE')).toEqual({ artist: 'Loreen', song: 'Tattoo' });
  });

  it('shows none once the contest moves to another year', async () => {
    await useCountriesStore.getState().updateCountriesForYear('2023' as Year);
    useGeneralStore.setState((state) => ({
      settings: { ...state.settings, contestYear: '2024' },
    }));

    expect(shownFor('SE')).toBeUndefined();
  });

  it('replaces them with the next lineup, which may have none', async () => {
    await useCountriesStore.getState().updateCountriesForYear('2023' as Year);
    // An edition nobody has been chosen for yet: the real file fills up.
    vi.stubGlobal(
      'fetch',
      async () =>
        new Response(
          JSON.stringify({
            countries: [
              {
                name: 'Sweden',
                code: 'SE',
                category: 'All-Time Participants',
                isQualified: false,
                semiFinalGroup: 'TO_BE_DRAWN',
              },
            ],
          }),
          { status: 200 },
        ),
    );
    await useCountriesStore
      .getState()
      .setInitialCountriesForYear('2027' as Year, { force: true });

    expect(useCountriesStore.getState().lineupSongs).toEqual({
      year: '2027',
      songs: {},
    });
  });

  it("doesn't take Eurovision's songs when its lineup stands in for Junior", async () => {
    await useCountriesStore
      .getState()
      .setInitialCountriesForYear('2015' as Year, {
        force: true,
        contestType: 'jesc',
      });

    const { allCountriesForYear, lineupSongs } = useCountriesStore.getState();

    expect(allCountriesForYear.length).toBeGreaterThan(30);
    expect(lineupSongs.songs).toEqual({});
  });

  it("start a new edition without the last contest's own", async () => {
    useCountriesStore.setState({ contestSongs: { SE: null } });
    await useCountriesStore.getState().updateCountriesForYear('2023' as Year);

    expect(useCountriesStore.getState().contestSongs).toEqual({});
    expect(shownFor('SE')).toEqual({ artist: 'Loreen', song: 'Tattoo' });
  });
});

describe("a contest's own songs", () => {
  beforeEach(async () => {
    serveLineupFiles();
    useGeneralStore.setState((state) => ({
      year: '2023' as Year,
      settings: { ...state.settings, contestType: 'esc', contestYear: '2023' },
    }));
    await useCountriesStore.getState().updateCountriesForYear('2023' as Year);
  });

  it('are saved only when there are any, and come back with the contest', async () => {
    expect(buildContestSnapshotFromStores().setup.entrySongs).toBe(undefined);

    useCountriesStore.getState().setContestSongs({
      SE: { artist: 'Nova', song: 'Comet' },
      FI: null,
    });
    const snapshot = buildContestSnapshotFromStores();

    expect(snapshot.setup.entrySongs).toEqual({
      SE: { artist: 'Nova', song: 'Comet' },
      FI: null,
    });

    useCountriesStore.getState().setContestSongs({});
    await applyContestSnapshotToStores(
      {
        ...snapshot,
        setup: {
          ...snapshot.setup,
          baseYear: 2023,
          stages: [
            {
              id: 'GF',
              name: 'Grand Final',
              order: 0,
              participants: ['SE', 'FI', 'NO'],
              voters: ['SE', 'FI', 'NO'],
            },
          ],
        },
      } as never,
      {
        _id: 'c1',
        name: 'Test',
        year: 2023,
        hostingCountryCode: 'GB',
      } as never,
      false,
      { generalInfo: true, setup: true, simulation: false },
    );

    expect(shownFor('SE')).toEqual({ artist: 'Nova', song: 'Comet' });
    expect(shownFor('FI')).toBeUndefined();
    expect(shownFor('NO')).toEqual({
      artist: 'Alessandra',
      song: 'Queen of Kings',
    });
  });

  it('carry this year’s over into Next year without New songs', () => {
    useCountriesStore.getState().setContestSongs({ FI: null });

    expect(keepEntrySongs(['SE', 'FI', 'custom-1'])).toEqual({
      SE: { artist: 'Loreen', song: 'Tattoo' },
    });
  });

  it('are made up for Next year with New songs, the same for the same seed', async () => {
    const songs = await makeUpNextYearSongs(['SE', 'custom-1'], 'seed');

    expect(Object.keys(songs)).toEqual(['SE', 'custom-1']);
    expect(songs.SE?.artist).toBeTruthy();
    expect(songs.SE).not.toEqual({ artist: 'Loreen', song: 'Tattoo' });
    expect(await makeUpNextYearSongs(['SE', 'custom-1'], 'seed')).toEqual(
      songs,
    );
  });
  it("are never last year's, nor share a word with its titles", async () => {
    const shown = shownEntrySongs();
    const codes = Object.keys(useCountriesStore.getState().lineupSongs.songs);

    expect(shown).toContainEqual({ artist: 'Loreen', song: 'Tattoo' });

    const lastYear = new Set(
      shown.flatMap(({ song }) => titleWords(song ?? '')),
    );
    const songs = Object.values(await makeUpNextYearSongs(codes, 'chain'));
    const shared = songs.flatMap((entry) =>
      titleWords(entry?.song ?? '').filter((word) => lastYear.has(word)),
    );

    expect(songs.length).toBe(codes.length);
    expect(songs.map((entry) => entry?.artist)).not.toContain('Loreen');
    // Only if every try shared one, which is rare.
    expect(shared.length).toBeLessThanOrEqual(1);
  });
});
