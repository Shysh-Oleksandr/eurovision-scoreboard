'use client';

import React, { useEffect, useId, useMemo, useState } from 'react';

import { buildSnowCap, hashSeed } from './snowCapPath';
import { useSnowDepth } from './snowStore';
import { useSnowCapsShown } from './useWinterEffects';

import { useIsClient } from '@/hooks/useIsClient';

export interface SnowCapProps {
  /** Names the surface: the same name always draws the same snow. */
  seed: string;
  /** About how high the snow rises at full depth, px. */
  depth: number;
  /** About how far it hangs over the edge at full depth, px. */
  lip: number;
  /** The host's top corner radius; read from the host when omitted. */
  radius?: number;
  segments?: number;
  coverage?: readonly [number, number];
  /** Narrower hosts get no snow (a small button would look iced). */
  minWidth?: number;
  className?: string;
}

/**
 * Snow resting on the top edge of its parent, which must be positioned
 * (docs/winter-effects.md). Drawn for the parent's width, shaded with the
 * theme's hue (`.dp-snow` in styles.css), deeper as a show goes on
 * (`useSnowDepth`). Decorative: hidden from assistive tech and the pointer.
 * Nothing renders on the server or while winter effects are off.
 */
export const SnowCap: React.FC<SnowCapProps> = ({
  seed,
  depth,
  lip,
  radius,
  segments,
  coverage,
  minWidth = 0,
  className = '',
}) => {
  const isOn = useSnowCapsShown();
  // Client-only: the stored mode isn't known on the server.
  const isClient = useIsClient();
  const [host, setHost] = useState<HTMLSpanElement | null>(null);
  const [box, setBox] = useState({ width: 0, radius: 0 });
  const depthFactor = useSnowDepth();
  const filterId = `dp-snow-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  useEffect(() => {
    if (!host) return undefined;
    const parent = host.parentElement;
    const measure = () => {
      const width = host.offsetWidth;
      const parentRadius = parent
        ? parseFloat(getComputedStyle(parent).borderTopLeftRadius) || 0
        : 0;

      setBox((previous) =>
        previous.width === width && previous.radius === parentRadius
          ? previous
          : { width, radius: parentRadius },
      );
    };

    measure();
    const observer = new ResizeObserver(measure);

    observer.observe(host);

    return () => observer.disconnect();
  }, [host]);

  const geometry = useMemo(
    () =>
      box.width >= Math.max(minWidth, 24)
        ? buildSnowCap({
            width: box.width,
            radius: radius ?? box.radius,
            depth: depth * depthFactor,
            lip: lip * (0.55 + 0.45 * depthFactor),
            seed: hashSeed(seed),
            segments,
            coverage,
          })
        : null,
    [box, minWidth, radius, depth, depthFactor, lip, seed, segments, coverage],
  );

  if (!isOn || !isClient) return null;

  return (
    <span
      ref={setHost}
      aria-hidden="true"
      // dp-fit-ignore: snow poking out of a box is not an overflow when
      // a layout measures whether its content fits (useFitStep).
      className={`dp-snow dp-fit-ignore pointer-events-none absolute inset-x-0 top-0 block h-0 ${className}`}
    >
      {geometry && (
        <svg
          width={box.width}
          height={geometry.height}
          viewBox={`0 ${-geometry.top} ${box.width} ${geometry.height}`}
          className="absolute left-0 overflow-visible"
          style={{ top: -geometry.top }}
          focusable="false"
        >
          <defs>
            <filter id={filterId} x="-5%" y="-50%" width="110%" height="200%">
              <feGaussianBlur stdDeviation="1.1" />
            </filter>
          </defs>
          <path
            className="dp-snow-contact"
            d={geometry.contact}
            filter={`url(#${filterId})`}
          />
          <path className="dp-snow-shade" d={geometry.shape} />
          <path className="dp-snow-lit" d={geometry.lit} />
        </svg>
      )}
    </span>
  );
};
