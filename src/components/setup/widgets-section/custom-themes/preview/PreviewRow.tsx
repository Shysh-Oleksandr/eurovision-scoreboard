import React from 'react';

import ThemePreviewCountryItemUI from '../ThemePreviewCountryItemUI';

import type { PreviewBoardRow } from './previewBoardRows';
import type { ThemePreviewLook } from './PreviewScene';

interface PreviewRowProps {
  look: ThemePreviewLook;
  row: PreviewBoardRow;
  /** From 0. */
  place: number;
  given?: { total: number; last: number } | null;
  isDouze?: boolean;
  moves?: boolean;
}

/**
 * One row of the preview: the board's own, in the edited theme. Memoized:
 * giving your row points leaves the others alone.
 */
const PreviewRow: React.FC<PreviewRowProps> = ({
  look,
  row,
  place,
  given = null,
  isDouze = false,
  moves = false,
}) => (
  <ThemePreviewCountryItemUI
    index={place}
    previewCountryCode={row.code}
    state={row.state}
    isLeader={place === 0}
    isVotingCountry={row.isVotingCountry}
    points={row.points + (given?.total ?? 0)}
    lastPoints={given?.last ?? row.lastPoints}
    showDouzePointsAnimation={isDouze}
    rowMoves={moves}
    baseThemeYear={look.baseThemeYear}
    overrides={look.overrides}
    uppercaseEntryName={look.uppercaseEntryName}
    pointsContainerShape={look.pointsContainerShape}
    lastPointsPosition={look.lastPointsPosition}
    flagShape={look.flagShape}
    usePointsCountUpAnimation={look.usePointsCountUpAnimation}
    roundedCountryContainer={look.roundedCountryContainer}
    douzePointsAnimationMode={look.douzePointsAnimationMode}
    douzeOptions={look.douzeOptions}
  />
);

export default React.memo(PreviewRow);
