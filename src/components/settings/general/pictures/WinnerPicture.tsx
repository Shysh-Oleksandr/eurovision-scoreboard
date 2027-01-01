import React, { useId } from 'react';

import {
  BoardText,
  Picture,
  PictureBoard,
  PictureFlag,
  PictureRow,
  useBoardName,
  WINNER_CODE,
} from './parts';

const POINTS = 542;

const RaisedFlag: React.FC = () => {
  const id = useId();
  const nameOf = useBoardName();

  return (
    <>
      <path
        d="M50 8v84"
        stroke="#e9e4d8"
        strokeWidth={2.6}
        strokeLinecap="round"
      />
      <clipPath id={id}>
        <path d="M51.5 13c19-12 37 9 58-2v35c-21 11-39-10-58 2Z" />
      </clipPath>
      <PictureFlag
        code={WINNER_CODE}
        x={51}
        y={5}
        width={59}
        height={48}
        clipPath={`url(#${id})`}
      />
      <BoardText x={60} y={71} size={10.5} className="fill-white">
        {nameOf(WINNER_CODE)}
      </BoardText>
      <BoardText x={60} y={83} size={8.5} className="fill-white/80">
        {POINTS}
      </BoardText>
    </>
  );
};

/** How the winner is shown over the board. */
export const WinnerPicture: React.FC<{ way: 'flag' | 'row' | 'off' }> = ({
  way,
}) => {
  const nameOf = useBoardName();

  return (
    <Picture>
      <PictureBoard faint={way !== 'off'} />
      {way === 'flag' && <RaisedFlag />}
      {way === 'row' && (
        <PictureRow
          x={8}
          y={35.5}
          width={144}
          height={25}
          code={WINNER_CODE}
          name={nameOf(WINNER_CODE)}
          points={POINTS}
        />
      )}
    </Picture>
  );
};
