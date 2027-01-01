import React, { useId } from 'react';

import { getFlagPath } from '@/helpers/getFlagPath';
import { useCountriesStore } from '@/state/countriesStore';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

/*
 * What the pictures of a choice are made of: the theme's jury rows in its own
 * colours and row shape, small and still. Drawings, not the board's rows
 * scaled down: a tile is too small for those, and a group has a dozen.
 */

export const PICTURE = { width: 160, height: 96 };

/** Who stands on them. The points are made up. */
const ROWS = [
  { code: 'SE', points: 86 },
  { code: 'FI', points: 74 },
  { code: 'GR', points: 61 },
  { code: 'UA', points: 52 },
  { code: 'IT', points: 47 },
] as const;

export const WINNER_CODE = ROWS[0].code;

/** A country's name as the board writes it. */
export const useBoardName = () => {
  const getAllCountries = useCountriesStore((s) => s.getAllCountries);
  const { uppercaseEntryName } = useThemeSpecifics();

  return (code: string) => {
    const name = getAllCountries().find((c) => c.code === code)?.name ?? code;

    return uppercaseEntryName ? name.toUpperCase() : name;
  };
};

export const Picture: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <svg
    viewBox={`0 0 ${PICTURE.width} ${PICTURE.height}`}
    aria-hidden="true"
    className="dp-set-pic"
  >
    {children}
  </svg>
);

interface BoardTextProps {
  x: number;
  y: number;
  size: number;
  className: string;
  middle?: boolean;
  children: React.ReactNode;
}

export const BoardText: React.FC<BoardTextProps> = ({
  x,
  y,
  size,
  className,
  middle = false,
  children,
}) => (
  <text
    x={x}
    y={y}
    fontSize={size}
    fontWeight={800}
    textAnchor={middle ? 'middle' : undefined}
    className={`dp-scoreboard-font ${className}`}
  >
    {children}
  </text>
);

export const PictureFlag: React.FC<
  { code: string } & React.SVGProps<SVGImageElement>
> = ({ code, ...props }) => (
  <image
    href={getFlagPath(code)}
    preserveAspectRatio="xMidYMid slice"
    {...props}
  />
);

/** Corners in the theme's row shape, for a piece this tall. */
export const useCorners = () => {
  const { roundedCountryContainer } = useThemeSpecifics();

  return (height: number) => (roundedCountryContainer ? height / 2 : 1.5);
};

interface PictureRowProps {
  x: number;
  y: number;
  width: number;
  height: number;
  code: string;
  name: string;
  points: number;
  /** Just given, beside the total. */
  last?: number;
}

export const PictureRow: React.FC<PictureRowProps> = ({
  x,
  y,
  width,
  height,
  code,
  name,
  points,
  last,
}) => {
  const id = useId();
  const corners = useCorners();
  const flag = height * 1.25;
  const box = height * 1.5;
  const textY = y + height * 0.7;

  return (
    <>
      <clipPath id={id}>
        <rect x={x} y={y} width={width} height={height} rx={corners(height)} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect
          x={x}
          y={y}
          width={width}
          height={height}
          className="fill-countryItem-juryBg"
        />
        <PictureFlag code={code} x={x} y={y} width={flag} height={height} />
        <BoardText
          x={x + flag + height * 0.3}
          y={textY}
          size={height * 0.52}
          className="fill-countryItem-juryCountryText"
        >
          {name}
        </BoardText>
        {last !== undefined && (
          <>
            <rect
              x={x + width - box * 2}
              y={y}
              width={box}
              height={height}
              className="fill-countryItem-juryLastPointsBg"
            />
            <BoardText
              x={x + width - box * 1.5}
              y={textY}
              size={height * 0.58}
              className="fill-countryItem-juryLastPointsText"
              middle
            >
              {last}
            </BoardText>
          </>
        )}
        <rect
          x={x + width - box}
          y={y}
          width={box}
          height={height}
          className="fill-countryItem-juryPointsBg"
        />
        <BoardText
          x={x + width - box / 2}
          y={textY}
          size={height * 0.58}
          className="fill-countryItem-juryPointsText"
          middle
        >
          {points}
        </BoardText>
      </g>
    </>
  );
};

/** Five rows of a board. `last`: points just given, by row. */
export const PictureBoard: React.FC<{
  last?: Partial<Record<number, number>>;
  faint?: boolean;
}> = ({ last = {}, faint = false }) => {
  const nameOf = useBoardName();

  return (
    <g opacity={faint ? 0.22 : undefined}>
      {ROWS.map(({ code, points }, i) => (
        <PictureRow
          key={code}
          x={22}
          y={11 + i * 15.4}
          width={116}
          height={12.6}
          code={code}
          name={nameOf(code)}
          points={points}
          last={last[i]}
        />
      ))}
    </g>
  );
};
