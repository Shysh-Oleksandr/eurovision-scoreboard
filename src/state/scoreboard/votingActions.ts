import { StateCreator } from 'zustand';

import {
  Country,
  CountryWithPoints,
  EventStage,
  StageVotingMode,
} from '../../models';
import { useCountriesStore } from '../countriesStore';
import { useGeneralStore } from '../generalStore';

import { withoutHalves } from './combinedBallot';
import {
  createStageComparator,
  getFinalRevealInfo,
  getLastCountryCodeByPoints,
  getLastCountryIndexByPoints,
  getRemainingCountries,
  handleStageEnd,
  isVotingOver,
  stabilizeCountries,
} from './helpers';
import { getJuryPointsGroup } from './juryPointsGroup';
import { getQualifiersAmount as getStageQualifiersAmount } from './qualifiersAmount';
import { resolveStagePointsSystem } from './stageOverrides';
import type { StageVotesLike } from './tiebreak';
import { swapTypedTelevote, withTypedTelevote } from './typedTelevote';
import {
  ScoreboardState,
  SplitScreenQualifierCandidate,
  StageVotes,
  Vote,
} from './types';
import {
  hapticJuryAward,
  hapticJuryAwards,
  hapticTelevoteAward,
} from './votingHaptics';

import { ANIMATION_DURATION } from '@/data/data';
import { getOpenPlacesInActiveSection } from '@/helpers/qualifierTargetResolution';
import { playHaptic } from '@/native/haptics';
import { startTelevoteAnimation } from '@/televoteAnimation/store';
import {
  notifyThemeSoundStageFinished,
  playThemeSound,
  playThemeSoundPointsAwardedIfNonDouze,
} from '@/theme/playThemeSound';
import { resolveThemeSpecificsForGeneralState } from '@/theme/themeSpecifics';

const isTeleportBoardAnimationEnabled = () => {
  const generalState = useGeneralStore.getState();
  const themeSpecifics = resolveThemeSpecificsForGeneralState({
    themeYear: generalState.themeYear,
    customTheme: generalState.customTheme,
  });

  return themeSpecifics.boardAnimationMode === 'teleport';
};

// Reusable function to swap predefined votes between two countries (jury, televote, combined)
const swapVotesBetweenCountries = (
  predefinedVotes: any,
  countryCodeA: string,
  countryCodeB: string,
) => {
  const updated: any = { ...predefinedVotes };

  if (predefinedVotes.jury) {
    updated.jury = { ...predefinedVotes.jury };
    Object.keys(predefinedVotes.jury).forEach((voter) => {
      const votes = predefinedVotes.jury![voter];

      if (!votes) return;
      updated.jury![voter] = votes.map((vote: any) => {
        if (vote.countryCode === countryCodeA)
          return { ...vote, countryCode: countryCodeB };
        if (vote.countryCode === countryCodeB)
          return { ...vote, countryCode: countryCodeA };

        return vote;
      });
    });
  }

  if (predefinedVotes.televote) {
    updated.televote = { ...predefinedVotes.televote };
    Object.keys(predefinedVotes.televote).forEach((voter) => {
      const votes = predefinedVotes.televote![voter];

      if (!votes) return;
      updated.televote![voter] = votes.map((vote: any) => {
        if (vote.countryCode === countryCodeA)
          return { ...vote, countryCode: countryCodeB };
        if (vote.countryCode === countryCodeB)
          return { ...vote, countryCode: countryCodeA };

        return vote;
      });
    });
  }

  if (predefinedVotes.combined) {
    updated.combined = { ...predefinedVotes.combined };
    Object.keys(predefinedVotes.combined).forEach((voter) => {
      const votes = predefinedVotes.combined![voter];

      if (!votes) return;
      updated.combined![voter] = votes.map((vote: any) => {
        if (vote.countryCode === countryCodeA)
          return { ...vote, countryCode: countryCodeB };
        if (vote.countryCode === countryCodeB)
          return { ...vote, countryCode: countryCodeA };

        return vote;
      });
    });
  }

  // A combined stage's rest of each ranking swaps with them, so the combined
  // ballots still follow from the halves.
  if (predefinedVotes.rankingRest) {
    const swapCode = (code: string) =>
      code === countryCodeA
        ? countryCodeB
        : code === countryCodeB
        ? countryCodeA
        : code;

    updated.rankingRest = {};
    (['jury', 'televote'] as const).forEach((half) => {
      const byVoter = predefinedVotes.rankingRest[half];

      if (!byVoter) return;
      updated.rankingRest[half] = Object.fromEntries(
        Object.entries(byVoter).map(([voter, rest]) => [
          voter,
          (rest as string[]).map(swapCode),
        ]),
      );
    });
  }

  return updated;
};

// Recalculate stage countryPoints (jury, televote, combined) from predefinedVotes
const recalculateCountryPoints = (
  currentStage: EventStage,
  predefinedVotes: any,
) => {
  const pointsByCountry: Record<
    string,
    { juryPoints: number; televotePoints: number; combinedPoints: number }
  > = {};

  currentStage.countries.forEach((c) => {
    pointsByCountry[c.code] = {
      juryPoints: 0,
      televotePoints: 0,
      combinedPoints: 0,
    };
  });

  if (predefinedVotes.jury) {
    Object.values(predefinedVotes.jury).forEach((votes: any) => {
      votes?.forEach((v: any) => {
        if (pointsByCountry[v.countryCode])
          pointsByCountry[v.countryCode].juryPoints += v.points;
      });
    });
  }

  if (predefinedVotes.televote) {
    Object.values(predefinedVotes.televote).forEach((votes: any) => {
      votes?.forEach((v: any) => {
        if (pointsByCountry[v.countryCode])
          pointsByCountry[v.countryCode].televotePoints += v.points;
      });
    });
  }

  if (predefinedVotes.combined) {
    Object.values(predefinedVotes.combined).forEach((votes: any) => {
      votes?.forEach((v: any) => {
        if (pointsByCountry[v.countryCode])
          pointsByCountry[v.countryCode].combinedPoints += v.points;
      });
    });
  }

  return pointsByCountry;
};

/**
 * What each entry gets from the stage's televote: its ballots added up, or
 * the points typed in when the contest was played (`typedTelevote.ts`).
 * Null without either.
 */
const getTelevoteTotals = (
  state: ScoreboardState,
  stage: EventStage,
): Record<string, number> | null => {
  const ballots = state.predefinedVotes[stage.id]?.televote;
  const typed = state.typedTelevote[stage.id];

  if (!ballots && !typed) return null;

  const totals: Record<string, number> = {};
  const votingCountries = useCountriesStore
    .getState()
    .getStageVotingCountries(undefined, { channel: 'televote' });

  for (const voter of votingCountries) {
    for (const vote of ballots?.[voter.code] ?? []) {
      totals[vote.countryCode] = (totals[vote.countryCode] ?? 0) + vote.points;
    }
  }

  return { ...totals, ...typed };
};

const SPLIT_SCREEN_MAX_EXPOSURE = 3;
const SPLIT_SCREEN_EXPOSURE_ALPHA = 1.5;

const canUseSplitScreenForRemainingSlots = (
  remainingSlots: number,
  enableSplitScreenForLastQualifier: boolean,
): boolean =>
  remainingSlots > 1 ||
  (enableSplitScreenForLastQualifier && remainingSlots === 1);

const clampSplitScreenCandidatesCount = (value: number): number =>
  Math.max(2, Math.min(6, value || 3));

const getQualifiersAmount = (stage: EventStage): number =>
  getStageQualifiersAmount(stage.qualifiesTo);

const hasQualifiedFromStage = (country: Country, stageId: string): boolean =>
  !!country.qualifiedFromStageIds?.includes(stageId);

const getCountryTotalPoints = (
  stage: EventStage,
  country: Country,
  stageCountryPoints?: Record<string, any>,
): number => {
  const points = stageCountryPoints?.[country.code];

  if (stage.votingMode === StageVotingMode.COMBINED) {
    return points?.combinedPoints || 0;
  }

  if (stage.votingMode === StageVotingMode.JURY_ONLY) {
    return points?.juryPoints || 0;
  }

  if (stage.votingMode === StageVotingMode.TELEVOTE_ONLY) {
    return points?.televotePoints || 0;
  }

  return (points?.juryPoints || 0) + (points?.televotePoints || 0);
};

/**
 * The stage's entries by their (predefined) points, ranked with the same
 * comparator that hands the qualifiers to their target stages when the stage
 * ends, ties included: Pick qualifiers mode's places must end up where it
 * put them.
 */
