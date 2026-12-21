import { summaryFromSnapshot } from './seasonCountries';
import type {
  ContestSeason,
  DeviceContest,
  EntrySource,
  SeasonContestMeta,
  SeasonCountries,
  SeasonEntry,
  SeasonRole,
} from './types';

import type { ContestSnapshot } from '@/types/contestSnapshot';

/*
 * Your own copy of someone's public season (spec §4 Phase 4, §12), made in
 * the app: their season and contests become a device season of yours, which
 * saves and uploads like any device season. Pure: the caller reads their
 * contests and works out the stand-in songs.
 */

export interface CopySource {
  season: ContestSeason;
  contests: Array<{
    id: string;
    role: SeasonRole;
    meta: SeasonContestMeta;
    snapshot: ContestSnapshot;
  }>;
}

export interface CopyOptions {
  /** Keep their results; otherwise Start fresh. */
  keepResults: boolean;
  /**
   * Start fresh: the songs that stand in for national final winners (the
   * year's official entry, the edition's song or a made-up one).
   */
  standIns: Record<string, { entry?: SeasonEntry; source: EntrySource }>;
  newId: () => string;
  now: string;
}

/** A national final's winner chose this entry: Start fresh forgets it. */
const wonByAFinal = (country: SeasonCountries[string]) =>
  !!country.contestId &&
  country.entrySource === 'season' &&
  !!country.entry?.sourceEntryCode;

export const planSeasonCopy = (
  source: CopySource,
  { keepResults, standIns, newId, now }: CopyOptions,
): { season: ContestSeason; contests: DeviceContest[] } => {
  const seasonId = newId();
  const ids = new Map(source.contests.map((c) => [c.id, newId()]));
  const idOf = (id: string | undefined) => (id ? ids.get(id) : undefined);

  const contests: DeviceContest[] = source.contests.map((contest) => {
    const { simulation, ...rest } = contest.snapshot;
    // Logos are the source owner's uploads: the copy goes without them.
    const { logoUrl: _logo, ...meta } = contest.meta;

    void _logo;

    return {
      id: idOf(contest.id)!,
      seasonId,
      role: contest.role,
      meta,
      snapshot: (keepResults && simulation
        ? { ...rest, simulation }
        : rest) as ContestSnapshot,
      pending: true,
      savedAt: now,
    };
  });

  const countries: SeasonCountries = {};

  for (const [code, country] of Object.entries(source.season.countries)) {
    const contestId = idOf(country.contestId);
    const next = { ...country, ...(contestId ? { contestId } : {}) };

    if (!contestId) delete next.contestId;
    if (!keepResults && wonByAFinal(country)) {
      const standIn = standIns[code];

      delete next.entry;
      if (standIn?.entry) next.entry = standIn.entry;
      next.entrySource = standIn?.source ?? 'made-up';
    }
    countries[code] = next;
  }

  const { season } = source;
  const mainContestId = idOf(season.mainContestId)!;

  return {
    season: {
      _id: seasonId,
      name: season.name,
      year: season.year,
      ...(season.description ? { description: season.description } : {}),
      ...(season.kind ? { kind: season.kind } : {}),
      isPublic: false,
      mainContestId,
      openContestId: mainContestId,
      countries,
      createdAt: now,
      updatedAt: now,
      contests: contests.map((c) =>
        summaryFromSnapshot(c.id, c.role, c.meta, c.snapshot),
      ),
      basedOn: {
        seasonId: season._id,
        userId: season.userId ?? season.creator?._id ?? '',
        name: season.name,
        ...(season.creator?.username
          ? { username: season.creator.username }
          : {}),
      },
    },
    contests,
  };
};
