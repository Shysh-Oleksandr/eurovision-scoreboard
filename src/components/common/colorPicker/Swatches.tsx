import React, { useId } from 'react';

import { paintValue, readValue } from './value';

interface Swatch {
  value: string;
  name: string;
  isOn: boolean;
}

interface SwatchesProps {
  label?: string;
  swatches: Swatch[];
  onPick: (value: string) => void;
}

/** A layer of CSS that can lie over the checkerboard. */
const layerOf = (value: string) => {
  const paint = paintValue(value);

  return readValue(value)?.gradient ? paint : `linear-gradient(${paint} 0 0)`;
};

const Swatches = ({ label, swatches, onPick }: SwatchesProps) => {
  const id = useId();

  return (
    <div
      role="group"
      aria-labelledby={label ? id : undefined}
      className="dp-cp-swatches"
    >
      {label && (
        <h5 id={id} className="dp-cp-caption">
          {label}
        </h5>
      )}
      <div className="dp-cp-swatch-list">
        {swatches.map(({ value, name, isOn }) => (
          <button
            key={value}
            type="button"
            className={`dp-cp-swatch ${isOn ? 'is-on' : ''}`}
            aria-label={name}
            aria-pressed={isOn}
            title={name}
            onClick={() => onPick(value)}
            style={{ '--dp-cp-paint': layerOf(value) } as React.CSSProperties}
          />
        ))}
      </div>
    </div>
  );
};

export default React.memo(Swatches);
