'use client';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

import {
  HEART_OUTER_PATH,
  HEART_VIEWBOX,
} from '../../elements/eurovisionHeart';
import { maskStyle } from '../../elements/ImageElement';

import type { PhotoPicture } from './cutPhoto';
import {
  Framing,
  moveBy,
  pictureBox,
  PhotoPlace,
  Size,
  zoomTo,
} from './framing';

interface Props {
  picture: PhotoPicture;
  place: PhotoPlace;
  framing: Framing;
  isBlackAndWhite: boolean;
  /** Its name and how to use it, for screen readers. */
  label: string;
  onFraming: (change: (framing: Framing) => Framing) => void;
  onEnter: () => void;
}

/** Around the place, where the rest of the photo shows; less in a low window. */
const EDGE = 28;
const EDGE_PART = 0.12;
const TALLEST = 460;
/** Below this the dialog scrolls instead. */
const LOWEST = 130;
/** Over and under the dialog, and the padding of its body. */
const AROUND = 32 + 22;

/** One press of an arrow key moves this much of the place, 4× with Shift. */
const STEP = 1 / 40;
/** Per pixel of a wheel, and of a trackpad's pinch (Chrome, Firefox). */
const WHEEL = 0.0015;
const PINCH = 0.01;
/** Firefox counts a wheel in lines. */
const LINE = 16;

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** Safari's own event for a trackpad's pinch. */
interface GestureEvent extends UIEvent {
  scale: number;
  clientX: number;
  clientY: number;
}

interface Point {
  x: number;
  y: number;
}

const middleOf = (points: Point[]): Point => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
});
const spreadOf = ([a, b]: Point[]) =>
  b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;

/** How large the place can be drawn: the dialog fits the window with it. */
const useStageSize = (
  ref: React.RefObject<HTMLDivElement | null>,
  place: Size,
) => {
  const [size, setSize] = useState<{ height: number; scale: number } | null>(
    null,
  );

  useLayoutEffect(() => {
    const stage = ref.current;
    const box = stage?.closest<HTMLElement>('[role="dialog"]');

    if (!stage || !box) return undefined;
    const controls = stage.nextElementSibling as HTMLElement | null;
    const chrome = [
      ...box.querySelectorAll<HTMLElement>('[data-dialog-chrome]'),
    ];
    const read = () => {
      // Beside it in a low window, under it otherwise.
      const isUnder =
        !!controls && controls.offsetTop >= stage.offsetTop + LOWEST / 2;
      const taken = [...chrome, ...(isUnder ? [controls] : [])].reduce(
        (sum, part) => sum + part.offsetHeight,
        AROUND + (isUnder ? 14 : 0),
      );
      const room = Math.max(
        LOWEST,
        Math.min(TALLEST, window.innerHeight - taken),
      );
      const edge = Math.min(EDGE, room * EDGE_PART);
      const scale = Math.min(
        (stage.clientWidth - 2 * edge) / place.w,
        (room - 2 * edge) / place.h,
      );
      const height = Math.round(
        Math.min(room, Math.max(LOWEST, place.h * scale + 2 * edge)),
      );

      setSize((prev) =>
        prev?.height === height && prev.scale === scale
          ? prev
          : { height, scale },
      );
    };
    const observer = new ResizeObserver(read);

    [stage, controls, ...chrome].forEach((part) => {
      if (part) observer.observe(part);
    });
    window.addEventListener('resize', read);
    read();

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', read);
    };
  }, [ref, place.w, place.h]);

  return size;
};

/**
 * The photo in its place: what's inside is what the design gets, the rest is
 * dimmed. One pointer moves it, two zoom, and so do a wheel and the keyboard.
 */
