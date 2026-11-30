import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Year } from '@/config';
import {
  applyContestSnapshotToStores,
  buildContestSnapshotFromStores,
} from '@/helpers/contestSnapshot';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';

/*
 * A saved contest is built on one edition's line-up (`setup.baseYear`,
 * `setup.contestType`): loading it moves the app to that edition, so saving
 * it again records the same one and its odds come back unchanged.
 */

/** `fetch` answering with the real line-up files from `public/`. */
const serveLineupFiles = () =>
  vi.stubGlobal('fetch', async (url: string) => {
    const file = path.join(
      process.cwd(),
      'public',
      url.split('?')[0].replace(/^https?:\/\/[^/]+/, ''),
    );

    return new Response(fs.readFileSync(file, 'utf8'), { status: 200 });
  });

const options = { generalInfo: true, setup: true, simulation: false };
const contest = {
  _id: 'c1',
  name: 'Saved',
  year: 2023,
  hostingCountryCode: 'GB',
};

/** The app on an edition, as the header's contest picker leaves it. */
const openEdition = async (year: Year) => {
  useGeneralStore.setState((state) => ({
    year,
    settings: { ...state.settings, contestType: 'esc' },
  }));
  await useCountriesStore.getState().updateCountriesForYear(year);
};

const savedContest = (setup: Record<string, unknown>) =>
  ({
    ...buildContestSnapshotFromStores(),
    setup: {
      ...buildContestSnapshotFromStores().setup,
      stages: [
        {
          id: 'GF',
          name: 'Grand Final',
          order: 0,
          participants: ['SE', 'FI', 'IE'],
          voters: ['SE', 'FI', 'IE'],
        },
      ],
      ...setup,
    },
  } as never);

const oddsOf = (codes: string[]) => {
  const { countryOdds } = useCountriesStore.getState();

  return Object.fromEntries(codes.map((code) => [code, countryOdds[code]]));
};

describe('loading a saved contest', () => {
  beforeEach(async () => {
    serveLineupFiles();
    await openEdition('2026');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('moves the app to the edition the contest was made from', async () => {
    await applyContestSnapshotToStores(
      savedContest({ baseYear: 2023, countryOdds: [['SE', 90, 80]] }),
      contest as never,
      false,
      options,
    );

    expect(useGeneralStore.getState().year).toBe('2023');
    expect(String(buildContestSnapshotFromStores().setup.baseYear)).toBe(
      '2023',
    );
  });

  it('keeps its odds through a save and a later load', async () => {
    await applyContestSnapshotToStores(
      savedContest({ baseYear: 2023, countryOdds: [['SE', 90, 80]] }),
      contest as never,
      false,
      options,
    );

    const loaded = oddsOf(['SE', 'FI', 'IE']);

    // Saved again, then opened later with the app on another edition.
    const resaved = { ...buildContestSnapshotFromStores(), _id: 's2' } as never;

    await openEdition('2026');
    await applyContestSnapshotToStores(
      resaved,
      contest as never,
      false,
      options,
    );

    expect(oddsOf(['SE', 'FI', 'IE'])).toEqual(loaded);
    expect(loaded.SE).toEqual({ juryOdds: 90, televoteOdds: 80 });
  });

  it('switches the series too (a Junior contest opened over Eurovision)', async () => {
    await applyContestSnapshotToStores(
      savedContest({ baseYear: 2025, contestType: 'jesc' }),
      contest as never,
      false,
      options,
    );

    expect(useGeneralStore.getState().year).toBe('2025');
    expect(useGeneralStore.getState().settings.contestType).toBe('jesc');
    expect(buildContestSnapshotFromStores().setup.contestType).toBe('jesc');
  });

  it('goes back to Eurovision from a Junior edition for a Eurovision contest', async () => {
    const eurovisionContest = savedContest({ baseYear: 2023 });

    useGeneralStore.setState((state) => ({
      settings: { ...state.settings, contestType: 'jesc' },
    }));

    await applyContestSnapshotToStores(
      eurovisionContest,
      contest as never,
      false,
      options,
    );

    expect(useGeneralStore.getState().settings.contestType).toBe('esc');
    expect(buildContestSnapshotFromStores().setup.contestType).toBeUndefined();
  });

  it('leaves the edition alone when only the details are copied', async () => {
    await applyContestSnapshotToStores(
      savedContest({ baseYear: 2023 }),
      contest as never,
      false,
      { generalInfo: true, setup: false, simulation: false },
    );

    expect(useGeneralStore.getState().year).toBe('2026');
  });
});
