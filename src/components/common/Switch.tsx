import React from 'react';

import { playHaptic } from '@/native/haptics';

interface SwitchRowProps {
  label: string;
  hint?: string;
  isOn: boolean;
  disabled?: boolean;
  onChange: (isOn: boolean) => void;
  className?: string;
}

/** On or off as a whole row: its name, what it does, the switch at the end. */
export const SwitchRow: React.FC<SwitchRowProps> = ({
  label,
  hint,
  isOn,
  disabled,
  onChange,
  className = '',
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={isOn}
    disabled={disabled}
    onClick={() => {
      playHaptic({ id: 'toggle', on: !isOn });
      onChange(!isOn);
    }}
    className={`flex min-h-[44px] w-full items-center gap-3.5 rounded-lg text-left text-white disabled:cursor-default ${className}`}
  >
    <span className="min-w-0 flex-1 text-[14px] font-bold leading-[1.4]">
      {label}
      {hint && (
        <small className="mt-0.5 block text-[12.5px] font-semibold leading-[1.45] text-white/75 text-pretty">
          {hint}
        </small>
      )}
    </span>
    <span aria-hidden="true" className="dp-switch" />
  </button>
);
