'use client';
import React, { useState } from 'react';

import { getFlagPath, handleFlagError } from '@/helpers/getFlagPath';
import { VotingCountry } from '@/models';
import { isJurorCode, jurorInitials } from '@/state/jurors';

interface LayerProps {
  layer: VotingCountry;
  className: string;
  onAnimationEnd?: () => void;
}

/**
 * A juror where the flag goes (docs/jurors.md): its picture full-bleed, or
 * its initials large on the theme's flat surface when there's none or the
 * link fails.
 */
const JurorLayer = ({ layer, className, onAnimationEnd }: LayerProps) => {
  const [failed, setFailed] = useState(false);

  if (layer.flag && !failed) {
    return (
      <img
        src={layer.flag}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        onAnimationEnd={onAnimationEnd}
        className={`absolute inset-0 h-full w-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      onAnimationEnd={onAnimationEnd}
      style={{ containerType: 'size' }}
      className={`absolute inset-0 grid place-items-center bg-[var(--p-900)] ${className}`}
    >
      <span
        style={{ fontSize: 'min(42cqh, 30cqw)' }}
        className="font-extrabold uppercase leading-none tracking-[-0.01em] text-white/90"
      >
        {jurorInitials(layer.name)}
      </span>
    </div>
  );
};

/**
 * The voter's flag (a juror's picture or initials), filling its box. When the voter changes, the new flag
 * fades in over the old one (the old one stays underneath until it has),
 * so the window never flashes empty: the one moment the chrome animates.
 */
const CrossfadeFlag = ({
  country,
  renderCard,
}: {
  country?: VotingCountry;
  /** Drawn instead of the flag (an entry's name card), crossfading alike. */
  renderCard?: (country: VotingCountry) => React.ReactNode;
}) => {
  const [layers, setLayers] = useState<VotingCountry[]>(
    country ? [country] : [],
  );
  const top = layers[layers.length - 1];

  // Derived state: queue the incoming flag above the current one.
  if (country && top?.code !== country.code) {
    setLayers((prev) => [...prev.slice(-1), country]);
  }

  return (
    <>
      {layers.map((layer, index) => {
        const isIncoming = layers.length > 1 && index === layers.length - 1;

        if (renderCard) {
          return (
            <div
              key={layer.code}
              className={`absolute inset-0 ${
                isIncoming ? 'dp-sim-window-img' : ''
              }`}
              // Read once: the one on its way out is still mounted.
              aria-hidden={(!isIncoming && layers.length > 1) || undefined}
              onAnimationEnd={isIncoming ? () => setLayers([layer]) : undefined}
            >
              {renderCard(layer)}
            </div>
          );
        }

        if (isJurorCode(layer.code)) {
          return (
            <JurorLayer
              key={layer.code}
              layer={layer}
              className={isIncoming ? 'dp-sim-window-img' : ''}
              onAnimationEnd={isIncoming ? () => setLayers([layer]) : undefined}
            />
          );
        }

        return (
          <img
            key={layer.code}
            src={getFlagPath(layer, 'big-rectangle')}
            onError={(e) => handleFlagError(e.currentTarget, layer)}
            onAnimationEnd={isIncoming ? () => setLayers([layer]) : undefined}
            alt=""
            className={`absolute inset-0 h-full w-full object-cover ${
              isIncoming ? 'dp-sim-window-img' : ''
            }`}
          />
        );
      })}
    </>
  );
};

export default CrossfadeFlag;
