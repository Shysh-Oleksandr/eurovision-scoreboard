import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createSeasonSync, type SeasonDevice } from './seasonSync';
import type {
  ContestSeason,
  DeviceContest,
  DeviceSeason,
  SeasonContestMeta,
} from './types';

import { ApiError, NetworkError } from '@/api/client';
import type { ContestSnapshot } from '@/types/contestSnapshot';

/*
 * Spec §3: a copy on the device first, synced to the account in the
 * background when signed in; a save made on an older version asks instead of
 * overwriting; device seasons upload on sign-in, past the limit the rest
 * stay, and a device copy goes only after its upload succeeded.
 */

const memoryDevice = () => {
  const seasons = new Map<string, DeviceSeason>();
  const contests = new Map<string, DeviceContest>();
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
  const device: SeasonDevice = {
    getSeason: async (id) =>
      seasons.has(id) ? clone(seasons.get(id)!) : undefined,
    putSeason: async (s) => {
      seasons.set(s.id, clone(s));
    },
    deleteSeason: async (id) => {
      seasons.delete(id);
    },
    listSeasons: async () => [...seasons.values()].map(clone),
    getContest: async (id) =>
      contests.has(id) ? clone(contests.get(id)!) : undefined,
    putContest: async (c) => {
      contests.set(c.id, clone(c));
    },
    deleteContest: async (id) => {
      contests.delete(id);
    },
    listContests: async (seasonId) =>
      [...contests.values()]
        .filter((c) => !seasonId || c.seasonId === seasonId)
        .map(clone),
  };

  return { device, seasons, contests };
};

const meta = (name: string): SeasonContestMeta => ({
  name,
  year: 2027,
  hostingCountryCode: 'AT',
  standardThemeId: '2026',
});

const snapshot = (marker: string) =>
  ({
    setup: { baseYear: 2027, stages: [], marker },
  } as unknown as ContestSnapshot);

const season = (
  id: string,
  over: Partial<ContestSeason> = {},
): ContestSeason => ({
  _id: id,
  name: 'Eurovision 2027 season',
  year: 2027,
  isPublic: false,
  mainContestId: `${id}-main`,
  countries: { SE: { selection: 'internal', entrySource: 'made-up' } },
  contests: [],
  ...over,
});

const conflict = (updatedAt: string) =>
  new ApiError(409, { code: 'season_conflict', updatedAt });

let clock = 0;
const now = () => new Date(Date.UTC(2027, 0, 10, 14, 0, (clock += 1)));

const fakeApi = () => ({
  saveContest: vi.fn<
    (id: string, body: unknown) => Promise<{ _id: string; updatedAt: string }>
  >(async (id) => ({
    _id: id,
    updatedAt: `2027-01-10T15:00:0${(clock += 1) % 10}.000Z`,
  })),
  update: vi.fn(async (id: string, body: any) => ({
    ...season(id),
    ...body,
    updatedAt: '2027-01-10T16:00:00.000Z',
  })),
  create: vi.fn(async (body: any) => ({
    ...season(`srv-${body.name}`),
    name: body.name,
    mainContestId: `srv-${body.name}-main`,
    countries: Object.fromEntries(
      (body.nationalFinals ?? []).map((f: any) => [
        f.countryCode,
        {
          selection: 'national-final',
          contestId: `srv-${body.name}-${f.countryCode}`,
          entrySource: 'season',
        },
      ]),
    ),
    contests: [
      { _id: `srv-${body.name}-main`, updatedAt: '2027-01-10T17:00:00.000Z' },
      ...(body.nationalFinals ?? []).map((f: any) => ({
        _id: `srv-${body.name}-${f.countryCode}`,
        updatedAt: '2027-01-10T17:00:00.000Z',
      })),
    ],
    updatedAt: '2027-01-10T17:00:00.000Z',
  })),
  getContest: vi.fn(async (id: string) => ({
    contest: {
      _id: id,
      name: 'Theirs',
      year: 2027,
      hostingCountryCode: 'AT',
      standardThemeId: '2026',
      updatedAt: '2027-01-10T13:52:00.000Z',
    },
    snapshot: snapshot('theirs'),
  })),
  get: vi.fn(async (id: string) => ({
    ...season(id),
    name: 'Theirs',
    updatedAt: '2027-01-10T13:52:00.000Z',
  })),
});

