import React, { useMemo } from 'react';

import { previewBoardRows, shownCodes } from './previewBoardRows';
import PreviewRow from './PreviewRow';
import PreviewScene, { type ThemePreviewLook } from './PreviewScene';

import VotingPointsInfo from '@/components/controlsPanel/VotingPointsInfo';
import { useAuthStore } from '@/state/useAuthStore';

interface ThemePreviewBoardProps {
  look: ThemePreviewLook;
  count: number;
  /** The jury's points under the rows. */
  withPoints: boolean;
  className?: string;
}

/**
 * A few rows of the scoreboard in the edited theme, over its background, and
 * nothing moves: the Fonts section's board (`EditorPreview` is the rest's).
 */
const ThemePreviewBoard: React.FC<ThemePreviewBoardProps> = ({
  look,
  count,
  withPoints,
  className = '',
}) => {
  const country = useAuthStore((s) => s.user?.country) || 'WW';
  const rows = useMemo(() => previewBoardRows('jury', country), [country]);
  const shown = useMemo(() => shownCodes('jury', rows, count), [rows, count]);

  return (
    <PreviewScene look={look} className={`px-3 py-3.5 ${className}`}>
      <div className="flex flex-col gap-[5px]">
        {rows.map(
          (row, place) =>
            shown.has(row.code) && (
              <PreviewRow key={row.code} look={look} row={row} place={place} />
            ),
        )}
      </div>
      {withPoints && (
        <VotingPointsInfo
          // The usual 1 to 12, whatever the contest behind the editor uses.
          customVotingPointsIndex={9}
          activeIndex={0}
          overrides={look.overrides}
          themeYear={look.baseThemeYear}
          juryActivePointsUnderline={look.juryActivePointsUnderline}
          isRounded={look.isJuryPointsPanelRounded}
        />
      )}
    </PreviewScene>
  );
};

export default React.memo(ThemePreviewBoard);
