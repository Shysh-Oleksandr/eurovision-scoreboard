'use client';
import { RefObject, useLayoutEffect, useState } from 'react';

/** An element's content width, kept up to date (0 before it lays out). */
export const useElementWidth = (ref: RefObject<HTMLElement | null>) => {
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;

    if (!el) return undefined;
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));

    observer.observe(el);

    return () => observer.disconnect();
  }, [ref]);

  return width;
};