describe('season sync', () => {
  let mem: ReturnType<typeof memoryDevice>;
  let api: ReturnType<typeof fakeApi>;
  let signedIn: boolean;
  let sync: ReturnType<typeof createSeasonSync>;

  const saveMelfest = (marker: string) =>
    sync.saveContest({
      id: 'c-melfest',
      seasonId: 's1',
      role: 'national-final',
      meta: meta('Melodifestivalen 2027'),
      snapshot: snapshot(marker),
    });

  beforeEach(async () => {
    mem = memoryDevice();
    api = fakeApi();
    signedIn = true;
    sync = createSeasonSync({
      device: mem.device,
      api: api as any,
      signedIn: () => signedIn,
      now,
    });
    await mem.device.putContest({
      id: 'c-melfest',
      seasonId: 's1',
      role: 'national-final',
      meta: meta('Melodifestivalen 2027'),
      snapshot: snapshot('as on the account'),
      serverUpdatedAt: '2027-01-10T14:05:00.000Z',
      pending: false,
      savedAt: '2027-01-10T14:05:00.000Z',
    });
  });

  it('keeps a save on the device at once, before any request', async () => {
    await saveMelfest('heat 1 over');

    expect(mem.contests.get('c-melfest')).toMatchObject({
      pending: true,
      snapshot: snapshot('heat 1 over'),
      serverUpdatedAt: '2027-01-10T14:05:00.000Z',
    });
    expect(api.saveContest).not.toHaveBeenCalled();
  });

  it('sends saves made before a sync as one request, the latest, on the version it saw', async () => {
    await saveMelfest('heat 1 over');
    await saveMelfest('heat 2 over');
    await saveMelfest('heat 3 over');

    const result = await sync.flush();

    expect(api.saveContest).toHaveBeenCalledTimes(1);
    expect(api.saveContest).toHaveBeenCalledWith(
      'c-melfest',
      expect.objectContaining({
        name: 'Melodifestivalen 2027',
        snapshot: snapshot('heat 3 over'),
        baseUpdatedAt: '2027-01-10T14:05:00.000Z',
      }),
    );
    expect(result).toMatchObject({ saved: 1, conflict: null, offline: false });
    const stored = mem.contests.get('c-melfest')!;

    expect(stored.pending).toBe(false);
    expect(stored.serverUpdatedAt).toBe(
      (await api.saveContest.mock.results[0].value).updatedAt,
    );
  });

  it('sends a save made while a sync is under way right after it', async () => {
    let release!: () => void;

    api.saveContest.mockImplementationOnce(
      (id: string) =>
        new Promise((resolve) => {
          release = () =>
            resolve({ _id: id, updatedAt: '2027-01-10T15:00:00.000Z' });
        }),
    );
    await saveMelfest('heat 1 over');
    const flushing = sync.flush();

    await vi.waitFor(() => expect(api.saveContest).toHaveBeenCalledTimes(1));

    await saveMelfest('heat 2 over');
    release();
    await flushing;

    expect(api.saveContest).toHaveBeenCalledTimes(2);
    expect(api.saveContest.mock.calls[1][1]).toMatchObject({
      snapshot: snapshot('heat 2 over'),
      baseUpdatedAt: '2027-01-10T15:00:00.000Z',
    });
    expect(mem.contests.get('c-melfest')!.pending).toBe(false);
  });

  it('loses nothing offline: the save waits for the next sync', async () => {
    api.saveContest.mockRejectedValueOnce(new NetworkError());
    await saveMelfest('heat 1 over');

    expect(await sync.flush()).toMatchObject({ saved: 0, offline: true });
    expect(mem.contests.get('c-melfest')!.pending).toBe(true);

    expect(await sync.flush()).toMatchObject({ saved: 1, offline: false });
    expect(mem.contests.get('c-melfest')!.pending).toBe(false);
  });

  it('stops a save made on an older version and asks, keeping this device’s copy', async () => {
    api.saveContest.mockRejectedValueOnce(conflict('2027-01-10T14:52:00.000Z'));
    await saveMelfest('heat 1 over');

    const result = await sync.flush();

    expect(result.conflict).toEqual({
      kind: 'contest',
      id: 'c-melfest',
      seasonId: 's1',
      theirUpdatedAt: '2027-01-10T14:52:00.000Z',
    });
    expect(mem.contests.get('c-melfest')).toMatchObject({
      pending: true,
      snapshot: snapshot('heat 1 over'),
    });

    // Asked, not retried behind the fan's back.
    await sync.flush();
    expect(api.saveContest).toHaveBeenCalledTimes(1);
  });

  it('Keep this one: saves over the newer version', async () => {
    api.saveContest.mockRejectedValueOnce(conflict('2027-01-10T14:52:00.000Z'));
    await saveMelfest('heat 1 over');
    const { conflict: asked } = await sync.flush();

    await sync.keepMine(asked!);

    expect(api.saveContest).toHaveBeenLastCalledWith(
      'c-melfest',
      expect.objectContaining({
        snapshot: snapshot('heat 1 over'),
        baseUpdatedAt: '2027-01-10T14:52:00.000Z',
      }),
    );
    expect(mem.contests.get('c-melfest')!.pending).toBe(false);
  });

  it('Load the newer one: replaces this device’s copy with the account’s', async () => {
    api.saveContest.mockRejectedValueOnce(conflict('2027-01-10T14:52:00.000Z'));
    await saveMelfest('heat 1 over');
    const { conflict: asked } = await sync.flush();

    const newer = await sync.takeTheirs(asked!);

    expect(newer).toMatchObject({
      id: 'c-melfest',
      snapshot: snapshot('theirs'),
      pending: false,
      serverUpdatedAt: '2027-01-10T13:52:00.000Z',
    });
    expect(mem.contests.get('c-melfest')!.snapshot).toEqual(snapshot('theirs'));
    await sync.flush();
    expect(api.saveContest).toHaveBeenCalledTimes(1);
  });

  it('syncs the season record the same way', async () => {
    await mem.device.putSeason({
      id: 's1',
      season: season('s1'),
      serverUpdatedAt: '2027-01-10T14:00:00.000Z',
      pending: false,
      savedAt: '2027-01-10T14:00:00.000Z',
    });
    await sync.saveSeason(season('s1', { name: 'My 2027' }));

    await sync.flush();

    expect(api.update).toHaveBeenCalledWith(
      's1',
      expect.objectContaining({
        name: 'My 2027',
        countries: season('s1').countries,
        baseUpdatedAt: '2027-01-10T14:00:00.000Z',
      }),
    );
    expect(mem.seasons.get('s1')).toMatchObject({
      pending: false,
      serverUpdatedAt: '2027-01-10T16:00:00.000Z',
    });
  });

  it('keeps device seasons to the device: they upload whole, on sign-in', async () => {
    await sync.saveContest({
      id: 'local-main',
      seasonId: 'local-s',
      role: 'main',
      meta: meta('Eurovision 2027'),
      snapshot: snapshot('main'),
    });

    expect(await sync.flush()).toMatchObject({ saved: 0 });
    expect(api.saveContest).not.toHaveBeenCalled();
  });

  it('sends nothing while signed out', async () => {
    signedIn = false;
    await saveMelfest('heat 1 over');

    expect(await sync.flush()).toMatchObject({ saved: 0 });
    expect(api.saveContest).not.toHaveBeenCalled();
    expect(mem.contests.get('c-melfest')!.pending).toBe(true);
  });

  describe('signing in with seasons on the device', () => {
    const putDeviceSeason = async (name: string, finals: string[] = []) => {
      const id = `local-${name}`;

      await mem.device.putSeason({
        id,
        season: season(id, {
          name,
          mainContestId: `${id}-main`,
          openContestId: `${id}-${finals[0] ?? 'main'}`,
          countries: Object.fromEntries(
            finals.map((code) => [
              code,
              {
                selection: 'national-final',
                contestId: `${id}-${code}`,
                entrySource: 'season',
              },
            ]),
          ),
        }),
        pending: true,
        savedAt: '2027-01-09T10:00:00.000Z',
      });
      await mem.device.putContest({
        id: `${id}-main`,
        seasonId: id,
        role: 'main',
        meta: meta(`${name} main`),
        snapshot: snapshot(`${name} main`),
        pending: true,
        savedAt: '2027-01-09T10:00:00.000Z',
      });
      for (const code of finals) {
        await mem.device.putContest({
          id: `${id}-${code}`,
          seasonId: id,
          role: 'national-final',
          meta: meta(`${name} ${code}`),
          snapshot: snapshot(`${name} ${code}`),
          pending: true,
          savedAt: '2027-01-09T10:00:00.000Z',
        });
      }
    };

    it('uploads each with its contests, then removes the device copies', async () => {
      await putDeviceSeason('A', ['SE', 'NO']);
      await putDeviceSeason('B');

      const result = await sync.uploadDeviceSeasons();

      expect(result).toMatchObject({ uploaded: 2, keptOnDevice: 0 });
      expect(api.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'A',
          mainContest: expect.objectContaining({
            name: 'A main',
            snapshot: snapshot('A main'),
          }),
          nationalFinals: [
            expect.objectContaining({
              countryCode: 'SE',
              contest: expect.objectContaining({ snapshot: snapshot('A SE') }),
            }),
            expect.objectContaining({
              countryCode: 'NO',
              contest: expect.objectContaining({ snapshot: snapshot('A NO') }),
            }),
          ],
        }),
      );
      expect([...mem.seasons.keys()].sort()).toEqual(['srv-A', 'srv-B']);
      expect(
        [...mem.contests.keys()].filter((k) => k.startsWith('local-')),
      ).toEqual([]);
      expect(mem.contests.get('srv-A-SE')).toMatchObject({
        seasonId: 'srv-A',
        snapshot: snapshot('A SE'),
        pending: false,
        serverUpdatedAt: '2027-01-10T17:00:00.000Z',
      });
      expect(result.idMap).toMatchObject({
        'local-A': 'srv-A',
        'local-A-main': 'srv-A-main',
        'local-A-SE': 'srv-A-SE',
      });
      // Where the fan left it, on the account's ids.
      expect(mem.seasons.get('srv-A')!.season.openContestId).toBe('srv-A-SE');
    });

    it('keeps the rest on the device past the account’s limit', async () => {
      await putDeviceSeason('A');
      await putDeviceSeason('B');
      api.create.mockRejectedValueOnce(
        new ApiError(403, { code: 'season_limit', limit: 50 }),
      );

      const result = await sync.uploadDeviceSeasons();

      expect(result).toMatchObject({ uploaded: 0, keptOnDevice: 2, limit: 50 });
      expect(api.create).toHaveBeenCalledTimes(1);
      expect([...mem.seasons.keys()].sort()).toEqual(['local-A', 'local-B']);
    });

    it('removes a device copy only after its upload succeeded', async () => {
      await putDeviceSeason('A', ['SE']);
      api.create.mockRejectedValueOnce(new NetworkError());

      const result = await sync.uploadDeviceSeasons();

      expect(result).toMatchObject({ uploaded: 0, keptOnDevice: 1 });
      expect(mem.seasons.has('local-A')).toBe(true);
      expect(mem.contests.has('local-A-SE')).toBe(true);
    });
  });
});
