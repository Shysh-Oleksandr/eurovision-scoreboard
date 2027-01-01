import { StageVotingMode } from '../../models';

import type { ManualShareTotalsRow } from './types';

/** A country's points as the stage counts them. */
export const getDisplayTotal = (
  votingMode: StageVotingMode,
  row: ManualShareTotalsRow,
): number => {
  if (votingMode === StageVotingMode.JURY_AND_TELEVOTE) {
    return (row.jury ?? 0) + (row.televote ?? 0);
  }
  if (votingMode === StageVotingMode.JURY_ONLY) {
    return row.jury ?? 0;
  }
  if (votingMode === StageVotingMode.TELEVOTE_ONLY) {
    return row.televote ?? 0;
  }
  if (votingMode === StageVotingMode.COMBINED) {
    return row.combined ?? 0;
  }

  return (row.jury ?? 0) + (row.televote ?? 0);
};
