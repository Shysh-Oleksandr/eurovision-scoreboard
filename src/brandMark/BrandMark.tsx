'use client';
import React, { useId, useLayoutEffect, useRef, useState } from 'react';

import {
  LETTERS,
  type Letter,
  MIC,
  MIC_CLIP,
  RIBBONS,
} from './shapes.generated';
import {
  BRAND_MARK_MS,
  createBrandMarkFrames,
  NAME_LETTERS,
  RIBBON_TIMES,
} from './timing';

import { useReducedMotion } from '@/components/yourYear/useReducedMotion';

/** `address`: "DouzePoints.app". `name`: "DouzePoints". `none`: the heart alone. */
export type BrandMarkText = 'address' | 'name' | 'none';

/**
 * As it comes on screen. `play`: painted and written, once; faded in with
 * reduced motion. `none`: it's simply there.
 */
export type BrandMarkEntrance = 'play' | 'fade' | 'none';

/** Once it stands still, it stays at full strength this long. */
const REST_DELAY_MS = 900;

/** The heart's visible box in its 1024 square. */
const HEART = { left: 100, top: 92, width: 832, height: 840 };
/** From the heart to the D, and the letters' size, in the heart's units. */
const NAME_GAP = 150;
const NAME_SCALE = 0.489;

const TEXTS: Record<BrandMarkText, readonly Letter[]> = {
  address: LETTERS,
  name: NAME_LETTERS,
  none: [],
};
const FRAMES = {
  address: createBrandMarkFrames(LETTERS),
  name: createBrandMarkFrames(NAME_LETTERS),
  none: createBrandMarkFrames([]),
};

const [CAP_LEFT, CAP_TOP, , CAP_BOTTOM] = LETTERS[0].box;
const NAME_X = HEART.width + NAME_GAP - CAP_LEFT * NAME_SCALE;
/** The capitals stand in the middle of the heart's height. */
const NAME_Y = HEART.height / 2 - ((CAP_TOP + CAP_BOTTOM) / 2) * NAME_SCALE;

const unitWidth = (text: BrandMarkText) => {
  const letters = TEXTS[text];

  return letters.length === 0
    ? HEART.width
    : NAME_X + letters[letters.length - 1].box[2] * NAME_SCALE;
};

export const getBrandMarkWidth = (text: BrandMarkText, height: number) =>
  (unitWidth(text) / HEART.height) * height;

interface BrandMarkProps {
  text: BrandMarkText;
  /** In px, the heart's. The width follows. */
  height: number;
  /** To play it again, change the `key`. */
  entrance?: BrandMarkEntrance;
  /** Before `play` starts. */
  delayMs?: number;
  /** How strong it is once it stands still. */
  restOpacity?: number;
  className?: string;
}

/**
 * The app's heart and its name, drawn as shapes: no font to load, the same in
 * every theme and language (docs/brand-mark.md).
 */
