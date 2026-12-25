'use client';
import React, { useMemo } from 'react';

import { triviaCountryName } from '../countryNames';

import { BoardCap, BoardFlag } from '@/components/setup/hub/lineup/CountryTile';
import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import { BaseCountry } from '@/models';

interface TriviaRowProps {
  /** The entry's country. */
  code: string;
  /** What the points box holds: a year, the points scored, a place. */
  cap: React.ReactNode;
  /** The box's colours: the jury's, the douze points', or out (nul points). */
  tone?: 'jury' | 'douze' | 'out';
  /** The row's name, if not the country's. */
  name?: string;
  className?: string;
  /** Extra classes for the name (a wrong pick in the Quiz is struck out). */
  nameClassName?: string;
}

/**
 * A country as the active theme draws it on the scoreboard (its jury-state
 * row: colours, flag shape, case, scoreboard font, points box), the way the
 * lineup's tiles and the custom entry preview do. Trivia's guesses and
 * answer are these rows; the row is sized, never redrawn.
 */
const TriviaRow: React.FC<TriviaRowProps> = ({
  code,
  cap,
  tone = 'jury',
  name,
  className = '',
  nameClassName = '',
}) => {
  const look = useBoardRowLook();
  const label = name ?? triviaCountryName(code);
  const country = useMemo<BaseCountry>(
    () => ({ code, name: label }),
    [code, label],
  );

  return (
    <div
      className={`dp-entry-row dp-scoreboard-font bg-countryItem-juryBg text-countryItem-juryCountryText ${
        look.rounded ? 'rounded-full' : 'rounded-[3px]'
      } flex items-center gap-[5px] md:gap-[6px] h-8 md:h-9 ${
        look.rounded ? 'lg:h-9' : 'lg:h-10'
      } min-w-0 overflow-hidden select-none ${className}`}
      style={look.rowStyle}
    >
      <BoardFlag country={country} look={look} eager />
      <span
        className={`flex-1 min-w-0 font-bold truncate ${
          look.uppercase
            ? 'uppercase text-[12px] 2cols:text-[12.5px]'
            : 'text-[13px]'
        } ${look.flagShape === 'none' ? 'pl-3' : ''} ${nameClassName}`}
      >
        {label}
      </span>
      <BoardCap
        look={look}
        tone={tone}
        widthClassName="min-w-[40px] px-1 md:min-w-[44px]"
      >
        <span className="text-[13px] font-bold tabular-nums">{cap}</span>
      </BoardCap>
    </div>
  );
};

export default TriviaRow;
