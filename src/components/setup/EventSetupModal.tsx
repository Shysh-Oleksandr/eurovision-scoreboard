'use client';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import dynamic from 'next/dynamic';
import { useShallow } from 'zustand/shallow';

import { BaseCountry, EventStage } from '../../models';
import { useCountriesStore } from '../../state/countriesStore';
import { useScoreboardStore } from '../../state/scoreboardStore';
import AppPromoCard from '../appPromo/AppPromoCard';
import Modal from '../common/Modal/Modal';
import HelpHost from '../help/HelpHost';
import SuggestLineupHost from '../lineupLibrary/SuggestLineupHost';
import SyncOfficialEntries from '../lineupLibrary/SyncOfficialEntries';
import { useCanStartNextYear } from '../nextYear/useCanStartNextYear';
import { useContinueToNextPhase } from '../simulation/hooks/useContinueToNextPhase';
import YourYearHubCard from '../yourYear/YourYearHubCard';

import { AllocationDrawProvider } from './allocation-draw/AllocationDrawContext';
import DrawModeDialogs from './allocation-draw/DrawModeDialogs';
import { useDrawUiStore } from './allocation-draw/drawUiStore';
import LineupDrawShare from './allocation-draw/LineupDrawShare';
import { useAllocationDraw } from './allocation-draw/useAllocationDraw';
import { useContestDirtyState } from './hooks/useContestDirtyState';
import { useCountryAssignments } from './hooks/useCountryAssignments';
import { useCustomCountryModal } from './hooks/useCustomCountryModal';
import { useInitialLineup } from './hooks/useInitialLineup';
import { useLoadContest } from './hooks/useLoadContest';
import { useReplayRealShow } from './hooks/useReplayRealShow';
import { useStageModalActions } from './hooks/useStageModalActions';
import CountryPool from './hub/lineup/CountryPool';
import LineupDndBoundary from './hub/lineup/dnd/LineupDndBoundary';
import LineupMenus from './hub/lineup/LineupMenus';
import LineupProvider from './hub/lineup/LineupProvider';
import SelectionTray from './hub/lineup/SelectionTray';
import StageList from './hub/lineup/StageList';
import { useLineupModel } from './hub/lineup/useLineupModel';
import SetupFooter from './hub/SetupFooter';
import SetupHubHeader from './hub/SetupHubHeader';
import { useSetupUiStore } from './hub/state/setupUiStore';
import { useStageAccordionStore } from './hub/state/stageAccordionStore';
import { SyncCustomEntries } from './SyncCustomEntries';
import {
  rankedPointsOverride,
  validateEventSetup,
} from './utils/eventValidation';
import { needsStageSetup } from './utils/readyStage';
import ContestCard from './widgets-section/contests/ContestCard';
import ContestLoadFlow from './widgets-section/contests/ContestLoadFlow';
import WidgetsSection from './widgets-section/WidgetsSection';

