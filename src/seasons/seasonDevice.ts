import type { SeasonDevice } from './seasonSync';
import type { DeviceContest, DeviceSeason } from './types';

import {
  getDB,
  SEASON_CONTESTS_STORE_NAME,
  SEASONS_STORE_NAME,
} from '@/helpers/indexedDB';

/*
 * Seasons on this device (IndexedDB `seasons` and `seasonContests`, website
 * and apps): signed out the only copy, signed in the copy saved first and
 * synced after (`seasonSync.ts`). Without IndexedDB (private browsing in old
 * Safari) reads come back empty and writes throw, so a save says it failed.
 */
export const idbSeasonDevice: SeasonDevice = {
  getSeason: async (id) => {
    try {
      return (await (await getDB()).get(SEASONS_STORE_NAME, id)) as
        | DeviceSeason
        | undefined;
    } catch {
      return undefined;
    }
  },
  putSeason: async (season) => {
    await (await getDB()).put(SEASONS_STORE_NAME, season);
  },
  deleteSeason: async (id) => {
    await (await getDB()).delete(SEASONS_STORE_NAME, id);
  },
  listSeasons: async () => {
    try {
      return (await (
        await getDB()
      ).getAll(SEASONS_STORE_NAME)) as DeviceSeason[];
    } catch {
      return [];
    }
  },
  getContest: async (id) => {
    try {
      return (await (await getDB()).get(SEASON_CONTESTS_STORE_NAME, id)) as
        | DeviceContest
        | undefined;
    } catch {
      return undefined;
    }
  },
  putContest: async (contest) => {
    await (await getDB()).put(SEASON_CONTESTS_STORE_NAME, contest);
  },
  deleteContest: async (id) => {
    await (await getDB()).delete(SEASON_CONTESTS_STORE_NAME, id);
  },
  listContests: async (seasonId) => {
    try {
      const db = await getDB();

      return (
        seasonId
          ? await db.getAllFromIndex(
              SEASON_CONTESTS_STORE_NAME,
              'seasonId',
              seasonId,
            )
          : await db.getAll(SEASON_CONTESTS_STORE_NAME)
      ) as DeviceContest[];
    } catch {
      return [];
    }
  },
};

/** Logout: the account's seasons leave this device; device seasons stay. */
export const clearAccountSeasonsFromDevice = async () => {
  const { isLocalId } = await import('./types');
  const seasons = await idbSeasonDevice.listSeasons();
  const contests = await idbSeasonDevice.listContests();

  await Promise.all([
    ...seasons
      .filter((s) => !isLocalId(s.id))
      .map((s) => idbSeasonDevice.deleteSeason(s.id).catch(() => undefined)),
    ...contests
      .filter((c) => !isLocalId(c.seasonId))
      .map((c) => idbSeasonDevice.deleteContest(c.id).catch(() => undefined)),
  ]);
};
