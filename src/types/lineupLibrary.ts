import type { ContestSnapshot } from './contestSnapshot';

/*
 * The national final library (`.scratch/seasons/lineup-library-api.md`,
 * ADR 0003): fans suggest a real show's lineup or a country's real entry,
 * the admin makes one official, and fans start from it.
 */

export type SuggestionKind = 'lineup' | 'entry';

export type SuggestionStatus =
  | 'suggested'
  | 'official'
  | 'another-chosen'
  | 'not-chosen';

/** A lineup's content: a contest's setup without votes, and its entries. */
export interface LineupSetup {
  setup: ContestSnapshot['setup'];
  customEntriesUsed: ContestSnapshot['customEntriesUsed'];
}

export interface LineupSource {
  url: string;
  title?: string;
  license?: string;
}

/** A fan credited on an official lineup or entry; `userId` null: a former fan. */
export interface LineupCredit {
  userId: string | null;
  username?: string;
  name?: string;
  avatarUrl?: string;
}

export interface LineupSummary {
  _id: string;
  countryCode: string;
  year: number;
  name: string;
  complete: boolean;
  version: number;
  stagesCount: number;
  entriesCount: number;
  contributors: LineupCredit[];
  source?: LineupSource;
  updatedAt: string;
}

export type OfficialLineup = LineupSummary & LineupSetup;

export interface OfficialEntry {
  _id: string;
  countryCode: string;
  year: number;
  artist: string;
  song: string;
  contributors: LineupCredit[];
  updatedAt: string;
}

export interface MySuggestion {
  _id: string;
  kind: SuggestionKind;
  status: SuggestionStatus;
  sourceContestId?: string;
  countryCode: string;
  year: number;
  name?: string;
  artist?: string;
  song?: string;
  officialId?: string;
  createdAt: string;
  decidedAt?: string;
}

export interface LineupSuggestionInput {
  contestId: string;
  countryCode: string;
  name: string;
  year: number;
  complete: boolean;
  targetLineupId?: string;
}

export interface EntrySuggestionInput {
  countryCode: string;
  year: number;
  artist: string;
  song: string;
}

export interface LineupMatches {
  official: LineupSummary[];
  suggested: {
    _id: string;
    name: string;
    countryCode: string;
    year: number;
    username?: string;
    createdAt: string;
  }[];
}

export interface StageDigest {
  id: string;
  name: string;
  votingMode: string;
  entries: {
    code: string;
    name: string;
    flag?: string;
    artist?: string;
    song?: string;
  }[];
  /** The stage's jurors by name (voters that aren't countries, docs/jurors.md). */
  jurors?: string[];
}

export type QueueCheckId =
  | 'entriesHaveSongs'
  | 'stageSizesAddUp'
  | 'votersSet'
  | 'yearMatches'
  /** Lists the jurors: official lineups name roles, not people. Never fails. */
  | 'jurorsNamedByRole';

export interface QueueSuggestion extends MySuggestion {
  by: LineupCredit;
  complete: boolean;
  stages: StageDigest[];
  checks: { id: QueueCheckId; ok: boolean; detail?: string }[];
  diff?: {
    added: number;
    removed: number;
    changedStages: string[];
    stagesChanged: boolean;
  };
  source?: LineupSource;
}

export interface QueueGroup {
  key: string;
  countryCode: string;
  year: number;
  name: string;
  official?: LineupSummary & { stages: StageDigest[] };
  suggestions: QueueSuggestion[];
}

export interface EntryQueue {
  suggestions: (MySuggestion & { by: LineupCredit; current?: OfficialEntry })[];
}

/** Everything official, for the admin's Official tab. */
export interface OfficialList {
  lineups: LineupSummary[];
  entries: OfficialEntry[];
}
