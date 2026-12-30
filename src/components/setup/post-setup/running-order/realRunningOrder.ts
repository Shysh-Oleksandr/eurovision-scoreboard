import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';

/**
 * The real running order of the stage in the setup's edition (the lineup
 * file's `realSetup`, docs/first-visit.md §1): null for editions without
 * one, and stages the real show didn't have.
 */
export const useRealRunningOrder = (stageId: string) => {
  const year = useGeneralStore((state) => state.year);
  const codes = useCountriesStore(
    (state) =>
      state.lineupReal.setup?.stages.find((stage) => stage.id === stageId)
        ?.runningOrder ?? null,
  );

  return { year, codes };
};
