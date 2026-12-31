import React from 'react';

import {
  BoardText,
  Picture,
  PictureBoard,
  PictureFlag,
  useCorners,
} from './parts';

const LIST = [
  [10, 'FI', 22],
  [8, 'GR', 17],
  [7, 'IT', 13],
  [6, 'UA', 20],
  [5, 'NO', 18],
  [4, 'AT', 19],
] as const;

/** One voter's lower points on their own, over the board. */
const LowerPoints: React.FC = () => {
  const corners = useCorners();
  const rounded = corners(10) > 2;

  return (
    <>
      <PictureBoard faint />
      <rect
        x={37}
        y={7}
        width={86}
        height={82}
        rx={6}
        className="fill-countryItem-juryPointsBg"
      />
      {LIST.map(([points, code, name], i) => {
        const y = 12 + i * 12.4;

        return (
          <React.Fragment key={code}>
            <BoardText
              x={50}
              y={y + 8.2}
              size={8}
              className="fill-countryItem-juryPointsText"
              middle
            >
              {points}
            </BoardText>
            <rect
              x={59}
              y={y}
              width={58}
              height={10.4}
              rx={corners(10.4)}
              className="fill-countryItem-juryBg"
            />
            <PictureFlag
              code={code}
              x={rounded ? 63 : 59}
              y={rounded ? y + 1.7 : y}
              width={12}
              height={rounded ? 7 : 10.4}
            />
            {/* The name, too small to read. */}
            <rect
              x={81}
              y={y + 4.1}
              width={name}
              height={2.4}
              rx={1.2}
              opacity={0.55}
              className="fill-countryItem-juryCountryText"
            />
          </React.Fragment>
        );
      })}
    </>
  );
};

const BARS = [
  ['SE', 58, true],
  ['FI', 46, false],
  ['GR', 64, true],
  ['UA', 36, true],
  ['IT', 51, false],
  ['NO', 28, true],
] as const;

/** Every jury's 2 points at once, on rows standing on end. */
const Scale: React.FC = () => {
  const corners = useCorners();

  return (
    <>
      {BARS.map(([code, points, gets2], i) => {
        const x = 17 + i * 21.6;
        const top = 88 - points;

        return (
          <React.Fragment key={code}>
            <rect
              x={x}
              y={top}
              width={17}
              height={points}
              rx={corners(12)}
              className="fill-countryItem-juryBg"
            />
            <PictureFlag code={code} x={x + 2.5} y={75} width={12} height={9} />
            <BoardText
              x={x + 8.5}
              y={top + 10.5}
              size={8}
              className="fill-countryItem-juryCountryText"
              middle
            >
              {points}
            </BoardText>
            {gets2 && (
              <>
                <rect
                  x={x + 1}
                  y={top - 13}
                  width={15}
                  height={10}
                  rx={corners(10)}
                  className="fill-countryItem-juryLastPointsBg"
                />
                <BoardText
                  x={x + 8.5}
                  y={top - 5.2}
                  size={7.6}
                  className="fill-countryItem-juryLastPointsText"
                  middle
                >
                  2
                </BoardText>
              </>
            )}
          </React.Fragment>
        );
      })}
    </>
  );
};

/** How a jury's points come in. */
export const JuryPointsPicture: React.FC<{
  way: 'individual' | 'grouped' | 'list' | 'scale';
}> = ({ way }) => (
  <Picture>
    {way === 'individual' && <PictureBoard last={{ 1: 8 }} />}
    {way === 'grouped' && (
      <PictureBoard last={{ 0: 10, 1: 8, 2: 5, 3: 7, 4: 6 }} />
    )}
    {way === 'list' && <LowerPoints />}
    {way === 'scale' && <Scale />}
  </Picture>
);
