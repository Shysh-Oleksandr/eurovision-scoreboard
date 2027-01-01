import { useMemo } from 'react';

import { buildStageRankings, StageRankings } from '../statsRankings';

import type { StatsSource } from '@/graphics/render/DesignDataContext';
import { toFixedIfDecimalFloat } from '@/helpers/toFixedIfDecimal';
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

/** Decimals ("160.3") or thousands: the number columns get wider. */
export const hasLongPoints = (
  { rankedCountries, getPoints }: StatsSource,
  hasSplit: boolean,
): boolean =>
  rankedCountries.some((country) =>
    (hasSplit
      ? (['combined', 'jury', 'televote'] as const)
      : (['combined'] as const)
    ).some(
      (type) =>
        String(toFixedIfDecimalFloat(getPoints(country, type))).length > 3,
    ),
  );

/** Up to this many entries the rows get bigger. */
export const FEW_ENTRIES = 10;
