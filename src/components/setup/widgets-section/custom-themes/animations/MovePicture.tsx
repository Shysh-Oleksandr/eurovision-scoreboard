import React, { useMemo, useRef } from 'react';

import { type RowLook, useFittedScale } from '../editor/RowPicture';
import { previewBoardRows } from '../preview/previewBoardRows';
import { rowSteps } from '../preview/PreviewRows';
import { previewFontStyle } from '../preview/PreviewScene';
import ThemePreviewCountryItemUI from '../ThemePreviewCountryItemUI';

import { useAuthStore } from '@/state/useAuthStore';
import { rowShapeClass } from '@/theme/rowsTogether';
import type { BoardAnimationMode } from '@/theme/types';

const WIDTH = 390;
const HEIGHT = 117;
/** The step between two rows in `SPOTS`. */
const STEP = 41;

interface RowSpot {
  /** Yours, or one of the two it passes. */
  who: 'mine' | 'first' | 'second';
  /** From 0. */
  place: number;
  top: number;
  opacity?: number;
}

/** Half-way up: over the row it passes, or fading in one place and out of another. */
const SPOTS: Record<BoardAnimationMode, readonly RowSpot[]> = {
  flip: [
    { who: 'second', place: 2, top: 78 },
    { who: 'first', place: 1, top: 30 },
    { who: 'mine', place: 0, top: 8 },
  ],
  teleport: [
    { who: 'first', place: 1, top: 41 },
    { who: 'mine', place: 2, top: 82, opacity: 0.22 },
    { who: 'mine', place: 0, top: 0, opacity: 0.78 },
  ],
};

interface MovePictureProps {
  look: RowLook;
  mode: BoardAnimationMode;
}

/** How a row gets to its new place, as one moment of it. */
const MovePicture: React.FC<MovePictureProps> = ({ look, mode }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const scale = useFittedScale(ref, WIDTH) ?? 0.5;
  const country = useAuthStore((s) => s.user?.country) || 'WW';
  const fontStyle = useMemo(() => previewFontStyle(look.fonts), [look.fonts]);
  const [first, second, mine] = useMemo(() => {
    const rows = previewBoardRows('jury', country);
    const others = rows.filter((row) => !row.isMine && !row.isVotingCountry);

    return [others[0], others[1], rows.find((row) => row.isMine) ?? others[2]];
  }, [country]);
  const rowOf = { first, second, mine };

  return (
    <span
      ref={ref}
      aria-hidden
      className="dp-te-pic"
      style={{ ...fontStyle, height: Math.ceil(HEIGHT * scale) }}
    >
      <span
        className={`dp-te-pic-row ${rowShapeClass(look)}`}
        style={{ zoom: scale, width: WIDTH, height: HEIGHT }}
      >
        {SPOTS[mode].map(({ who, place, top, opacity }) => {
          const row = rowOf[who];
          const isMine = who === 'mine';

          return (
            <span
              key={`${who}-${place}`}
              className="absolute inset-x-0 block"
              style={{ top: (top * rowSteps(look).step) / STEP, opacity }}
            >
              <ThemePreviewCountryItemUI
                index={place}
                previewCountryCode={row.code}
                state="jury"
                isLeader={place === 0}
                points={isMine ? 299 : who === 'first' ? 296 : 291}
                lastPoints={isMine ? 12 : null}
                showDouzePointsAnimation={false}
                usePointsCountUpAnimation={false}
                baseThemeYear={look.baseThemeYear}
                overrides={look.overrides}
                uppercaseEntryName={look.uppercaseEntryName}
                pointsContainerShape={look.pointsContainerShape}
                lastPointsPosition={look.lastPointsPosition}
                flagShape={look.flagShape}
                roundedCountryContainer={look.roundedCountryContainer}
              />
            </span>
          );
        })}
      </span>
    </span>
  );
};

export default React.memo(MovePicture);
