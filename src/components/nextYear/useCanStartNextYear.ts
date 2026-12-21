import { useOpenNationalFinalCountry } from '@/seasons/seasonStore';
import { useScoreboardStore } from '@/state/scoreboardStore';

/** The show is over and has a winner. */
export const useIsShowOver = (): boolean =>
  useScoreboardStore((state) => {
    const stage = state.eventStages.find((s) => s.id === state.currentStageId);

    return !!stage?.isLastStage && !!stage.isOver && !!state.winnerCountry;
  });

/**
 * The show is over and has a winner: Next year can start from it. Never
 * from a season's national final: Next year belongs to the main contest
 * (mock 02 §5).
 */
export const useCanStartNextYear = (): boolean => {
  const over = useIsShowOver();
  const inNationalFinal = useOpenNationalFinalCountry() !== null;

  return over && !inNationalFinal;
};
