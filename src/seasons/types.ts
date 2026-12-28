import type { Contest } from '@/types/contest';
import type { ContestSnapshot } from '@/types/contestSnapshot';

/*
 * Seasons (GLOSSARY "Seasons", .scratch/seasons/spec.md, ADR 0001): a thin
 * record over ordinary contests, one main contest and the national finals
 * leading up to it. In code `ContestSeason`: `season.ts` belongs to the
 * winter effects. Backend: `douze-points-backend/src/seasons/`.
 */

/** How a country picks its entry for the main contest. */
export type SeasonSelection = 'internal' | 'national-final' | 'withdrawn';

/** Where a country's entry came from (spec §2, a country's song). */
export type EntrySource = 'season' | 'official' | 'edition' | 'made-up';

export interface SeasonEntry {
  artist?: string;
  song?: string;
  /** The national final's entry picked with "Send another entry". */
  sourceEntryCode?: string;
}

export interface SeasonCountry {
  selection: SeasonSelection;
  /** The country's national final (at most one): server or device id. */
  contestId?: string;
  /** The season's own choice; absent while the song is a stand-in. */
  entry?: SeasonEntry;
  entrySource: EntrySource;
}

export type SeasonCountries = Record<string, SeasonCountry>;

export type SeasonRole = 'main' | 'national-final';

/** What the row, card and board show of one of a season's contests. */
export interface SeasonContestSummary {
  _id: string;
  name: string;
  year?: number;
  seasonRole: SeasonRole;
  hostingCountryCode: string;
  host?: Contest['host'];
  logoUrl?: string;
  stageNames: string[];
  /** The stage the simulation is on (0-based); unset before it starts. */
  currentStageIndex?: number;
  isSimulationStarted: boolean;
  winner?: Contest['winner'];
  standardThemeId?: string;
  themeId?: string;
  updatedAt?: string;
}

/** A copy's source: "Based on <name> by <username>" (Phase 4). */
export interface SeasonBasedOn {
  seasonId: string;
  userId: string;
  /** Absent once the source is deleted. */
  name?: string;
  username?: string;
}

/** A season as the API returns it (every route), and as the device keeps it. */
export interface ContestSeason {
  _id: string;
  /** The owner (absent on device seasons). */
  userId?: string;
  name: string;
  year: number;
  description?: string;
  logoUrl?: string;
  isPublic: boolean;
  kind?: 'real' | 'fictional';
  mainContestId: string;
  /** The contest last open in the season: where Open on its card goes. */
  openContestId?: string;
  countries: SeasonCountries;
  updatedAt?: string;
  createdAt?: string;
  contests: SeasonContestSummary[];
  /** Public seasons: how many fans liked and saved it. */
  likes?: number;
  saves?: number;
  /** Someone else's season: its creator's public profile. */
  creator?: {
    _id: string;
    username: string;
    name?: string;
    avatarUrl?: string;
  };
  /** A copy of someone's public season. */
  basedOn?: SeasonBasedOn;
}

/** A device id: a season or contest that has never reached the account. */
export const LOCAL_ID_PREFIX = 'local-';
export const isLocalId = (id: string | undefined | null): boolean =>
  !!id && id.startsWith(LOCAL_ID_PREFIX);

/**
 * What a contest needs besides its snapshot to be saved and loaded:
 * the fields `applyContestSnapshotToStores` and `PATCH /contests/:id` read.
 */
export type SeasonContestMeta = Pick<
  Contest,
  | 'name'
  | 'description'
  | 'year'
  | 'hostingCountryCode'
  | 'standardThemeId'
  | 'themeId'
  | 'logoUrl'
  | 'logoDisplay'
  | 'bannerUrl'
  | 'kind'
>;

/** A season contest's copy on the device (IndexedDB `seasonContests`). */
export interface DeviceContest {
  id: string;
  seasonId: string;
  role: SeasonRole;
  meta: SeasonContestMeta;
  snapshot: ContestSnapshot;
  /** The account's version this copy is based on; none for device contests. */
  serverUpdatedAt?: string;
  /** Newer than the account's copy: still to sync. */
  pending: boolean;
  /** When this copy was written (ISO). */
  savedAt: string;
}

/** A season's copy on the device (IndexedDB `seasons`). */
export interface DeviceSeason {
  id: string;
  season: ContestSeason;
  serverUpdatedAt?: string;
  pending: boolean;
  savedAt: string;
}
