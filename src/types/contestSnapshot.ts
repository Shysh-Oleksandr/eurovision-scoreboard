/**
 * Serialized contest snapshot stored on the backend.
 * This is intentionally permissive while the feature evolves.
 */

import type { ContestType } from '@/data/contestTypes';
import type { StageWithdrawal } from '@/models';

export type CompactVote = [countryCode: string, pointsId: number];

export type CompactStageVotes = {
  jury?: Record<string, CompactVote[]>;
  televote?: Record<string, CompactVote[]>;
  combined?: Record<string, CompactVote[]>;
  /** Combined stages: `combined` was worked out from the halves (ADR 0004). */
  fromHalves?: true;
  /** Combined stages with halves: per half, per voter, the unpointed codes, best first. */
  rankingRest?: {
    jury?: Record<string, string[]>;
    televote?: Record<string, string[]>;
  };
};

export type CountriesStateItem = {
  code: string;
  qualifiedFromStageIds?: string[];
  juryPoints?: number;
  televotePoints?: number;
  isVotingFinished?: boolean; // Only saved if true (false is default)
};

export interface ContestSnapshot {
  _id: string;
  contestId: string;
  schemaVersion: number;
  setup: {
    baseYear?: number;
    /** Only saved when not ESC. */
    contestType?: ContestType;
    /** Legacy (pre-`contestType`) snapshots; read via `resolveContestType`. */
    isJuniorContest?: boolean;
    /**
     * Saved from Replay the real show or What if… (`holdsRealShowVotes`):
     * the real ballots, left out of the fans' numbers per edition. Only
     * saved when true; older saves can't be told apart.
     */
    realShow?: true;
    /** The contest starts from its edition's real setup (docs/first-visit.md §1). */
    realSetup?: true;
    /** Started empty: no `baseYear`, so no edition counts it. */
    fromScratch?: true;
    randomnessLevel?: number;
    pointsSpread?: number;
    pointsSystem?: Array<{
      id: number;
      value: number;
      showDouzePoints?: boolean;
    }>;
    splitPointsSystem?: boolean;
    allowMultiplePointsToSameEntry?: boolean;
    juryPointsSystem?: Array<{
      id: number;
      value: number;
      showDouzePoints?: boolean;
    }>;
    televotePointsSystem?: Array<{
      id: number;
      value: number;
      showDouzePoints?: boolean;
    }>;
    countryOdds?: Array<[code: string, juryOdds: number, televoteOdds: number]>;
    stages: Array<{
      id: string;
      name: string;
      order: number;
      votingMode?: string;
      /** Combined stages only, and only when points added (missing = ranks added). */
      combineBy?: 'points';
      qualifiesTo?: Array<{ targetStageId: string; amount: number }>;
      participants: string[];
      voters?: string[];
      /** Per-voter channel overrides (code -> mode); only non-default entries. */
      voterChannels?: Record<string, 'both' | 'jury' | 'televote'>;
      /** Allocation-draw halves: how many of `participants` form the first half. */
      firstHalfSize?: number;
      overrides?: {
        pointsSystem?: {
          pointsSystem: Array<{
            id: number;
            value: number;
            showDouzePoints?: boolean;
          }>;
          televotePointsSystem?: Array<{
            id: number;
            value: number;
            showDouzePoints?: boolean;
          }>;
          splitPointsSystem?: boolean;
          allowMultiplePointsToSameEntry?: boolean;
        };
        /** The stage's own Predefined votes switch (unset: Settings'). */
        enablePredefinedVotes?: boolean;
        /** The stage's own Pick the qualifiers switch (unset: Settings'). */
        pickQualifiers?: boolean;
        /** The jury announces all at once (docs/jurors.md); unset: juror by juror. */
        juryAnnouncement?: 'each' | 'together';
        /** The televote country by country (unset: Settings'). */
        televoteByCountry?: boolean;
        odds?: {
          // [code, juryOdds, televoteOdds] for each of the stage's countries
          countryOdds?: Array<[string, number, number]>;
          randomnessLevel?: number;
          pointsSpread?: number;
        };
      };
    }>;
    /**
     * Standard countries' own names and flags in this contest, by code
     * (`data/countries/entryOverrides.ts`). Only saved when there are any.
     */
    entryOverrides?: Record<string, { name?: string; flag?: string }>;
    /**
     * The contest's own artists and songs, by code: only those that differ
     * from the base edition's; `null` hides the edition's
     * (`data/countries/entrySongs.ts`). Only saved when there are any.
     */
    entrySongs?: Record<string, { artist?: string; song?: string } | null>;
    /**
     * How many jurors each jury has in the stats' Voting data (1-10), only
     * when it differs from the default for the contest's year
     * (`docs/voting-data.md`).
     */
    jurySize?: number;
    /**
     * The contest's jurors: voters that aren't countries, listed by code in
     * the stages' `voters` (`docs/jurors.md`). Only saved when there are any.
     */
    jurors?: Array<{ code: string; name: string; picture?: string }>;
    /** Allocation draw: rules that differ from official and what a draw left on each stage. */
    /** Countries waiting for the allocation draw (assigned to no stage yet). */
    toBeDrawn?: string[];
    allocationDraw?: {
      rules?: Record<string, unknown>;
      drawn?: Record<
        string,
        {
          code: string;
          order: string;
          members: string[];
          voters: string[];
          drawOrder?: string[];
        }
      >;
    };
  };
  simulation?: {
    pointsSystem?: Array<{
      id: number;
      value: number;
      showDouzePoints?: boolean;
    }>;
    juryPointsSystem?: Array<{
      id: number;
      value: number;
      showDouzePoints?: boolean;
    }>;
    televotePointsSystem?: Array<{
      id: number;
      value: number;
      showDouzePoints?: boolean;
    }>;
    stages: Array<{
      id: string;
      name: string;
      order: number;
      votingMode?: string;
      /** Combined stages only, and only when points added (missing = ranks added). */
      combineBy?: 'points';
      qualifiesTo?: Array<{ targetStageId: string; amount: number }>;
      participants: string[];
      voters?: string[];
      voterChannels?: Record<string, 'both' | 'jury' | 'televote'>;
      isOver: boolean;
      isJuryVoting: boolean;
      /** Its televote started country by country (docs/televote-by-country.md). */
      televoteByCountry?: true;
      /** Entries taken out of the stage before it started (docs/withdrawals.md). */
      withdrawals?: StageWithdrawal[];
    }>;
    results: {
      predefinedVotes: Record<string, Partial<CompactStageVotes>>;
      manualShareTotals?: Record<
        string,
        Record<string, { jury?: number; televote?: number; combined?: number }>
      >;
      currentStageId: string | null;
      votingCountryIndex: number;
      votingPointsIndex: number;
      televotingProgress: number;
      currentRevealTelevotePoints?: number;
      winnerCountryCode?: string;
      /**
       * Read only by the resume load (seasons): the qualifiers picked so far
       * in Pick qualifiers mode, the jury scale reveal's cursor, and a
       * replay's saved votes deciding the stages left.
       */
      qualificationOrder?: Record<string, Record<string, number>>;
      juryScaleReveal?: {
        stageId: string;
        phase: 'scale' | 'douze' | 'awaitingFinish' | 'done';
        stepIndex: number;
        given?: number;
        byHand?: true;
      };
      replayingSavedVotes?: true;
      /**
       * A replay's televotes given as the totals typed in, for the stages
       * left (`state/scoreboard/typedTelevote.ts`).
       */
      typedTelevote?: Record<string, Record<string, number>>;
    };
    countriesStateByStage: Record<string, CountriesStateItem[]>;
  };
  customEntriesUsed: Array<{
    code: string;
    name: string;
    flag: string;
    shortCode?: string;
    colors?: string[];
  }>;
  createdAt: string;
  updatedAt: string;
}