const getRankedCountriesWithPoints = (
  stage: EventStage,
  stageCountryPoints: Record<string, any> | undefined,
  stageVotes: StageVotesLike,
): (Country & { totalPoints: number })[] =>
  stage.countries
    .map((country) => ({
      ...assignPointsToCountry(
        stage,
        stageCountryPoints?.[country.code],
        country,
      ),
      totalPoints: getCountryTotalPoints(stage, country, stageCountryPoints),
    }))
    .sort(createStageComparator(stage, stageVotes));

/**
 * Who would take the open places of the target stage being filled: the best
 * ranked entries not picked yet. Pick qualifiers mode fills the target
 * stages in order (the first picks go to the first one), so a pick from
 * outside this set swaps votes with its last entry, and a random pick
 * reveals one of them.
 */
const getEntriesForOpenPlaces = (
  stage: EventStage,
  stageCountryPoints: Record<string, any> | undefined,
  stageVotes: StageVotesLike,
) => {
  const remaining = getRankedCountriesWithPoints(
    stage,
    stageCountryPoints,
    stageVotes,
  ).filter((country) => !hasQualifiedFromStage(country, stage.id));
  const openPlaces = getOpenPlacesInActiveSection(
    stage.qualifiesTo,
    stage.countries.length - remaining.length,
  );

  return remaining.slice(0, openPlaces);
};

const getCurrentSplitScreenContext = (state: ScoreboardState) => {
  const currentStage = state.getCurrentStage();

  if (!currentStage || currentStage.isOver) return null;

  if (!currentStage.countries || currentStage.countries.length === 0)
    return null;

  const qualifiersAmount = getQualifiersAmount(currentStage);

  if (qualifiersAmount <= 0) return null;

  const qualifiedCount = currentStage.countries.filter((country) =>
    hasQualifiedFromStage(country, currentStage.id),
  ).length;
  const remainingSlots = Math.max(qualifiersAmount - qualifiedCount, 0);

  return {
    currentStage,
    qualifiersAmount,
    qualifiedCount,
    remainingSlots,
  };
};

const weightedPick = <T>(
  items: T[],
  getWeight: (item: T) => number,
): T | null => {
  if (items.length === 0) return null;

  const weights = items.map((item) => Math.max(getWeight(item), 0));
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);

  if (totalWeight <= 0) {
    return items[Math.floor(Math.random() * items.length)] || null;
  }

  const target = Math.random() * totalWeight;
  let current = 0;

  for (let i = 0; i < items.length; i += 1) {
    current += weights[i];
    if (target <= current) {
      return items[i];
    }
  }

  return items[items.length - 1] || null;
};

const weightedSampleWithoutReplacement = <T>(
  items: T[],
  count: number,
  getWeight: (item: T) => number,
): T[] => {
  if (count <= 0 || items.length === 0) return [];

  const source = [...items];
  const selected: T[] = [];

  while (source.length > 0 && selected.length < count) {
    const picked = weightedPick(source, getWeight);

    if (!picked) break;

    selected.push(picked);

    const pickedIndex = source.indexOf(picked);

    if (pickedIndex >= 0) {
      source.splice(pickedIndex, 1);
    }
  }

  return selected;
};

const shuffleArray = <T>(items: T[]): T[] => {
  const copy = [...items];

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const randomIndex = Math.floor(Math.random() * (i + 1));

    [copy[i], copy[randomIndex]] = [copy[randomIndex], copy[i]];
  }

  return copy;
};

const pickSplitScreenCandidates = (
  state: ScoreboardState,
  currentStage: EventStage,
  qualifiedCount: number,
): SplitScreenQualifierCandidate[] => {
  const stageCountryPoints = state.countryPoints[currentStage.id];
  const rankedRemainingCountries = getRankedCountriesWithPoints(
    currentStage,
    stageCountryPoints,
    state.predefinedVotes[currentStage.id],
  ).filter((country) => !hasQualifiedFromStage(country, currentStage.id));

  if (rankedRemainingCountries.length === 0) return [];

  const qualifiersAmount = getQualifiersAmount(currentStage);
  const remainingSlots = Math.max(qualifiersAmount - qualifiedCount, 0);

  if (remainingSlots <= 0) return [];

  const openPlaces = Math.min(
    getOpenPlacesInActiveSection(currentStage.qualifiesTo, qualifiedCount),
    rankedRemainingCountries.length,
  );
  const maxCandidates = clampSplitScreenCandidatesCount(
    useGeneralStore.getState().settings.splitScreenCandidatesCount,
  );
  const candidateCount = Math.min(
    maxCandidates,
    rankedRemainingCountries.length,
  );

  if (rankedRemainingCountries.length <= candidateCount) {
    return shuffleArray(rankedRemainingCountries).map((country) => ({
      code: country.code,
      name: country.name,
      flag: country.flag,
    }));
  }

  const shownCountByCountry =
    state.splitScreenQualifierShownCountByStage[currentStage.id] || {};
  const lastShownCountryCodes =
    state.splitScreenQualifierLastShownByStage[currentStage.id] || [];
  const lastShownSet = new Set(lastShownCountryCodes);
  const rankByCode = rankedRemainingCountries.reduce<Record<string, number>>(
    (acc, country, index) => {
      acc[country.code] = index + 1;

      return acc;
    },
    {},
  );

  const exposurePenalty = (code: string): number =>
    1 /
    Math.pow(1 + (shownCountByCountry[code] || 0), SPLIT_SCREEN_EXPOSURE_ALPHA);
  const recentPenalty = (code: string): number =>
    lastShownSet.has(code) ? 0.3 : 1;
  const cutoffBoost = (code: string): number => {
    const rank = rankByCode[code] || Number.MAX_SAFE_INTEGER;
    const distance = Math.abs(rank - openPlaces);

    if (distance <= 1) return 1.7;
    if (distance <= 3) return 1.35;
    if (rank <= openPlaces) return 1.15;

    return 1;
  };

  const underSoftCap = (country: Country) =>
    (shownCountByCountry[country.code] || 0) < SPLIT_SCREEN_MAX_EXPOSURE;

  // The places of the target stage being filled: the anchor comes from the
  // entries that would take them, so one candidate always qualifies.
  const wouldQualifyNow = rankedRemainingCountries.slice(0, openPlaces);

  const anchorPoolWithCap = wouldQualifyNow.filter(underSoftCap);
  const anchorPool =
    anchorPoolWithCap.length > 0
      ? anchorPoolWithCap
      : wouldQualifyNow.length > 0
      ? wouldQualifyNow
      : rankedRemainingCountries;

  const anchor = weightedPick(
    anchorPool,
    (country) => exposurePenalty(country.code) * recentPenalty(country.code),
  );

  const anchorCountry = anchor || rankedRemainingCountries[0];
  const decoySource = rankedRemainingCountries.filter(
    (country) => country.code !== anchorCountry.code,
  );
  const decoySourceWithCap = decoySource.filter(underSoftCap);
  const decoyPool =
    decoySourceWithCap.length >= candidateCount - 1
      ? decoySourceWithCap
      : decoySource;

  const decoys = weightedSampleWithoutReplacement(
    decoyPool,
    candidateCount - 1,
    (country) =>
      exposurePenalty(country.code) *
      recentPenalty(country.code) *
      cutoffBoost(country.code),
  );

  if (decoys.length < candidateCount - 1) {
    const selectedCodes = new Set([
      anchorCountry.code,
      ...decoys.map((country) => country.code),
    ]);
    const fallback = shuffleArray(decoySource).filter(
      (country) => !selectedCodes.has(country.code),
    );

    for (const country of fallback) {
      decoys.push(country);
      if (decoys.length >= candidateCount - 1) break;
    }
  }

  return shuffleArray([anchorCountry, ...decoys]).map((country) => ({
    code: country.code,
    name: country.name,
    flag: country.flag,
  }));
};

export type VotingActions = {
  giveJuryPoints: (countryCode: string) => void;
  giveTelevotePoints: (
    countryCode: string,
    votingPoints: number,
    options?: { fromFinalReveal?: boolean },
  ) => void;
  commitPendingFinalRevealTelevote: () => void;
  giveRandomJuryPoints: () => void;
  /** `together`: every remaining jury ballot lands at once (the "All at once" style). */
  finishJuryVotingRandomly: (options?: { together?: boolean }) => void;
  finishTelevoteVotingRandomly: () => void;
  givePredefinedJuryPoint: () => void;
  /** `silent`: no sound or haptic (the list of lower points played them). */
  givePredefinedJuryPointsGrouped: (options?: { silent?: boolean }) => void;
  givePredefinedTelevotePoints: () => void;
  giveManualTelevotePointsInRevealMode: (countryCode: string) => void;
  pickQualifier: (countryCode: string, options?: { silent?: boolean }) => void;
  pickQualifierRandomly: () => void;
  openSplitScreenQualifierModal: () => boolean;
  closeSplitScreenQualifierModal: () => void;
  computeSplitScreenQualifierCandidatesIfNeeded: () => boolean;
  pickQualifierFromSplitScreenCandidatesRandomly: () => void;
};