import { useCustomEntryGroupsQuery } from '@/api/customEntries';
import { useMyProfileSummaryQuery } from '@/api/profiles';
import SeasonLayer from '@/components/seasons/SeasonLayer';
import SeasonSection from '@/components/seasons/SeasonSection';
import { useSeasonUiStore } from '@/components/seasons/seasonUiStore';
import { startEventFromSetup } from '@/components/setup/utils/startEventFromSetup';
import { getContestKey } from '@/data/contestTypes';
import { PREDEFINED_SYSTEMS_MAP } from '@/data/data';
import CalmLineup from '@/firstVisit/components/CalmLineup';
import StartScreen from '@/firstVisit/components/StartScreen';
import { useFirstVisitStore } from '@/firstVisit/store';
import { useCalmSetup } from '@/firstVisit/useCalmSetup';
import { toast } from '@/helpers/toast';
import { importPostSetupModal } from '@/hooks/simulationChunkImports';
import { useConfirmation } from '@/hooks/useConfirmation';
import { useConfirmRestart } from '@/hooks/useConfirmRestart';
import { useDebounce } from '@/hooks/useDebounce';
import { adoptRealSetup } from '@/realSetup/adopt';
import { seasonFacts } from '@/seasons/seasonFacts';
import { useSeasonStore } from '@/seasons/seasonStore';
import { useContestEntryEditorStore } from '@/state/contestEntryEditorStore';
import { useEntrySongsEditorStore } from '@/state/entrySongsEditorStore';
import { useGeneralStore } from '@/state/generalStore';
import { useHelpRequest } from '@/state/helpStore';
import { openNextYear } from '@/state/nextYearStore';
import type { QuickResultScope } from '@/state/quickResultStore';
import { StageVotes } from '@/state/scoreboard/types';
import { useSettingsModalStore } from '@/state/settingsModalStore';
import { useAuthStore } from '@/state/useAuthStore';
import { useWhatIfStore } from '@/state/whatIfStore';
import { useWithdrawStore } from '@/state/withdrawStore';
import { stripCopySuffix } from '@/theme/themeFingerprint';

const EventStageModal = dynamic(() => import('./event-stage/EventStageModal'), {
  ssr: false,
});
const CustomCountryModal = dynamic(() => import('./CustomCountryModal'), {
  ssr: false,
});
const ContestEntryModal = dynamic(
  () => import('./contest-entry/ContestEntryModal'),
  { ssr: false },
);
const EntryOverrideModal = dynamic(
  () => import('./entry-override/EntryOverrideModal'),
  { ssr: false },
);
const WhatIfModal = dynamic(() => import('../realShow/WhatIfModal'), {
  ssr: false,
});
const EntrySongsModal = dynamic(() => import('./entry-songs/EntrySongsModal'), {
  ssr: false,
});
const WithdrawEntryModal = dynamic(
  () => import('../withdraw/WithdrawEntryModal'),
  { ssr: false },
);
const SettingsModal = dynamic(() => import('../settings/SettingsModal'), {
  ssr: false,
});
const VotingPredefinitionModal = dynamic(
  () => import('./voting-predefinition/VotingPredefinitionModal'),
  {
    ssr: false,
  },
);
const PostSetupModal = dynamic(importPostSetupModal, {
  ssr: false,
});
const StageReorderModal = dynamic(() => import('./StageReorderModal'), {
  ssr: false,
});
const AllocationDrawModal = dynamic(
  () => import('./allocation-draw/AllocationDrawModal'),
  { ssr: false },
);
const UserProfileModal = dynamic(
  () => import('./widgets-section/user-profile/UserProfileModal'),
  { ssr: false },
);
const ThemeShareModal = dynamic(
  () => import('./widgets-section/custom-themes/ThemeShareModal'),
  { ssr: false },
);
const ContestShareModal = dynamic(
  () => import('./widgets-section/contests/ContestShareModal'),
  { ssr: false },
);

