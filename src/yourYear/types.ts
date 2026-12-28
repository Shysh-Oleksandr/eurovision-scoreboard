import type { ContestType } from '@/data/contestTypes';

/**
 * "Your year in DouzePoints" (`.scratch/your-year/spec.md`): the shapes
 * `GET /your-year/:year` returns. Mirrors the backend's
 * `src/your-year/year-facts.ts` (`YEAR_FACTS_VERSION` 2) and
 * `label-rules.ts`.
 */

export type RecapTier = 'none' | 'basic' | 'full';

export type VotingMode =
  | 'JURY_AND_TELEVOTE'
  | 'JURY_ONLY'
  | 'TELEVOTE_ONLY'
  | 'COMBINED';

export interface YearFacts {
  version: number;
  year: number;
  tier: RecapTier;
  numbers: {
    contestsMade: number;
    contestsFinished: number;
    stagesRun: number;
    nationalFinals: number;
    /** UTC date `YYYY-MM-DD`. */
    busiestDay: { date: string; contests: number } | null;
    /** 1–12. */
    busiestMonth: { month: number; contests: number } | null;
  };
  decoded: { contests: number; capped: boolean };
  edition: {
    contestType: ContestType;
    year: number;
    contests: number;
    distinctEditions: number;
    seriesShare: Record<ContestType, number>;
    oldShare: number;
    currentShare: number;
  } | null;
  champion: {
    code: string;
    wins: number;
    distinctWinners: number;
    /** Every winner, most wins first, at most 24 (facts version 2+). */
    winners?: string[];
  } | null;
  douze: { code: string; count: number; allTwelve: boolean } | null;
  juryTelevote: {
    modeCounts: Record<VotingMode, number>;
    usualMode: VotingMode;
    finals: number;
    splitFinals: number;
    juryWinnerWon: number;
    televoteWinnerWon: number;
  } | null;
  closestFinish: {
    contestId: string;
    /** Absent in a viewer's copy when the contest isn't public. */
    contestName?: string | null;
    contestIsPublic: boolean;
    first: string;
    second: string;
    margin: number;
  } | null;
  look: {
    theme: {
      kind: 'standard' | 'custom';
      id: string;
      name?: string;
      contests: number;
    } | null;
    host: { code: string; contests: number } | null;
  };
  made: {
    themes: number;
    customEntries: number;
    designs: number;
    seasons: number;
    calendarEvents: number;
  };
  community: { likesReceived: number; followersGained: number };
  /** Custom entries' names by code (removed in a viewer's copy). */
  customNames: Record<string, string>;
  /** Their flags' URLs, same codes. Absent in recaps built before 2026-12-28. */
  customFlags?: Record<string, string>;
}

export const LABEL_IDS = [
  'marathon-host',
  'super-fan',
  'time-traveller',
  'junior-at-heart',
  'far-horizons',
  'televote-romantic',
  'jury-room',
  'season-planner',
  'workshop',
  'edition-hopper',
  'right-on-time',
  'regular',
] as const;

export type LabelId = (typeof LABEL_IDS)[number];

export interface RecapLabel {
  id: LabelId;
  /** The numbers the label's "why" shows. */
  values: Record<string, number>;
}

/** AI text (issue 06); null until then and whenever the templates show. */
export interface RecapAi {
  locale: string;
  factsHash: string;
  model: string;
  labelWhy?: string;
  blurbs: Partial<Record<CardId, string>>;
  generatedAt: string;
}

export interface YearRecap {
  /** The recap's id (reports target it). */
  id: string;
  year: number;
  /** The AI text is current when its `factsHash` equals this. */
  factsHash: string;
  tier: RecapTier;
  facts: YearFacts;
  label: RecapLabel | null;
  ai: RecapAi | null;
  isPublic: boolean;
  moderated: boolean;
  frozen: boolean;
  computedAt: string;
}

export const CARD_IDS = [
  'numbers',
  'edition',
  'champion',
  'douze',
  'juryTelevote',
  'closestFinish',
  'look',
  'made',
  'community',
  'summary',
] as const;

export type CardId = (typeof CARD_IDS)[number];