// Helper function to assign points to a country based on current stage voting mode
const assignPointsToCountry = (
  currentStage: EventStage,
  countryPoints: any,
  country: Country,
): Country => {
  let juryPoints = 0;
  let televotePoints = 0;
  let totalPoints = 0;

  if (currentStage.votingMode === StageVotingMode.COMBINED) {
    // A combined stage's points live in `juryPoints`, as the board awards
    // them (`giveJuryPoints`): a save keeps only jury and televote points,
    // so a total held in `points` alone came back as 0 and the stage
    // ranked in running order (and so did the backend's stats).
    juryPoints = countryPoints?.combinedPoints || 0;
    televotePoints = 0;
    totalPoints = juryPoints;
  } else if (currentStage.votingMode === StageVotingMode.JURY_ONLY) {
    juryPoints = countryPoints?.juryPoints || 0;
    televotePoints = 0;
    totalPoints = juryPoints;
  } else if (currentStage.votingMode === StageVotingMode.TELEVOTE_ONLY) {
    televotePoints = countryPoints?.televotePoints || 0;
    juryPoints = 0;
    totalPoints = televotePoints;
  } else {
    // JURY_AND_TELEVOTE mode - combine both
    juryPoints = countryPoints?.juryPoints || 0;
    televotePoints = countryPoints?.televotePoints || 0;
    totalPoints = juryPoints + televotePoints;
  }

  return {
    ...country,
    juryPoints,
    televotePoints,
    points: totalPoints,
    isVotingFinished: true,
  };
};

export const createVotingActions: StateCreator<
  ScoreboardState,
  [['zustand/devtools', never]],
  [],
  VotingActions
