import { EventStage } from '../../models';

import { distributeQualifiers } from './qualification';
import { isFinalStage } from './qualifiersAmount';
import { StageVotesLike } from './tiebreak';
import { findWithdrawal } from './withdrawal';

import { getStageShortLabel } from '@/helpers/stageShortLabel';

/** Went through, but to a stage nothing names. */
export const QUALIFIED_LABEL = 'Q';

/**
 * Where each entry of a finished stage went, by code, for its points box in
 * share images: the short name of the stage it's in next ("QF1", "SF2",
 * "GF"), NQ, or WD / DQ for a qualifier withdrawn afterwards. The same rule
 * as the board's (`distributeQualifiers`), so it's right before Continue
 * too, while the next stages don't hold the qualifiers yet. Null for a
 * stage that isn't over, and for a final.
 */
export const getNextStageLabels = (
  stages: EventStage[],
  stageId: string | undefined,
  stageVotes: StageVotesLike,
): Record<string, string> | null => {
  const from = stages.find((stage) => stage.id === stageId);

  if (!from?.isOver || isFinalStage(from)) return null;

  const sent = distributeQualifiers(stages, from.id, stageVotes);
  const targets = (from.qualifiesTo ?? []).flatMap(
    ({ targetStageId }) =>
      sent.find((stage) => stage.id === targetStageId) ?? [],
  );

  return Object.fromEntries(
    from.countries.map(({ code }) => {
      const next = targets.find((stage) =>
        stage.countries.some((entry) => entry.code === code),
      );

      if (next) {
        return [code, getStageShortLabel(next.name) || QUALIFIED_LABEL];
      }

      const withdrawal = findWithdrawal(stages, code)?.withdrawal;

      if (withdrawal?.fromStageId === from.id) {
        return [code, withdrawal.label === 'disqualified' ? 'DQ' : 'WD'];
      }

      return [code, 'NQ'];
    }),
  );
};
