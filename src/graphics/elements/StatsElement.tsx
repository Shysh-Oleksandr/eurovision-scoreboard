'use client';
import { Table2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import { StatsElement as StatsElementModel } from '../model/design';
import { StatsSource, useDesignData } from '../render/DesignDataContext';

import StatsImage from '@/components/simulation/finalStats/image/StatsImage';
import SplitStats from '@/components/simulation/finalStats/SplitStats';
import { buildStatsAccessors } from '@/components/simulation/finalStats/statsAccessors';
import { stageHasSplit } from '@/components/simulation/finalStats/statsRankings';
import StatsTable from '@/components/simulation/finalStats/StatsTable';
import SummaryStats from '@/components/simulation/finalStats/SummaryStats';
import { StageVotingType, StatsTableType } from '@/models';
import { SharedFlagScope } from '@/sharedFlag/SharedFlagScope';

const VOTE_TYPES = {
  Total: 'Total',
  Jury: StageVotingType.JURY,
  Televote: StageVotingType.TELEVOTE,
} as const;

/**
 * The stats source for one element: what a share modal handed in, or tables
 * computed from the design's live stage for the element's own vote type.
 */
export function useStatsSource(el: StatsElementModel): StatsSource | null {
  const { stats, statsStage } = useDesignData();

  return useMemo(() => {
    if (stats) return stats;
    if (!statsStage) return null;
    const voteType = VOTE_TYPES[el.voteType];
    const accessors = buildStatsAccessors(
      statsStage.stage,
      voteType,
      statsStage.votes,
    );

    const { voters } = statsStage;

    return {
      ...accessors,
      selectedStage: statsStage.stage,
      selectedStageId: statsStage.stage.id,
      selectedVoteType: voteType,
      // A combined stage without halves has no jury/televote columns.
      aggregateTotalsOnly: !stageHasSplit(statsStage.stage, statsStage.votes),
      votes: statsStage.votes,
      votingCountries: voters
        ? voteType === StageVotingType.JURY
          ? voters.jury
          : voters.televote
        : undefined,
    };
  }, [stats, statsStage, el.voteType]);
}

/** The table itself, in the scope that leaves a flag they all share out. */
const StatsTables: React.FC<{
  el: StatsElementModel;
  stats: StatsSource;
}> = ({ el, stats }) => {
  switch (el.table) {
    case StatsTableType.BREAKDOWN:
      return (
        <StatsTable
          rankedCountries={stats.rankedCountries}
          getCellPoints={stats.getCellPoints}
          getCellClassName={stats.getCellClassName}
          getPoints={stats.getPoints}
          selectedStageId={stats.selectedStageId}
          selectedVoteType={stats.selectedVoteType}
          votingCountries={stats.votingCountries}
          enableHover={false}
        />
      );
    case StatsTableType.SPLIT:
      return (
        <SplitStats
          rankedCountries={stats.rankedCountries}
          compareTotal={stats.compareTotal}
          selectedStage={stats.selectedStage}
          getPoints={stats.getPoints}
          enableHover={false}
          aggregateTotalsOnly={stats.aggregateTotalsOnly}
        />
      );
    case StatsTableType.SUMMARY:
      return (
        <SummaryStats
          rankedCountries={stats.rankedCountries}
          selectedStage={stats.selectedStage}
          getPoints={stats.getPoints}
          enableHover={false}
          aggregateTotalsOnly={stats.aggregateTotalsOnly}
        />
      );
    default:
      return null;
  }
};

/**
 * One of the final-stats tables, or a picture like the stats window's
 * (`look: 'window'`). Designs saved before 2026-12 have no `look` and keep
 * their tables (`SummaryStats`, `SplitStats`, `StatsTable`): people made
 * their graphics around them. Without any source (manual rows, a saved
 * contest) it renders a labelled placeholder so the element stays visible
 * and selectable in the editor.
 */
const StatsElement: React.FC<{ el: StatsElementModel }> = ({ el }) => {
  const t = useTranslations('graphics.data');
  const stats = useStatsSource(el);

  if (!stats) {
    return (
      <div className="gfx-stats-empty">
        <Table2 className="size-6" />
        <span>{t('statsNeedLive')}</span>
        <small>{t('statsNeedLiveHint')}</small>
      </div>
    );
  }

  return (
    <SharedFlagScope entries={stats.rankedCountries}>
      {el.look === 'window' ? (
        <StatsImage el={el} stats={stats} />
      ) : (
        <StatsTables el={el} stats={stats} />
      )}
    </SharedFlagScope>
  );
};

export default StatsElement;
