'use client';
import { ChevronDown } from 'lucide-react';
import React from 'react';

interface CountPillProps {
  count: number;
  ariaLabel: string;
  /** Without it the pill is only the count, to look at. */
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  size?: 'md' | 'sm';
}

/** Count pill on stage / category headers; opens the "Move all to…" menu. */
const CountPill: React.FC<CountPillProps> = ({
  count,
  ariaLabel,
  onClick,
  size = 'md',
}) => {
  const className = `dp-count-pill flex items-center gap-[7px] rounded-[9px] font-extrabold whitespace-nowrap tabular-nums ${
    size === 'md'
      ? 'h-[34px] px-[11px] text-[12.5px]'
      : 'h-[30px] px-2.5 text-xs'
  }`;

  if (!onClick) {
    return (
      <span role="img" aria-label={ariaLabel} className={className}>
        {count}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick(e);
      }}
      aria-label={ariaLabel}
      aria-haspopup="menu"
      className={className}
    >
      {count}
      <ChevronDown className={size === 'md' ? 'size-[13px]' : 'size-3'} />
    </button>
  );
};

export default CountPill;
