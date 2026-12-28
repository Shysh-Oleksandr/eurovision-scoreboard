import {
  conflictUpdatedAt,
  contestBody,
  seasonErrorData,
  seasonErrorKind,
  type SeasonApi,
} from './seasonApi';
import {
  isLocalId,
  type ContestSeason,
  type DeviceContest,
  type DeviceSeason,
  type SeasonContestMeta,
  type SeasonRole,
} from './types';

import { contestImages } from '@/contestLogo/model';
import type { ContestSnapshot } from '@/types/contestSnapshot';

/*
 * The device copy and its sync (spec §3). Every save lands on the device
 * first (IndexedDB, website and apps, offline too) and is marked pending;
 * `flush` sends what's pending when signed in, one request per contest or
 * season however many saves came before, each on the version it last saw.
 * A save made on an older version stops and becomes a conflict the fan
 * answers ("Load the newer one" / "Keep this one"); nothing merges.
 * Device seasons (`local-…` ids, made signed out) never sync piece by piece:
 * `uploadDeviceSeasons` sends each whole once signed in.
 */

/** IndexedDB in the app (`seasonDevice.ts`), a Map in tests. */
export interface SeasonDevice {
  getSeason(id: string): Promise<DeviceSeason | undefined>;
  putSeason(season: DeviceSeason): Promise<void>;
  deleteSeason(id: string): Promise<void>;
  listSeasons(): Promise<DeviceSeason[]>;
  getContest(id: string): Promise<DeviceContest | undefined>;
  putContest(contest: DeviceContest): Promise<void>;
  deleteContest(id: string): Promise<void>;
  listContests(seasonId?: string): Promise<DeviceContest[]>;
}

export type SyncApi = Pick<
  SeasonApi,
  'saveContest' | 'update' | 'create' | 'getContest' | 'get'
>;

export interface SyncConflict {
  kind: 'contest' | 'season';
  id: string;
  seasonId: string;
  /** The account's newer version. */
  theirUpdatedAt?: string;
}

export interface FlushResult {
  saved: number;
  conflict: SyncConflict | null;
  /** Couldn't reach the account: what's pending waits for the next flush. */
  offline: boolean;
}

export interface UploadResult {
  uploaded: number;
  keptOnDevice: number;
  /** The account's limit when it stopped the upload. */
  limit?: number;
  /** Device ids → account ids, seasons and contests. */
  idMap: Record<string, string>;
}

export interface SaveContestInput {
  id: string;
  seasonId: string;
  role: SeasonRole;
  meta: SeasonContestMeta;
  snapshot: ContestSnapshot;
}

const seasonBody = (season: ContestSeason) => ({
  name: season.name,
  year: season.year,
  description: season.description ?? '',
  ...(season.kind ? { kind: season.kind } : {}),
  countries: season.countries,
  ...(season.openContestId && !isLocalId(season.openContestId)
    ? { openContestId: season.openContestId }
    : {}),
});

