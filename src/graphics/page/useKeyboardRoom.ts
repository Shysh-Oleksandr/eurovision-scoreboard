import { useEffect, useState } from 'react';

/**
 * Fits a full-screen modal to what an on-screen keyboard leaves, and says
 * whether one is open. iPhones don't resize the page for it: they move the
 * whole page up to show the field, and with it the picture out of sight. So
 * the overlay takes the visible part's place and height instead.
 */
export function useKeyboardRoom(
  /** Something in the modal, once it's there. */
  inside: HTMLElement | null,
  active: boolean,
): boolean {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const viewport = window.visualViewport;
    const overlay =
      inside?.closest<HTMLElement>('[role="dialog"]')?.parentElement;

    if (!active || !viewport || !overlay) {
      setOpen(false);

      return undefined;
    }
    // Android makes the window itself shorter: known by what it was before.
    let tallest = window.innerHeight;
    let width = window.innerWidth;
    const reset = () => {
      overlay.style.top = '';
      overlay.style.bottom = '';
      overlay.style.height = '';
    };
    const update = () => {
      if (window.innerWidth !== width) {
        width = window.innerWidth;
        tallest = 0;
      }
      tallest = Math.max(tallest, window.innerHeight);
      // A pinch zoom shrinks the visible part too.
      const zoomed = viewport.scale > 1.01;
      const typing =
        !zoomed &&
        tallest - viewport.height > 120 &&
        /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '');

      if (typing) {
        overlay.style.top = `${viewport.offsetTop}px`;
        overlay.style.bottom = 'auto';
        overlay.style.height = `${viewport.height}px`;
      } else {
        reset();
      }
      setOpen(typing);
    };

    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    // The keyboard goes away a moment after the field loses the focus.
    const onBlur = () => setTimeout(update, 60);

    overlay.addEventListener('focusout', onBlur);

    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      overlay.removeEventListener('focusout', onBlur);
      reset();
    };
  }, [inside, active]);

  return open;
}
