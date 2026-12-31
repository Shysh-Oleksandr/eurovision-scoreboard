import { useLayoutEffect, useRef } from 'react';

/**
 * The section's scroller and focus for a picker that takes its place: at the top while
 * it's open, back where it was once it closes. Call `keep` before opening it.
 */
export const useSwappedScroll = (isPickerOpen: boolean) => {
  const ref = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);
  /** What opened the picker, to give the focus back: its class and which. */
  const openerRef = useRef<{ selector: string; index: number } | null>(null);
  const wasOpenRef = useRef(isPickerOpen);

  useLayoutEffect(() => {
    const scroller = ref.current?.closest('.dp-te-section');

    if (!scroller || wasOpenRef.current === isPickerOpen) return;

    wasOpenRef.current = isPickerOpen;
    scroller.scrollTop = isPickerOpen ? 0 : offsetRef.current;

    // The pressed button is gone, or hidden: the keyboard goes on from Back,
    // and afterwards from the colour that was open.
    const opener = openerRef.current;
    const next = isPickerOpen
      ? ref.current?.querySelector<HTMLElement>('.dp-te-picker-head button')
      : opener &&
        ref.current?.querySelectorAll<HTMLElement>(opener.selector)[
          opener.index
        ];

    if (!isPickerOpen) openerRef.current = null;
    next?.focus({ preventScroll: true });
  }, [isPickerOpen]);

  return {
    ref,
    keep: () => {
      offsetRef.current =
        ref.current?.closest('.dp-te-section')?.scrollTop ?? 0;

      const pressed = document.activeElement;
      const selector = pressed?.classList[0] && `.${pressed.classList[0]}`;

      openerRef.current =
        pressed && selector && ref.current?.contains(pressed)
          ? {
              selector,
              index: [...ref.current.querySelectorAll(selector)].indexOf(
                pressed,
              ),
            }
          : null;
    },
  };
};