export function createSeasonSync({
  device,
  api,
  signedIn,
  now = () => new Date(),
}: {
  device: SeasonDevice;
  api: SyncApi;
  signedIn: () => boolean;
  now?: () => Date;
}) {
  /** Items waiting for the fan's answer; never retried until then. */
  const conflicts = new Map<string, SyncConflict>();
  let running: Promise<FlushResult> | null = null;
  let again = false;

  const stamp = () => now().toISOString();

  const saveContest = async (input: SaveContestInput) => {
    const previous = await device.getContest(input.id);
    const copy: DeviceContest = {
      ...input,
      serverUpdatedAt: previous?.serverUpdatedAt,
      pending: true,
      savedAt: stamp(),
    };

    await device.putContest(copy);

    return copy;
  };

  const saveSeason = async (season: ContestSeason) => {
    const previous = await device.getSeason(season._id);
    const copy: DeviceSeason = {
      id: season._id,
      season,
      serverUpdatedAt: previous?.serverUpdatedAt ?? season.updatedAt,
      pending: true,
      savedAt: stamp(),
    };

    await device.putSeason(copy);

    return copy;
  };

  /** Sends one contest; true when it reached the account. */
  const sendContest = async (copy: DeviceContest, base?: string) => {
    const saved = await api.saveContest(copy.id, {
      ...contestBody(copy.meta, copy.snapshot),
      ...(base ?? copy.serverUpdatedAt
        ? { baseUpdatedAt: base ?? copy.serverUpdatedAt }
        : {}),
    });
    const latest = await device.getContest(copy.id);

    // A save that came in meanwhile stays pending, now on the new version.
    await device.putContest({
      ...(latest ?? copy),
      serverUpdatedAt: saved.updatedAt,
      pending: !!latest && latest.savedAt !== copy.savedAt,
    });
  };

  const sendSeason = async (copy: DeviceSeason, base?: string) => {
    const saved = await api.update(copy.id, {
      ...seasonBody(copy.season),
      ...(base ?? copy.serverUpdatedAt
        ? { baseUpdatedAt: base ?? copy.serverUpdatedAt }
        : {}),
    });
    const latest = await device.getSeason(copy.id);

    await device.putSeason({
      ...(latest ?? copy),
      season: {
        ...(latest ?? copy).season,
        updatedAt: saved.updatedAt,
        contests: saved.contests ?? (latest ?? copy).season.contests,
      },
      serverUpdatedAt: saved.updatedAt,
      pending: !!latest && latest.savedAt !== copy.savedAt,
    });
  };

  const flushOnce = async (): Promise<FlushResult> => {
    const result: FlushResult = { saved: 0, conflict: null, offline: false };

    if (!signedIn()) return result;

    const seasons = (await device.listSeasons()).filter(
      (s) => s.pending && !isLocalId(s.id) && !conflicts.has(s.id),
    );
    const contests = (await device.listContests()).filter(
      (c) =>
        c.pending &&
        !isLocalId(c.id) &&
        !isLocalId(c.seasonId) &&
        !conflicts.has(c.id),
    );
    const jobs: Array<() => Promise<void>> = [
      ...seasons.map((s) => () => sendSeason(s)),
      ...contests.map((c) => () => sendContest(c)),
    ];
    const owners: SyncConflict[] = [
      ...seasons.map((s) => ({
        kind: 'season' as const,
        id: s.id,
        seasonId: s.id,
      })),
      ...contests.map((c) => ({
        kind: 'contest' as const,
        id: c.id,
        seasonId: c.seasonId,
      })),
    ];

    for (let i = 0; i < jobs.length; i += 1) {
      try {
        await jobs[i]();
        result.saved += 1;
      } catch (error) {
        const kind = seasonErrorKind(error);

        if (kind === 'conflict') {
          const asked = {
            ...owners[i],
            theirUpdatedAt: conflictUpdatedAt(error),
          };

          conflicts.set(asked.id, asked);
          result.conflict ??= asked;
        } else if (kind === 'network') {
          result.offline = true;
          break;
        }
        // Anything else stays pending for the next flush.
      }
    }

    return result;
  };

  /**
   * Sends what's pending. Concurrent calls share one run, and saves made
   * during a run are sent in another right after it.
   */
  const flush = async (): Promise<FlushResult> => {
    if (running) {
      again = true;

      return running;
    }

    running = (async () => {
      const total: FlushResult = { saved: 0, conflict: null, offline: false };

      do {
        again = false;
        const round = await flushOnce();

        total.saved += round.saved;
        total.conflict ??= round.conflict;
        total.offline ||= round.offline;
        if (round.offline) break;
        // Saves that landed during the round, now on their new version.
        const stillPending = (await device.listContests()).some(
          (c) =>
            c.pending &&
            !isLocalId(c.id) &&
            !isLocalId(c.seasonId) &&
            !conflicts.has(c.id),
        );

        if (stillPending && round.saved > 0) again = true;
      } while (again && signedIn());

      return total;
    })();

    try {
      return await running;
    } finally {
      running = null;
    }
  };

  /** "Keep this one": saves this device's copy over the newer version. */
  const keepMine = async (conflict: SyncConflict) => {
    conflicts.delete(conflict.id);
    if (conflict.kind === 'contest') {
      const copy = await device.getContest(conflict.id);

      if (copy) await sendContest(copy, conflict.theirUpdatedAt);
    } else {
      const copy = await device.getSeason(conflict.id);

      if (copy) await sendSeason(copy, conflict.theirUpdatedAt);
    }
  };

  /** "Load the newer one": this device's copy becomes the account's. */
  const takeTheirs = async (
    conflict: SyncConflict,
  ): Promise<DeviceContest | DeviceSeason | undefined> => {
    conflicts.delete(conflict.id);
    if (conflict.kind === 'contest') {
      const copy = await device.getContest(conflict.id);
      const { contest, snapshot } = await api.getContest(conflict.id);
      const newer: DeviceContest = {
        id: conflict.id,
        seasonId: copy?.seasonId ?? conflict.seasonId,
        role: copy?.role ?? 'national-final',
        meta: {
          name: contest.name,
          description: contest.description,
          year: contest.year,
          hostingCountryCode: contest.hostingCountryCode,
          standardThemeId: contest.standardThemeId,
          themeId: contest.themeId,
          ...contestImages(contest),
          kind: contest.kind,
        },
        snapshot,
        serverUpdatedAt: contest.updatedAt,
        pending: false,
        savedAt: stamp(),
      };

      await device.putContest(newer);

      return newer;
    }

    const season = await api.get(conflict.id);
    const newer: DeviceSeason = {
      id: conflict.id,
      season,
      serverUpdatedAt: season.updatedAt,
      pending: false,
      savedAt: stamp(),
    };

    await device.putSeason(newer);

    return newer;
  };

  /** Uploads one device season whole; its account ids. */
  const uploadOne = async (copy: DeviceSeason) => {
    const contests = await device.listContests(copy.id);
    const main = contests.find((c) => c.role === 'main');

    if (!main) throw new Error('A device season without its main contest');

    const finals = Object.entries(copy.season.countries).flatMap(
      ([countryCode, country]) => {
        const contest = contests.find(
          (c) => c.role === 'national-final' && c.id === country.contestId,
        );

        return contest ? [{ countryCode, contest }] : [];
      },
    );
    const created = await api.create({
      name: copy.season.name,
      year: copy.season.year,
      ...(copy.season.description
        ? { description: copy.season.description }
        : {}),
      ...(copy.season.kind ? { kind: copy.season.kind } : {}),
      countries: copy.season.countries,
      ...(copy.season.basedOn?.seasonId
        ? { basedOn: { seasonId: copy.season.basedOn.seasonId } }
        : {}),
      mainContest: contestBody(main.meta, main.snapshot),
      nationalFinals: finals.map((f) => ({
        countryCode: f.countryCode,
        contest: contestBody(f.contest.meta, f.contest.snapshot),
      })),
    });

    const idMap: Record<string, string> = {
      [copy.id]: created._id,
      [main.id]: created.mainContestId,
    };

    for (const f of finals) {
      const id = created.countries[f.countryCode]?.contestId;

      if (id) idMap[f.contest.id] = id;
    }
    const updatedAtOf = (id: string) =>
      created.contests?.find((c) => c._id === id)?.updatedAt;

    // The account's copies first, the device's go after.
    for (const contest of [main, ...finals.map((f) => f.contest)]) {
      const id = idMap[contest.id];

      await device.putContest({
        ...contest,
        id,
        seasonId: created._id,
        serverUpdatedAt: updatedAtOf(id),
        pending: false,
      });
    }
    await device.putSeason({
      id: created._id,
      season: {
        ...created,
        openContestId:
          idMap[copy.season.openContestId ?? ''] ?? created.mainContestId,
      },
      serverUpdatedAt: created.updatedAt,
      pending: false,
      savedAt: copy.savedAt,
    });
    for (const contest of contests) await device.deleteContest(contest.id);
    await device.deleteSeason(copy.id);

    return idMap;
  };

  /**
   * After sign-in: every device season goes to the account, oldest first.
   * Past the account's limit (or offline) the rest stay on the device.
   */
  const uploadDeviceSeasons = async (): Promise<UploadResult> => {
    const result: UploadResult = { uploaded: 0, keptOnDevice: 0, idMap: {} };

    if (!signedIn()) return result;

    const local = (await device.listSeasons())
      .filter((s) => isLocalId(s.id))
      .sort((a, b) => a.savedAt.localeCompare(b.savedAt));
    let stopped = false;

    for (const copy of local) {
      if (stopped) {
        result.keptOnDevice += 1;
        continue;
      }
      try {
        Object.assign(result.idMap, await uploadOne(copy));
        result.uploaded += 1;
      } catch (error) {
        result.keptOnDevice += 1;
        if (seasonErrorKind(error) === 'limit') {
          result.limit = seasonErrorData(error).limit;
          stopped = true;
        } else if (seasonErrorKind(error) === 'network') {
          stopped = true;
        }
      }
    }

    return result;
  };

  return {
    saveContest,
    saveSeason,
    flush,
    keepMine,
    takeTheirs,
    uploadDeviceSeasons,
    /** The conflicts still waiting for an answer. */
    pendingConflicts: () => [...conflicts.values()],
  };
}

export type SeasonSync = ReturnType<typeof createSeasonSync>;