const BrandMark = ({
  text,
  height,
  entrance = 'none',
  delayMs = 0,
  restOpacity = 1,
  className = '',
}: BrandMarkProps) => {
  const id = useId();
  const reducedMotion = useReducedMotion();
  const root = useRef<SVGSVGElement>(null);
  // Decided once: a mark that stands still doesn't start over.
  const [phase, setPhase] = useState<'playing' | 'played' | 'still'>(
    entrance === 'play' && !reducedMotion ? 'playing' : 'still',
  );
  const [fades] = useState(entrance !== 'none' && phase === 'still');
  const isPlaying = phase === 'playing';
  const letters = TEXTS[text];
  const startedAt = useRef<number | null>(null);

  // Every frame is set on the elements themselves: React stays out of it.
  useLayoutEffect(() => {
    const svg = root.current;

    if (!isPlaying || !svg) return undefined;

    const all = <T extends Element>(selector: string) =>
      Array.from(svg.querySelectorAll<T & SVGElement>(selector));
    const ribbons = all<SVGPathElement>('[data-ribbon-pen]');
    const strokes = all<SVGPathElement>('[data-pen]');
    const mic = svg.querySelector<SVGGElement>('[data-mic]');
    const lengths = letters.flatMap((l) => l.pens.map((pen) => pen.length));
    const frameAt = FRAMES[text];
    // A pen that hasn't touched down would leave a dot.
    const uncover = (el: SVGElement, share: number, offset: number) => {
      el.style.visibility = share > 0 ? 'visible' : 'hidden';
      el.setAttribute('stroke-dashoffset', String(offset));
    };
    const draw = (t: number) => {
      const frame = frameAt(t);

      ribbons.forEach((el, i) => {
        const left = RIBBONS[i].pen.length * (1 - frame.ribbons[i]);

        uncover(el, frame.ribbons[i], RIBBON_TIMES[i].fromTop ? -left : left);
      });
      strokes.forEach((el, i) =>
        uncover(el, frame.strokes[i], lengths[i] * (1 - frame.strokes[i])),
      );
      if (mic) {
        mic.setAttribute(
          'transform',
          `translate(512 ${790 + frame.mic.drop}) scale(${
            frame.mic.scale
          }) translate(-512 -790)`,
        );
        mic.style.opacity = String(frame.mic.opacity);
      }
    };
    let request = 0;
    const tick = (now: number) => {
      startedAt.current ??= now;

      const t = now - startedAt.current - delayMs;

      if (t >= BRAND_MARK_MS) {
        setPhase('played');

        return;
      }
      draw(Math.max(0, t));
      request = requestAnimationFrame(tick);
    };

    draw(0);
    request = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(request);
  }, [isPlaying, letters, text, delayMs]);

  const ribbon = (i: number) => {
    const { d, color, pen } = RIBBONS[i];

    if (!isPlaying) return <path key={i} d={d} fill={color} />;

    return (
      <React.Fragment key={i}>
        <mask
          id={`${id}r${i}`}
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="1024"
          height="1024"
        >
          <path
            data-ribbon-pen
            d={pen.d}
            fill="none"
            stroke="#fff"
            strokeWidth={pen.width}
            strokeDasharray={`${pen.length} ${pen.length + 60}`}
          />
        </mask>
        <path d={d} fill={color} mask={`url(#${id}r${i})`} />
      </React.Fragment>
    );
  };

  const letter = ({ d, box, pens }: Letter, i: number) => {
    if (!isPlaying) return <path key={i} d={d} />;

    return (
      <React.Fragment key={i}>
        <mask
          id={`${id}l${i}`}
          maskUnits="userSpaceOnUse"
          x={box[0] - 20}
          y={box[1] - 20}
          width={box[2] - box[0] + 40}
          height={box[3] - box[1] + 40}
        >
          {pens.map((pen) => (
            <path
              key={pen.d}
              data-pen
              d={pen.d}
              fill="none"
              stroke="#fff"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={pen.width}
              strokeDasharray={`${pen.length} ${pen.length + 200}`}
            />
          ))}
        </mask>
        <path d={d} mask={`url(#${id}l${i})`} />
      </React.Fragment>
    );
  };

  return (
    <svg
      ref={root}
      role="img"
      aria-label={text === 'name' ? 'DouzePoints' : 'DouzePoints.app'}
      width={getBrandMarkWidth(text, height)}
      height={height}
      viewBox={`0 0 ${unitWidth(text)} ${HEART.height}`}
      className={`dp-brand-mark pointer-events-none block flex-none overflow-visible ${
        fades ? 'is-fading-in' : ''
      } ${className}`}
      style={{
        opacity: isPlaying ? 1 : restOpacity,
        transitionDelay: phase === 'played' ? `${REST_DELAY_MS}ms` : undefined,
      }}
    >
      <g transform={`translate(${-HEART.left} ${-HEART.top})`}>
        {[0, 1, 2, 3].map(ribbon)}
        <clipPath id={`${id}mic`}>
          <path d={MIC_CLIP} />
        </clipPath>
        <g clipPath={`url(#${id}mic)`}>
          {/* The icon's own shapes, generated: nothing in it comes from users. */}
          <g data-mic dangerouslySetInnerHTML={{ __html: MIC }} />
        </g>
        {ribbon(4)}
      </g>
      {letters.length > 0 && (
        <g
          fill="#fff"
          transform={`translate(${NAME_X} ${NAME_Y}) scale(${NAME_SCALE})`}
        >
          {letters.map(letter)}
        </g>
      )}
    </svg>
  );
};

export default React.memo(BrandMark);
