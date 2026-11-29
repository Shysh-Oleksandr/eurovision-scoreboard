'use client';

import React, { useEffect, useState } from 'react';

import { SnowCap } from './SnowCap';
import { useSnowCapsShown } from './useWinterEffects';

/** Below this much room above the box, the snow would run off the screen. */
const MIN_ROOM_PX = 12;

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
  radius: number;
}

interface ModalSnowCapProps {
  /** The modal's box. */
  panel: HTMLElement | null;
  /** Mirrors the box's open/close scale and fade. */
  isActive: boolean;
  seed: string;
  dataTheme?: string;
}

/**
 * The snow on a modal's top edge (docs/winter-effects.md). It sits outside
 * the box, so the box keeps clipping its content to its rounded corners: a
 * see-through twin of the box in the overlay, measured from the box's layout
 * and running the same scale and fade. No snow on boxes that fill the screen
 * (full-screen modals on phones): they have no top edge to hold it.
 */
export const ModalSnowCap: React.FC<ModalSnowCapProps> = ({
  panel,
  isActive,
  seed,
  dataTheme,
}) => {
  const isOn = useSnowCapsShown();
  const [box, setBox] = useState<Box | null>(null);

  useEffect(() => {
    if (!panel || !isOn) return undefined;

    const measure = () => {
      const next: Box = {
        left: panel.offsetLeft,
        top: panel.offsetTop,
        width: panel.offsetWidth,
        height: panel.offsetHeight,
        radius: parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 0,
      };

      setBox((previous) =>
        previous &&
        previous.left === next.left &&
        previous.top === next.top &&
        previous.width === next.width &&
        previous.height === next.height &&
        previous.radius === next.radius
          ? previous
          : next,
      );
    };

    measure();
    // The box moves when it or the overlay (the viewport) resizes.
    const observer = new ResizeObserver(measure);

    observer.observe(panel);
    if (panel.parentElement) observer.observe(panel.parentElement);

    return () => observer.disconnect();
  }, [panel, isOn]);

  if (!isOn || !box || box.width === 0 || box.top < MIN_ROOM_PX) return null;

  return (
    <div
      aria-hidden="true"
      data-theme={dataTheme}
      className={`pointer-events-none absolute transition-[transform,opacity] duration-[200ms] ${
        isActive ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
      }`}
      style={{
        left: box.left,
        top: box.top,
        width: box.width,
        height: box.height,
      }}
    >
      <SnowCap seed={`modal:${seed}`} depth={15} lip={5} radius={box.radius} />
    </div>
  );
};
