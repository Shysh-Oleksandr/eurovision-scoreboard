import { useEffect, useId, useLayoutEffect, useRef } from 'react';

const TABBABLE =
  'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable="true"]';

const isTabbable = (element: HTMLElement) =>
  element.tabIndex >= 0 &&
  !(element as HTMLButtonElement).disabled &&
  // Hidden (a closed tab's panel, an element of another layout).
  element.getClientRects().length > 0 &&
  getComputedStyle(element).visibility !== 'hidden';

const tabbablesIn = (panel: HTMLElement) =>
  Array.from(panel.querySelectorAll<HTMLElement>(TABBABLE)).filter(isTabbable);

/** A field brings the keyboard up when it gets focus on a touch screen. */
const opensKeyboard = (element: Element) =>
  element.matches('input, textarea, [contenteditable="true"]') &&
  window.matchMedia('(pointer: coarse)').matches;

interface ModalFocusOptions {
  isOpen: boolean;
  /** Open and on screen: a hidden box can't take focus. */
  isActive: boolean;
  panel: HTMLElement | null;
  /** When what had the focus is gone by the time it closes. */
  returnFocusTo?: () => HTMLElement | null | undefined;
}

/**
 * Keyboard focus for a modal: it moves into the box when it opens (unless the
 * content put it somewhere itself), Tab goes round inside, and it goes back
 * where it was on close.
 */
export function useModalFocus({
  isOpen,
  isActive,
  panel,
  returnFocusTo,
}: ModalFocusOptions) {
  const id = useId();
  const fallbackRef = useRef(returnFocusTo);

  fallbackRef.current = returnFocusTo;

  const openerRef = useRef<Element | null>(null);

  // Before the content mounts and takes focus itself.
  useLayoutEffect(() => {
    if (isOpen) openerRef.current = document.activeElement;
  }, [isOpen]);

  // A passive effect: React puts the focus back on what had it before the
  // commit, so a layout effect's cleanup would be undone.
  useEffect(() => {
    if (!isOpen) return undefined;

    return () => {
      const opener = openerRef.current as HTMLElement | null;
      const returnTo =
        opener?.isConnected && opener !== document.body
          ? opener
          : fallbackRef.current?.();
      const { activeElement } = document;

      // Focus that already moved on (another modal, a field) stays there.
      if (
        !returnTo?.isConnected ||
        opensKeyboard(returnTo) ||
        (activeElement &&
          activeElement !== document.body &&
          !activeElement.closest('[role="dialog"]'))
      ) {
        return;
      }
      returnTo.focus({ preventScroll: true });
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isActive || !panel) return undefined;

    // Named by its first heading unless the caller named it.
    if (!panel.hasAttribute('aria-labelledby')) {
      const heading = panel.querySelector<HTMLElement>('h1, h2, h3, h4');

      if (heading) {
        heading.id ||= `${id}-title`;
        panel.setAttribute('aria-labelledby', heading.id);
      }
    }

    if (!panel.contains(document.activeElement)) {
      const wanted = panel.querySelector<HTMLElement>('[data-autofocus]');

      (wanted && !opensKeyboard(wanted) ? wanted : panel).focus({
        preventScroll: true,
      });
    }

    // On the box itself, not through React: a modal opened from inside is a
    // child in React's tree, and its Tab isn't ours.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || event.defaultPrevented) return;
      const stops = tabbablesIn(panel);

      if (stops.length === 0) {
        event.preventDefault();

        return;
      }
      const { activeElement } = document;
      const [first] = stops;
      const last = stops[stops.length - 1];

      if (event.shiftKey) {
        if (activeElement !== first && activeElement !== panel) return;
        event.preventDefault();
        last.focus();
      } else if (activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    panel.addEventListener('keydown', onKeyDown);

    return () => panel.removeEventListener('keydown', onKeyDown);
  }, [id, isActive, panel]);
}
