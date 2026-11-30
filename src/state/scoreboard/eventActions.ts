import { StateCreator } from 'zustand';

import { EventStage, StageVotingMode } from '../../models';
import { useCountriesStore } from '../countriesStore';
import { useGeneralStore } from '../generalStore';

import { ensureScoreboardEngine } from './engineLoader';
import {
  createCountriesComparator,
  createStageComparator,
  getLastCountryCodeByPoints,
  getLastCountryIndexByPoints,
  getRemainingCountries,
} from './helpers';
import { ScoreboardState } from './types';

import { playHaptic } from '@/native/haptics';
import { playThemeSound } from '@/theme/playThemeSound';

type EventActions = {
  setEventStages: (eventStages: EventStage[]) => void;
  startEvent: () => Promise<void>;
  prepareForNextStage: (shouldUpdateStore?: boolean) => {
    updatedEventStages: EventStage[];
    nextStage: EventStage | null;
    currentStageIndex: number;
  };
  continueToNextPhase: () => Promise<void>;
  closeQualificationResults: () => void;
  triggerRestartEvent: () => void;
  leaveEvent: () => void;
};

export const createEventActions: StateCreator<
  ScoreboardState,
  [['zustand/devtools', never]],
  [],
  EventActions
> = (set, get) => ({
  setEventStages: (eventStages: EventStage[]) => {
    set({ eventStages });
  },

  startEvent: async () => {
    // The voting/reveal/predefinition actions are installed lazily; this is
    // the hard ordering guarantee on the start flow (the idle preloader has
    // normally resolved this long before the tap).
    await ensureScoreboardEngine();

    // Also covers Restart, which routes back through EventSetupModal.
    get().resetJuryScaleReveal();

    // Start from the setup is always a new show with its own votes, even
    // after replaying a saved contest or a real show (a real show's Restart
    // goes through `startRealShow` instead). Left on, the flag would keep the
    // votes cleared below from being drawn again.
    set({ isReplayingSavedVotes: false, realShow: null });

    const enablePredefined =
      useGeneralStore.getState().settings.enablePredefinedVotes;

    // Compute stages first so we can check the first stage's per-stage override
    const allStagesFromSetup = get().eventStages;
    // Sort stages by order property
    const newEventStages: EventStage[] = [...allStagesFromSetup].sort(
      (a, b) => (a.order ?? 0) - (b.order ?? 0),
    );

    const finalEventStages = newEventStages.map((stage, index) => ({
      ...stage,
      isLastStage: index === newEventStages.length - 1,
    }));

    const firstStage = finalEventStages[0] ?? null;
    const effectiveEnablePredefined =
      firstStage?.overrides?.enablePredefinedVotes ?? enablePredefined;

    if (!effectiveEnablePredefined) {
      set({
        predefinedVotes: {},
        countryPoints: {},
      });
    }

    set({
      qualificationOrder: {},
    });

    let firstVotingCountryIndex = 0;

    if (firstStage) {
      // When replaying a saved contest, the loaded predefined votes are
      // authoritative — never regenerate them.
      if (!effectiveEnablePredefined && !get().isReplayingSavedVotes) {
        get().predefineVotesForStage(firstStage, true);
      }
      if (firstStage.votingMode === StageVotingMode.TELEVOTE_ONLY) {
        firstVotingCountryIndex = getLastCountryIndexByPoints(
          firstStage.countries,
          getLastCountryCodeByPoints(
            getRemainingCountries(firstStage.countries, undefined),
            firstStage.runningOrder,
          ),
        );
      }
    }

    const generalStore = useGeneralStore.getState();

    generalStore.setPresentationSettings({
      isPresenting: generalStore.settings.autoStartPresentation,
    });

    set({
      eventStages: finalEventStages,
      currentStageId: firstStage?.id ?? null,
      votingCountryIndex: firstVotingCountryIndex,
      votingPointsIndex: 0,
      shouldShowLastPoints: true,
      shouldClearPoints: false,
      winnerCountry: null,
      showQualificationResults: false,
      startCounter: get().startCounter + 1,
      showAllParticipants: false,
      televotingProgress: 0,
      viewedStageId: null,
      isWinnerAnimationAlreadyDisplayed: false,
      isLastSimulationAnimationFinished: true,
      splitScreenQualifierModalOpen: false,
      splitScreenQualifierCandidates: [],
      splitScreenQualifierCandidatesStageId: null,
      splitScreenQualifierCandidatesQualifiedCount: null,
      splitScreenQualifierShownCountByStage: {},
      splitScreenQualifierLastShownByStage: {},
      revealData: null,
      isRevealAnimationComplete: false,
      pendingFinalRevealTelevote: null,
    });

    playThemeSound('stageStart');
    // The board rises in as the stage starts.
    playHaptic({ id: 'curtainUp' });
  },

  // Needed to display correct countries for post setup modals
  prepareForNextStage: (shouldUpdateStore = true) => {
    const state = get();
    const currentStage = state.getCurrentStage();

    if (!currentStage)
      return { updatedEventStages: [], nextStage: null, currentStageIndex: -1 };

    const currentStageIndex = state.eventStages.findIndex(
      (s: EventStage) => s.id === state.currentStageId,
    );
    const nextStage = state.getNextStage();

    if (!nextStage)
      return { updatedEventStages: [], nextStage: null, currentStageIndex };

    const updatedEventStages = [...state.eventStages];

    // Reset animations for current stage (reusing untouched country objects
    // so memoized board items can bail out by reference)
    updatedEventStages[currentStageIndex] = {
      ...currentStage,
      countries: currentStage.countries.map((country) =>
        country.lastReceivedPoints === null && !country.showDouzePointsAnimation
          ? country
          : {
              ...country,
              lastReceivedPoints: null,
              showDouzePointsAnimation: false,
            },
      ),
    };

    // Collect qualifiers from current stage based on qualifiesTo relationships.
    // Only do this once per transition; subsequent calls (e.g. from
    // continueToNextPhase after handleContinue) should not re-append qualifiers.
    const currentStageQualifiesTo = currentStage.qualifiesTo || [];

    // A real show's final already holds the real finalists, the jury's
    // picks of 2008 and 2009 included (docs/edition-history.md §6).
    if (
      currentStageQualifiesTo.length > 0 &&
      !nextStage.isPreparedForNextStage &&
      state.realShow === null
    ) {
      // Get all countries from current stage, sorted by total points (descending)
      const countriesWithPoints = currentStage.countries
        .map((c) => ({
          ...c,
          totalPoints: c.points,
        }))
        .sort(
          createStageComparator(
            currentStage,
            state.predefinedVotes[currentStage.id],
          ),
        );

      // Distribute qualifiers to target stages based on qualifiesTo
      if (
        currentStageQualifiesTo.some(
          (target) => target.minRank || target.maxRank,
        )
      ) {
        // Rank-based qualification
        for (const target of currentStageQualifiesTo) {
          const targetStageIndex = updatedEventStages.findIndex(
            (s) => s.id === target.targetStageId,
          );

          if (targetStageIndex === -1) continue;

          const targetStage = updatedEventStages[targetStageIndex];

          let qualifiersForTarget: typeof countriesWithPoints = [];

          if (target.minRank && target.maxRank) {
            // Specific range: minRank to maxRank (inclusive)
            qualifiersForTarget = countriesWithPoints
              .slice(target.minRank - 1, target.maxRank)
              .map((c) => ({
                ...c,
                juryPoints: 0,
                televotePoints: 0,
                points: 0,
                lastReceivedPoints: null,
                isVotingFinished: false,
              }));
          } else if (target.minRank && !target.maxRank) {
            // From minRank to end
            qualifiersForTarget = countriesWithPoints
              .slice(target.minRank - 1)
              .map((c) => ({
                ...c,
                juryPoints: 0,
                televotePoints: 0,
                points: 0,
                lastReceivedPoints: null,
                isVotingFinished: false,
              }));
          }

          // Add qualifiers to target stage
          const existingCountries = targetStage.countries || [];
          const existingRunningOrder = targetStage.runningOrder ?? [];
          const newQualifierCodes = qualifiersForTarget
            .map((c) => c.code)
            .filter((code) => !existingRunningOrder.includes(code));
          const updatedRunningOrder = [
            ...existingRunningOrder,
            ...newQualifierCodes,
          ];

          const updatedTargetStage = {
            ...targetStage,
            runningOrder: updatedRunningOrder,
            countries: [...existingCountries, ...qualifiersForTarget]
              // Remove duplicates just in case
              .filter(
                (country, index, self) =>
                  index === self.findIndex((t) => t.code === country.code),
              )
              .sort(createCountriesComparator(updatedRunningOrder)),
          };

          updatedEventStages[targetStageIndex] = updatedTargetStage;
        }
      } else {
        // Amount-based qualification (backward compatibility)
        let qualifierIndex = 0;

        for (const target of currentStageQualifiesTo) {
          const targetStageIndex = updatedEventStages.findIndex(
            (s) => s.id === target.targetStageId,
          );

          if (targetStageIndex === -1) continue;

          const targetStage = updatedEventStages[targetStageIndex];
          const qualifiersForTarget = countriesWithPoints
            .slice(qualifierIndex, qualifierIndex + target.amount)
            .map((c) => ({
              ...c,
              juryPoints: 0,
              televotePoints: 0,
              points: 0,
              lastReceivedPoints: null,
              isVotingFinished: false,
            }));

          // Add qualifiers to target stage
          const existingCountries = targetStage.countries || [];
          const existingRunningOrder = targetStage.runningOrder ?? [];
          const newQualifierCodes = qualifiersForTarget
            .map((c) => c.code)
            .filter((code) => !existingRunningOrder.includes(code));
          const updatedRunningOrder = [
            ...existingRunningOrder,
            ...newQualifierCodes,
          ];

          const updatedTargetStage = {
            ...targetStage,
            runningOrder: updatedRunningOrder,
            countries: [...existingCountries, ...qualifiersForTarget]
              // Remove duplicates just in case
              .filter(
                (country, index, self) =>
                  index === self.findIndex((t) => t.code === country.code),
              )
              .sort(createCountriesComparator(updatedRunningOrder)),
          };

          updatedEventStages[targetStageIndex] = updatedTargetStage;
          qualifierIndex += target.amount;
        }
      }
    }

    // Set isPreparedForNextStage for next stage
    if (currentStageIndex + 1 < updatedEventStages.length) {
      updatedEventStages[currentStageIndex + 1].isPreparedForNextStage = true;
    }

    if (shouldUpdateStore) {
      set({
        eventStages: updatedEventStages,
      });
    }

    return { updatedEventStages, nextStage, currentStageIndex };
  },
  continueToNextPhase: async () => {
    // Same ordering guarantee as startEvent: predefineVotesForStage below is
    // one of the lazily-installed actions.
    await ensureScoreboardEngine();

    const { updatedEventStages, nextStage, currentStageIndex } =
      get().prepareForNextStage(false);

    if (!nextStage || currentStageIndex === -1) return;

    const nextStageCountries = nextStage.countries;
    let nextVotingCountryIndex = 0;

    if (nextStage.votingMode === StageVotingMode.TELEVOTE_ONLY) {
      nextVotingCountryIndex = getLastCountryIndexByPoints(
        nextStageCountries,
        getLastCountryCodeByPoints(
          getRemainingCountries(nextStageCountries, undefined),
          nextStage.runningOrder,
        ),
      );
    }

    const enablePredefined =
      useGeneralStore.getState().settings.enablePredefinedVotes;
    const nextStageFull = updatedEventStages[currentStageIndex + 1];
    const effectiveEnablePredefined =
      nextStageFull?.overrides?.enablePredefinedVotes ?? enablePredefined;

    // When replaying a saved contest, the loaded predefined votes for the next
    // stage are authoritative — never regenerate them.
    if (!effectiveEnablePredefined && !get().isReplayingSavedVotes) {
      get().predefineVotesForStage(nextStageFull);
    }

    const generalStore = useGeneralStore.getState();

    generalStore.setPresentationSettings({
      isPresenting: generalStore.settings.autoStartPresentation,
    });

    set({
      eventStages: effectiveEnablePredefined
        ? [...get().eventStages]
        : updatedEventStages,
      currentStageId: nextStage.id,
      votingCountryIndex: nextVotingCountryIndex,
      votingPointsIndex: 0,
      shouldShowLastPoints: true,
      shouldClearPoints: false,
      winnerCountry: null,
      showQualificationResults: false,
      showAllParticipants: false,
      televotingProgress: 0,
      isWinnerAnimationAlreadyDisplayed: false,
      isLastSimulationAnimationFinished: true,
      splitScreenQualifierModalOpen: false,
      splitScreenQualifierCandidates: [],
      splitScreenQualifierCandidatesStageId: null,
      splitScreenQualifierCandidatesQualifiedCount: null,
      splitScreenQualifierShownCountByStage: {},
      splitScreenQualifierLastShownByStage: {},
      revealData: null,
      isRevealAnimationComplete: false,
      pendingFinalRevealTelevote: null,
    });

    playThemeSound('stageStart');
    // The board rises in as the stage starts.
    playHaptic({ id: 'curtainUp' });
  },
  closeQualificationResults: () => {
    set({
      showQualificationResults: false,
    });
  },

  triggerRestartEvent: () => {
    set({
      restartCounter: get().restartCounter + 1,
      // revealData: null,
      // isRevealAnimationComplete: false,
    });
  },

  leaveEvent: () => {
    useCountriesStore.getState().setEventSetupModalOpen(true);
    get().resetJuryScaleReveal();

    set({
      eventStages: [],
      currentStageId: null,
      // Leaving the event ends any saved-contest replay; a subsequent fresh
      // simulation must be free to generate its own votes.
      isReplayingSavedVotes: false,
      realShow: null,
      isLastSimulationAnimationFinished: true,
      splitScreenQualifierModalOpen: false,
      splitScreenQualifierCandidates: [],
      splitScreenQualifierCandidatesStageId: null,
      splitScreenQualifierCandidatesQualifiedCount: null,
      splitScreenQualifierShownCountByStage: {},
      splitScreenQualifierLastShownByStage: {},
      revealData: null,
      isRevealAnimationComplete: false,
      pendingFinalRevealTelevote: null,
    });
  },
});
