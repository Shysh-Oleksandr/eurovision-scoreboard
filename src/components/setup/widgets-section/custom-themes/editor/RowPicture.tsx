import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';

import {
  previewFontStyle,
  type ThemePreviewLook,
} from '../preview/PreviewScene';
import ThemePreviewCountryItemUI from '../ThemePreviewCountryItemUI';

import type { DouzeOptions } from '@/douze/options';
import type { DouzePointsAnimationMode, ItemState } from '@/theme/types';

/** The place number and the gap after it (`CountryPlaceNumber`, `lg`). */
const NUMBER_WIDTH = 46;

/** The part of the look a row is drawn from. */
export type RowLook = Pick<
  ThemePreviewLook,
  | 'baseThemeYear'
  | 'overrides'
  | 'fonts'
  | 'uppercaseEntryName'
  | 'pointsContainerShape'
  | 'lastPointsPosition'
  | 'flagShape'
  | 'roundedCountryContainer'
  | 'rowsTogether'
>;

/** The same object until the row would look different. */
export const useRowLook = ({
  baseThemeYear,
  overrides,
  fonts,
  uppercaseEntryName,
  pointsContainerShape,
  lastPointsPosition,
  flagShape,
  roundedCountryContainer,
  rowsTogether,
}: RowLook): RowLook =>
  useMemo(
    () => ({
      baseThemeYear,
      overrides,
      fonts,
      uppercaseEntryName,
      pointsContainerShape,
      lastPointsPosition,
      flagShape,
      roundedCountryContainer,
      rowsTogether,
    }),
    [
      baseThemeYear,
      overrides,
      fonts,
      uppercaseEntryName,
      pointsContainerShape,
      lastPointsPosition,
      flagShape,
      roundedCountryContainer,
      rowsTogether,
    ],
  );

/** How much smaller `width` px have to be drawn to fill the element. */
export const useFittedScale = (
  ref: React.RefObject<HTMLElement | null>,
  width: number | null,
): number | null => {
  const [scale, setScale] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;

    if (!width || !el) return undefined;

    const read = () => {
      if (el.clientWidth) setScale(el.clientWidth / width);
    };
    const observer = new ResizeObserver(read);

    read();
    observer.observe(el);

    return () => observer.disconnect();
  }, [ref, width]);

  return scale;
};

interface RowPictureProps {
  look: RowLook;
  /** What this tile shows differently. */
  change?: Partial<RowLook>;
  /** The row's width in its own px. */
  width: number;
  /**
   * `whole`: scaled so the row fits the tile; `row`: the same without its
   * number. `start` / `end`: the row's beginning (without its number) or its
   * points, cut off by the tile.
   */
  show: 'whole' | 'row' | 'start' | 'end';
  /** For `start` and `end`. */
  zoom?: number;
  state?: ItemState;
  points?: number;
  lastPoints?: number | null;
  /** Over the flag, on its way back to it. */
  isHalfway?: boolean;
  /** The 12 points animation it's in the middle of, and where. */
  douze?: DouzePointsAnimationMode;
  douzeOptions?: DouzeOptions | null;
  douzeAtMs?: number;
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
  douze,
  douzeOptions = null,
  douzeAtMs,
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const isFitted = show === 'whole' || show === 'row';
  const hasNumber = show === 'whole' || show === 'end';
  /** `start` is cut by the tile, so its width needn't be exact. */
  const fullWidth = show === 'row' ? width + NUMBER_WIDTH : width;
  const scale = useFittedScale(ref, isFitted ? width : null) ?? zoom;
  const own = { ...look, ...change };
  const fontStyle = useMemo(() => previewFontStyle(look.fonts), [look.fonts]);

  return (
    <span
      ref={ref}
      aria-hidden
      className={`dp-te-pic is-${show} ${isHalfway ? 'is-halfway' : ''}`}
      style={{ ...fontStyle, height: Math.ceil(35 * scale) + (douze ? 8 : 4) }}
    >
      <span className="dp-te-pic-row" style={{ zoom: scale, width }}>
        {/* Inside the zoom: Safari takes a zoomed element's own margin as
            it is, not smaller. */}
        <span
          className="block"
          style={
            hasNumber
              ? undefined
              : { marginLeft: -NUMBER_WIDTH, width: fullWidth }
          }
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
            douzePointsAnimationMode={douze}
            douzeOptions={douzeOptions}
            douzeAtMs={douzeAtMs}
          />
        </span>
      </span>
    </span>
  );
};

export default React.memo(RowPicture);