const PhotoStage: React.FC<Props> = ({
  picture,
  place,
  framing,
  isBlackAndWhite,
  label,
  onFraming,
  onEnter,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const [isMoving, setIsMoving] = useState(false);
  const size = useStageSize(ref, place);
  const scale = size?.scale ?? 0;

  /** Zooms by a factor around a point of the window. */
  const zoomAround = (factor: number, { x, y }: Point) => {
    const frame = frameRef.current?.getBoundingClientRect();

    if (!frame || !scale) return;
    const at = { x: (x - frame.left) / scale, y: (y - frame.top) / scale };

    onFraming((f) => zoomTo(f, picture, place, f.zoom * factor, at));
  };
  const zoomRef = useRef(zoomAround);

  zoomRef.current = zoomAround;

  // Not passive, or the page scrolls and zooms too: React's are.
  useEffect(() => {
    const stage = ref.current;

    if (!stage) return undefined;
    let last = 1;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const turned = e.deltaY * (e.deltaMode === 1 ? LINE : 1);

      zoomRef.current(Math.exp(-turned * (e.ctrlKey ? PINCH : WHEEL)), {
        x: e.clientX,
        y: e.clientY,
      });
    };
    const onGesture = (event: Event) => {
      const e = event as GestureEvent;

      e.preventDefault();
      // On touch the two pointers say the same.
      if (e.type === 'gesturechange' && pointers.current.size === 0) {
        zoomRef.current(e.scale / last, { x: e.clientX, y: e.clientY });
      }
      last = e.type === 'gesturestart' ? 1 : e.scale;
    };

    stage.addEventListener('wheel', onWheel, { passive: false });
    stage.addEventListener('gesturestart', onGesture);
    stage.addEventListener('gesturechange', onGesture);

    return () => {
      stage.removeEventListener('wheel', onWheel);
      stage.removeEventListener('gesturestart', onGesture);
      stage.removeEventListener('gesturechange', onGesture);
    };
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || pointers.current.size === 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setIsMoving(true);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !scale) return;
    const before = [...pointers.current.values()];

    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const after = [...pointers.current.values()];
    const from = middleOf(before);
    const to = middleOf(after);

    onFraming((f) =>
      moveBy(
        f,
        picture,
        place,
        (to.x - from.x) / scale,
        (to.y - from.y) / scale,
      ),
    );
    if (after.length === 2) {
      zoomAround(spreadOf(after) / Math.max(1, spreadOf(before)), to);
    }
  };
  const onPointerEnd = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    setIsMoving(pointers.current.size > 0);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const arrow = ARROWS[e.key];

    if (arrow) {
      const step = STEP * Math.max(place.w, place.h) * (e.shiftKey ? 4 : 1);

      onFraming((f) =>
        moveBy(f, picture, place, arrow[0] * step, arrow[1] * step),
      );
    } else if (e.key === 'Enter') onEnter();
    else return;
    e.preventDefault();
  };

  const box = pictureBox(framing, picture, place);
  const style: React.CSSProperties = {
    width: box.w * scale,
    height: box.h * scale,
    transform: `translate(${box.x * scale}px, ${box.y * scale}px)`,
  };
  const photo = (
    <img src={picture.url} alt="" draggable={false} style={style} />
  );

  return (
    // The keyboard moves the photo: an application, as for a map.
    <div
      ref={ref}
      role="application"
      aria-label={label}
      tabIndex={0}
      data-autofocus
      className="gfx-crop-stage"
      data-moving={isMoving || undefined}
      data-bw={isBlackAndWhite || undefined}
      style={{ height: size?.height ?? LOWEST }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onKeyDown={onKeyDown}
    >
      <div
        ref={frameRef}
        className="gfx-crop-frame"
        style={{ width: place.w * scale, height: place.h * scale }}
      >
        <div className="gfx-crop-rest">{photo}</div>
        <div
          className="gfx-crop-in"
          style={maskStyle(place.mask, place.radius * scale)}
        >
          {photo}
        </div>
        {place.mask === 'heart' ? (
          <svg className="gfx-crop-line" viewBox={HEART_VIEWBOX}>
            <path d={HEART_OUTER_PATH} />
            <path d={HEART_OUTER_PATH} />
          </svg>
        ) : (
          <div
            className="gfx-crop-line"
            style={maskStyle(place.mask, place.radius * scale)}
          />
        )}
      </div>
    </div>
  );
};

export default PhotoStage;
