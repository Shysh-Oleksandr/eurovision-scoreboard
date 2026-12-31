'use client';
import { ChevronDown } from 'lucide-react';
import React, { useMemo, useRef } from 'react';

import type { FillEntry } from '../templates/countryParts';

import { BoardCap, BoardFlag } from '@/components/setup/hub/lineup/CountryTile';
import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import { getCanonicalCountry } from '@/data/countries/entryOverrides';
import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';
import type { BaseCountry } from '@/models';

/** The entry as a country the board's parts can draw. */
export const toBoardCountry = (entry: FillEntry): BaseCountry => {
  const { code, name, flag, flagCode } = entry;

  if (flag) return { code, name, flag };
  if (flagCode && getCanonicalCountry(flagCode)) {
    return { code: flagCode, name };
  }

  return { code, name };
};

/** The name's sizes: "Bosnia & Herzegovina" fits in every theme's font. */
const NAME_STEPS = [
  { name: 'l' },
  { name: 'm' },
  { name: 's' },
  { name: 'xs' },
] as const;

interface Props {
  entry: FillEntry;
  /** "Country", for assistive tech: the row itself says which one. */
  label: string;
  describedBy?: string;
  onPress: () => void;
  ref?: React.Ref<HTMLButtonElement>;
}

/**
 * The picked country as the theme's board row, with the arrow in its points
 * box. The board's own parts, sized for a control (designPage.css).
 */
const CountryButton: React.FC<Props> = ({
  entry,
  label,
  describedBy,
  onPress,
  ref,
}) => {
  const look = useBoardRowLook();
  const country = useMemo(() => toBoardCountry(entry), [entry]);
  const rowRef = useRef<HTMLSpanElement>(null);
  const step =
    NAME_STEPS[useFitStep(rowRef, NAME_STEPS, { targets: '.gfx-ctry-n' })];

  return (
    <button
      ref={ref}
      type="button"
      className={`gfx-ctry dp-scoreboard-font bg-countryItem-juryBg text-countryItem-juryCountryText ${
        look.rounded ? 'rounded-full' : 'rounded-[3px]'
      }`}
      data-flag={look.flagShape}
      style={look.rowStyle}
      aria-label={`${label}: ${entry.name}`}
      aria-describedby={describedBy}
      onClick={onPress}
    >
      <span ref={rowRef} className="gfx-ctry-in" {...fitStepAttributes(step)}>
        <BoardFlag country={country} look={look} eager />
        <span className={`gfx-ctry-n ${look.uppercase ? 'uppercase' : ''}`}>
          {entry.name}
        </span>
        <BoardCap look={look} widthClassName="w-[46px]">
          <ChevronDown className="size-[18px]" />
        </BoardCap>
      </span>
    </button>
  );
};

export default CountryButton;
