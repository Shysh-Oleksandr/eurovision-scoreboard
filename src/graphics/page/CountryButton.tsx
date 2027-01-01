'use client';
import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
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

/** Nobody picked yet: the row with its flag's place empty. */
const NOBODY: BaseCountry = { code: '', name: '' };

interface Props {
  /** Null: nobody yet. */
  entry: FillEntry | null;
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
  const t = useTranslations('graphics.page');
  const country = useMemo(
    () => (entry ? toBoardCountry(entry) : NOBODY),
    [entry],
  );
  const name = entry?.name ?? t('pickCountry');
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
      data-flag={entry ? look.flagShape : 'none'}
      style={look.rowStyle}
      aria-label={entry ? `${label}: ${name}` : name}
      aria-describedby={describedBy}
      onClick={onPress}
    >
      <span ref={rowRef} className="gfx-ctry-in" {...fitStepAttributes(step)}>
        {entry && <BoardFlag country={country} look={look} eager />}
        <span className={`gfx-ctry-n ${look.uppercase ? 'uppercase' : ''}`}>
          {name}
        </span>
        <BoardCap look={look} widthClassName="w-[46px]">
          <ChevronDown className="size-[18px]" />
        </BoardCap>
      </span>
    </button>
  );
};

export default CountryButton;
