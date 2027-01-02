import { RefObject, useLayoutEffect, useRef, useState } from 'react';

import type { LadderFit } from '../ladder/useLadderLayout';

import { fitSideBySide, SideLayout, sidePanelHeight } from './layout';

const ALIGN = {
  desktop: 'upper',
  phone: 'upper',
  compact: 'centre',
  // The controls come right under it.
  classic: 'hug',
} as const;

/**
 * Measures the panel and fits the two sides to it. Null until the first
 * measure: the panel stays hidden.
 */
export const useSideLayout = (
  rootRef: RefObject<HTMLDivElement | null>,
  { layout, bottomReserve = 0 }: LadderFit,
  hasTeaser: boolean,
): SideLayout | null => {
  const [sizes, setSizes] = useState<SideLayout | null>(null);
  // The most the controls have taken on this screen. They step aside while
  // the points come: nothing may move into the room they leave.
  const reserveRef = useRef({ screen: '', px: 0 });

  useLayoutEffect(() => {
    const root = rootRef.current;

    if (!root) return undefined;

    const measure = () => {
      const width = root.clientWidth;

      if (width <= 0) return;

      const screen = `${window.innerWidth}x${window.innerHeight}`;
      const kept = reserveRef.current;

      reserveRef.current = {
        screen,
        px:
          kept.screen === screen
            ? Math.max(kept.px, bottomReserve)
            : bottomReserve,
      };

      // On desktop the board's zoom follows this height, so it's measured
      // from the host, which the zoom doesn't move (see `useLadderLayout`).
      const from =
        layout === 'desktop' ? root.closest('.dp-sim-board') ?? root : root;
      const scrolled =
        layout === 'desktop'
          ? 0
          : document.scrollingElement?.scrollTop ?? window.scrollY;
      const room =
        window.innerHeight - from.getBoundingClientRect().top - scrolled;
      const height = sidePanelHeight(layout, room, reserveRef.current.px);

      const next = fitSideBySide(width, height, {
        hasTeaser,
        align: ALIGN[layout ?? 'classic'],
      });

      // The results take a little more room than the controls did: the two
      // sides stay where they are as long as they still fit.
      setSizes((now) =>
        now?.side === next.side &&
        kept.screen === screen &&
        now.top + now.content <= height
          ? { ...next, top: now.top }
          : next,
      );
    };

    measure();

    const observer = new ResizeObserver(measure);

    observer.observe(root);
    window.addEventListener('resize', measure);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [rootRef, layout, bottomReserve, hasTeaser]);

  return sizes;
};
