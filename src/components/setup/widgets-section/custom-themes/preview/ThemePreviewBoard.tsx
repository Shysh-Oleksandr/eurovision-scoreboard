import React, { useMemo, useRef } from 'react';

import { useFittedScale } from '../editor/RowPicture';

import { previewBoardRows, shownCodes } from './previewBoardRows';
import PreviewRow from './PreviewRow';
import { MIN_ZOOM, ROW_WIDTH, rowSteps } from './PreviewRows';
import PreviewScene, { type ThemePreviewLook } from './PreviewScene';

import VotingPointsInfo from '@/components/controlsPanel/VotingPointsInfo';
import { useAuthStore } from '@/state/useAuthStore';
import { rowShapeClass } from '@/theme/rowsTogether';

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
  const ref = useRef<HTMLDivElement>(null);
  const zoom = Math.min(
    1,
    Math.max(MIN_ZOOM, useFittedScale(ref, ROW_WIDTH) ?? 1),
  );
  const country = useAuthStore((s) => s.user?.country) || 'WW';
  const rows = useMemo(() => previewBoardRows('jury', country), [country]);
  const shown = useMemo(() => shownCodes('jury', rows, count), [rows, count]);

  return (
    <PreviewScene look={look} className={`px-3 py-3.5 ${className}`}>
      <div ref={ref}>
        <div style={{ zoom }}>
          <div
            className={`flex flex-col ${rowShapeClass(look)}`}
            style={{ gap: rowSteps(look).gap && 5 }}
          >
            {rows.map(
              (row, place) =>
                shown.has(row.code) && (
                  <PreviewRow
                    key={row.code}
                    look={look}
                    row={row}
                    place={place}
                  />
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
        </div>
      </div>
    </PreviewScene>
  );
};

export default React.memo(ThemePreviewBoard);
