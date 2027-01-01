'use client';
import React, { useLayoutEffect, useRef } from 'react';

/** Smaller than this the rest of a line is cut. */
const MIN = 0.55;
/** An export lays a line out a fraction of a pixel wider. */
const SLACK = 0.995;

/**
 * One line in a row that gets smaller until it fits, down to 0.55 of its
 * size. Laid out again when its font loads or its row changes.
 */
const FitLine: React.FC<{
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}> = ({ children, className, style }) => {
  const box = useRef<HTMLSpanElement>(null);
  const line = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const [outer, inner] = [box.current, line.current];

    if (!outer || !inner) return undefined;
    // Always measured at its full size: from a shrunk one the rounding would
    // give another size each time.
    const fit = () => {
      inner.style.fontSize = '1em';
      const natural = inner.offsetWidth;

      if (!natural) return;
      const size = Math.max(
        MIN,
        Math.min(1, (outer.clientWidth / natural) * SLACK),
      );

      inner.style.fontSize = `${Math.floor(size * 1000) / 1000}em`;
    };

    fit();
    const observer = new ResizeObserver(fit);

    observer.observe(outer);
    observer.observe(inner);

    return () => observer.disconnect();
  }, [children]);

  return (
    <span
      ref={box}
      className={`block min-w-0 overflow-hidden whitespace-nowrap ${
        className ?? ''
      }`}
      style={style}
    >
      <span ref={line} className="inline-block align-baseline">
        {children}
      </span>
    </span>
  );
};

export default FitLine;
