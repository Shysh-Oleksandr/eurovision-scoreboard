import React, { useRef } from 'react';

import { playHaptic } from '@/native/haptics';

export interface Choice<T extends string> {
  value: T;
  label: string;
  /** Under the name (an animation's year). */
  caption?: string;
  picture: React.ReactNode;
  disabled?: boolean;
}

interface ChoiceTilesProps<T extends string> {
  ariaLabel: string;
  value: T;
  choices: readonly Choice<T>[];
  onChange: (value: T) => void;
  /** Tiles in a row, on phones and from 640px. */
  columns: readonly [phone: number, wide: number];
  /** Pressing the chosen one again does something (it plays). */
  repeats?: boolean;
}

/**
 * One choice of a few, each drawn with the theme's own row: a radio group of
 * quiet tiles. The arrow keys, Home and End move the choice.
 */
function ChoiceTiles<T extends string>({
  ariaLabel,
  value,
  choices,
  onChange,
  columns,
  repeats = false,
}: ChoiceTilesProps<T>) {
  const refs = useRef(new Map<T, HTMLButtonElement>());

  const pick = (next: T) => {
    if (next === value && !repeats) return;
    if (next !== value) playHaptic({ id: 'selection' });
    onChange(next);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const usable = choices.filter((choice) => !choice.disabled);
    const index = usable.findIndex((choice) => choice.value === value);
    const target = {
      ArrowRight: index + 1,
      ArrowDown: index + 1,
      ArrowLeft: index - 1,
      ArrowUp: index - 1,
      Home: 0,
      End: usable.length - 1,
    }[e.key];

    if (target === undefined) return;
    e.preventDefault();

    const next = usable[(target + usable.length) % usable.length].value;

    pick(next);
    refs.current.get(next)?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      className="dp-te-tiles"
      style={
        {
          '--tiles-phone': columns[0],
          '--tiles-wide': columns[1],
        } as React.CSSProperties
      }
    >
      {choices.map((choice) => {
        const isOn = choice.value === value;

        return (
          <button
            key={choice.value}
            ref={(el) => {
              if (el) refs.current.set(choice.value, el);
              else refs.current.delete(choice.value);
            }}
            type="button"
            role="radio"
            aria-checked={isOn}
            disabled={choice.disabled}
            tabIndex={isOn ? 0 : -1}
            onClick={() => pick(choice.value)}
            className={`dp-te-tile ${isOn ? 'is-on' : ''}`}
          >
            {choice.picture}
            <b>{choice.label}</b>
            {choice.caption && <small>{choice.caption}</small>}
          </button>
        );
      })}
    </div>
  );
}

export default ChoiceTiles;
