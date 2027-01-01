import { VoterInfo } from './useVoterInfo';

import { useTelevoteProgress } from '@/components/controlsPanel/useTelevoteEntry';

/**
 * How far the round is, 0-1, wherever the layout shows a progress line (the
 * window's caption, the sheet's and the stripe's top edge): the flag
 * parade's cards, then the juries. The televote's are the points given of
 * the stage's total (the televote limit's bar), undefined with the limit off.
 */
export const useRoundProgress = (voter: VoterInfo): number | undefined => {
  const { televoteProgress } = useTelevoteProgress();

  if (voter.phase === 'parade' || voter.phase === 'jury') {
    return voter.progress;
  }

  return televoteProgress
    ? Math.min(televoteProgress.progressPercentage / 100, 1)
    : undefined;
};
