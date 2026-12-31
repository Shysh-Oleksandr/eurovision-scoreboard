import { useMemo } from 'react';

import { buildStageRankings, StageRankings } from '../statsRankings';

import type { StatsSource } from '@/graphics/render/DesignDataContext';
import { StageVotingMode } from '@/models';

/** The source's three rankings, split where it has a jury and a televote. */
export const useImageRankings = (stats: StatsSource): StageRankings =>
  useMemo(() => {
    const mode = stats.selectedStage?.votingMode;

    return buildStageRankings(
      stats.selectedStage,
      stats.rankedCountries,
      stats.getPoints,
      stats.compareTotal,
      stats.votes,
      mode === StageVotingMode.JURY_AND_TELEVOTE ||
        (mode === StageVotingMode.COMBINED && !stats.aggregateTotalsOnly),
    );
  }, [stats]);

/** Up to this many entries the rows get bigger. */
export const FEW_ENTRIES = 10;
