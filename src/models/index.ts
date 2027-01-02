export interface BaseCountry {
  // Fields that can be derived from the preset countries file
  name: string;
  code: string;
  category?: string;
  isQualified?: boolean;
  /** `SF1` / `SF2`, or `TO_BE_DRAWN` for an edition whose allocation draw hasn't taken place yet. */
  semiFinalGroup?: string;
  aqSemiFinalGroup?: string;
  /** Official allocation-draw pot of a semi-finalist (1-based), curated per year. */
  pot?: number;
  isAutoQualified?: boolean;
  juryOdds?: number;
  televoteOdds?: number;
  spokespersonOrder?: number;

  // Fields set during simulation
  /**
   * IDs of stages from which this country has qualified (in order).
   * Useful for multi-stage qualification chains.
   */
  qualifiedFromStageIds?: string[];

  // Fields for custom entries only
  isImported?: boolean; // set to true when imported from others' contest snapshots
  flag?: string;
  updatedAt?: string; // For custom entries
  groupId?: string | null; // custom entry group id
  /** The code the user picked for a custom entry (`getShortCodes`). */
  shortCode?: string;
  /**
   * The colours picked for a custom entry, used in place of its flag's
   * (`data/countries/entryColors.ts`).
   */
  colors?: string[];
}

export type SemiFinalGroup = 'SF1' | 'SF2';

export enum CountryAssignmentGroup {
  SF1 = 'SF1',
  SF2 = 'SF2',
  NOT_QUALIFIED = 'NOT_QUALIFIED',
  NOT_PARTICIPATING = 'NOT_PARTICIPATING',
  /** Taking part, but waiting for the allocation draw to place it in a semi-final. */
  TO_BE_DRAWN = 'TO_BE_DRAWN',
}

export interface SemiFinalQualifiersAmount {
  SF1: number;
  SF2: number;
}

export enum StageVotingMode {
  JURY_AND_TELEVOTE = 'JURY_AND_TELEVOTE',
  TELEVOTE_ONLY = 'TELEVOTE_ONLY',
  JURY_ONLY = 'JURY_ONLY',
  COMBINED = 'COMBINED',
}

/**
 * How a combined stage joins each country's jury and televote halves: points
 * added (Eurovision 2009–2012) or ranks added (2013–2015).
 */
export type CombineBy = 'points' | 'ranks';

export enum StageVotingType {
  JURY = 'JURY',
  TELEVOTE = 'TELEVOTE',
}

export interface QualifierTarget {
  targetStageId: string;
  amount: number;
  // Rank-based qualification (optional, for advanced mode)
  minRank?: number;
  maxRank?: number;
}

/**
 * A country that voted in the edition without an entry in it (Serbia &
 * Montenegro in 2006). `aqSemiFinalGroup` is the semi-final it voted in.
 */
export type LineupVoter = Pick<
  BaseCountry,
  'code' | 'name' | 'aqSemiFinalGroup' | 'spokespersonOrder'
>;

/**
 * One stage of an edition as the real show had it (docs/first-visit.md §1).
 * Whatever is missing isn't known and stays the app's default.
 */
export interface RealSetupStage {
  id: string;
  votingMode?: StageVotingMode;
  /** Combined stages with points added; missing means ranks added. */
  combineBy?: 'points';
  /** A televote read out country by country (the 2004–2008 finals). */
  televoteByBallot?: true;
  /** One ballot's points, best first; only when it isn't 12, 10, 8 … 1. */
  points?: number[];
  /** One entry may get several of a voter's `points` (ten single points). */
  severalToOne?: true;
  /** The highest of `points` plays the 12 points animation (5, 3, 1). */
  animateTop?: true;
  /** Voters that differ from the rest of the stage (1998's few juries). */
  voterChannels?: VoterChannels;
  /** Entry codes in the order they sang. */
  runningOrder?: string[];
  /** Voter codes in calling order, `jurors` included. */
  voters?: string[];
}

/**
 * How an edition's real show was set up. Written by `yarn import:real-setups`,
 * and by `yarn import:older-editions` for the editions before 2004 and
 * Junior's before 2016.
 */
export interface RealSetup {
  /** Not all of it is known (1956): the contest card doesn't claim it. */
  partial?: true;
  /** Voters that aren't countries, for the contest's jurors (docs/jurors.md). */
  jurors?: Juror[];
  stages: RealSetupStage[];
}

export interface CountriesPreset {
  semiFinalVotingMode?: StageVotingMode;
  realSetup?: RealSetup;
  voters?: LineupVoter[];
  countries: BaseCountry[];
}

export type VotingCountry = Pick<BaseCountry, 'code' | 'name' | 'flag'>;

/**
 * A voter that isn't a country: a person or a group (a panel, a regional or
 * national jury), giving one jury ballot. One list per contest
 * (`setup.jurors`); stages list jurors by code in `votingCountries`, where a
 * juror's `flag` is its picture (docs/jurors.md).
 */
