import { QualifierTarget } from '../../models';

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
