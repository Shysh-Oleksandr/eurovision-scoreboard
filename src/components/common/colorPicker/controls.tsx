import './colorPicker.css';

import React, { useRef, useState } from 'react';

import { clamp, Hsv } from './color';

const PAGE = 10;

/** What an arrow key asks for, in steps (Shift: ten at a time); else null. */
export const readKeyStep = (event: React.KeyboardEvent) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return null;

  const step = event.shiftKey ? PAGE : 1;

  switch (event.key) {
    case 'ArrowRight':
      return { x: step, y: 0 };
    case 'ArrowLeft':
      return { x: -step, y: 0 };
    case 'ArrowUp':
      return { x: 0, y: step };
    case 'ArrowDown':
      return { x: 0, y: -step };
    case 'PageUp':
      return { x: 0, y: PAGE };
    case 'PageDown':
      return { x: 0, y: -PAGE };
    case 'Home':
      return { x: -Infinity, y: 0 };
    case 'End':
      return { x: Infinity, y: 0 };
    default:
      return null;
  }
};

/**
 * A drag that starts with the press and keeps the pointer: `onMove` gets the
 * place inside the element, 0–1 both ways. `inset` is how far the thumb's
 * centre stays from the ends.
 */
const useDrag = (
  onMove: (x: number, y: number) => void,
  onEnd: () => void,
  inset = 0,
) => {
  const isDragging = useRef(false);

  const move = (event: React.PointerEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const width = rect.width - inset * 2;

    onMove(
      clamp((event.clientX - rect.left - inset) / (width || 1), 0, 1),
      clamp((event.clientY - rect.top) / (rect.height || 1), 0, 1),
    );
  };
  const stop = () => {
    if (!isDragging.current) return;

    isDragging.current = false;
    onEnd();
  };

  return {
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || !event.isPrimary) return;

      isDragging.current = true;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      event.currentTarget
        .querySelector('input')
        ?.focus({ preventScroll: true });
      move(event);
    },
    onPointerMove: (event: React.PointerEvent<HTMLElement>) => {
      if (isDragging.current && event.isPrimary) move(event);
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onLostPointerCapture: stop,
    // The press would take the focus from the input again.
    onMouseDown: (event: React.MouseEvent) => event.preventDefault(),
  };
};

interface RangeProps {
  label: string;
  value: number;
  max: number;
  valueText: string;
  onKeyDown: (event: React.KeyboardEvent) => void;
  onChange: (value: number) => void;
  onBlur?: () => void;
  onFocus?: () => void;
  tabIndex?: number;
}

/**
 * The real slider under a drawn one: it has the keyboard, the name and the
 * value, and a phone's screen reader can move it. The pointer goes to the
 * element around it.
 */
export const Range = ({
  label,
  value,
  max,
  valueText,
  onChange,
  ...props
}: RangeProps) => (
  <input
    type="range"
    className="dp-cp-range"
    aria-label={label}
    aria-valuetext={valueText}
    min={0}
    max={max}
    step={1}
    value={Math.round(value)}
    onChange={(event) => onChange(Number(event.target.value))}
    {...props}
  />
);

const THUMB_INSET = 10;

interface ChannelSliderProps {
  label: string;
  value: number;
  max: number;
  valueText: string;
  track: string;
  onChange: (value: number) => void;
  /** A drag is over. */
  onEnd: () => void;
  /** A step by the keyboard, which others may follow. */
  onStep: () => void;
}

export const ChannelSlider = ({
  label,
  value,
  max,
  valueText,
  track,
  onChange,
  onEnd,
  onStep,
}: ChannelSliderProps) => {
  const drag = useDrag((x) => onChange(x * max), onEnd, THUMB_INSET);
  const step = (next: number) => {
    onChange(clamp(next, 0, max));
    onStep();
  };

  return (
    <div className="dp-cp-slider" {...drag}>
      <Range
        label={label}
        value={value}
        max={max}
        valueText={valueText}
        onChange={step}
        onBlur={onEnd}
        onKeyDown={(event) => {
          const by = readKeyStep(event);

          if (!by) return;

          event.preventDefault();
          step(Math.round(value) + by.x + by.y);
        }}
      />
      <span className="dp-cp-track" style={{ background: track }} />
      <span
        className="dp-cp-thumb"
        style={{
          left: `calc(${THUMB_INSET}px + ${value / max} * (100% - ${
            THUMB_INSET * 2
          }px))`,
        }}
      />
    </div>
  );
};