export interface Juror {
  code: `juror-${number}`;
  name: string;
  /** An `https:` image link; without one, the juror's initials show. */
  picture?: string;
}

/**
 * Which channel(s) a voter casts votes in. Absent = default: `both`, except
 * the Rest of the World voter (`WW`), which defaults to `televote`, and a
 * juror, which is always `jury`.
 */
export type VoterChannelMode = 'both' | 'jury' | 'televote';

/** Per-voter channel overrides keyed by country code; only non-default entries are stored. */
export type VoterChannels = Record<string, VoterChannelMode>;

export interface PointsItem {
  value: number;
  showDouzePoints: boolean;
  id: number;
}

export interface StagePointsSystemOverride {
  pointsSystem: PointsItem[];
  televotePointsSystem: PointsItem[];
  splitPointsSystem: boolean;
  allowMultiplePointsToSameEntry: boolean;
}

export interface StageOddsOverride {
  countryOdds: Record<string, { juryOdds?: number; televoteOdds?: number }>;
  randomnessLevel: number;
  pointsSpread: number;
}

export interface StageOverrides {
  pointsSystem?: StagePointsSystemOverride;
  enablePredefinedVotes?: boolean;
  /**
   * The stage's qualifiers are picked, not voted for; unset follows
   * Settings' "Pick qualifiers without awarding points". Only counts on a
   * stage that sends entries on (`resolveStagePickQualifiers`).
   */
  pickQualifiers?: boolean;
  /**
   * How the jury announces: juror by juror (`each`, absent) or every jury
   * ballot at once, then the televote (`together`, docs/jurors.md).
   */
  juryAnnouncement?: JuryAnnouncement;
  /**
   * The televote is given country by country instead of as totals; unset
   * follows Settings (docs/televote-by-country.md).
   */
  televoteByCountry?: boolean;
  odds?: StageOddsOverride;
}

export type JuryAnnouncement = 'each' | 'together';

export interface EventStage {
  id: string;
  name: string;
  order: number; // Explicit ordering for stage sequence
  votingMode: StageVotingMode;
  /**
   * Combined stages only: how each country's jury and televote halves make
   * its ballot. Missing means ranks added (docs/combined-voting.md).
   */
  combineBy?: CombineBy;
  countries: Country[];
  votingCountries?: VotingCountry[];
  /** Per-voter jury/televote eligibility overrides (see `state/scoreboard/voterChannels.ts`). */
  voterChannels?: VoterChannels;
  isOver: boolean;
  isJuryVoting: boolean;
  /**
   * Its televote started country by country and goes on so, whatever the
   * choice is by now. Written with its first points.
   */
  televoteByCountry?: true;
  isLastStage?: boolean;
  qualifiesTo?: QualifierTarget[]; // Which stages this stage qualifies to and how many
  isPreparedForNextStage?: boolean; // is set to true when user opens predefinition modal; needed to call prepareForNextStage only once
  /** User-defined running order (country codes). Used for initial display before points exist. */
  runningOrder?: string[];
  /**
   * Allocation-draw halves: how many entries of `runningOrder` form the first
   * half of the show. Absent when the stage has no halves.
   */
  firstHalfSize?: number;
  overrides?: StageOverrides;
  /**
   * Entries taken out of this stage before it started, in the order it
   * happened (`state/scoreboard/withdrawal.ts`, docs/withdrawals.md).
   */
  withdrawals?: StageWithdrawal[];
}

/** How a removed entry is shown: the user's word for it. */
export type WithdrawalLabel = 'withdrawn' | 'disqualified';

/** An entry taken out of a stage that hadn't started yet. */
export interface StageWithdrawal {
  code: string;
  label: WithdrawalLabel;
  /** The stage it qualified from, when it came from one. */
  fromStageId?: string;
  /** The next in line from `fromStageId` that took its place, if one did. */
  replacedBy?: string;
  /** It still gives points in this stage. */
  votes: boolean;
}

export enum StageId {
  SF1 = 'SF1',
  SF2 = 'SF2',
  GF = 'GF',
}

export interface Country extends BaseCountry {
  juryPoints: number;
  televotePoints: number;
  points: number;
  lastReceivedPoints: number | null;
  isVotingFinished?: boolean;
  showDouzePointsAnimation?: boolean;
}

export interface CountryWithPoints {
  code: string;
  points: number;
  showDouzePointsAnimation: boolean;
}

export enum StatsTableType {
  BREAKDOWN = 'Breakdown',
  SPLIT = 'Split',
  SUMMARY = 'Summary',
  /** Share images only: who got the 12s, and one country's points. */
  TOP_POINTS = 'TopPoints',
  VOTES = 'Votes',
}
