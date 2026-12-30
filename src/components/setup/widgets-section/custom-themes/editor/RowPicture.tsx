import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';

import {
  previewFontStyle,
  type ThemePreviewLook,
} from '../preview/PreviewScene';
import ThemePreviewCountryItemUI from '../ThemePreviewCountryItemUI';

import type { ItemState } from '@/theme/types';

/** The place number and the gap after it (`CountryPlaceNumber`, `lg`). */
const NUMBER_WIDTH = 46;

interface RowPictureProps {
  look: ThemePreviewLook;
  /** What this tile shows differently. */
  change?: Partial<ThemePreviewLook>;
  /** The row's width in its own px. */
  width: number;
  /**
   * `whole`: scaled so the row fits the tile. `start` / `end`: the row's
   * beginning (without its number) or its points, cut off by the tile.
   */
  show: 'whole' | 'start' | 'end';
  /** For `start` and `end`. */
  zoom?: number;
  state?: ItemState;
  points?: number;
  lastPoints?: number | null;
  /** Over the flag, on its way back to it. */
  isHalfway?: boolean;
  /** Next to the row (an animation's still). */
  children?: React.ReactNode;
}

/**
 * The board's own row as a tile's picture: yours, in the draft's colours,
 * with one option changed. It never moves (`.dp-te-pic`).
 */
const RowPicture: React.FC<RowPictureProps> = ({
  look,
  change,
  width,
  show,
  zoom = 1,
  state = 'jury',
  points = 287,
  lastPoints = 12,
  isHalfway = false,
  children,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [fitted, setFitted] = useState(zoom);
  const scale = show === 'whole' ? fitted : zoom;
  const own = { ...look, ...change };
  const fontStyle = useMemo(() => previewFontStyle(look.fonts), [look.fonts]);

  useLayoutEffect(() => {
    const el = ref.current;

    if (show !== 'whole' || !el) return undefined;

    const read = () => {
      if (el.clientWidth) setFitted(el.clientWidth / width);
    };
    const observer = new ResizeObserver(read);

    read();
    observer.observe(el);

    return () => observer.disconnect();
  }, [show, width]);

  return (
    <span
      ref={ref}
      aria-hidden
      className={`dp-te-pic is-${show} ${isHalfway ? 'is-halfway' : ''}`}
      style={{ ...fontStyle, height: Math.ceil(35 * scale) + 4 }}
    >
      <span
        className="dp-te-pic-row"
        style={{
          zoom: scale,
          width,
          marginLeft: show === 'start' ? -NUMBER_WIDTH : undefined,
        }}
      >
        <ThemePreviewCountryItemUI
          index={0}
          state={state}
          points={points}
          lastPoints={lastPoints}
          showDouzePointsAnimation={false}
          baseThemeYear={own.baseThemeYear}
          overrides={own.overrides}
          uppercaseEntryName={own.uppercaseEntryName}
          pointsContainerShape={own.pointsContainerShape}
          lastPointsPosition={own.lastPointsPosition}
          flagShape={own.flagShape}
          usePointsCountUpAnimation={false}
          roundedCountryContainer={own.roundedCountryContainer}
          douzePointsAnimationMode={own.douzePointsAnimationMode}
        />
        {children}
      </span>
    </span>
  );
};

export default React.memo(RowPicture);
