import React, { useState, useEffect } from 'react';

import { cn } from '@/helpers/utils';
import { useDebounce } from '@/hooks/useDebounce';
import usePrevious from '@/hooks/usePrevious';
import { useSliderHaptics } from '@/hooks/useSliderHaptics';

interface RangeSliderProps {
  id?: string;
  label?: string;
  max: number;
  maxLabel?: string;
  min: number;
  minLabel?: string;
  onChange: (value: number) => void;
  value: number;
  /** `onChange` waits this long after the last move; 0 calls it at once. */
  delay?: number;
  step?: number;
  displayValue?: boolean;
  /** How the value reads next to the label ("10 s"); the bare number by default. */
  formatValue?: (value: number) => string;
  containerClassName?: string;
}

export const RangeSlider: React.FC<RangeSliderProps> = ({
  min,
  max,
  value,
  onChange,
  label,
  minLabel,
  maxLabel,
  id,
  delay = 400,
  step,
  displayValue = true,
  formatValue,
  containerClassName = '',
}) => {
  const [internalValue, setInternalValue] = useState(value);
  const debouncedValue = useDebounce(internalValue, delay);
  const prevDebouncedValue = usePrevious(debouncedValue);
  const tick = useSliderHaptics(min, max, step);

  const isDirect = delay === 0;

  useEffect(() => {
    if (!isDirect && debouncedValue !== prevDebouncedValue) {
      onChange(debouncedValue);
    }
  }, [isDirect, debouncedValue, onChange, prevDebouncedValue]);

  useEffect(() => {
    setInternalValue(value);
  }, [value]);

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const next = Number(event.target.value);

    tick(next);
    setInternalValue(next);
    if (isDirect) onChange(next);
  };

  const progress = ((internalValue - min) / (max - min)) * 100;

  return (
    <div className={cn('w-full', containerClassName)}>
      {label && (
        <label
          htmlFor={id}
          className="flex items-baseline gap-3 text-[14px] font-bold text-white"
        >
          <span className="min-w-0 flex-1">{label}</span>
          {displayValue && (
            <span className="tabular-nums">
              {formatValue ? formatValue(internalValue) : internalValue}
            </span>
          )}
        </label>
      )}
      <div className="range-wrapper">
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={internalValue}
          aria-valuetext={formatValue?.(internalValue)}
          onChange={handleInputChange}
          className="range-slider"
          style={{ '--progress': `${progress}%` } as React.CSSProperties}
        />
      </div>
      {(minLabel || maxLabel) && (
        <div className="flex justify-between gap-3 text-[12px] font-semibold text-white/75">
          {minLabel && <span>{minLabel}</span>}
          {maxLabel && <span>{maxLabel}</span>}
        </div>
      )}
    </div>
  );
};
