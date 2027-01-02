import React, { useMemo } from 'react';

import type { DouzeOptions } from '@/douze/options';
import { getFontCssVars } from '@/theme/customFonts';
import type { ActiveFonts } from '@/theme/fontResolution';
import { getThemeBackground } from '@/theme/themes';
import type {
  BoardAnimationMode,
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
  rowsTogether: boolean;
  boardAnimationMode: BoardAnimationMode;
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

interface PreviewSceneProps extends React.HTMLAttributes<HTMLDivElement> {
  look: ThemePreviewLook;
  ref?: React.Ref<HTMLDivElement>;
}

/** The theme's background, its video, and what stands on them in its fonts. */
const PreviewScene: React.FC<PreviewSceneProps> = ({
  look,
  className = '',
  children,
  ...props
}) => {
  const fontStyle = useMemo(() => previewFontStyle(look.fonts), [look.fonts]);

  return (
    <div
      className={`relative isolate overflow-hidden rounded-[14px] border border-hair ${className}`}
      style={{
        ...fontStyle,
        backgroundImage: `url("${
          look.backgroundImage || getThemeBackground(look.baseThemeYear)
        }")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
      {...props}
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
      {children}
    </div>
  );
};

export default PreviewScene;
