import type { LogoDisplay } from '@/contestLogo/model';
import type { SeasonCountries } from '@/seasons/types';

export interface ContestCreator {
  _id: string;
  username: string;
  name?: string;
  country?: string;
  avatarUrl?: string;
  createdAt?: string;
}

export interface ContestGroupSummary {
  _id: string;
  name: string;
}

export interface Contest {
  _id: string;
  userId: string;
  groupId?: string;
  group?: ContestGroupSummary | null;
  themeId?: string;
  standardThemeId?: string;
  name: string;
  description?: string;
  venue?: string;
  hosts?: string;
  logoUrl?: string;
  /**
   * How the scoreboard draws the logo. Unset with a `logoUrl`: that's the
   * library card's banner (`bannerOf`, docs/contest-logo.md §1).
   */
  logoDisplay?: LogoDisplay;
  /** The banner of a contest that has a logo too. */
  bannerUrl?: string;
  isPublic: boolean;
  /** A real show's lineup (a national final) or a fictional contest; unset for older contests. */
  kind?: 'real' | 'fictional';
  year?: number;
  hostingCountryCode: string;
  likes: number;
  saves: number;
  snapshotId: string;
  createdAt: string;
  updatedAt: string;
  creator?: ContestCreator;

  // Derived metadata from snapshot
  stageNames: string[];
  customPointsSystem?: Array<number>;
  juryPointsSystem?: Array<number>;
  televotePointsSystem?: Array<number>;
  totalParticipants: number;
  grandFinalParticipants: number;
  customEntriesCount: number;
  isSimulationStarted: boolean;
  winner?: {
    code: string;
    name?: string;
    flag?: string;
  };
  /** Set when the host is a custom entry: its name and flag at save time. */
  host?: {
    code: string;
    name: string;
    flag?: string;
  };
  /** The season it belongs to (seasons, ADR 0001). */
  seasonId?: string;
  seasonRole?: 'main' | 'national-final';
  /** The stage the simulation is on (0-based); unset before it starts. */
  currentStageIndex?: number;
  /** `GET /contests/me` only, on a season's main contest: the season it stands for. */
  season?: ContestSeasonListing;
}

/** A season as the fan's contest list carries it on its main contest. */
export interface ContestSeasonListing {
  _id: string;
  name: string;
  year: number;
  description?: string;
  logoUrl?: string;
  isPublic: boolean;
  mainContestId: string;
  openContestId?: string;
  countries: SeasonCountries;
  updatedAt?: string;
  nationalFinals: Array<{
    _id: string;
    name: string;
    winner?: { code: string; name?: string; flag?: string };
    currentStageIndex?: number;
    stageCount: number;
    updatedAt?: string;
  }>;
}

export interface ContestListResponse {
  contests: Contest[];
  total: number;
  page: number;
  totalPages: number;
}

export interface ContestState {
  likedIds: string[];
  savedIds: string[];
  quickSelectedIds: string[];
}
