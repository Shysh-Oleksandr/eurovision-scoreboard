import { BaseCountry, Country, EventStage } from '../../models';
import type { FinalRevealPoints, FinalRevealStyle } from '../generalStore';

import type { TypedTelevoteByStage } from './typedTelevote';

import type { WhatIf } from '@/data/history/realShowSnapshot';

/** A real show being replayed, and its what-if (`realShowSnapshot.ts`). */
export type RealShow = { year: number; whatIf?: WhatIf };

export type Vote = {
  countryCode: string;
  points: number;
  pointsId: number;
  showDouzePointsAnimation: boolean;
};

export type CountryPoints = {
  juryPoints: number;
  televotePoints: number;
  combinedPoints: number;
};

export type QualificationOrder = Record<string, Record<string, number>>; // stageId -> countryCode -> qualificationOrder

export type RevealData = {
  leaderCode: string;
  lastCode: string;
  pointsNeeded: number;
  /**
   * The reveal style, fixed when the reveal starts, so the panel and the
   * header agree even if the setting changes mid-reveal.
   */
  style: FinalRevealStyle;
  /** Side by side: how the last points come, fixed as the style is. */
  points?: FinalRevealPoints;
};

// Televote award for the last Grand Final country that has been buffered (not yet
// applied to the board) so the final reveal animation can drive it. See
// `getFinalRevealInfo` and the `giveTelevotePoints` guard.
export type PendingFinalRevealTelevote = {
  countryCode: string;
  points: number;
};

export type ManualShareTotalsRow = {
  jury?: number;
  televote?: number;
  combined?: number;
};

export type ManualShareTotalsByStage = Record<
  string,
  Record<string, ManualShareTotalsRow>
>; // stageId -> countryCode -> ManualShareTotalsRow

export type StageVotes = {
  jury?: Record<string, Vote[]>; // voting country code -> votes
  televote?: Record<string, Vote[]>; // voting country code -> votes
  combined?: Record<string, Vote[]>;
  /**
   * Combined stages only: `combined` is worked out from `jury` / `televote`
   * (the halves). Without it a combined stage's ballots were made directly
   * and it has no halves (`combinedBallot.ts`, ADR 0004).
   */
  fromHalves?: true;
  /**
   * Combined stages with halves: per half, per voter, the candidates the half
   * gave no points to, best first. Ranks added counts every place.
   */
  rankingRest?: {
    jury?: Record<string, string[]>;
    televote?: Record<string, string[]>;
  };
};

export type SplitScreenQualifierCandidate = Pick<
  BaseCountry,
  'code' | 'name' | 'flag'
>;

/*
 * `awaitingFinish` is the beat after the last spokesperson: the final douze is on
 * the board and jury voting is still formally in progress, so the televote board
 * / results modal cannot cover up the reveal until the user (or the presentation
 * loop) moves on.
 */
export type JuryScaleRevealPhase =
  | 'scale'
  | 'douze'
  | 'awaitingFinish'
  | 'done';

/*
 * Cursor for the "scale countdown" jury reveal (see ./juryScaleReveal.ts).
 * `votingCountryIndex` doubles as the spokesperson cursor during the `douze`
 * phase, so it is deliberately NOT duplicated here.
 */
export type JuryScaleReveal = {
  stageId: string;
  phase: JuryScaleRevealPhase;
  /** How many scale steps have been revealed; indexes `getScaleSteps(...)`. */
  stepIndex: number;
  /**
   * How far a step given by hand has got, absent when none is under way. In
   * `scale`: the voters (in order) done with this step. In `douze`: the
   * current spokesperson's douze-tier items given, lowest first.
   */
  given?: number;
  /** The last points were given by hand, not by Random or a presentation. */
  byHand?: true;
};

