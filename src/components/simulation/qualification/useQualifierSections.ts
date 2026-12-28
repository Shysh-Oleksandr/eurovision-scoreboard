import { useMemo } from 'react';

import { QualifierSection } from '@/helpers/qualifierTargetResolution';
import { EventStage } from '@/models';
import { splitBySection } from '@/qualifiersScreen/who';
import { useScoreboardStore } from '@/state/scoreboardStore';

export type QualifierSectionGroup<T> = QualifierSection & {
  /** This target stage's qualifiers, in the order they were given. */
  qualifiers: T[];
};

/**
 * A stage's qualifiers split by the target stage they go to (one group per
 * target, best places first). `byPickOrder`: Pick qualifiers mode while
 * places are being picked, which fills the target stages one after another.
 * Otherwise by rank, as the stage hands its qualifiers out.
 */
export const useQualifierSections = <T extends { code: string }>(
  stage: EventStage | undefined,
  qualifiers: T[],
  byPickOrder: boolean,
): QualifierSectionGroup<T>[] => {
  const eventStages = useScoreboardStore((state) => state.eventStages);
  const stageVotes = useScoreboardStore((state) =>
    stage ? state.predefinedVotes[stage.id] : undefined,
  );

  return useMemo(
    () =>
      splitBySection(stage, eventStages, stageVotes, qualifiers, byPickOrder),
    [stage, stageVotes, qualifiers, byPickOrder, eventStages],
  );
};
