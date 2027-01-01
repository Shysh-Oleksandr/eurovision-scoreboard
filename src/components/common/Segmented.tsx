'use client';
import React, { useRef } from 'react';

import { playHaptic } from '@/native/haptics';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

interface SegmentedProps<T extends string> {
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
  /**
   * `sm` 30px, over a list or a chart (38px on phones); `md` 36px, in a
   * panel (40px on phones); `lg` 44px, across a sheet or a settings row.
   */
  size?: 'sm' | 'md' | 'lg';
  /** All the same width; by default a long label gets more. */
  equal?: boolean;
  /** Labels take two lines instead of being cut. */
  wrap?: boolean;
  /** More than a phone's width holds: they scroll sideways, never cut. */
  scrolls?: boolean;
  disabled?: boolean;
  className?: string;
}

const SIZE = {
  sm: 'h-[38px] px-3 text-[13px] 2cols:h-[30px]',
  md: 'h-[40px] px-3 text-[13.5px] 2cols:h-[36px]',
  lg: 'h-[44px] px-2 text-[13.5px]',
} as const;

/**
 * Two to five short choices, all in sight, one picked (`.dp-sim-seg`). A
 * modal's places and sections are tabs: `SegmentedTabs`.
 */
function Segmented<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  size = 'md',
  equal = false,
  wrap = false,
  scrolls = false,
  disabled = false,
  className = '',
}: SegmentedProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const picked = options.findIndex((option) => option.value === value);

  const pick = (index: number, focus = false) => {
    const option = options[index];

    if (option.value !== value) playHaptic({ id: 'selection' });
    onChange(option.value);
    if (focus) refs.current[index]?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[
      e.key
    ];

    if (!step) return;
    e.preventDefault();
    for (let i = 1; i <= options.length; i += 1) {
      const index =
        (picked + step * i + options.length * (i + 1)) % options.length;

      if (!options[index].disabled) {
        pick(index, true);

        return;
      }
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      onKeyDown={onKeyDown}
      className={`dp-sim-seg flex min-w-0 gap-0.5 rounded-xl p-[3px] ${
        disabled ? 'opacity-55' : ''
      } ${
        scrolls ? 'max-w-full overflow-x-auto [scrollbar-width:none]' : ''
      } ${className}`}
    >
      {options.map((option, i) => {
        const isOn = i === picked;

        return (
          <button
            key={option.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={isOn}
            // One stop for Tab, the arrows move inside.
            tabIndex={isOn || (picked < 0 && i === 0) ? 0 : -1}
            disabled={disabled || option.disabled}
            onClick={() => pick(i)}
            className={`${isOn ? 'is-on' : 'text-white/70 hover:text-white'} ${
              SIZE[size]
            } ${scrolls ? 'flex-none' : equal ? 'flex-1' : 'flex-auto'} ${
              wrap ? '!px-1 leading-[1.15]' : 'whitespace-nowrap'
            } flex min-w-0 items-center justify-center gap-1.5 rounded-[9px] font-bold transition-colors disabled:cursor-default disabled:text-white/35`}
          >
            {option.icon && (
              <span aria-hidden="true" className="flex flex-none">
                {option.icon}
              </span>
            )}
            <span className={wrap ? undefined : 'truncate'}>
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default Segmented;
