import React, { CSSProperties, ReactNode, RefObject, useRef } from 'react';

import { useFitText } from './useFitText';
import { RowState, SideStyles } from './useSideStyles';
import WavingFlag from './WavingFlag';

import type { Country } from '@/models';
import NameCard from '@/sharedFlag/NameCard';

interface Props {
  side: 'leader' | 'last';
  country: Country;
  song?: string;
  /** Every entry has the same flag: names and songs say more. */
  isFlagShared: boolean;
  styles: SideStyles;
  frame: Frame | null;
  uppercase: boolean;
  label: ReactNode;
  isLabelShown: boolean;
  winnerLabel: string;
  totalLabel: string;
  total: number;
  televote: number;
  /** False where it's the same number as the total. */
  hasTelevote: boolean;
  /** False until the country gets any: its place stays empty. */
  isTelevoteIn: boolean;
  totalRef?: RefObject<HTMLSpanElement | null>;
  televoteRef?: RefObject<HTMLSpanElement | null>;
  state: RowState;
  isWinner: boolean;
  isDimmed: boolean;
  isStill: boolean;
}

/** The winner's box as the light goes around it, in the panel's px. */
export interface Frame {
  width: number;
  height: number;
  radius: number;
  /** How far outside the box it runs, and how thick. */
  out: number;
  stroke: number;
}

/** The winner's colour, then the two that run ahead of it. */
const PARTS = ['own', 'near', 'far'] as const;

/** From the middle of the top, down one side, to the middle below. */
const halfOf = ({ width, height, radius, out }: Frame, sign: 1 | -1) => {
  const r = radius + out;
  const x = sign > 0 ? width + out : -out;
  const bottom = height + out;
  const sweep = sign > 0 ? 1 : 0;

  // The halves overlap a little, or a seam shows where they meet.
  const middle = width / 2 - sign;

  return [
    `M${middle} ${-out}H${x - sign * r}`,
    `A${r} ${r} 0 0 ${sweep} ${x} ${r - out}V${bottom - r}`,
    `A${r} ${r} 0 0 ${sweep} ${x - sign * r} ${bottom}H${middle}`,
  ].join('');
};

/**
 * The light around the winner's box: it runs from the Winner tag down both
 * sides and closes at the bottom (`.dp-side-light` in styles.css).
 */
const Light: React.FC<{ frame: Frame; colours: SideStyles['light'] }> = ({
  frame,
  colours,
}) => (
  <svg
    className="dp-side-light"
    width={frame.width}
    height={frame.height}
    aria-hidden="true"
  >
    {([1, -1] as const).map((sign) => {
      const d = halfOf(frame, sign);

      return (
        <g key={sign} strokeWidth={frame.stroke}>
          {PARTS.map((part, i) => (
            <path
              key={part}
              d={d}
              pathLength={1}
              data-part={part}
              style={{ stroke: colours[i] }}
            />
          ))}
        </g>
      );
    })}
  </svg>
);

/** One of the two: a label, the flag with the total, and the row. */
const SidePanel: React.FC<Props> = ({
  side,
  country,
  song,
  isFlagShared,
  styles,
  frame,
  uppercase,
  label,
  isLabelShown,
  winnerLabel,
  totalLabel,
  total,
  televote,
  hasTelevote,
  isTelevoteIn,
  totalRef,
  televoteRef,
  state,
  isWinner,
  isDimmed,
  isStill,
}) => {
  const nameRef = useRef<HTMLDivElement>(null);
  const colours = styles.states[state];
  // With the artist on the card, the row is free for the song.
  const isSong = isFlagShared && !!song;
  const rowText = isSong ? song : country.name;

  useFitText(nameRef, rowText);

  return (
    <div
      className="dp-side-one"
      data-side={side}
      data-winner={isWinner || undefined}
      data-dimmed={isDimmed || undefined}
    >
      <div className="dp-side-label">
        <span data-off={!isLabelShown || undefined}>{label}</span>
        {isWinner && <i style={styles.winner}>{winnerLabel}</i>}
      </div>
      <div className="dp-side-box">
        <div className="dp-side-face">
          {isFlagShared ? (
            <div className="dp-side-flag">
              <NameCard name={country.name} />
            </div>
          ) : (
            <WavingFlag
              country={country}
              still={isStill}
              offset={side === 'last' ? 900 : 0}
            />
          )}
          <div className="dp-side-total" style={colours.total}>
            <small>{totalLabel}</small>
            <span ref={totalRef}>{total}</span>
          </div>
        </div>
        {isWinner && frame && <Light frame={frame} colours={styles.light} />}
      </div>
      <div
        className="dp-side-row"
        style={
          {
            ...colours.row,
            '--ring': colours.ring ?? 'transparent',
          } as CSSProperties
        }
      >
        <div
          ref={nameRef}
          className="dp-side-name"
          data-song={isSong || undefined}
          data-uppercase={(uppercase && !isSong) || undefined}
        >
          <span>{rowText}</span>
        </div>
        {hasTelevote && (
          <div
            className="dp-side-televote"
            data-off={!isTelevoteIn || undefined}
            style={colours.televote}
          >
            <span ref={televoteRef}>{televote}</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default React.memo(SidePanel);
