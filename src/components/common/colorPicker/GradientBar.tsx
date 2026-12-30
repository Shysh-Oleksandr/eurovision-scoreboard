import React, { useLayoutEffect, useRef } from 'react';

import { clamp, toHex, writeRgba } from './color';
import { Range, readKeyStep } from './controls';
import {
  addStop,
  barBackground,
  Gradient,
  moveStop,
  StopEdit,
  stopPlaces,
} from './gradient';
import { useStable } from './useStable';

/** A press that moves less than this only picks the stop. */
const DRAG_THRESHOLD = 3;
const MANY_STOPS = 12;

interface StopHandleProps {
  id: number;
  label: string;
  place: number;
  hex: string;
  paint: string;
  isOn: boolean;
  onFocus: (id: number) => void;
  onBlur: () => void;
  onMove: (id: number, to: number) => void;
  onRemove: () => void;
}

/** While one moves, up to 26 others stay as they are. */
const StopHandle = React.memo(function StopHandle({
  id,
  label,
  place,
  hex,
  paint,
  isOn,
  onFocus,
  onBlur,
  onMove,
  onRemove,
}: StopHandleProps) {
  return (
    <div
      className={`dp-cp-stop ${isOn ? 'is-on' : ''}`}
      style={{ left: `${place}%` }}
    >
      <Range
        label={label}
        value={place}
        max={100}
        valueText={`${Math.round(place)}%, ${hex}`}
        onFocus={() => onFocus(id)}
        onBlur={onBlur}
        onChange={(to) => onMove(id, to)}
        onKeyDown={(event) => {
          if (event.key === 'Delete' || event.key === 'Backspace') {
            event.preventDefault();
            onRemove();

            return;
          }

          const by = readKeyStep(event);

          if (!by) return;

          event.preventDefault();
          onMove(id, clamp(place + by.x + by.y, 0, 100));
        }}
      />
      <span className="dp-cp-handle dp-cp-checker">
        <span style={{ background: paint }} />
      </span>
    </div>
  );
});

interface GradientBarProps {
  gradient: Gradient;
  /** The picked stop. */
  index: number;
  labels: { stops: string; stop: (number: number) => string };
  onPick: (index: number) => void;
  onEdit: (edit: StopEdit) => void;
  onRemove: () => void;
  onEnd: () => void;
  onStep: () => void;
}

/** The gradient on a bar: drag a stop, or tap the bar to add one. */
const GradientBar = ({
  gradient,
  index,
  labels,
  onPick,
  onEdit,
  onRemove,
  onEnd,
  onStep,
}: GradientBarProps) => {
  const barRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    gradient: Gradient;
    index: number;
    x: number;
    place: number;
    isMoving: boolean;
  } | null>(null);
  // A moved stop can change places with its neighbour, a removed one is gone:
  // the focus goes with the picked one, which isn't the end of the change.
  const focusPicked = useRef(false);
  const isRefocusing = useRef(false);

  const focusStop = (i: number) =>
    barRef.current?.querySelectorAll('input')[i]?.focus({
      preventScroll: true,
    });

  useLayoutEffect(() => {
    if (!focusPicked.current) return;

    focusPicked.current = false;
    isRefocusing.current = true;
    focusStop(index);
    isRefocusing.current = false;
  });

  const places = stopPlaces(gradient.stops).map((p) => clamp(p, 0, 100));
  const stops = gradient.stops.map((stop, i) => ({
    id: i,
    hex: toHex(stop.color),
    paint: writeRgba(stop.color),
    place: places[i],
  }));

  const edit = (next: StopEdit) => {
    focusPicked.current = next.index !== index;
    onEdit(next);
  };
  const placeOf = (clientX: number) => {
    const rect = barRef.current!.getBoundingClientRect();

    return ((clientX - rect.left) / (rect.width || 1)) * 100;
  };
  const isStop = (target: EventTarget) =>
    (target as Element).closest('.dp-cp-stop') !== null;

  const blurStop = useStable(() => {
    if (!drag.current && !isRefocusing.current) onEnd();
  });
  const stepStop = useStable((id: number, to: number) => {
    edit(moveStop(gradient, id, to));
    onStep();
  });
  const removeByKey = useStable(() => {
    focusPicked.current = true;
    onRemove();
  });

  const endDrag = () => {
    if (!drag.current) return;

    drag.current = null;
    onEnd();
  };

  return (
    <div
      ref={barRef}
      className="dp-cp-bar dp-cp-checker"
      role="group"
      aria-label={labels.stops}
      data-many={stops.length > MANY_STOPS || undefined}
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary) return;
        if (!isStop(event.target)) return;

        // Stops can lie over each other: the nearest one, and of two as near
        // the picked one, which is on top.
        const at = placeOf(event.clientX);
        const away = (i: number) => Math.abs(places[i] - at);
        const nearest = places.reduce(
          (best, _, i) => (away(i) < away(best) ? i : best),
          index,
        );

        event.currentTarget.setPointerCapture?.(event.pointerId);
        focusStop(nearest);
        onPick(nearest);
        drag.current = {
          gradient,
          index: nearest,
          x: event.clientX,
          place: places[nearest],
          isMoving: false,
        };
      }}
      onPointerMove={(event) => {
        const start = drag.current;

        if (!start || !event.isPrimary) return;

        start.isMoving ||= Math.abs(event.clientX - start.x) > DRAG_THRESHOLD;
        if (!start.isMoving) return;

        const by = placeOf(event.clientX) - placeOf(start.x);

        // From where it started: passing others and coming back changes nothing.
        edit(
          moveStop(start.gradient, start.index, Math.round(start.place + by)),
        );
      }}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
      onMouseDown={(event) => event.preventDefault()}
      onClick={(event) => {
        // Not the click after a drag, which the bar gets for having captured it.
        if (event.target !== event.currentTarget.firstElementChild) return;

        edit(addStop(gradient, Math.round(placeOf(event.clientX))));
        focusPicked.current = true;
        onEnd();
      }}
    >
      <span
        className="dp-cp-bar-paint"
        style={{ background: barBackground(gradient) }}
      />
      {stops.map((stop) => (
        <StopHandle
          key={stop.id}
          {...stop}
          label={labels.stop(stop.id + 1)}
          isOn={stop.id === index}
          onFocus={onPick}
          onBlur={blurStop}
          onMove={stepStop}
          onRemove={removeByKey}
        />
      ))}
    </div>
  );
};

export default GradientBar;
