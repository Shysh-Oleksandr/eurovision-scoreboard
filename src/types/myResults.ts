import type { LogoDisplay } from '@/contestLogo/model';
import type { ContestType } from '@/data/contestTypes';

/**
 * `GET /contests/me/results`: every result of the signed-in fan's finished
 * contests, what History's Yours works everything out from (docs/history.md
 * §13; backend `contests/my-results.ts`).
 */
export type MyResultRow = {
  code: string;
  /** Jury + televote. */
  points: number;
  /** Absent on contests saved before stats version 2. */
  jury?: number;
  televote?: number;
};

export type MyResultStage = {
  stageId: string;
  name: string;
  /** Board order: place = index + 1. */
  results: { code: string; points: number }[];
};

export type MyContestResult = {
  id: string;
  name: string;
  year?: number;
  createdAt?: string;
  groupId?: string;
  contestType?: ContestType;
  /** The edition it was built from; `year` is what the fan calls it. */
  baseYear?: number;
  hostingCountryCode: string;
  host?: { code: string; name: string; flag?: string };
  description?: string;
  venue?: string;
  /** The presenters. */
  hosts?: string;
  isPublic: boolean;
  logoUrl?: string;
  logoDisplay?: LogoDisplay;
  bannerUrl?: string;
  standardThemeId?: string;
  /** A custom theme's colours; unset when the theme was deleted. */
  themeHue?: number;
  themeShade?: number;
  winnerCode: string;
  participantCodes: string[];
  /** The final in board order: place = index + 1. */
  gfResults: MyResultRow[];
  /** Stages before the final; unset when unknown. */
  semiResults?: MyResultStage[];
  gfVotingMode?: string;
};

export type MyCustomEntry = { code: string; name: string; flag: string };

export type MyResultsResponse = {
  contests: MyContestResult[];
  customEntries: MyCustomEntry[];
};

/** `GET /contests/users/:userId/results`: another fan's public contests. */
export type FanResultsResponse = MyResultsResponse & {
  owner: { _id: string; name: string; avatarUrl?: string };
  /** The groups these contests are in. */
  groups: { _id: string; name: string }[];
};
