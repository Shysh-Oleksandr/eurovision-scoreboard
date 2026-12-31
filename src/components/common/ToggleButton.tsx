import React from 'react';

import { playHaptic } from '@/native/haptics';

type ToggleButtonProps = {
  isActive: boolean;
  onToggle: () => void;
  /** What it turns on and off, for screen readers: the switch has no text. */
  label: string;
  className?: string;
};

/** The switch alone, for a row with a layout of its own (else `SwitchRow`). */
export const ToggleButton = ({
  isActive,
  onToggle,
  label,
  className = '',
}: ToggleButtonProps) => (
  <button
    type="button"
    role="switch"
    aria-checked={isActive}
    aria-label={label}
    onClick={() => {
      playHaptic({ id: 'toggle', on: !isActive });
      onToggle();
    }}
    // The press reaches past the drawn switch, to 44px.
    className={`relative flex-none rounded-full after:absolute after:-inset-[8px] after:content-[''] ${className}`}
  >
    <span aria-hidden="true" className="dp-switch" />
  </button>
);
