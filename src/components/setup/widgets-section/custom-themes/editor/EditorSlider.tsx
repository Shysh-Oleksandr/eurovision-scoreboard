import React, { useId } from 'react';

import { useSliderHaptics } from '@/hooks/useSliderHaptics';

interface EditorSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  /** How the value reads: "1.25×", "80%". */
  valueText: string;
  onChange: (value: number) => void;
}

/** A named slider with its value at the right. */
const EditorSlider: React.FC<EditorSliderProps> = ({
  label,
  value,
  min,
  max,
  step,
  valueText,
  onChange,
}) => {
  const id = useId();
  const tick = useSliderHaptics(min, max, step);

  return (
    <div className="dp-te-slider">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{valueText}</output>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={valueText}
        onChange={(e) => {
          const next = Number(e.target.value);

          tick(next);
          onChange(next);
        }}
        style={
          {
            '--at': `${((value - min) / (max - min)) * 100}%`,
          } as React.CSSProperties
        }
      />
    </div>
  );
};

export default EditorSlider;