const EventSetupModal = () => {
  const t = useTranslations();
  const isEntrySongsOpen = useEntrySongsEditorStore((state) => state.isOpen);
  const isContestEntryOpen = useContestEntryEditorStore(
    (state) => !!state.request,
  );

  const {
    eventSetupModalOpen,
    predefModalOpen,
    postSetupModalOpen,
    setEventSetupModalOpen,
    setPostSetupModalOpen,
    setPredefModalOpen,
    configuredEventStages,
    setConfiguredEventStages,
    currentSetupStageType,
    setCurrentSetupStageType,
  } = useCountriesStore(
    useShallow((state) => ({
      eventSetupModalOpen: state.eventSetupModalOpen,
      predefModalOpen: state.predefModalOpen,
      postSetupModalOpen: state.postSetupModalOpen,
      setEventSetupModalOpen: state.setEventSetupModalOpen,
      setPredefModalOpen: state.setPredefModalOpen,
      setPostSetupModalOpen: state.setPostSetupModalOpen,
      getAllCountries: state.getAllCountries,
      configuredEventStages: state.configuredEventStages,
      setConfiguredEventStages: state.setConfiguredEventStages,
      countryOdds: state.countryOdds,
      currentSetupStageType: state.currentSetupStageType,
      setCurrentSetupStageType: state.setCurrentSetupStageType,
    })),
  );

  const currentStageId = useScoreboardStore((state) => state.currentStageId);
  const continueToNextPhase = useScoreboardStore(
    (state) => state.continueToNextPhase,
  );
  const restartCounter = useScoreboardStore((state) => state.restartCounter);
  const winnerCountry = useScoreboardStore((state) => state.winnerCountry);

  const setPredefinedVotesForStage = useScoreboardStore(
    (state) => state.setPredefinedVotesForStage,
  );
  const settingsPointsSystem = useGeneralStore(
    (state) => state.settingsPointsSystem,
  );
  const settingsTelevotePointsSystem = useGeneralStore(
    (state) => state.settingsTelevotePointsSystem,
  );
  const settings = useGeneralStore((state) => state.settings);
  const { splitPointsSystem } = settings;
  const isGfOnly = useGeneralStore((state) => state.isGfOnly);
  const setPointsSystem = useGeneralStore((state) => state.setPointsSystem);
  const setTelevotePointsSystem = useGeneralStore(
    (state) => state.setTelevotePointsSystem,
  );
  const enablePredefined = useGeneralStore(
    (state) => state.settings.enablePredefinedVotes,
  );
  const setIsContestsModalOpen = useGeneralStore(
    (state) => state.setIsContestsModalOpen,
  );

  const selectedProfileUser = useGeneralStore(
    (state) => state.selectedProfileUser,
  );
  const setSelectedProfileUser = useGeneralStore(
    (state) => state.setSelectedProfileUser,
  );
  const setIsThemesModalOpen = useGeneralStore(
    (state) => state.setIsThemesModalOpen,
  );
  const setThemeToEdit = useGeneralStore((state) => state.setThemeToEdit);
  const setThemeToDuplicate = useGeneralStore(
    (state) => state.setThemeToDuplicate,
  );
  const setContestToEdit = useGeneralStore((state) => state.setContestToEdit);
  const selectedShareTheme = useGeneralStore(
    (state) => state.selectedShareTheme,
  );
  const setSelectedShareTheme = useGeneralStore(
    (state) => state.setSelectedShareTheme,
  );
  const selectedShareContest = useGeneralStore(
    (state) => state.selectedShareContest,
  );
  const setSelectedShareContest = useGeneralStore(
    (state) => state.setSelectedShareContest,
  );
  const user = useAuthStore((state) => state.user);
  const contestKey = useGeneralStore(
    (state) =>
      state.activeContest?._id ??
      getContestKey(state.year, state.settings.contestType),
  );

  const isSettingsModalOpen = useSettingsModalStore((state) => state.isOpen);
  const setIsSettingsModalOpen = useSettingsModalStore(
    (state) => state.setOpen,
  );
  const [isSettingsModalLoaded, setIsSettingsModalLoaded] = useState(false);
  const [isPredefModalLoaded, setIsPredefModalLoaded] = useState(false);
  const [isPostSetupModalLoaded, setIsPostSetupModalLoaded] = useState(false);
  const [isStageReorderModalOpen, setIsStageReorderModalOpen] = useState(false);
  const [initialSetupStage, setInitialSetupStage] = useState<EventStage | null>(
    null,
  );
  const drawWindowOpen = useDrawUiStore((state) => state.windowOpen);
  const [isDrawWindowLoaded, setIsDrawWindowLoaded] = useState(false);

  const {
    countryGroups: {
      eventStagesWithCountries,
      notParticipatingCountries,
      notQualifiedCountries,
      toBeDrawnCountries,
    },
    handleBulkCountryAssignmentByCodes,
    setAssignments,
    allAssignments,
  } = useCountryAssignments();

  const {
    isEventStageModalOpen,
    eventStageToEdit,
    handleOpenCreateEventStageModal,
    handleOpenEditEventStageModal,
    handleCloseEventStageModal,
    handleSaveStage,
    handleDeleteStage,
  } = useStageModalActions({ allAssignments, setAssignments });

  const {
    isCustomCountryModalOpen,
    countryToEdit,
    initialGroupId,
    handleOpenCreateModal,
    handleOpenEditModal,
    handleCloseModal,
  } = useCustomCountryModal();
  /** The standard country whose name and flag are being changed. */
  const [entryOverrideCode, setEntryOverrideCode] = useState<string | null>(
    null,
  );

  const participatingCountries = useMemo(
    () =>
      [...eventStagesWithCountries.flatMap((stage) => stage.countries)].sort(
        (a, b) => a.name.localeCompare(b.name),
      ),
    [eventStagesWithCountries],
  );

  const { data: customEntryGroups = [] } = useCustomEntryGroupsQuery(!!user);
  const drawModel = useAllocationDraw(eventSetupModalOpen);
  const lineupModel = useLineupModel({
    eventStagesWithCountries,
    notParticipatingCountries,
    notQualifiedCountries,
    toBeDrawnCountries,
    customEntryGroups,
    isGfOnly,
    drawEnabled: drawModel.enabled,
    isSignedIn: !!user,
  });

  const hasUnsavedChanges = useContestDirtyState();

  useInitialLineup();

  const startOpen = useFirstVisitStore((state) => state.startOpen);
  const isNew = useFirstVisitStore((state) => state.isNew);
  const calm = useCalmSetup();

  // Setups from before the real setup existed get it, once.
  const lineupYear = useCountriesStore((state) => state.lineupReal.year);
  const hasAssignments = useCountriesStore(
    (state) => Object.keys(state.eventAssignments).length > 0,
  );

  useEffect(() => {
    if (lineupYear && hasAssignments) adoptRealSetup();
  }, [lineupYear, hasAssignments]);

  // An account that already has contests isn't a new fan's.
  const { data: summary } = useMyProfileSummaryQuery(!!user && isNew);
  const hasContests =
    !!summary && summary.privateContestsCount + summary.publicContestsCount > 0;

  useEffect(() => {
    if (hasContests) useFirstVisitStore.getState().markKnown();
  }, [hasContests]);

  // Collapsed stages are remembered per contest; another contest opens them all.
  useEffect(() => {
    useStageAccordionStore.getState().setContestKey(contestKey);
  }, [contestKey]);

  const { onSaveContinue, nextSetupStage } = useContinueToNextPhase();
  const { confirm } = useConfirmation();
  const askToRestart = useConfirmRestart();

  const handleProfileLoadContest = useLoadContest();
  const { restart: restartRealShow } = useReplayRealShow();
  const isWhatIfOpen = useWhatIfStore((state) => state.isOpen);
  const isWithdrawOpen = useWithdrawStore((state) => state.request !== null);

  const isInitialSetupStage = currentSetupStageType === 'initial';
  const currentSetupStage = isInitialSetupStage
    ? initialSetupStage
    : nextSetupStage;

  const canClose = !!currentStageId;
  const canStartNextYear = useCanStartNextYear();

  const debouncedCanClose = useDebounce(canClose, 300);

  const onClose = useCallback(() => {
    setEventSetupModalOpen(false);
    if (useFirstVisitStore.getState().startOpen) {
      useFirstVisitStore.getState().closeStart();
    }
    useSetupUiStore.getState().resetUi();
    useDrawUiStore.getState().reset();
  }, [setEventSetupModalOpen]);

  const closeAndStartEvent = () => {
    onClose();

    return startEventFromSetup();
  };

  /** The stage the show starts with. */
  const firstStage = [...eventStagesWithCountries]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .find((s) => s.countries.length > 0);

  /**
   * The first stage goes straight onto the board, or through its stage
   * setup when it's asked for (Start's menu) or can't be skipped
   * (docs/first-visit.md §3).
   */
  const proceed = (openSetup: boolean) => {
    setCurrentSetupStageType('initial');

    const resolvedPointsSystem =
      settingsPointsSystem.length > 0
        ? settingsPointsSystem
        : PREDEFINED_SYSTEMS_MAP['default'];

    setPointsSystem(resolvedPointsSystem);

    const resolvedTelevotePointsSystem =
      splitPointsSystem && settingsTelevotePointsSystem.length > 0
        ? settingsTelevotePointsSystem
        : resolvedPointsSystem;

    setTelevotePointsSystem(resolvedTelevotePointsSystem);

    if (!firstStage) return;

    const firstStageCountries: BaseCountry[] = firstStage.countries;

    const stageToStart = {
      ...firstStage,
      countries: firstStageCountries.map((c) => ({
        ...c,
        juryPoints: 0,
        televotePoints: 0,
        points: 0,
        lastReceivedPoints: null,
      })),
    };

    setInitialSetupStage(stageToStart);

    if (openSetup || needsStageSetup(stageToStart)) {
      setPostSetupModalOpen(true);
    } else {
      void closeAndStartEvent();
    }
  };

  // Start on a season's main contest with national finals unfinished asks
  // once (spec §4): get their results, or start with the stand-in songs.
  const handleStartEvent = (openSetup = false) => {
    const { season, openContestId } = useSeasonStore.getState();

    if (
      season &&
      openContestId === season.mainContestId &&
      !useScoreboardStore.getState().currentStageId &&
      seasonFacts(season).unfinishedFinals.length > 0
    ) {
      useSeasonUiStore.setState({
        askOnce: { onStart: () => handleStartEventNow(openSetup) },
      });

      return;
    }
    handleStartEventNow(openSetup);
  };

  // Use <n> to 1 points: the stage gets them as its own, then Start goes
  // on with the setup as it is now (the next render's).
  const startAgainRef = useRef<(openSetup: boolean) => void>(() => {});
  const applyRankedPoints = (
    { stageId, count }: { stageId: string; count: number },
    openSetup: boolean,
  ) => {
    setConfiguredEventStages(
      useCountriesStore.getState().configuredEventStages.map((stage) =>
        stage.id === stageId
          ? {
              ...stage,
              overrides: {
                ...stage.overrides,
                pointsSystem: rankedPointsOverride(count),
              },
            }
          : stage,
      ),
    );
    setTimeout(() => startAgainRef.current(openSetup), 0);
  };

  const handleStartEventNow = (openSetup: boolean) => {
    const validationResult = validateEventSetup(
      {
        settings,
        settingsPointsSystem,
        settingsTelevotePointsSystem,
      },
      {
        stages: eventStagesWithCountries,
        toBeDrawnCount: toBeDrawnCountries.length,
      },
      t,
    );

    if (validationResult?.kind === 'error') {
      toast(validationResult.message, {
        type: 'error',
      });

      return;
    }

    if (validationResult?.kind === 'warning') {
      const fewer = validationResult.fewerEntries;

      confirm({
        key: 'setup-low-participants-warning',
        alwaysAsk: true,
        title: validationResult.title,
        description: validationResult.description,
        // The fix first: the stage's own points, as many as it has entries.
        ...(fewer
          ? {
              confirmText: t('setup.eventSetupModal.useRankedPoints', {
                count: fewer.count,
              }),
              onConfirm: () => applyRankedPoints(fewer, openSetup),
              secondaryAction: {
                text: t('setup.eventSetupModal.continueAnyway'),
                onSelect: () => proceed(openSetup),
              },
            }
          : {
              confirmText: t('setup.eventSetupModal.continueAnyway'),
              onConfirm: () => proceed(openSetup),
            }),
      });

      return;
    }

    proceed(openSetup);
  };

  startAgainRef.current = handleStartEventNow;

  useHelpRequest('addStage', handleOpenCreateEventStageModal);
  useHelpRequest('newEntry', () => handleOpenCreateModal());
  useHelpRequest('setUpFirstStage', () => handleStartEvent(true));

  // Starting over an unfinished show loses its votes: ask, as Restart does. Not
  // once it's over (starting the next one is what the setup is for then), nor
  // when the stage setup opens first: closing it goes back to the show.
  const onStart = () => {
    if (winnerCountry || (firstStage && needsStageSetup(firstStage))) {
      handleStartEvent();
    } else {
      askToRestart(() => handleStartEvent());
    }
  };

  const onPostSetupSave = () => {
    const stageId = currentSetupStage?.id;
    const stageOverrides = stageId
      ? useCountriesStore
          .getState()
          .configuredEventStages.find((s) => s.id === stageId)?.overrides
      : undefined;
    const effectiveEnablePredefined =
      stageOverrides?.enablePredefinedVotes ?? enablePredefined;

    if (effectiveEnablePredefined) {
      setPredefModalOpen(true);

      return;
    }

    if (isInitialSetupStage) {
      closeAndStartEvent();
    } else {
      continueToNextPhase();
    }
  };

  // Quick result from the stage setup: the stage starts as with Start (its
  // predefinition step skipped), then ends at once (seasons spec §5).
  const onPostSetupQuickResult = (scope: QuickResultScope) => {
    setPostSetupModalOpen(false);

    // Loaded while the stage starts, so nothing (an auto-started
    // presentation) gives a vote in between.
    const loading = import('../simulation/quickResult/runQuickResult');
    const started = isInitialSetupStage
      ? closeAndStartEvent()
      : continueToNextPhase();

    void Promise.all([loading, started]).then(([{ runQuickResult }]) =>
      runQuickResult(scope, { fromSetup: true }),
    );
  };

  const onVotingPredefSaveStart = (votes: Partial<StageVotes>) => {
    // Persist votes for first stage and start
    const firstStageId = initialSetupStage?.id;

    setPredefinedVotesForStage(
      {
        ...(eventStagesWithCountries.find((s) => s.id === firstStageId) as any),
      },
      votes,
      true,
    );

    closeAndStartEvent();
    setPredefModalOpen(false);
  };

  useEffect(() => {
    if (restartCounter > 0) {
      // A real show starts over as the real show, not as a simulation.
      const { realShow } = useScoreboardStore.getState();

      if (realShow !== null) {
        void restartRealShow(realShow);
      } else {
        handleStartEvent();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartCounter]);

  return (
    <AllocationDrawProvider value={drawModel}>
      <SyncCustomEntries />
      <SyncOfficialEntries />
      <DrawModeDialogs />
      <LineupDrawShare stages={eventStagesWithCountries} />
      {(drawWindowOpen || isDrawWindowLoaded) && (
        <AllocationDrawModal
          isOpen={drawWindowOpen}
          onClose={() => useDrawUiStore.getState().setWindowOpen(false)}
          onLoaded={() => setIsDrawWindowLoaded(true)}
        />
      )}
      {(predefModalOpen || isPredefModalLoaded) && currentSetupStage && (
        <VotingPredefinitionModal
          // Stays mounted between opens, so its draft matrix survives a close
          // or a restart. Stage ids repeat across contests ('GF'), which hides
          // a contest switch from its per-stage reseed: remount it instead, or
          // the last contest's votes open in the new one.
          key={`${contestKey}:${isGfOnly ? 'gf' : 'full'}`}
          isOpen={predefModalOpen}
          onClose={() => setPredefModalOpen(false)}
          stage={currentSetupStage}
          onSave={
            isInitialSetupStage ? onVotingPredefSaveStart : onSaveContinue
          }
          onLoaded={() => setIsPredefModalLoaded(true)}
        />
      )}

      {(postSetupModalOpen || isPostSetupModalLoaded) && currentSetupStage && (
        <PostSetupModal
          isOpen={postSetupModalOpen}
          onClose={() => setPostSetupModalOpen(false)}
          stage={currentSetupStage}
          onLoaded={() => setIsPostSetupModalLoaded(true)}
          onSave={onPostSetupSave}
          onQuickResult={onPostSetupQuickResult}
        />
      )}

      {/* Opened from the setup and from the stage setup's running order. */}
      {isEntrySongsOpen && <EntrySongsModal />}

      {/* Outside the setup modal: the ? shortcut opens it over the board. */}
      {(isSettingsModalOpen || isSettingsModalLoaded) && (
        <SettingsModal
          isOpen={isSettingsModalOpen}
          onClose={() => setIsSettingsModalOpen(false)}
          participatingCountries={participatingCountries}
          onLoaded={() => setIsSettingsModalLoaded(true)}
        />
      )}

      {/* Over the setup or the show, like Settings. */}
      <HelpHost />

      <Modal
        isOpen={eventSetupModalOpen && !startOpen}
        onClose={debouncedCanClose ? onClose : undefined}
        overlayClassName="!z-[1000]"
        containerClassName="dp-hub dp-surface-modal 2cols:w-[calc(100%-1.5rem)] !rounded-2xl md:max-w-6xl lg:max-w-6xl"
        contentClassName="!p-3.5 2cols:!p-5 md:!h-[calc(90vh-50px)] flex flex-col gap-3.5 2cols:gap-4 [&>*]:flex-none"
        unstyledSurface
        fullScreenOnPhone
        withBlur
        // Reopened from the board all the time. Rebuilding the hub (stages,
        // tiles, drag-and-drop) took ~350ms to show at 4x CPU throttling in
        // development; revealing the kept tree takes ~220ms.
        keepMounted
        bottomContent={
          <SetupFooter
            canClose={debouncedCanClose}
            closeLabel={
              winnerCountry ? t('common.close') : t('common.continue')
            }
            onClose={onClose}
            onStart={onStart}
            firstStageName={firstStage?.name}
            onSetUpFirstStage={() => handleStartEvent(true)}
            waitingCount={toBeDrawnCountries.length}
            onOpenDraw={() => useDrawUiStore.getState().setWindowOpen(true)}
            onNextYear={
              canStartNextYear ? () => openNextYear('setup') : undefined
            }
          />
        }
      >
        <SetupHubHeader
          openSettingsModal={() => setIsSettingsModalOpen(true)}
        />

        <AppPromoCard />
        <YourYearHubCard />

        {isCustomCountryModalOpen && (
          <CustomCountryModal
            isOpen={isCustomCountryModalOpen}
            onClose={handleCloseModal}
            countryToEdit={countryToEdit}
            initialGroupId={initialGroupId}
          />
        )}
        {isContestEntryOpen && <ContestEntryModal />}
        {entryOverrideCode && (
          <EntryOverrideModal
            isOpen
            onClose={() => setEntryOverrideCode(null)}
            code={entryOverrideCode}
          />
        )}
        {isEventStageModalOpen && (
          <EventStageModal
            isOpen={isEventStageModalOpen}
            onClose={handleCloseEventStageModal}
            eventStageToEdit={eventStageToEdit}
            localEventStagesLength={configuredEventStages.length}
            onSave={handleSaveStage}
            onDelete={handleDeleteStage}
          />
        )}

        {isStageReorderModalOpen && (
          <StageReorderModal
            isOpen={isStageReorderModalOpen}
            onClose={() => setIsStageReorderModalOpen(false)}
            stages={configuredEventStages}
            onChange={setConfiguredEventStages}
            onDelete={handleDeleteStage}
          />
        )}

        <WidgetsSection />
        <div className="flex flex-col gap-3.5 2cols:gap-4">
          <ContestCard
            onReorderClick={() => setIsStageReorderModalOpen(true)}
            onAddStageClick={handleOpenCreateEventStageModal}
            hasUnsavedChanges={hasUnsavedChanges}
            calm={calm}
          />
          {/* The open season: its header line and row of contests */}
          <SeasonSection />

          <LineupProvider
            model={lineupModel}
            isSignedIn={!!user}
            assignMany={handleBulkCountryAssignmentByCodes}
            onEditCustomEntry={handleOpenEditModal}
            onEditEntryOverride={setEntryOverrideCode}
            onEditStage={handleOpenEditEventStageModal}
            onCreateCustomEntry={handleOpenCreateModal}
          >
            {calm ? (
              <CalmLineup isGfOnly={isGfOnly} />
            ) : (
              <>
                <LineupDndBoundary>
                  <StageList isGfOnly={isGfOnly} />
                  <CountryPool isSignedIn={!!user} />
                  <SelectionTray />
                </LineupDndBoundary>
                <LineupMenus isSignedIn={!!user} />
              </>
            )}
          </LineupProvider>
        </div>
      </Modal>

      {/* A new fan's first screen, in the setup's place */}
      <StartScreen
        isOpen={eventSetupModalOpen && startOpen}
        stages={eventStagesWithCountries}
        waiting={toBeDrawnCountries}
        onStart={() => handleStartEvent()}
        onOpenDraw={() => useDrawUiStore.getState().setWindowOpen(true)}
      />

      {/* Loads a picked contest: one tap, or the dialog when there's a choice */}
      <ContestLoadFlow />
      {/* Seasons: autosave and sync, the countries board and dialogs */}
      <SeasonLayer />
      {/* Suggest as the real lineup: from the card, the list, the save dialog */}
      <SuggestLineupHost />

      {/* What if… for a real final: from the contest card and the results. */}
      {isWhatIfOpen && <WhatIfModal />}

      {/* Withdraw or disqualify: from the simulation ⋯ and the running order. */}
      {isWithdrawOpen && <WithdrawEntryModal />}

      {/* User Profile Modal (global so LoadContestModal can show when loading from profile) */}
      {selectedProfileUser && (
        <UserProfileModal
          isOpen
          onClose={() => setSelectedProfileUser(null)}
          user={selectedProfileUser}
          onDuplicate={(theme) => {
            setSelectedProfileUser(null);
            setThemeToDuplicate({
              ...theme,
              name: stripCopySuffix(theme.name),
            });
            setIsThemesModalOpen(true);
          }}
          onEditTheme={(theme) => {
            setSelectedProfileUser(null);
            setThemeToEdit(theme);
            setIsThemesModalOpen(true);
          }}
          onEditContest={(contest) => {
            setSelectedProfileUser(null);
            setContestToEdit(contest);
            setIsContestsModalOpen(true);
          }}
          onLoadContest={handleProfileLoadContest}
        />
      )}

      {/* Theme Share Modal (from share link) */}
      {selectedShareTheme && (
        <ThemeShareModal
          theme={selectedShareTheme}
          onClose={() => setSelectedShareTheme(null)}
          onDuplicate={(theme) => {
            setSelectedShareTheme(null);
            setThemeToDuplicate({
              ...theme,
              name: stripCopySuffix(theme.name),
            });
            setIsThemesModalOpen(true);
          }}
          onEdit={(theme) => {
            setSelectedShareTheme(null);
            setThemeToEdit(theme);
            setIsThemesModalOpen(true);
          }}
        />
      )}

      {/* Contest Share Modal (from share link) */}
      {selectedShareContest && (
        <ContestShareModal
          contest={selectedShareContest}
          onClose={() => setSelectedShareContest(null)}
          onEdit={(contest) => {
            setSelectedShareContest(null);
            setContestToEdit(contest);
            setIsContestsModalOpen(true);
          }}
        />
      )}
    </AllocationDrawProvider>
  );
};

export default EventSetupModal;
