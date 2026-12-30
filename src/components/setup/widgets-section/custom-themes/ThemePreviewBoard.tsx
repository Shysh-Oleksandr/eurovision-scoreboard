import React, { useMemo } from 'react';

import {
  previewBoardRows,
  type PreviewRowCount,
  type PreviewView,
} from './previewBoardRows';
import ThemePreviewCountryItemUI from './ThemePreviewCountryItemUI';

import VotingPointsInfo from '@/components/controlsPanel/VotingPointsInfo';
import type { DouzeOptions } from '@/douze/options';
import { useAuthStore } from '@/state/useAuthStore';
import { getFontCssVars } from '@/theme/customFonts';
import type { ActiveFonts } from '@/theme/fontResolution';
import { getThemeBackground } from '@/theme/themes';
import type {
  DouzePointsAnimationMode,
  FlagShape,
  LastPointsPosition,
  PointsContainerShape,
} from '@/theme/types';

/** The theme being edited, as its preview needs it. Keep it memoized. */
export interface ThemePreviewLook {
  baseThemeYear: string;
  overrides: Record<string, string>;
  fonts: ActiveFonts;
  backgroundImage: string | null;
  backgroundVideo: string | null;
  onBackgroundVideoError: () => void;
  uppercaseEntryName: boolean;
  juryActivePointsUnderline: boolean;
  pointsContainerShape: PointsContainerShape;
  lastPointsPosition: LastPointsPosition;
  flagShape: FlagShape;
  isJuryPointsPanelRounded: boolean;
  usePointsCountUpAnimation: boolean;
  roundedCountryContainer: boolean;
  douzePointsAnimationMode: DouzePointsAnimationMode;
  douzeOptions: DouzeOptions | null;
}

/**
 * The edited theme's fonts for one part of the editor. The editor itself
 * keeps the app's font: trying a wide one must not reshape its own controls.
 */
export const previewFontStyle = (fonts: ActiveFonts): React.CSSProperties =>
  ({
    ...getFontCssVars(fonts),
    fontFamily: 'var(--dp-font-family)',
    fontSynthesis: 'var(--dp-font-synthesis)',
  } as React.CSSProperties);

/**
 * Memoized: giving the viewer's row points leaves the others alone, and all
 * the props are primitives or the look's own stable objects.
 */
const Row = React.memo(ThemePreviewCountryItemUI);

interface ThemePreviewBoardProps {
  look: ThemePreviewLook;
  view: PreviewView;
  count: PreviewRowCount;
  /** The jury's points under the rows. */
  withPoints: boolean;
  /** What the viewer's row was given since the view opened. */
  given?: { total: number; last: number } | null;
  showDouzePoints?: boolean;
  onClick?: () => void;
  className?: string;
}

/**
 * A few rows of the scoreboard in the edited theme, over its background:
 * the row states a real board has side by side (`previewBoardRows`).
 */
const ThemePreviewBoard: React.FC<ThemePreviewBoardProps> = ({
  look,
  view,
  count,
  withPoints,
  given = null,
  showDouzePoints = false,
  onClick,
  className = '',
}) => {
  const country = useAuthStore((s) => s.user?.country) || 'WW';
  const rows = useMemo(
    () => previewBoardRows(view, country, count),
    [view, country, count],
  );
  const fontStyle = useMemo(() => previewFontStyle(look.fonts), [look.fonts]);

  return (
    <div
      className={`relative isolate overflow-hidden rounded-[14px] border border-hair px-3 py-3.5 ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
      onClick={onClick}
      style={{
        ...fontStyle,
        backgroundImage: `url(${
          look.backgroundImage || getThemeBackground(look.baseThemeYear)
        })`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      {look.backgroundVideo && (
        <video
          key={look.backgroundVideo}
          src={look.backgroundVideo}
          autoPlay
          muted
          loop
          playsInline
          disablePictureInPicture
          disableRemotePlayback
          aria-hidden
          tabIndex={-1}
          onError={look.onBackgroundVideoError}
          className="pointer-events-none absolute inset-0 -z-10 h-full w-full object-cover"
        />
      )}
      <div className="flex flex-col gap-[5px]">
        {rows.map((row, index) => {
          const mine = row.isMine ? given : null;

          return (
            <Row
              // A view's rows are new rows: nothing counts from the last one's.
              key={`${view}-${row.code}`}
              index={index}
              previewCountryCode={row.code}
              state={row.state}
              isLeader={row.isLeader}
              isVotingCountry={row.isVotingCountry}
              points={row.points + (mine?.total ?? 0)}
              lastPoints={mine?.last ?? row.lastPoints}
              showDouzePointsAnimation={!!row.isMine && showDouzePoints}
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
        })}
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
  );
};

export default React.memo(ThemePreviewBoard);