interface ColorAreaProps {
  hsv: Hsv;
  hex: string;
  labels: { area: string; saturation: string; brightness: string };
  onChange: (hsv: Hsv) => void;
  onEnd: () => void;
  onStep: () => void;
}

/** Saturation across, brightness up. */
export const ColorArea = ({
  hsv,
  hex,
  labels,
  onChange,
  onEnd,
  onStep,
}: ColorAreaProps) => {
  const drag = useDrag((x, y) => onChange({ ...hsv, s: x, v: 1 - y }), onEnd);
  const step = (next: Partial<Hsv>) => {
    onChange({ ...hsv, ...next });
    onStep();
  };
  const range = {
    max: 100,
    onBlur: onEnd,
    onKeyDown: (event: React.KeyboardEvent) => {
      const by = readKeyStep(event);

      if (!by) return;

      event.preventDefault();
      step({
        s: clamp(hsv.s + by.x / 100, 0, 1),
        v: clamp(hsv.v + by.y / 100, 0, 1),
      });
    },
  };
  const saturation = Math.round(hsv.s * 100);
  const brightness = Math.round(hsv.v * 100);

  return (
    <div
      className="dp-cp-area"
      role="group"
      aria-label={labels.area}
      style={{ '--dp-cp-hue': hsv.h } as React.CSSProperties}
      {...drag}
    >
      <Range
        {...range}
        label={labels.saturation}
        value={saturation}
        valueText={`${saturation}%, ${hex}`}
        onChange={(value) => step({ s: value / 100 })}
      />
      {/* The arrows on the first one move both ways; this one is for screen
          readers. */}
      <Range
        {...range}
        tabIndex={-1}
        label={labels.brightness}
        value={brightness}
        valueText={`${brightness}%, ${hex}`}
        onChange={(value) => step({ v: value / 100 })}
      />
      <span
        className="dp-cp-thumb"
        style={{
          left: `${hsv.s * 100}%`,
          top: `${(1 - hsv.v) * 100}%`,
          background: hex,
        }}
      />
    </div>
  );
};

interface DraftInputProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    'value' | 'onChange'
  > {
  value: string;
  /**
   * Takes the text over if it can be read. `isFinal`: pasted, Enter or left;
   * before that a text may be the start of another.
   */
  onText: (text: string, isFinal: boolean) => boolean;
  onEnd: () => void;
}

/** A field with its own text while it's typed in; a wrong one goes back. */
export const DraftInput = ({
  value,
  onText,
  onEnd,
  onKeyDown,
  ...props
}: DraftInputProps) => {
  const [text, setText] = useState<string | null>(null);
  const isFresh = useRef(false);

  const finish = () => {
    if (text !== null) onText(text, true);
    setText(null);
    onEnd();
  };

  return (
    <input
      type="text"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      enterKeyHint="done"
      value={text ?? value}
      onFocus={(event) => {
        isFresh.current = true;
        event.target.select();
      }}
      onMouseUp={(event) => {
        const { selectionStart: from, selectionEnd: to } = event.currentTarget;
        const isPart =
          from !== to && to! - from! < event.currentTarget.value.length;

        // The press that focused it: Safari would put the caret there now.
        if (isFresh.current && !isPart) {
          event.preventDefault();
          event.currentTarget.select();
        }
        isFresh.current = false;
      }}
      onChange={(event) => {
        setText(event.target.value);
        onText(event.target.value, false);
      }}
      onPaste={(event) => {
        // A pasted colour replaces the one that's there, wherever the caret is.
        if (!onText(event.clipboardData.getData('text'), true)) return;

        event.preventDefault();
        setText(null);
        onEnd();
      }}
      onBlur={finish}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        // An arrow changed the value itself.
        if (event.isDefaultPrevented()) setText(null);
        if (event.key !== 'Enter') return;

        event.preventDefault();
        finish();
      }}
      {...props}
    />
  );
};
