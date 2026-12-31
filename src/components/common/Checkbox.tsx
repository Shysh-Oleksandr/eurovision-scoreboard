import { Check } from 'lucide-react';
import React from 'react';

import { playHaptic } from '@/native/haptics';

type CheckboxProps = {
  id: string;
  label: string;
  labelClassName?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id' | 'type'>;

/** A box to tick with its words; both take the press. */
export const Checkbox = ({
  id,
  label,
  className = '',
  labelClassName = '',
  onChange,
  ...rest
}: CheckboxProps) => (
  <label
    htmlFor={id}
    className={`dp-tick ${rest.disabled ? 'is-disabled' : ''} ${className}`}
  >
    <input
      {...rest}
      id={id}
      type="checkbox"
      className="sr-only"
      onChange={(event) => {
        playHaptic({ id: 'toggle', on: event.target.checked });
        onChange?.(event);
      }}
    />
    <span aria-hidden="true" className="dp-tick-box">
      <Check strokeWidth={3.4} />
    </span>
    <span className={labelClassName}>{label}</span>
  </label>
);
