import React, { useMemo, useRef } from 'react';

import { rowSteps } from '../preview/PreviewRows';
import { previewFontStyle } from '../preview/PreviewScene';
import ThemePreviewCountryItemUI from '../ThemePreviewCountryItemUI';

import { type RowLook, useFittedScale } from './RowPicture';

import { rowShapeClass } from '@/theme/rowsTogether';

const WIDTH = 330;
/** Three rows with their gaps: every shape's picture is this high. */
const HEIGHT = 117;
const POINTS = [287, 251, 198];

interface RowShapePictureProps {
  look: RowLook;
  /** What this tile shows differently. */
  change: Partial<RowLook>;
}

/** The board's own rows as a tile's picture: three, as one can't show a gap. */
const RowShapePicture: React.FC<RowShapePictureProps> = ({ look, change }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const scale = useFittedScale(ref, WIDTH) ?? 0.5;
  const fontStyle = useMemo(() => previewFontStyle(look.fonts), [look.fonts]);
  const own = { ...look, ...change };
  const { gap, step } = rowSteps(own);
  const top = (HEIGHT - (POINTS.length * step - gap)) / 2;

  return (
    <span
      ref={ref}
      aria-hidden
      className="dp-te-pic"
      style={{ ...fontStyle, height: Math.ceil(HEIGHT * scale) }}
    >
      <span
        className={`dp-te-pic-row ${rowShapeClass(own)}`}
        style={{ zoom: scale, width: WIDTH, height: HEIGHT }}
      >
        {POINTS.map((points, place) => (
          <span
            key={points}
            data-column-end={place === POINTS.length - 1 ? '' : undefined}
            className="absolute inset-x-0 block"
            style={{ top: top + place * step }}
          >
            <ThemePreviewCountryItemUI
              index={place}
              state="jury"
              points={points}
              lastPoints={null}
              showDouzePointsAnimation={false}
              usePointsCountUpAnimation={false}
              baseThemeYear={own.baseThemeYear}
              overrides={own.overrides}
              uppercaseEntryName={own.uppercaseEntryName}
              pointsContainerShape={own.pointsContainerShape}
              lastPointsPosition="total"
              flagShape={own.flagShape}
              roundedCountryContainer={own.roundedCountryContainer}
            />
          </span>
        ))}
      </span>
    </span>
  );
};

export default React.memo(RowShapePicture);
