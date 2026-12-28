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
export const wonByAFinal = (country: SeasonCountries[string]) =>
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
  // Start fresh: the countries whose entry a national final decided.
  const reset = keepResults
    ? []
    : Object.entries(source.season.countries)
        .filter(([, country]) => wonByAFinal(country))
        .map(([code]) => code);

  /** The main contest sings the stand-ins instead of the winners. */
  const withStandIns = (snapshot: ContestSnapshot): ContestSnapshot => {
    const songs = { ...(snapshot.setup.entrySongs ?? {}) };

    for (const code of reset) {
      const entry = standIns[code]?.entry;

      if (entry) songs[code] = entry;
      else delete songs[code];
    }

    return { ...snapshot, setup: { ...snapshot.setup, entrySongs: songs } };
  };

  const contests: DeviceContest[] = source.contests.map((contest) => {
    const { simulation, ...rest } = contest.snapshot;
    // Images are the source owner's uploads: the copy goes without them.
    const {
      logoUrl: _logo,
      logoDisplay: _display,
      bannerUrl: _banner,
      ...meta
    } = contest.meta;

    void _logo;
    void _display;
    void _banner;

    const kept = (
      keepResults && simulation ? { ...rest, simulation } : rest
    ) as ContestSnapshot;

    return {
      id: idOf(contest.id)!,
      seasonId,
      role: contest.role,
      meta,
      snapshot:
        contest.role === 'main' && reset.length > 0 ? withStandIns(kept) : kept,
      pending: true,
      savedAt: now,
    };
  });

  const countries: SeasonCountries = {};

  for (const [code, country] of Object.entries(source.season.countries)) {
    const contestId = idOf(country.contestId);
    const next = { ...country, ...(contestId ? { contestId } : {}) };

    if (!contestId) delete next.contestId;
    if (reset.includes(code)) {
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
