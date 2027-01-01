import React from 'react';

import { formatAffinity } from './model';
import { useAffinityWords } from './useAffinityWords';

import { useSliderHaptics } from '@/hooks/useSliderHaptics';

/** No effect clicks like the ends. */
const CENTRE = [0] as const;

interface AffinitySliderProps {
  id: string;
  /** What it sets, over the track: "Greece gives Cyprus". */
  label: string;
  value: number;
  onChange: (value: number) => void;
  /** Let go of: the value can be saved at once. */
  onRelease?: () => void;
  children?: React.ReactNode;
}

/**
 * −100 to 100 from the middle: the name and the value in words over the
 * track, what the ends mean under it.
 */
const AffinitySlider: React.FC<AffinitySliderProps> = ({
  id,
  label,
  value,
  onChange,
  onRelease,
  children,
}) => {
  const { t, describe } = useAffinityWords();
  const tick = useSliderHaptics(-100, 100, 1, CENTRE);
  const place = (value + 100) / 2;

  return (
    <div>
      <label
        htmlFor={id}
        className="flex items-baseline justify-between gap-3 text-[14px] font-bold leading-[1.35]"
      >
        <span className="min-w-0">{label}</span>
        <span className="flex-none tabular-nums">{describe(value)}</span>
      </label>
      <input
        id={id}
        type="range"
        min={-100}
        max={100}
        value={value}
        onChange={(e) => {
          const next = Number(e.target.value);

          tick(next);
          onChange(next);
        }}
        onPointerUp={onRelease}
        onKeyUp={onRelease}
        onBlur={onRelease}
        aria-valuetext={`${describe(value)}, ${formatAffinity(value)}`}
        className={`range-slider dp-rel-slider mt-1 ${
          value < 0 ? 'is-less' : ''
        }`}
        style={
          {
            '--from': `${Math.min(50, place)}%`,
            '--to': `${Math.max(50, place)}%`,
          } as React.CSSProperties
        }
      />
      <div
        aria-hidden="true"
        className="mt-0.5 flex justify-between gap-3 text-[12px] font-semibold text-white/75"
      >
        <span>{t('words.muchLess')}</span>
        <span className="text-right">{t('words.muchMore')}</span>
      </div>
      {children}
    </div>
  );
};

export default AffinitySlider;
