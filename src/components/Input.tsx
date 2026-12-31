import React, { forwardRef } from 'react';

/**
 * A text box without a name inside: a number in a settings row, an editor
 * that names its fields above them. Forms use `TextField` (common/Field).
 */
export const Input = forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className = '', ...props }, ref) => (
  <input
    ref={ref}
    className={`dp-field dp-field--bare w-full rounded-xl px-3 py-3 !text-[16px] font-semibold text-white md:!text-[14px] ${className}`}
    {...props}
  />
));

Input.displayName = 'Input';