> = (set, get) => ({
  giveJuryPoints: (countryCode: string) => {
    const state = get();
    const countriesStore = useCountriesStore.getState();
    const currentStage = state.getCurrentStage();
    const { pointsSystem, allowMultiplePointsToSameEntry } =
      resolveStagePointsSystem(currentStage, useGeneralStore.getState());
    const votingPointsItem = pointsSystem[state.votingPointsIndex];
    const votingPoints = votingPointsItem.value;

    if (!currentStage) return;

    const votingCountry = countriesStore.getVotingCountry();
    let newPredefinedJuryVotes: Record<string, Vote[]> | undefined;

    const isCombinedVoting =
      currentStage.votingMode === StageVotingMode.COMBINED;
    // Combined stages never give several points to one entry (ADR 0004).
    const allowMultiple = allowMultiplePointsToSameEntry && !isCombinedVoting;
    /**
     * The stage's votes with this voter's picked ballot. On a combined stage
     * the ballot no longer follows from the halves, so they go.
     */
    const withPickedBallot = (
      stageVotes: Partial<StageVotes>,
      ballots: Record<string, Vote[]>,
    ): Partial<StageVotes> =>
      isCombinedVoting
        ? { ...withoutHalves(stageVotes), combined: ballots }
        : { ...stageVotes, jury: ballots };
    const predefinedVotesForStage =
      state.predefinedVotes[currentStage.id][
        isCombinedVoting ? 'combined' : 'jury'
      ];

    if (votingCountry && currentStage && predefinedVotesForStage) {
      const votesForCountry = predefinedVotesForStage[votingCountry.code];

      if (votesForCountry) {
        const occurrences = pointsSystem
          .slice(0, state.votingPointsIndex)
          .filter((p) => p.value === votingPoints).length;

        const allMatchingVotes = votesForCountry.filter(
          (v) => v.points === votingPointsItem.value,
        );

        const voteToUpdate = allMatchingVotes[occurrences];

        if (voteToUpdate && voteToUpdate.countryCode !== countryCode) {
          const voteForPointsIndex = votesForCountry.indexOf(voteToUpdate);
          const updatedVotes = [...votesForCountry];

          if (allowMultiple) {
            // Duplicates allowed: reassign only this step's vote.
            // Do NOT swap back — the clicked country may legitimately hold other votes.
            updatedVotes[voteForPointsIndex] = {
              ...updatedVotes[voteForPointsIndex],
              countryCode,
            };
          } else {
            const originalCountryCode = voteToUpdate.countryCode;
            const voteForNewCountryIndex = updatedVotes.findIndex(
              (v) => v.countryCode === countryCode,
            );

            updatedVotes[voteForPointsIndex] = {
              ...updatedVotes[voteForPointsIndex],
              countryCode,
            };

            if (voteForNewCountryIndex !== -1) {
              updatedVotes[voteForNewCountryIndex] = {
                ...updatedVotes[voteForNewCountryIndex],
                countryCode: originalCountryCode,
              };
            }
          }

          newPredefinedJuryVotes = {
            ...predefinedVotesForStage,
            [votingCountry.code]: updatedVotes,
          };
        }
      }
    }

    const isNextVotingCountry =
      state.votingPointsIndex === pointsSystem.length - 1;

    const countriesWithPoints = currentStage.countries.filter(
      (country: Country) => country.lastReceivedPoints !== null,
    );
    const shouldReset = allowMultiple
      ? isNextVotingCountry
      : countriesWithPoints.length === pointsSystem.length;

    const nextVotingCountryIndex =
      state.votingCountryIndex + (isNextVotingCountry ? 1 : 0);
    const isJuryVotingOver =
      nextVotingCountryIndex === countriesStore.getVotingCountriesLength();

    if (isNextVotingCountry) {
      if (isTeleportBoardAnimationEnabled()) {
        get().setShouldResetLastPointsAfterTeleport(true);
      } else {
        const timerId = setTimeout(() => {
          get().resetLastPoints();
          set({ lastPointsResetTimerId: null });
        }, ANIMATION_DURATION);

        set({ lastPointsResetTimerId: timerId });
      }
    }

    const isFirstPointOfSet = state.votingPointsIndex === 0;

    if (isFirstPointOfSet && state.lastPointsResetTimerId) {
      clearTimeout(state.lastPointsResetTimerId);
    }
    if (isFirstPointOfSet && isTeleportBoardAnimationEnabled()) {
      get().setShouldResetLastPointsAfterTeleport(false);
    }

    const updatedCountries = stabilizeCountries(
      currentStage.countries,
      currentStage.countries.map((country) => {
        // Reuse the original object whenever nothing changes so memoized
        // items can bail out by reference.
        const needsReset =
          isFirstPointOfSet &&
          (country.lastReceivedPoints !== null ||
            country.showDouzePointsAnimation);
        const baseCountry = needsReset
          ? {
              ...country,
              lastReceivedPoints: null,
              showDouzePointsAnimation: false,
            }
          : country;

        if (country.code === countryCode) {
          return {
            ...baseCountry,
            juryPoints: baseCountry.juryPoints + votingPoints,
            points: baseCountry.points + votingPoints,
            lastReceivedPoints:
              (baseCountry.lastReceivedPoints ?? 0) + votingPoints,
            showDouzePointsAnimation: votingPointsItem.showDouzePoints,
          };
        }

        return baseCountry;
      }),
    );

    if (
      isJuryVotingOver &&
      (currentStage.votingMode === StageVotingMode.JURY_ONLY ||
        currentStage.votingMode === StageVotingMode.COMBINED)
    ) {
      // The ballots with this award in them: they break ties on the stage.
      const stageVotes = state.predefinedVotes[currentStage.id];
      const { winnerCountry, showQualificationResults, countries } =
        handleStageEnd(
          updatedCountries,
          currentStage,
          newPredefinedJuryVotes
            ? withPickedBallot(stageVotes, newPredefinedJuryVotes)
            : stageVotes,
        );

      playThemeSoundPointsAwardedIfNonDouze(votingPointsItem.showDouzePoints);
      hapticJuryAward(
        votingPoints,
        votingPointsItem.showDouzePoints,
        pointsSystem,
      );
      notifyThemeSoundStageFinished(currentStage);

      set((s) => ({
        votingCountryIndex: nextVotingCountryIndex,
        eventStages: s.eventStages.map((stage) => {
          if (stage.id === s.currentStageId) {
            return {
              ...stage,
              countries,
              isOver: true,
              isJuryVoting: false,
            };
          }

          return stage;
        }),
        shouldShowLastPoints: false,
        shouldClearPoints: true,
        winnerCountry,
        isLastSimulationAnimationFinished: !winnerCountry,
        showQualificationResults,
        predefinedVotes: newPredefinedJuryVotes
          ? {
              ...s.predefinedVotes,
              [currentStage.id]: withPickedBallot(
                s.predefinedVotes[currentStage.id],
                newPredefinedJuryVotes,
              ),
            }
          : s.predefinedVotes,
      }));

      return;
    }

    playThemeSoundPointsAwardedIfNonDouze(votingPointsItem.showDouzePoints);
    hapticJuryAward(
      votingPoints,
      votingPointsItem.showDouzePoints,
      pointsSystem,
    );

    set((s) => ({
      votingPointsIndex: isNextVotingCountry ? 0 : s.votingPointsIndex + 1,
      votingCountryIndex: isJuryVotingOver
        ? getLastCountryIndexByPoints(
            updatedCountries,
            getLastCountryCodeByPoints(
              getRemainingCountries(updatedCountries, countryCode),
              currentStage.runningOrder,
            ),
          )
        : nextVotingCountryIndex,
      eventStages: s.eventStages.map((stage) => {
        if (stage.id === s.currentStageId) {
          return {
            ...stage,
            isJuryVoting: !isJuryVotingOver,
            countries: updatedCountries,
          };
        }

        return stage;
      }),
      shouldShowLastPoints: !shouldReset,
      predefinedVotes: newPredefinedJuryVotes
        ? {
            ...s.predefinedVotes,
            [currentStage.id]: withPickedBallot(
              s.predefinedVotes[currentStage.id],
              newPredefinedJuryVotes,
            ),
          }
        : s.predefinedVotes,
      lastPointsResetTimerId: isFirstPointOfSet
        ? null
        : s.lastPointsResetTimerId,
    }));
  },

  givePredefinedJuryPointsGrouped: (options) => {
    const state = get();
    const countriesStore = useCountriesStore.getState();
    const currentStage = state.getCurrentStage();
    const { pointsSystem } = resolveStagePointsSystem(
      currentStage,
      useGeneralStore.getState(),
    );

    if (!currentStage) return;

    const votingCountries = countriesStore.getStageVotingCountries();
    const isJuryVotingOver =
      state.votingCountryIndex === votingCountries.length - 1;
    const votingCountryCode = votingCountries[state.votingCountryIndex]?.code;

    if (!votingCountryCode) return;

    const isCombinedVoting =
      currentStage.votingMode === StageVotingMode.COMBINED;

    const predefinedVotesForCountry =
      state.predefinedVotes[currentStage.id]?.[
        isCombinedVoting ? 'combined' : 'jury'
      ]?.[votingCountryCode];

    if (!predefinedVotesForCountry) return;

    const { startIndex, endIndex } = getJuryPointsGroup(
      pointsSystem,
      state.votingPointsIndex,
    );

    const pointsToGive = pointsSystem.slice(startIndex, endIndex + 1);

    if (pointsToGive.length === 0) return;

    const countriesWithRecentPoints: CountryWithPoints[] = [];

    pointsToGive.forEach((currentPoints) => {
      const vote = predefinedVotesForCountry.find(
        (v) => v.pointsId === currentPoints.id,
      );

      if (vote) {
        countriesWithRecentPoints.push({
          code: vote.countryCode,
          points: vote.points,
          showDouzePointsAnimation: vote.showDouzePointsAnimation,
        });
      }
    });

    if (countriesWithRecentPoints.length === 0) return;

    const batchHasNonDouze = countriesWithRecentPoints.some(
      (p) => !p.showDouzePointsAnimation,
    );

    // The list of lower points (docs/lower-points-list.md) played them as it
    // opened.
    if (!options?.silent) {
      playThemeSoundPointsAwardedIfNonDouze(!batchHasNonDouze);
      hapticJuryAwards(countriesWithRecentPoints, pointsSystem);
    }

    const updatedCountries = stabilizeCountries(
      currentStage.countries,
      currentStage.countries.map((country) => {
        const pointsForThisCountry = countriesWithRecentPoints.filter(
          (c) => c.code === country.code,
        );

        if (pointsForThisCountry.length === 0) {
          const needsReset =
            state.votingPointsIndex === 0 &&
            (country.lastReceivedPoints !== null ||
              country.showDouzePointsAnimation);

          return needsReset
            ? ({
                ...country,
                lastReceivedPoints: null,
                showDouzePointsAnimation: false,
              } as Country)
            : country;
        }

        const totalReceivedPoints = pointsForThisCountry.reduce(
          (sum, v) => sum + v.points,
          0,
        );

        const showDouzePointsAnimation = pointsForThisCountry.some(
          (p) => p.showDouzePointsAnimation,
        );

        return {
          ...country,
          juryPoints: country.juryPoints + totalReceivedPoints,
          points: country.points + totalReceivedPoints,
          lastReceivedPoints: totalReceivedPoints,
          showDouzePointsAnimation,
        } as Country;
      }),
    );

    const isEndOfPointsSet = endIndex === pointsSystem.length - 1;

    // The last jury's points were still to be cleared after its move: that
    // would take these away now.
    if (
      startIndex === 0 &&
      !isEndOfPointsSet &&
      isTeleportBoardAnimationEnabled()
    ) {
      get().setShouldResetLastPointsAfterTeleport(false);
    }

    // Reset last points after animation duration
    if (state.lastPointsResetTimerId && !isEndOfPointsSet) {
      clearTimeout(state.lastPointsResetTimerId);
    }

    if (isEndOfPointsSet) {
      if (isTeleportBoardAnimationEnabled()) {
        get().setShouldResetLastPointsAfterTeleport(true);
      } else {
        const timerId = setTimeout(() => {
          get().resetLastPoints();
          set({ lastPointsResetTimerId: null });
        }, ANIMATION_DURATION);

        set({ lastPointsResetTimerId: timerId });
      }
    }

    const nextVotingCountryIndex =
      state.votingCountryIndex + (isEndOfPointsSet ? 1 : 0);

    if (
      isEndOfPointsSet &&
      isJuryVotingOver &&
      (currentStage.votingMode === StageVotingMode.JURY_ONLY ||
        currentStage.votingMode === StageVotingMode.COMBINED)
    ) {
      const { winnerCountry, showQualificationResults, countries } =
        handleStageEnd(
          updatedCountries,
          currentStage,
          state.predefinedVotes[currentStage.id],
        );

      notifyThemeSoundStageFinished(currentStage);

      set({
        votingPointsIndex: 0,
        votingCountryIndex: nextVotingCountryIndex,
        eventStages: state.eventStages.map((stage) =>
          stage.id === state.currentStageId
            ? { ...stage, countries, isOver: true, isJuryVoting: false }
            : stage,
        ),
        shouldShowLastPoints: true,
        winnerCountry,
        isLastSimulationAnimationFinished: !winnerCountry,
        showQualificationResults,
      });

      return;
    }

    const televoteCountryIndex = getLastCountryIndexByPoints(
      updatedCountries,
      getLastCountryCodeByPoints(
        getRemainingCountries(updatedCountries, undefined),
        currentStage.runningOrder,
      ),
    );

    set({
      votingPointsIndex: isEndOfPointsSet ? 0 : endIndex + 1,
      votingCountryIndex: isEndOfPointsSet
        ? isJuryVotingOver
          ? televoteCountryIndex
          : nextVotingCountryIndex
        : state.votingCountryIndex,
      eventStages: state.eventStages.map((stage) =>
        stage.id === state.currentStageId
          ? {
              ...stage,
              isJuryVoting: !(isEndOfPointsSet && isJuryVotingOver),
              countries: updatedCountries,
            }
          : stage,
      ),
      shouldShowLastPoints: true,
    });
  },

  giveTelevotePoints: (
    countryCode: string,
    votingPoints: number,
    options?: { fromFinalReveal?: boolean },
  ) => {
    const state = get();
    const currentStage = state.getCurrentStage();

    if (!currentStage) return;

    // Final televote reveal guard: if this award would finish the last Grand
    // Final country while the reveal is eligible, buffer it instead of applying
    // it to the board. The reveal panel commits it (via
    // `commitPendingFinalRevealTelevote`, which passes `fromFinalReveal`) once it
    // is mounted, so the last country's points are only ever revealed by the
    // animation — never flashed on the board, even if the user spams "Random".
    // The "Finish randomly" button bypasses this because it does not route
    // through `giveTelevotePoints`.
    if (!options?.fromFinalReveal) {
      const revealInfo = getFinalRevealInfo(
        currentStage,
        useGeneralStore.getState().settings.enableFinalReveal,
        state.predefinedVotes[currentStage.id],
      );

      if (revealInfo && revealInfo.lastCode === countryCode) {
        if (!state.pendingFinalRevealTelevote) {
          set({
            pendingFinalRevealTelevote: { countryCode, points: votingPoints },
          });
        }

        return;
      }
    }

    let updatedCountries = currentStage.countries.map((country) => {
      if (country.code === countryCode) {
        return {
          ...country,
          televotePoints: country.televotePoints + (votingPoints ?? 0),
          points: country.points + (votingPoints ?? 0),
          lastReceivedPoints: votingPoints ?? null,
          isVotingFinished: true,
        } as Country;
      }

      return country;
    });

    const lastCountryIndexByPoints = getLastCountryIndexByPoints(
      updatedCountries,
      getLastCountryCodeByPoints(
        getRemainingCountries(updatedCountries, countryCode),
        currentStage.runningOrder,
      ),
    );
    const isVotingFinished = isVotingOver(lastCountryIndexByPoints);

    // The final reveal is the last country's own animation.
    if (!options?.fromFinalReveal) {
      const compare = createStageComparator(
        currentStage,
        state.predefinedVotes[currentStage.id],
      );
      const placeIn = (countries: Country[]) =>
        [...countries]
          .sort(compare)
          .findIndex((country) => country.code === countryCode);

      startTelevoteAnimation({
        stageId: currentStage.id,
        code: countryCode,
        points: votingPoints ?? 0,
        televotePoints:
          updatedCountries.find((country) => country.code === countryCode)
            ?.televotePoints ?? 0,
        moves: placeIn(currentStage.countries) !== placeIn(updatedCountries),
      });
    }

    let winnerCountry: Country | null = null;
    let showQualificationResults = false;

    if (isVotingFinished) {
      ({
        winnerCountry,
        showQualificationResults,
        countries: updatedCountries,
      } = handleStageEnd(
        updatedCountries,
        currentStage,
        state.predefinedVotes[currentStage.id],
      ));
    }

    if ((votingPoints ?? 0) > 0) playThemeSound('televotePointsReveal');
    // The final reveal plays its own cues over its animation.
    if (!options?.fromFinalReveal) {
      hapticTelevoteAward(votingPoints ?? 0, currentStage);
    }
    if (isVotingFinished) {
      notifyThemeSoundStageFinished(currentStage);
    }

    set({
      votingCountryIndex: lastCountryIndexByPoints,
      eventStages: state.eventStages.map((stage) => {
        if (stage.id === state.currentStageId) {
          return {
            ...stage,
            countries: updatedCountries,
            isOver: isVotingFinished,
          };
        }

        return stage;
      }),
      shouldShowLastPoints: false,
      shouldClearPoints: true,
      winnerCountry,
      isLastSimulationAnimationFinished: !winnerCountry,
      showQualificationResults,
      televotingProgress: state.televotingProgress + 1,
    });
  },

  commitPendingFinalRevealTelevote: () => {
    const { pendingFinalRevealTelevote } = get();

    if (!pendingFinalRevealTelevote) return;

    set({ pendingFinalRevealTelevote: null });

    // `fromFinalReveal` bypasses the buffering guard so the award is actually
    // applied. This runs only while the reveal panel is mounted, so the store
    // update is consumed by the animation rather than shown on the board.
    get().giveTelevotePoints(
      pendingFinalRevealTelevote.countryCode,
      pendingFinalRevealTelevote.points,
      { fromFinalReveal: true },
    );
  },

  givePredefinedJuryPoint: () => {
    const state = get();
    const currentStage = state.getCurrentStage();
    const { pointsSystem } = resolveStagePointsSystem(
      currentStage,
      useGeneralStore.getState(),
    );

    if (!currentStage) return;

    const votingCountry = useCountriesStore.getState().getVotingCountry();

    if (!votingCountry) return;

    const predefinedVotesForStage = state.predefinedVotes[currentStage.id];

    if (!predefinedVotesForStage) return;

    const votes =
      currentStage.votingMode === StageVotingMode.COMBINED
        ? predefinedVotesForStage.combined
        : predefinedVotesForStage.jury;

    const votesFromCountry = votes?.[votingCountry.code];

    if (!votesFromCountry) return;

    const currentPoints = pointsSystem[state.votingPointsIndex];

    const vote = votesFromCountry.find((v) => v.pointsId === currentPoints.id);

    if (!vote) return;

    get().giveJuryPoints(vote.countryCode);
  },

  givePredefinedTelevotePoints: () => {
    const state = get();
    const currentStage = state.getCurrentStage();
    const { revealTelevoteLowestToHighest } =
      useGeneralStore.getState().settings;

    if (!currentStage) return;

    if (revealTelevoteLowestToHighest) {
      // In reveal mode, give points to the country with the lowest points
      const nextLowestCountry = state.getNextLowestTelevoteCountry();

      if (!nextLowestCountry || !nextLowestCountry.country) return;

      get().giveTelevotePoints(
        nextLowestCountry.country.code,
        state.currentRevealTelevotePoints,
      );

      return;
    }

    // Original logic for normal mode
    const votingCountry = useCountriesStore.getState().getVotingCountry(); // This is the country receiving points

    if (!votingCountry) return;

    const televoteTotals = getTelevoteTotals(state, currentStage);

    if (!televoteTotals) return;

    const totalPoints = televoteTotals[votingCountry.code] ?? 0;

    const isFirstTelevoteCountry =
      currentStage.countries.filter((country) => country.isVotingFinished)
        .length === 0;

    if (isFirstTelevoteCountry) {
      if (state.lastPointsResetTimerId) {
        clearTimeout(state.lastPointsResetTimerId);
      }
      get().resetLastPoints();
    }

    get().giveTelevotePoints(votingCountry.code, totalPoints);
  },

  giveManualTelevotePointsInRevealMode: (countryCode: string) => {
    const state = get();
    const currentStage = state.getCurrentStage();

    if (!currentStage) return;

    // Get the current reveal points and the next lowest country
    const currentRevealPoints = state.currentRevealTelevotePoints;
    const nextLowestCountry = state.getNextLowestTelevoteCountry();

    if (!nextLowestCountry || !nextLowestCountry.country) return;

    // If the clicked country is not the next lowest country, we need to swap votes
    if (countryCode !== nextLowestCountry.country?.code) {
      const predefinedVotes = state.predefinedVotes[currentStage.id];
      const typed = state.typedTelevote[currentStage.id];

      if (typed) {
        // No ballots behind these points: the two totals change places.
        const points = state.countryPoints[currentStage.id] ?? {};
        const swapped = swapTypedTelevote(
          typed,
          points,
          countryCode,
          nextLowestCountry.country.code,
        );

        set((s) => ({
          typedTelevote: { ...s.typedTelevote, [currentStage.id]: swapped },
          countryPoints: {
            ...s.countryPoints,
            [currentStage.id]: withTypedTelevote(points, swapped),
          },
        }));
      } else if (predefinedVotes) {
        // Swap votes between the clicked country and the next lowest country
        const updatedPredefinedVotes = swapVotesBetweenCountries(
          predefinedVotes,
          countryCode,
          nextLowestCountry.country.code,
        );

        // Recalculate country points after the swap
        const recalculatedCountryPoints = recalculateCountryPoints(
          currentStage,
          updatedPredefinedVotes,
        );

        // Update the store with swapped votes and recalculated points
        set((s) => ({
          countryPoints: {
            ...s.countryPoints,
            [currentStage.id]: recalculatedCountryPoints,
          },
          predefinedVotes: {
            ...s.predefinedVotes,
            [currentStage.id]: updatedPredefinedVotes,
          },
        }));
      }
    }

    // Give the televote points to the clicked country
    get().giveTelevotePoints(countryCode, currentRevealPoints);
  },

  giveRandomJuryPoints: () => {
    const state = get();
    const countriesStore = useCountriesStore.getState();
    const currentStage = state.getCurrentStage();
    const { pointsSystem } = resolveStagePointsSystem(
      currentStage,
      useGeneralStore.getState(),
    );

    if (!currentStage) return;
    const votingCountries = countriesStore.getStageVotingCountries();

    const isJuryVotingOver =
      state.votingCountryIndex === votingCountries.length - 1;
    const votingCountryCode = votingCountries[state.votingCountryIndex]?.code;

    const isCombinedVoting =
      currentStage.votingMode === StageVotingMode.COMBINED;

    const predefinedJuryVotes =
      state.predefinedVotes[currentStage.id]?.[
        isCombinedVoting ? 'combined' : 'jury'
      ]?.[votingCountryCode];

    if (!predefinedJuryVotes) return;

    const countriesWithRecentPoints: CountryWithPoints[] = [];
    const pointsToGive = pointsSystem.slice(state.votingPointsIndex);

    pointsToGive.forEach((currentPoints) => {
      const vote = predefinedJuryVotes.find(
        (v) => v.pointsId === currentPoints.id,
      );

      if (vote) {
        countriesWithRecentPoints.push({
          code: vote.countryCode,
          points: vote.points,
          showDouzePointsAnimation: vote.showDouzePointsAnimation,
        });
      }
    });

    const updatedCountries = stabilizeCountries(
      currentStage.countries,
      currentStage.countries.map((country) => {
        const pointsForThisCountry = countriesWithRecentPoints.filter(
          (c) => c.code === country.code,
        );

        const totalReceivedPoints = pointsForThisCountry.reduce(
          (sum, v) => sum + v.points,
          0,
        );

        // If this country is not receiving new points, preserve its existing
        // lastReceivedPoints (only reset when a new set of points starts), and
        // keep the object reference when the reset changes nothing.
        if (pointsForThisCountry.length === 0) {
          const needsReset =
            state.votingPointsIndex === 0 &&
            (country.lastReceivedPoints !== null ||
              country.showDouzePointsAnimation);

          return needsReset
            ? {
                ...country,
                lastReceivedPoints: null,
                showDouzePointsAnimation: false,
              }
            : country;
        }

        const showDouzePointsAnimation = pointsForThisCountry.some(
          (p) => p.showDouzePointsAnimation,
        );
        const totalPoints = pointsForThisCountry.reduce(
          (sum, v) => sum + v.points,
          0,
        );

        return {
          ...country,
          juryPoints: country.juryPoints + totalReceivedPoints,
          points: country.points + totalReceivedPoints,
          lastReceivedPoints: totalPoints,
          showDouzePointsAnimation,
        };
      }),
    );

    hapticJuryAwards(countriesWithRecentPoints, pointsSystem);

    if (state.lastPointsResetTimerId) {
      clearTimeout(state.lastPointsResetTimerId);
    }

    if (isTeleportBoardAnimationEnabled()) {
      get().setShouldResetLastPointsAfterTeleport(true);
    } else {
      const timerId = setTimeout(() => {
        get().resetLastPoints();
        set({ lastPointsResetTimerId: null });
      }, ANIMATION_DURATION);

      set({ lastPointsResetTimerId: timerId });
    }

    if (
      isJuryVotingOver &&
      (currentStage.votingMode === StageVotingMode.JURY_ONLY ||
        currentStage.votingMode === StageVotingMode.COMBINED)
    ) {
      const { winnerCountry, showQualificationResults, countries } =
        handleStageEnd(
          updatedCountries,
          currentStage,
          state.predefinedVotes[currentStage.id],
        );

      notifyThemeSoundStageFinished(currentStage);

      set({
        votingPointsIndex: 0,
        votingCountryIndex: state.votingCountryIndex + 1,
        eventStages: state.eventStages.map((stage) => {
          if (stage.id === state.currentStageId) {
            return {
              ...stage,
              countries,
              isOver: true,
              isJuryVoting: false,
            };
          }

          return stage;
        }),
        shouldShowLastPoints: true,
        winnerCountry,
        isLastSimulationAnimationFinished: !winnerCountry,
        showQualificationResults,
      });

      return;
    }

    const televoteCountryIndex = getLastCountryIndexByPoints(
      updatedCountries,
      getLastCountryCodeByPoints(
        getRemainingCountries(updatedCountries, undefined),
        currentStage.runningOrder,
      ),
    );

    set({
      votingPointsIndex: 0,
      votingCountryIndex: isJuryVotingOver
        ? televoteCountryIndex
        : state.votingCountryIndex + 1,
      eventStages: state.eventStages.map((stage) => {
        if (stage.id === state.currentStageId) {
          return {
            ...stage,
            isJuryVoting: !isJuryVotingOver,
            countries: updatedCountries,
          };
        }

        return stage;
      }),
      shouldShowLastPoints: true,
    });
  },

  finishJuryVotingRandomly: (options) => {
    const state = get();
    const countriesStore = useCountriesStore.getState();
    const currentStage = state.getCurrentStage();
    const { pointsSystem } = resolveStagePointsSystem(
      currentStage,
      useGeneralStore.getState(),
    );

    if (!currentStage) return;

    const predefinedJuryVotes =
      state.predefinedVotes[currentStage.id]?.[
        currentStage.votingMode === StageVotingMode.COMBINED
          ? 'combined'
          : 'jury'
      ];

    if (!predefinedJuryVotes) return;

    playHaptic({ id: 'votingRush' });

    const votingCountries = countriesStore.getStageVotingCountries();
    let countriesLeft = votingCountries.length - state.votingCountryIndex;

    let updatedCountries = [...currentStage.countries];

    // All at once (docs/jurors.md): every ballot lands together, each row
    // showing the jury points it got for a beat, no douze animations.
    if (options?.together) {
      const received = new Map<string, number>();

      votingCountries.forEach((voter, index) => {
        if (index < state.votingCountryIndex) return;
        const ballot = predefinedJuryVotes[voter.code];

        if (!ballot) return;
        const pointsToGive =
          index === state.votingCountryIndex
            ? pointsSystem.slice(state.votingPointsIndex)
            : pointsSystem;

        pointsToGive.forEach((currentPoints) => {
          const vote = ballot.find((v) => v.pointsId === currentPoints.id);

          if (vote) {
            received.set(
              vote.countryCode,
              (received.get(vote.countryCode) ?? 0) + vote.points,
            );
          }
        });
      });

      updatedCountries = updatedCountries.map((country) => {
        const total = received.get(country.code);

        return total
          ? {
              ...country,
              juryPoints: country.juryPoints + total,
              points: country.points + total,
              lastReceivedPoints: total,
              showDouzePointsAnimation: false,
            }
          : {
              ...country,
              lastReceivedPoints: null,
              showDouzePointsAnimation: false,
            };
      });
      countriesLeft = 0;
    }

    while (countriesLeft > 0) {
      const votingCountryIndex = votingCountries.length - countriesLeft;
      const votingCountryCode = votingCountries[votingCountryIndex]?.code;

      const votesForCountry = predefinedJuryVotes[votingCountryCode];

      if (!votesForCountry) {
        countriesLeft = countriesLeft - 1;
        continue;
      }

      const countriesWithRecentPoints: CountryWithPoints[] = [];

      const isCurrentVotingCountry =
        votingCountryIndex === state.votingCountryIndex;

      const pointsToGive = isCurrentVotingCountry
        ? pointsSystem.slice(state.votingPointsIndex)
        : pointsSystem;

      pointsToGive.forEach((currentPoints) => {
        const vote = votesForCountry.find(
          (v) => v.pointsId === currentPoints.id,
        );

        if (vote) {
          countriesWithRecentPoints.push({
            code: vote.countryCode,
            points: vote.points,
            showDouzePointsAnimation: vote.showDouzePointsAnimation,
          });
        }
      });

      updatedCountries = updatedCountries.map((country) => {
        const pointsForThisCountry = countriesWithRecentPoints.filter(
          (c) => c.code === country.code,
        );

        if (pointsForThisCountry.length === 0) {
          return country;
        }

        const totalReceivedPoints = pointsForThisCountry.reduce(
          (sum, v) => sum + v.points,
          0,
        );

        const showDouzePointsAnimation = pointsForThisCountry.some(
          (p) => p.showDouzePointsAnimation,
        );

        return {
          ...country,
          juryPoints: country.juryPoints + totalReceivedPoints,
          points: country.points + totalReceivedPoints,
          lastReceivedPoints: totalReceivedPoints,
          showDouzePointsAnimation,
        };
      });

      countriesLeft = countriesLeft - 1;

      if (countriesLeft > 0) {
        updatedCountries = updatedCountries.map((c) =>
          c.lastReceivedPoints === null && !c.showDouzePointsAnimation
            ? c
            : {
                ...c,
                lastReceivedPoints: null,
                showDouzePointsAnimation: false,
              },
        );
      }
    }

    updatedCountries = stabilizeCountries(
      currentStage.countries,
      updatedCountries,
    );

    if (state.lastPointsResetTimerId) {
      clearTimeout(state.lastPointsResetTimerId);
    }
    if (isTeleportBoardAnimationEnabled()) {
      get().setShouldResetLastPointsAfterTeleport(true);
    } else {
      const timerId = setTimeout(() => {
        get().resetLastPoints();
        set({ lastPointsResetTimerId: null });
      }, ANIMATION_DURATION);

      set({ lastPointsResetTimerId: timerId });
    }

    const isStageOver =
      currentStage.votingMode === StageVotingMode.JURY_ONLY ||
      currentStage.votingMode === StageVotingMode.COMBINED;

    if (isStageOver) {
      const { winnerCountry, showQualificationResults, countries } =
        handleStageEnd(
          updatedCountries,
          currentStage,
          state.predefinedVotes[currentStage.id],
        );

      notifyThemeSoundStageFinished(currentStage);

      set({
        votingPointsIndex: 0,
        votingCountryIndex: votingCountries.length,
        eventStages: state.eventStages.map((stage) =>
          stage.id === state.currentStageId
            ? { ...stage, countries, isOver: true, isJuryVoting: false }
            : stage,
        ),
        shouldShowLastPoints: false,
        winnerCountry,
        isLastSimulationAnimationFinished: !winnerCountry,
        showQualificationResults,
      });
    } else {
      // Transition to televote
      const televoteCountryIndex = getLastCountryIndexByPoints(
        updatedCountries,
        getLastCountryCodeByPoints(
          getRemainingCountries(updatedCountries, undefined),
          currentStage.runningOrder,
        ),
      );

      set({
        votingPointsIndex: 0,
        votingCountryIndex: televoteCountryIndex,
        eventStages: state.eventStages.map((stage) =>
          stage.id === state.currentStageId
            ? {
                ...stage,
                countries: updatedCountries,
                isJuryVoting: false,
              }
            : stage,
        ),
        shouldShowLastPoints: false,
      });
    }
  },

  finishTelevoteVotingRandomly: () => {
    const state = get();
    const currentStage = state.getCurrentStage();

    if (!currentStage) return;

    const televoteTotals = getTelevoteTotals(state, currentStage);

    if (!televoteTotals) return;

    playHaptic({ id: 'votingRush' });

    const countriesToVote = currentStage.countries.filter(
      (country) => !country.isVotingFinished,
    );

    const updatedCountries = currentStage.countries.map((country) => {
      const countryToVote = countriesToVote.find(
        (c) => c.code === country.code,
      );

      if (!countryToVote) return country;

      const randomVotingPoints = televoteTotals[country.code] ?? 0;

      return {
        ...country,
        televotePoints: country.televotePoints + randomVotingPoints,
        points: country.points + randomVotingPoints,
        isVotingFinished: true,
        lastReceivedPoints: randomVotingPoints,
      };
    });

    const televoteAwarded = updatedCountries.filter(
      (c) => (c.lastReceivedPoints ?? 0) > 0,
    );

    if (televoteAwarded.length > 0) playThemeSound('televotePointsReveal');

    const {
      winnerCountry,
      showQualificationResults,
      countries: finalCountries,
    } = handleStageEnd(
      updatedCountries,
      currentStage,
      state.predefinedVotes[currentStage.id],
    );

    notifyThemeSoundStageFinished(currentStage);

    set({
      votingCountryIndex: -1,
      eventStages: state.eventStages.map((stage: EventStage) =>
        stage.id === state.currentStageId
          ? { ...stage, countries: finalCountries, isOver: true }
          : stage,
      ),
      shouldShowLastPoints: false,
      shouldClearPoints: true,
      winnerCountry,
      isLastSimulationAnimationFinished: !winnerCountry,
      showQualificationResults,
      televotingProgress: state.televotingProgress + countriesToVote.length,
    });
  },

  computeSplitScreenQualifierCandidatesIfNeeded: () => {
    const state = get();
    const context = getCurrentSplitScreenContext(state);

    if (!context) return false;

    const { currentStage, qualifiedCount, remainingSlots } = context;
    const { enableSplitScreenForLastQualifier } =
      useGeneralStore.getState().settings;
    const canUseSplitScreen = canUseSplitScreenForRemainingSlots(
      remainingSlots,
      enableSplitScreenForLastQualifier,
    );

    if (!canUseSplitScreen) return false;

    const hasCachedCandidates =
      state.splitScreenQualifierCandidatesStageId === currentStage.id &&
      state.splitScreenQualifierCandidatesQualifiedCount === qualifiedCount &&
      state.splitScreenQualifierCandidates.length > 0;

    if (hasCachedCandidates) {
      return true;
    }

    const candidates = pickSplitScreenCandidates(
      state,
      currentStage,
      qualifiedCount,
    );

    if (candidates.length === 0) return false;

    set((s) => {
      const currentShownCountByStage =
        s.splitScreenQualifierShownCountByStage[currentStage.id] || {};

      const nextShownCountByStage = { ...currentShownCountByStage };

      candidates.forEach((candidate) => {
        nextShownCountByStage[candidate.code] =
          (nextShownCountByStage[candidate.code] || 0) + 1;
      });

      return {
        splitScreenQualifierCandidates: candidates,
        splitScreenQualifierCandidatesStageId: currentStage.id,
        splitScreenQualifierCandidatesQualifiedCount: qualifiedCount,
        splitScreenQualifierShownCountByStage: {
          ...s.splitScreenQualifierShownCountByStage,
          [currentStage.id]: nextShownCountByStage,
        },
        splitScreenQualifierLastShownByStage: {
          ...s.splitScreenQualifierLastShownByStage,
          [currentStage.id]: candidates.map((candidate) => candidate.code),
        },
      };
    });

    return true;
  },

  openSplitScreenQualifierModal: () => {
    if (get().splitScreenQualifierModalOpen) {
      return true;
    }

    const hasCandidates = get().computeSplitScreenQualifierCandidatesIfNeeded();

    if (!hasCandidates) {
      return false;
    }

    set({
      splitScreenQualifierModalOpen: true,
    });

    return true;
  },

  closeSplitScreenQualifierModal: () => {
    if (!get().splitScreenQualifierModalOpen) {
      return;
    }

    set({
      splitScreenQualifierModalOpen: false,
    });
  },

  pickQualifierFromSplitScreenCandidatesRandomly: () => {
    const state = get();

    if (state.splitScreenQualifierCandidates.length === 0) return;

    let selectedCandidate: SplitScreenQualifierCandidate | undefined;

    // A random pick carries no user intent about *which* country should win, so
    // it reveals the qualifier rather than deciding it: resolve to the shown
    // candidate that actually qualifies (the one ranked highest by predefined
    // points) instead of picking uniformly at random. Because the candidate set
    // always contains a genuine qualifier (the "anchor" from the top remaining
    // slots) and any candidate ranked above it is also within the cutoff, the
    // top-ranked candidate is always a real predefined qualifier. That keeps
    // `pickQualifier` from swapping votes, so predefined results always stand —
    // whether they were loaded from a save, typed in the predefinition modal, or
    // generated for this run. Manual picks still swap: there the choice is
    // deliberate and is meant to decide who qualifies.
    const currentStage = state.getCurrentStage();
    const stageCountryPoints = currentStage
      ? state.countryPoints[currentStage.id]
      : undefined;

    if (currentStage && stageCountryPoints) {
      const rankByCode = new Map(
        getRankedCountriesWithPoints(
          currentStage,
          stageCountryPoints,
          state.predefinedVotes[currentStage.id],
        ).map((country, index) => [country.code, index]),
      );

      const sortedByRank = [...state.splitScreenQualifierCandidates].sort(
        (a, b) =>
          (rankByCode.get(a.code) ?? Infinity) -
          (rankByCode.get(b.code) ?? Infinity),
      );

      [selectedCandidate] = sortedByRank;
    }

    if (!selectedCandidate) {
      const randomIndex = Math.floor(
        Math.random() * state.splitScreenQualifierCandidates.length,
      );

      selectedCandidate = state.splitScreenQualifierCandidates[randomIndex];
    }

    if (!selectedCandidate) return;

    set({
      splitScreenQualifierModalOpen: false,
    });

    get().pickQualifier(selectedCandidate.code);
  },

  pickQualifier: (countryCode: string, options?: { silent?: boolean }) => {
    const state = get();
    const currentStage = state.getCurrentStage();

    if (!currentStage || currentStage.isOver) return;

    const qualifiersAmount = getQualifiersAmount(currentStage);

    if (qualifiersAmount === 0) return;

    const stageCountryPoints = state.countryPoints[currentStage.id];

    if (!stageCountryPoints) return;

    const predefinedVotes = state.predefinedVotes[currentStage.id];

    if (!predefinedVotes) return;

    if (!currentStage.countries || currentStage.countries.length === 0) return;

    // Check if there are enough countries to qualify
    const availableCountries = currentStage.countries.filter(
      (country) => !hasQualifiedFromStage(country, currentStage.id),
    );

    if (availableCountries.length === 0) return;

    // Check if the selected country is already qualified for this stage
    const selectedCountry = currentStage.countries.find(
      (country) => country.code === countryCode,
    );

    if (
      !selectedCountry ||
      hasQualifiedFromStage(selectedCountry, currentStage.id)
    )
      return;

    // The entries that would take the open places of the target stage
    // being filled (with one target stage: every place left).
    const topCountries = getEntriesForOpenPlaces(
      currentStage,
      stageCountryPoints,
      predefinedVotes,
    );

    // Check if the selected country would have qualified by predefined votes
    const wouldHaveQualified = topCountries.some(
      (country) => country.code === countryCode,
    );

    let updatedPredefinedVotes = predefinedVotes;

    // If the country wouldn't have qualified, we need to swap votes
    if (!wouldHaveQualified) {
      // Find the lowest qualifying country from the remaining top countries
      const lowestQualifyingCountry = topCountries[topCountries.length - 1];

      if (lowestQualifyingCountry) {
        // Use reusable helper to swap predefined votes
        updatedPredefinedVotes = swapVotesBetweenCountries(
          predefinedVotes,
          countryCode,
          lowestQualifyingCountry.code,
        );

        const typed = state.typedTelevote[currentStage.id];
        const swappedTyped =
          typed &&
          swapTypedTelevote(
            typed,
            stageCountryPoints,
            countryCode,
            lowestQualifyingCountry.code,
          );

        // Recalculate country points after the swap
        const recalculatedCountryPoints = withTypedTelevote(
          recalculateCountryPoints(currentStage, updatedPredefinedVotes),
          swappedTyped,
        );

        // Update the countryPoints in the store
        set((s) => ({
          ...(swappedTyped
            ? {
                typedTelevote: {
                  ...s.typedTelevote,
                  [currentStage.id]: swappedTyped,
                },
              }
            : {}),
          countryPoints: {
            ...s.countryPoints,
            [currentStage.id]: recalculatedCountryPoints,
          },
          predefinedVotes: {
            ...s.predefinedVotes,
            [currentStage.id]: updatedPredefinedVotes,
          },
        }));

        // Update the local variable for use in the rest of the function
        Object.assign(stageCountryPoints, recalculatedCountryPoints);
      }
    }

    if (!options?.silent) {
      playThemeSound('qualifierPicked');
      playHaptic({ id: 'qualifierLockIn' });
    }

    // Mark the selected country as qualified
    set((s) => {
      // Get the current qualification order for this stage
      const currentStageQualificationOrder =
        s.qualificationOrder[currentStage.id] || {};
      const nextOrderNumber =
        Object.keys(currentStageQualificationOrder).length + 1;

      const updatedEventStages = s.eventStages.map((stage) =>
        stage.id === currentStage.id
          ? {
              ...stage,
              countries: stage.countries.map((country) =>
                country.code === countryCode
                  ? assignPointsToCountry(
                      currentStage,
                      stageCountryPoints[countryCode],
                      {
                        ...country,
                        qualifiedFromStageIds: [
                          ...(country.qualifiedFromStageIds ?? []),
                          currentStage.id,
                        ],
                      },
                    )
                  : country,
              ),
            }
          : stage,
      );

      // Check if all qualifiers have been selected
      const updatedStage = updatedEventStages.find(
        (stage) => stage.id === currentStage.id,
      );
      const qualifiedCount =
        updatedStage?.countries.filter((country) =>
          (country.qualifiedFromStageIds ?? []).includes(currentStage.id),
        ).length || 0;
      const isStageComplete = qualifiedCount >= qualifiersAmount;

      const newQualificationOrder = {
        ...s.qualificationOrder,
        [currentStage.id]: {
          ...currentStageQualificationOrder,
          [countryCode]: nextOrderNumber,
        },
      };

      // If stage is complete, assign points to all countries and mark stage as over
      if (isStageComplete) {
        const finalUpdatedEventStages = updatedEventStages.map((stage) =>
          stage.id === currentStage.id
            ? {
                ...stage,
                countries: stage.countries.map((country) =>
                  assignPointsToCountry(
                    currentStage,
                    stageCountryPoints[country.code],
                    country,
                  ),
                ),
                isOver: true,
              }
            : stage,
        );

        queueMicrotask(() => notifyThemeSoundStageFinished(currentStage));
        // After the lock-in: everyone left didn't qualify.
        playHaptic({ id: 'nonQualifiers' }, { delayMs: 600 });

        return {
          eventStages: finalUpdatedEventStages,
          showQualificationResults: true,
          qualificationOrder: newQualificationOrder,
          splitScreenQualifierModalOpen: false,
          splitScreenQualifierCandidates: [],
          splitScreenQualifierCandidatesStageId: null,
          splitScreenQualifierCandidatesQualifiedCount: null,
        };
      }

      // Otherwise, just update the stages and qualification order
      return {
        eventStages: updatedEventStages,
        qualificationOrder: newQualificationOrder,
        splitScreenQualifierModalOpen: false,
        splitScreenQualifierCandidates: [],
        splitScreenQualifierCandidatesStageId: null,
        splitScreenQualifierCandidatesQualifiedCount: null,
      };
    });
  },

  pickQualifierRandomly: () => {
    const state = get();
    const currentStage = state.getCurrentStage();

    if (!currentStage || currentStage.isOver) return;

    const qualifiersAmount = getQualifiersAmount(currentStage);

    if (qualifiersAmount === 0) return;

    const stageCountryPoints = state.countryPoints[currentStage.id];

    if (!stageCountryPoints) return;

    const predefinedVotes = state.predefinedVotes[currentStage.id];

    if (!predefinedVotes) return;

    if (!currentStage.countries || currentStage.countries.length === 0) return;

    // Check if there are enough countries to qualify
    const availableCountries = currentStage.countries.filter(
      (country) => !hasQualifiedFromStage(country, currentStage.id),
    );

    if (availableCountries.length === 0) return;

    // A random pick reveals one of the entries that take the open places of
    // the target stage being filled, so predefined results stand.
    const topCountries = getEntriesForOpenPlaces(
      currentStage,
      stageCountryPoints,
      predefinedVotes,
    );

    if (topCountries.length === 0) return;

    const randomIndex = Math.floor(Math.random() * topCountries.length);
    const selectedCountry = topCountries[randomIndex];

    playThemeSound('qualifierPicked');
    playHaptic({ id: 'qualifierLockIn' });

    // Mark the selected country as qualified
    set((s) => {
      // Get the current qualification order for this stage
      const currentStageQualificationOrder =
        s.qualificationOrder[currentStage.id] || {};
      const nextOrderNumber =
        Object.keys(currentStageQualificationOrder).length + 1;

      const updatedEventStages = s.eventStages.map((stage) =>
        stage.id === currentStage.id
          ? {
              ...stage,
              countries: stage.countries.map((country) =>
                country.code === selectedCountry.code
                  ? assignPointsToCountry(
                      currentStage,
                      stageCountryPoints[selectedCountry.code],
                      {
                        ...country,
                        qualifiedFromStageIds: [
                          ...(country.qualifiedFromStageIds ?? []),
                          currentStage.id,
                        ],
                      },
                    )
                  : country,
              ),
            }
          : stage,
      );

      // Check if all qualifiers have been selected
      const updatedStage = updatedEventStages.find(
        (stage) => stage.id === currentStage.id,
      );
      const qualifiedCount =
        updatedStage?.countries.filter((country) =>
          (country.qualifiedFromStageIds ?? []).includes(currentStage.id),
        ).length || 0;
      const isStageComplete = qualifiedCount >= qualifiersAmount;

      const newQualificationOrder = {
        ...s.qualificationOrder,
        [currentStage.id]: {
          ...currentStageQualificationOrder,
          [selectedCountry.code]: nextOrderNumber,
        },
      };

      // If stage is complete, assign points to all countries and mark stage as over
      if (isStageComplete) {
        const finalUpdatedEventStages = updatedEventStages.map((stage) =>
          stage.id === currentStage.id
            ? {
                ...stage,
                countries: stage.countries.map((country) =>
                  assignPointsToCountry(
                    currentStage,
                    stageCountryPoints[country.code],
                    country,
                  ),
                ),
                isOver: true,
              }
            : stage,
        );

        queueMicrotask(() => notifyThemeSoundStageFinished(currentStage));
        // After the lock-in: everyone left didn't qualify.
        playHaptic({ id: 'nonQualifiers' }, { delayMs: 600 });

        return {
          eventStages: finalUpdatedEventStages,
          showQualificationResults: true,
          qualificationOrder: newQualificationOrder,
          splitScreenQualifierModalOpen: false,
          splitScreenQualifierCandidates: [],
          splitScreenQualifierCandidatesStageId: null,
          splitScreenQualifierCandidatesQualifiedCount: null,
        };
      }

      // Otherwise, just update the stages and qualification order
      return {
        eventStages: updatedEventStages,
        qualificationOrder: newQualificationOrder,
        splitScreenQualifierModalOpen: false,
        splitScreenQualifierCandidates: [],
        splitScreenQualifierCandidatesStageId: null,
        splitScreenQualifierCandidatesQualifiedCount: null,
      };
    });
  },
});
