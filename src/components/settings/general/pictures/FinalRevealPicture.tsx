import React from 'react';

import {
  BoardText,
  Picture,
  PictureBoard,
  PictureRow,
  useCorners,
} from './parts';

/** The leader waits on the left; the last country goes up on the right. */
const Rows: React.FC<{ leaderY: number; lastY: number }> = ({
  leaderY,
  lastY,
}) => (
  <>
    <PictureRow
      x={5}
      y={leaderY}
      width={62}
      height={12.6}
      code="SE"
      name="SWE"
      points={342}
    />
    <PictureRow
      x={93}
      y={lastY}
      width={62}
      height={12.6}
      code="FI"
      name="FIN"
      points={287}
    />
  </>
);

const Ladder: React.FC = () => {
  const corners = useCorners();

  return (
    <>
      <rect
        x={71}
        y={4}
        width={18}
        height={88}
        rx={corners(18)}
        className="fill-countryItem-juryPointsBg"
      />
      {[1, 2, 3, 4, 5, 6].map((place) => (
        <BoardText
          key={place}
          x={80}
          y={3 + place * 13.6}
          size={8}
          className="fill-countryItem-juryPointsText"
          middle
        >
          {place}
        </BoardText>
      ))}
      <Rows leaderY={7.4} lastY={48.4} />
      <path
        d="M124 43V25m-5.5 6 5.5-6 5.5 6"
        fill="none"
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-countryItem-juryLastPointsBg"
      />
    </>
  );
};

const Bar: React.FC = () => (
  <>
    <rect
      x={69}
      y={6}
      width={22}
      height={90}
      className="fill-countryItem-juryPointsBg"
    />
    <rect
      x={69}
      y={46.3}
      width={22}
      height={50}
      className="fill-countryItem-juryLastPointsBg"
    />
    <path d="M67 21.9h26" stroke="#fff" strokeWidth={1.6} />
    <Rows leaderY={15.6} lastY={40} />
  </>
);

/** How the last country gets its televote. */
export const FinalRevealPicture: React.FC<{
  way: 'ladder' | 'bar' | 'off';
}> = ({ way }) => (
  <Picture>
    {way === 'ladder' && <Ladder />}
    {way === 'bar' && <Bar />}
    {way === 'off' && <PictureBoard last={{ 1: 151 }} />}
  </Picture>
);
