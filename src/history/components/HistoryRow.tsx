'use client';
import React, { useMemo } from 'react';

import { BoardCap, BoardFlag } from '@/components/setup/hub/lineup/CountryTile';
import {
  BoardRowLook,
  useBoardRowLook,
} from '@/components/setup/hub/lineup/useBoardRowLook';
import { BaseCountry } from '@/models';

export type HistoryRowTone = 'jury' | 'douze' | 'out';

interface HistoryRowProps {
  code: string;
  /** The name to show (the one the country competed under). */
  name: string;
  /** A flag of its own: a custom entry's, or one a contest picked. */
  flag?: string;
  /** The points box: points, a place, NQ, DQ. */
  cap: React.ReactNode;
  /** The box's colours: the jury's, the douze points' (a winner), out. */
  tone?: HistoryRowTone;
  /** Accent ring: the entry that's open. */
  selected?: boolean;
  className?: string;
  look?: BoardRowLook;
}

/**
 * A country as the active theme draws it on the scoreboard (its jury-state
 * row: colours, flag shape, case, scoreboard font, points box), like the
 * lineup's tiles and Trivia's rows. Sized, never redrawn (DESIGN.md).
 */
export const HistoryRow: React.FC<HistoryRowProps> = ({
  code,
  name,
  flag,
  cap,
  tone = 'jury',
  selected = false,
  className = '',
  look: lookProp,
}) => {
  const ownLook = useBoardRowLook();
  const look = lookProp ?? ownLook;
  const country = useMemo<BaseCountry>(
    () => ({ code, name, ...(flag ? { flag } : {}) }),
    [code, name, flag],
  );

  return (
    <div
      className={`dp-entry-row dp-scoreboard-font bg-countryItem-juryBg text-countryItem-juryCountryText ${
        look.rounded ? 'rounded-full' : 'rounded-[3px]'
      } flex h-8 min-w-0 select-none items-center gap-[5px] overflow-hidden md:h-9 md:gap-[6px] ${
        look.rounded ? 'lg:h-9' : 'lg:h-10'
      } ${selected ? 'shadow-[0_0_0_2px_var(--accent)]' : ''} ${className}`}
      style={look.rowStyle}
    >
      <BoardFlag country={country} look={look} />
      <span
        className={`min-w-0 flex-1 truncate font-bold ${
          look.uppercase
            ? 'text-[12px] uppercase 2cols:text-[12.5px]'
            : 'text-[13px]'
        } ${look.flagShape === 'none' ? 'pl-3' : ''}`}
      >
        {name}
      </span>
      <BoardCap
        look={look}
        tone={tone}
        widthClassName="min-w-[44px] px-1 md:min-w-[48px]"
      >
        <span className="text-[13px] font-bold tabular-nums">{cap}</span>
      </BoardCap>
    </div>
  );
};

/** The place beside a row, in the board's place colours (like a stage card's). */
export const PlaceBadge: React.FC<{
  look: BoardRowLook;
  children?: React.ReactNode;
}> = ({ look, children }) => (
  <span
    className={`dp-scoreboard-font grid h-7 w-7 flex-none place-items-center bg-countryItem-juryPlaceContainerBg text-[12.5px] font-bold tabular-nums text-countryItem-juryPlaceText ${
      look.rounded ? 'rounded-full' : 'rounded-sm'
    } ${children === undefined || children === '' ? 'opacity-0' : ''}`}
    style={look.placeStyle}
    aria-hidden="true"
  >
    {children}
  </span>
);
