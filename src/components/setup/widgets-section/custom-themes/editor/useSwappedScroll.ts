import { useLayoutEffect, useRef } from 'react';

/**
 * The section's scroller for a picker that takes its place: at the top while
 * it's open, back where it was once it closes. Call `keep` before opening it.
 */
export const useSwappedScroll = (isPickerOpen: boolean) => {
  const ref = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);
  const wasOpenRef = useRef(isPickerOpen);

  useLayoutEffect(() => {
    const scroller = ref.current?.closest('.dp-te-section');

    if (!scroller || wasOpenRef.current === isPickerOpen) return;

    wasOpenRef.current = isPickerOpen;
    scroller.scrollTop = isPickerOpen ? 0 : offsetRef.current;
  }, [isPickerOpen]);

  return {
    ref,
    keep: () => {
      offsetRef.current =
        ref.current?.closest('.dp-te-section')?.scrollTop ?? 0;
    },
  };
};
