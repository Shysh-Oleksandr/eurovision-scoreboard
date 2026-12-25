import { EventStage, QualifierTarget } from '../../models';

/** How many entries a stage sends on, over all its targets. */
export const getQualifiersAmount = (
  qualifiesTo: QualifierTarget[] | undefined,
): number =>
  qualifiesTo?.reduce((sum, target) => {
    if (target.minRank && target.maxRank) {
      return sum + (target.maxRank - target.minRank + 1);
    }

    return sum + target.amount;
  }, 0) ?? 0;

/**
 * A stage that sends nobody on: the final, whatever its id (a national
 * final's is `F`, a superfinal's `SF`; Eurovision's `GF`).
 */
export const isFinalStage = (stage: Pick<EventStage, 'qualifiesTo'>) =>
  getQualifiersAmount(stage.qualifiesTo) === 0;
