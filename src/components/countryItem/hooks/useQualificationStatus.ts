import { useMemo } from 'react';

import { useShallow } from 'zustand/shallow';

import { Country, EventStage } from '../../../models';
import { useScoreboardStore } from '../../../state/scoreboardStore';

import { isFinalStage } from '@/state/scoreboard/qualifiersAmount';
import type { ScoreboardState } from '@/state/scoreboard/types';
import { findWithdrawal } from '@/state/scoreboard/withdrawal';

/** The points box's word for an entry that isn't on: did not qualify, disqualified, withdrawn. */
export type NonQualifiedLabel = 'NQ' | 'DQ' | 'WD';

/** The stage this hook reasons about: the viewed stage, falling back to the current one. */
const resolveViewedStage = (state: ScoreboardState): EventStage | undefined => {
  const fallbackStage = state.getCurrentStage();
  const currentStageId = state.viewedStageId || fallbackStage?.id;

  if (!currentStageId) return undefined;

  return (
    state.eventStages.find((s) => s.id === currentStageId) || fallbackStage
  );
};

export const useQualificationStatus = (
  country: Country,
  isVotingOver: boolean,
) => {
  const showAllParticipants = useScoreboardStore(
    (state) => state.showAllParticipants,
  );
  const winnerCountry = useScoreboardStore((state) => state.winnerCountry);

  // One narrow selector per item instead of a whole-`eventStages`
  // subscription: the stage is resolved once, and the results are primitives
  // (or a reference-stable country object), so memoized items don't re-render
  // on unrelated store writes.
  const {
    stageId,
    isFinal,
    countryInCurrentStage,
    isInCurrentStage,
    withdrawalLabel,
    withdrawnFromStageId,
  } = useScoreboardStore(
    useShallow((state) => {
      const stage = resolveViewedStage(state);

      if (!stage) {
        return {
          stageId: null as string | null,
          isFinal: false,
          countryInCurrentStage: null as Country | null,
          isInCurrentStage: false,
          withdrawalLabel: null,
          withdrawnFromStageId: null,
        };
      }

      const countryInStage = stage.countries.find(
        (c) => c.code === country.code,
      );
      // Taken out of a later stage (docs/withdrawals.md).
      const withdrawn = findWithdrawal(state.eventStages, country.code);

      return {
        stageId: stage.id as string | null,
        isFinal: isFinalStage(stage),
        countryInCurrentStage:
          countryInStage || state.getCountryInSemiFinal(country.code),
        isInCurrentStage: !!countryInStage,
        withdrawalLabel: withdrawn?.withdrawal.label ?? null,
        withdrawnFromStageId: withdrawn?.withdrawal.fromStageId ?? null,
      };
    }),
  );

  const nqLabel: NonQualifiedLabel =
    withdrawalLabel === 'disqualified'
      ? 'DQ'
      : withdrawalLabel === 'withdrawn'
      ? 'WD'
      : 'NQ';

  // Semi-final means any stage that sends entries on; the final sends
  // nobody on, whatever its id (a national final's is `F`).
  const { shouldShowAsNonQualified, shouldShowNQLabel } = useMemo(() => {
    if (!stageId)
      return { shouldShowAsNonQualified: false, shouldShowNQLabel: false };

    const isGrandFinal = isFinal;

    const hasQualifiedFromCurrentStage =
      !!countryInCurrentStage &&
      countryInCurrentStage.qualifiedFromStageIds?.includes(stageId);

    // Non-final phases: mark countries as non-qualified once voting is over
    // if they haven't qualified from this stage.
    if (!isGrandFinal) {
      const isNonQualifiedInSemiFinal =
        isVotingOver && !hasQualifiedFromCurrentStage;

      const isNonQualifiedInAllParticipantsMode =
        showAllParticipants &&
        winnerCountry &&
        !hasQualifiedFromCurrentStage &&
        !country?.isAutoQualified;

      return {
        shouldShowAsNonQualified: Boolean(
          isNonQualifiedInSemiFinal || isNonQualifiedInAllParticipantsMode,
        ),
        // A qualifier withdrawn afterwards says so where its points were.
        shouldShowNQLabel: Boolean(
          isVotingOver && withdrawalLabel && withdrawnFromStageId === stageId,
        ),
      };
    }

    // Grand Final: in all-participants mode, any country not participating
    // in the Grand Final should be shown as non-qualified (unless auto-qualified).
    const isNonQualifiedInGrandFinalAllParticipants = Boolean(
      showAllParticipants &&
        winnerCountry &&
        !isInCurrentStage &&
        !country?.isAutoQualified,
    );

    return {
      shouldShowAsNonQualified: isNonQualifiedInGrandFinalAllParticipants,
      shouldShowNQLabel:
        isNonQualifiedInGrandFinalAllParticipants && showAllParticipants,
    };
  }, [
    stageId,
    isFinal,
    countryInCurrentStage,
    isInCurrentStage,
    country?.isAutoQualified,
    isVotingOver,
    showAllParticipants,
    winnerCountry,
    withdrawalLabel,
    withdrawnFromStageId,
  ]);

  return { shouldShowAsNonQualified, shouldShowNQLabel, nqLabel };
};
