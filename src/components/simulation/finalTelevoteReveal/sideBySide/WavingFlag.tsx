import React, { useEffect, useRef } from 'react';

import { FlagCloth } from '../../winner/flagCloth';

import { getFlagPath, handleFlagError } from '@/helpers/getFlagPath';
import type { Country } from '@/models';
import { useIsBackgroundVideoCovered } from '@/theme/backgroundVideo/covers';

/** The cloth is this much bigger than its box, so its edges never show. */
const OVERSCAN = 1.11;
/** The wave's height as a share of the flag's. */
const WAVE = 0.035;
/** On phones half the frames and coarser strips do for a wave this slow. */
const SMALL_PX = 260;
const SMALL_FRAME_MS = 30;

interface Props {
  country: Country;
  /** Reduced motion, a weak device: the plain flag. */
  still: boolean;
  /** So two flags next to each other don't move as one, in ms. */
  offset: number;
}

/**
 * A flag filling its box, gently waving: the winner popup's cloth
 * (docs/winner-popup.md §3) with its edges out of sight. The plain image is
 * underneath, for as long as there's no cloth to draw.
 */
const WavingFlag: React.FC<Props> = ({ country, still, offset }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  // The winner popup brings a flag of its own, and Stats hides this one.
  const isCoveredRef = useRef(false);

  isCoveredRef.current = useIsBackgroundVideoCovered();

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    const image = imageRef.current;

    if (still || !box || !canvas || !image) return undefined;

    let cloth: FlagCloth | null = null;
    let height = 0;
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const weave = () => {
      const width = box.offsetWidth * OVERSCAN;

      if (!width || !image.complete || !image.naturalWidth) return;

      const isSmall = box.offsetWidth < SMALL_PX;
      const zoom = box.getBoundingClientRect().width / box.offsetWidth || 1;

      height = box.offsetHeight * OVERSCAN;
      cloth?.release();
      cloth = new FlagCloth(canvas, image, width, height, {
        onPole: false,
        pixelRatio:
          Math.min(isSmall ? 1.5 : 2, window.devicePixelRatio || 1) * zoom,
        strip: isSmall ? 3 : 2,
      });
      // In shares of the box: while the panel grows (the column folding
      // away) the cloth grows with it, without being woven anew each frame.
      const { pad } = cloth;
      const share = (px: number, of: number) => `${(px / of) * 100}%`;
      const edgeX = (width - box.offsetWidth) / 2 + pad;
      const edgeY = (height - box.offsetHeight) / 2 + pad;

      Object.assign(canvas.style, {
        left: share(-edgeX, box.offsetWidth),
        top: share(-edgeY, box.offsetHeight),
        width: share(width + pad * 2, box.offsetWidth),
        height: share(height + pad * 2, box.offsetHeight),
      });
    };

    let last = performance.now();
    let clock = offset;

    const wave = (now: number) => {
      const passed = now - last;
      const isDue = passed >= (box.offsetWidth < SMALL_PX ? SMALL_FRAME_MS : 0);

      if (isCoveredRef.current) {
        last = now;
      } else if (isDue) {
        // Never a leap after the tab was away.
        clock += Math.min(passed, 100);
        last = now;
        cloth?.draw(clock, height * WAVE);
      }
      frame = requestAnimationFrame(wave);
    };

    weave();
    image.addEventListener('load', weave);
    frame = requestAnimationFrame(wave);

    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(weave, 160);
    });

    observer.observe(box);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      observer.disconnect();
      image.removeEventListener('load', weave);
      cloth?.release();
    };
  }, [still, offset, country]);

  return (
    <div ref={boxRef} className="dp-side-flag">
      <img
        ref={imageRef}
        src={getFlagPath(country)}
        onError={(e) => handleFlagError(e.currentTarget, country)}
        alt=""
      />
      {!still && <canvas ref={canvasRef} aria-hidden="true" />}
    </div>
  );
};

export default WavingFlag;
