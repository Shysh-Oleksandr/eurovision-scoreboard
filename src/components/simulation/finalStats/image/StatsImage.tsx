import React from 'react';

import BreakdownImage from './BreakdownImage';
import SplitImage from './SplitImage';
import SummaryImage from './SummaryImage';
import TopPointsImage from './TopPointsImage';
import VotesImage from './VotesImage';

import type { StatsElement } from '@/graphics/model/design';
import type { StatsSource } from '@/graphics/render/DesignDataContext';
import { StatsTableType } from '@/models';

/**
 * The stats window's views as pictures (docs/design/screens/stats.md, "Share
 * images"): the same parts, colours and words, with sizes made for a phone's
 * feed instead of a window that scrolls. Every width is fixed, so the picture
 * measured is the picture exported.
 */
const StatsImage: React.FC<{ el: StatsElement; stats: StatsSource }> = ({
  el,
  stats,
}) => {
  switch (el.view ?? el.table) {
    case StatsTableType.VOTES:
      return (
        <VotesImage
          stats={stats}
          country={el.country}
          direction={el.direction}
        />
      );
    case StatsTableType.TOP_POINTS:
      return <TopPointsImage stats={stats} />;
    case StatsTableType.BREAKDOWN:
      return <BreakdownImage stats={stats} limit={el.limit} />;
    case StatsTableType.SPLIT:
      return <SplitImage stats={stats} limit={el.limit} />;
    default:
      return <SummaryImage stats={stats} limit={el.limit} />;
  }
};

export default StatsImage;
