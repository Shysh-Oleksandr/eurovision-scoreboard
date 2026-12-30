import type { RealSetupStage } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';

/**
 * How the open contest's edition really ran the stage, while the contest
 * starts from it (`usesRealSetup`) and is still that year's: what the fan
 * hasn't set follows it.
 */
export const getRealStage = (stageId: string): RealSetupStage | undefined => {
  const { lineupReal, usesRealSetup } = useCountriesStore.getState();
  const { contestYear } = useGeneralStore.getState().settings;

  if (!usesRealSetup || contestYear?.trim() !== lineupReal.year) {
    return undefined;
  }

  return lineupReal.setup?.stages.find(
    (stage) => stage.id.toUpperCase() === stageId.toUpperCase(),
  );
};