export type ScoreboardState = {
  // State
  eventStages: EventStage[];
  currentStageId: string | null;
  viewedStageId: string | null;
  votingCountryIndex: number;
  votingPointsIndex: number;
  shouldShowLastPoints: boolean;
  shouldClearPoints: boolean;
  winnerCountry: Country | null;
  showQualificationResults: boolean;
  restartCounter: number; // It's needed to trigger restart event when clicking "Restart" button
  startCounter: number; // It's needed for board initial animation when clicking "Start" button
  // True while replaying a saved contest in presentation mode. The predefined
  // votes already in the store are authoritative and must be replayed as-is:
  // stage transitions must not regenerate votes, and the predefinition modal
  // (when the user has enablePredefinedVotes on) prefills from them.
  isReplayingSavedVotes: boolean;
  /**
   * The real show being replayed (`startRealShow`, docs/edition-history.md
   * §6–7), with its what-if if it has one, or null. Its votes are the real
   * ballots (`isReplayingSavedVotes` is set too), its final already holds the
   * real finalists, and Restart replays it again.
   */
  realShow: RealShow | null;
  /**
   * The show on the board holds a real show's ballots: a Replay the real show
   * or What if… (`realShow` set), or a contest saved from one and loaded
   * again (`setup.realShow` in its snapshot). Its saves carry
   * `setup.realShow`, which keeps it out of the fans' numbers per edition
   * (backend `edition-entry-stats.ts`). A new Start or Leave clears it.
   */
  holdsRealShowVotes: boolean;
  showAllParticipants: boolean;
  televotingProgress: number;
  predefinedVotes: Record<string, Partial<StageVotes>>;
  /**
   * A contest watched again: the televote of the stages whose points were
   * typed in, given instead of what their ballots add up to
   * (`typedTelevote.ts`). Empty outside a replay.
   */
  typedTelevote: TypedTelevoteByStage;
  manualShareTotals: ManualShareTotalsByStage;
  countryPoints: Record<string, Record<string, CountryPoints>>; // stageId -> countryCode -> CountryPoints
  lastPointsResetTimerId: NodeJS.Timeout | null;
  isBoardTeleportAnimationRunning: boolean;
  shouldResetLastPointsAfterTeleport: boolean;
  qualificationOrder: QualificationOrder;
  currentRevealTelevotePoints: number; // Current points to give in reveal mode
  isWinnerAnimationAlreadyDisplayed: boolean;
  revealData: RevealData | null;
  isRevealAnimationComplete: boolean;
  pendingFinalRevealTelevote: PendingFinalRevealTelevote | null;
  isLastSimulationAnimationFinished: boolean;
  splitScreenQualifierModalOpen: boolean;
  splitScreenQualifierCandidates: SplitScreenQualifierCandidate[];
  splitScreenQualifierCandidatesStageId: string | null;
  splitScreenQualifierCandidatesQualifiedCount: number | null;
  splitScreenQualifierShownCountByStage: Record<string, Record<string, number>>;
  splitScreenQualifierLastShownByStage: Record<string, string[]>;
  /* Persisted + undoable cursor of the scale-countdown jury reveal. */
  juryScaleReveal: JuryScaleReveal | null;
  /*
   * Transient, and deliberately kept OUT of the cursor object: it is excluded
   * from the persist/undo partializers, so hiding them cannot push a
   * junk zundo past-state that "undo" would then consume.
   */
  juryScaleRevealAwardsHidden: boolean;

  // Getters
  getCurrentStage: () => EventStage | undefined;
  getNextStage: () => EventStage | null;
  getCountryInSemiFinal: (countryCode: string) => Country | null;
  getVotingPoints: () => number;
  getNextLowestTelevoteCountry: () => {
    country: Country | null;
    points: number;
  } | null; // Get next country to receive points in reveal mode
  // Actions
  setEventStages: (eventStages: EventStage[]) => void;
  giveJuryPoints: (countryCode: string) => void;
  giveTelevotePoints: (
    countryCode: string,
    votingPoints: number,
    options?: { fromFinalReveal?: boolean },
  ) => void;
  commitPendingFinalRevealTelevote: () => void;
  giveRandomJuryPoints: () => void;
  finishJuryVotingRandomly: (options?: { together?: boolean }) => void;
  finishTelevoteVotingRandomly: () => void;
  givePredefinedJuryPoint: () => void;
  givePredefinedJuryPointsGrouped: (options?: { silent?: boolean }) => void;
  givePredefinedTelevotePoints: () => void;
  giveManualTelevotePointsInRevealMode: (countryCode: string) => void;
  resetLastPoints: () => void;
  hideLastReceivedPoints: () => void;
  // Async: awaits the lazily-installed engine (engineLoader) before running.
  startEvent: () => Promise<void>;
  triggerRestartEvent: () => void;
  leaveEvent: () => void;
  prepareForNextStage: (shouldUpdateStore?: boolean) => {
    updatedEventStages: EventStage[];
    nextStage: EventStage | null;
    currentStageIndex: number;
  };
  // Async: awaits the lazily-installed engine (engineLoader) before running.
  continueToNextPhase: () => Promise<void>;
  closeQualificationResults: () => void;
  toggleShowAllParticipants: () => void;
  setViewedStageId: (stageId: string | null) => void;
  setCurrentStageId: (stageId: string | null) => void;
  hideDouzePointsAnimation: (countryCode: string) => void;
  setBoardTeleportAnimationRunning: (isRunning: boolean) => void;
  setShouldResetLastPointsAfterTeleport: (shouldReset: boolean) => void;
  handleBoardTeleportAnimationComplete: (
    hasDouzePointsAnimation: boolean,
  ) => void;
  setIsLastSimulationAnimationFinished: (isFinished: boolean) => void;
  setCurrentRevealTelevotePoints: (points: number) => void; // Set current points to give in reveal mode
  setIsWinnerAnimationAlreadyDisplayed: (hasShown: boolean) => void;
  setRevealData: (data: RevealData | null) => void;
  setIsRevealAnimationComplete: (complete: boolean) => void;
  clearReveal: () => void;
  predefineVotesForStage: (
    stage: EventStage,
    resetOtherStages?: boolean,
  ) => void;
  setPredefinedVotesForStage: (
    stage: EventStage,
    votes: Partial<StageVotes>,
    resetOtherStages?: boolean,
  ) => void;
  setManualShareTotalsForStage: (
    stageId: string,
    partial: Record<string, Partial<ManualShareTotalsRow>>,
  ) => void;
  advanceJuryScaleReveal: () => void;
  finishJuryScaleRevealRandomly: () => void;
  giveJuryScaleRevealPoints: (countryCode: string) => void;
  hideJuryScaleRevealAwards: () => void;
  resetJuryScaleReveal: () => void;
  /** `silent`: no sound or haptic (picks put back after a redraw). */
  pickQualifier: (countryCode: string, options?: { silent?: boolean }) => void;
  pickQualifierRandomly: () => void;
  openSplitScreenQualifierModal: () => boolean;
  closeSplitScreenQualifierModal: () => void;
  computeSplitScreenQualifierCandidatesIfNeeded: () => boolean;
  pickQualifierFromSplitScreenCandidatesRandomly: () => void;
};
