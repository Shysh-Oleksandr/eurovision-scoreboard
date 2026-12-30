import { useMemo } from 'react';

import {
  needsStageSetup,
  readyStage,
} from '@/components/setup/utils/readyStage';
import { dropDueQualifiers } from '@/qualifiersScreen/store';
import { useCountriesStore } from '@/state/countriesStore';
import { StageVotes } from '@/state/scoreboard/types';
import { useScoreboardStore } from '@/state/scoreboardStore';

export const useContinueToNextPhase = () => {
  const setPredefModalOpen = useCountriesStore(
    (state) => state.setPredefModalOpen,
  );
  const setPostSetupModalOpen = useCountriesStore(
    (state) => state.setPostSetupModalOpen,
  );
  const setCurrentSetupStageType = useCountriesStore(
    (state) => state.setCurrentSetupStageType,
  );
  const continueToNextPhase = useScoreboardStore(
    (state) => state.continueToNextPhase,
  );

  const getCurrentStage = useScoreboardStore((state) => state.getCurrentStage);

  const eventStages = useScoreboardStore((state) => state.eventStages);

  const prepareForNextStage = useScoreboardStore(
    (state) => state.prepareForNextStage,
  );
  const setPredefinedVotesForStage = useScoreboardStore(
    (state) => state.setPredefinedVotesForStage,
  );

  const nextSetupStage = useMemo(() => {
    const current = getCurrentStage();

    if (!current) return undefined;
    const currentIndex = eventStages.findIndex((s) => s.id === current.id);

    return eventStages[currentIndex + 1];
  }, [eventStages, getCurrentStage]);

  /**
   * Goes on to the next stage: straight onto the board, or through its
   * stage setup when it's asked for (Order and voters) or can't be skipped
   * (`needsStageSetup`, docs/first-visit.md §3).
   */
  const goOn = (openSetup: boolean) => {
    dropDueQualifiers();
    setCurrentSetupStageType('next');

    if (nextSetupStage && !nextSetupStage.isPreparedForNextStage) {
      prepareForNextStage();
    }

    // A real show has nothing to set up: its next stage starts as it was.
    if (useScoreboardStore.getState().realShow !== null) {
      void continueToNextPhase();

      return;
    }

    const { eventStages: stages, setEventStages } =
      useScoreboardStore.getState();
    const next = stages.find((stage) => stage.id === nextSetupStage?.id);

    if (openSetup || !next || needsStageSetup(next)) {
      setPostSetupModalOpen(true);

      return;
    }

    setEventStages(
      stages.map((stage) => (stage.id === next.id ? readyStage(stage) : stage)),
    );
    void continueToNextPhase();
  };

  const onSaveContinue = (votes: Partial<StageVotes>) => {
    if (nextSetupStage) {
      setPredefinedVotesForStage(nextSetupStage, votes);
    }
    setPredefModalOpen(false);
    continueToNextPhase();
  };

  return {
    handleContinue: () => goOn(false),
    /** Order and voters: the next stage's setup, before it starts. */
    openStageSetup: () => goOn(true),
    nextSetupStage,
    onSaveContinue,
  };
};
