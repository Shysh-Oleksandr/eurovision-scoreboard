import fs from 'node:fs';
import path from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Year } from '@/config';
import { computeCurrentSetupFingerprint } from '@/helpers/contestFingerprint';
import {
  applyContestSnapshotToStores,
  buildContestSnapshotFromStores,
} from '@/helpers/contestSnapshot';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { defaultJurySize } from '@/state/scoreboard/votingData';
import { pickJurySize } from '@/state/useJurySize';

/*
 * The Voting data's jury size (docs/voting-data.md §6): saved with the
 * contest only when it isn't the default for the contest's year.
 */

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

const setYear = (contestYear: string) =>
  useGeneralStore.setState((state) => ({
    year: contestYear as Year,
    settings: { ...state.settings, contestType: 'esc', contestYear },
  }));

const effective = () => {
  const { contestType, contestYear } = useGeneralStore.getState().settings;

  return (
    useCountriesStore.getState().jurySize ??
    defaultJurySize(contestType, contestYear)
  );
};

const load = async (setup: Record<string, unknown>) =>
  applyContestSnapshotToStores(
    {
      ...buildContestSnapshotFromStores(),
      setup: {
        ...buildContestSnapshotFromStores().setup,
        ...setup,
        baseYear: 2025,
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
    { _id: 'c1', name: 'Test', year: 2025, hostingCountryCode: 'CH' } as never,
    false,
    { generalInfo: true, setup: true, simulation: false },
  );

describe('jury size', () => {
  beforeEach(async () => {
    serveLineupFiles();
    setYear('2025');
    await useCountriesStore.getState().updateCountriesForYear('2025' as Year);
  });

  it('is saved only when picked, and comes back with the contest', async () => {
    expect(buildContestSnapshotFromStores().setup.jurySize).toBeUndefined();

    pickJurySize(3);
    expect(buildContestSnapshotFromStores().setup.jurySize).toBe(3);

    // The year's default is stored as none.
    pickJurySize(5);
    expect(useCountriesStore.getState().jurySize).toBeUndefined();
    expect(buildContestSnapshotFromStores().setup.jurySize).toBeUndefined();

    useCountriesStore.getState().setJurySize(undefined);
    await load({ jurySize: 3 });
    expect(useCountriesStore.getState().jurySize).toBe(3);
  });

  it('drops invalid sizes and never keeps the previous contest’s', async () => {
    for (const value of [0, 11, 3.5, '7']) {
      useCountriesStore.getState().setJurySize(8);
      await load({ jurySize: value });
      expect(useCountriesStore.getState().jurySize).toBeUndefined();
    }

    useCountriesStore.getState().setJurySize(8);
    await load({ jurySize: undefined });
    expect(useCountriesStore.getState().jurySize).toBeUndefined();
  });

  it('follows the year on the default, and a picked size stays', () => {
    expect(effective()).toBe(5);
    // Next year moves the year in place (applyNextYear).
    setYear('2026');
    expect(effective()).toBe(7);

    setYear('2025');
    pickJurySize(9);
    setYear('2026');
    expect(effective()).toBe(9);
  });

  it('resets with a new edition', async () => {
    pickJurySize(9);
    await useCountriesStore.getState().updateCountriesForYear('2024' as Year);
    expect(useCountriesStore.getState().jurySize).toBeUndefined();
  });

  it('changes the setup fingerprint (the contest has unsaved changes)', () => {
    const before = computeCurrentSetupFingerprint();

    pickJurySize(9);
    expect(computeCurrentSetupFingerprint()).not.toBe(before);

    pickJurySize(5);
    expect(computeCurrentSetupFingerprint()).toBe(before);
  });
});
