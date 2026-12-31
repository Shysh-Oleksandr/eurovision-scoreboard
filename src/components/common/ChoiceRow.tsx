'use client';

import { Check } from 'lucide-react';
import React from 'react';

/** A radio or checkbox drawn as a whole row: the title, then a one-line hint. */
const ChoiceRow = ({
  type,
  name,
  checked,
  disabled,
  onChange,
  title,
  hint,
  inputRef,
  className = '',
}: {
  type: 'radio' | 'checkbox';
  name?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  title: string;
  hint?: string;
  inputRef?: React.Ref<HTMLInputElement>;
  className?: string;
}) => (
  <label
    className={`dp-load-row flex items-center gap-3 min-h-[56px] px-3.5 py-2.5 rounded-xl ${
      checked ? 'is-on' : ''
    } ${disabled ? 'is-disabled' : 'cursor-pointer'} ${className}`}
  >
    <input
      ref={inputRef}
      type={type}
      name={name}
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      className="sr-only"
    />
    {type === 'radio' ? (
      <span
        aria-hidden="true"
        className="dp-load-radio size-[20px] flex-none rounded-full"
      />
    ) : (
      <span
        aria-hidden="true"
        className={`dp-check grid size-[20px] flex-none place-items-center rounded-[6px] ${
          checked ? 'is-on' : ''
        }`}
      >
        <Check className="size-[13px]" strokeWidth={3.4} />
      </span>
    )}
    <span className="min-w-0 flex-1">
      <span className="block text-[14px] font-extrabold leading-[1.3]">
        {title}
      </span>
      {hint && (
        <span className="mt-0.5 block text-[12.5px] font-semibold leading-[1.4] text-white/75 text-pretty">
          {hint}
        </span>
      )}
    </span>
  </label>
);

export default ChoiceRow;
