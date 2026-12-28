import React from 'react';

import { playHaptic } from '@/native/haptics';

type ToggleButtonProps = {
  isActive: boolean;
  onToggle: () => void;
  /** What it turns on and off, for screen readers: the switch has no text. */
  label: string;
  className?: string;
};

export const ToggleButton = ({
  isActive,
  onToggle,
  label,
  className = '',
}: ToggleButtonProps) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isActive}
      aria-label={label}
      onClick={() => {
        playHaptic({ id: 'toggle', on: !isActive });
        onToggle();
      }}
      className={`relative inline-flex h-[23px] w-12 items-center rounded-full transition-colors focus:outline-none hover:bg-primary-700/70 ${
        isActive ? 'bg-primary-700' : 'bg-primary-800'
      } ${className}`}
    >
      <span
        className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow-sm transition-transform ${
          isActive ? 'translate-x-[21px]' : 'translate-x-[3px]'
        }`}
      />
    </button>
  );
};
