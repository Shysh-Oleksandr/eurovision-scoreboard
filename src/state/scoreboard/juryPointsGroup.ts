import type { PointsItem } from '@/models';

/**
 * The values a voter gives in one step when its points are grouped: a special
 * value (the 12) alone, otherwise everything up to the next special one.
 * Indexes into the points system, both ends included.
 */
export const getJuryPointsGroup = (
  pointsSystem: Pick<PointsItem, 'showDouzePoints'>[],
  startIndex: number,
): { startIndex: number; endIndex: number } => {
  let endIndex = startIndex;

  if (!pointsSystem[startIndex]?.showDouzePoints) {
    while (
      endIndex + 1 < pointsSystem.length &&
      !pointsSystem[endIndex + 1].showDouzePoints
    ) {
      endIndex += 1;
    }
  }

  return { startIndex, endIndex };
};
