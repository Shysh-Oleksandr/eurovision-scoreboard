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
