import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

/**
 * Remembers how far everything inside an element was scrolled and puts it
 * back each time the element is shown again. `display: none` (a hidden
 * `<Activity>`, the `hidden` attribute) drops the browser's scroll offsets,
 * so a kept tree would otherwise come back at the top.
 *
 * Returns a callback ref for the element. The restore runs in a layout
 * effect, before the paint: when `shown` turns true, and whenever an
 * `<Activity>` above the caller reveals it (its effects mount again).
 *
 * A new `resetKey` (another page, search or filter) forgets the offsets and
 * scrolls the element back to its top.
 */
export function useScrollMemory(shown: boolean, resetKey?: unknown) {
  const [node, setNode] = useState<HTMLElement | null>(null);
  const nodeRef = useRef<HTMLElement | null>(null);
  const offsets = useRef(new Map<Element, [top: number, left: number]>());
  const keyRef = useRef(resetKey);

  const ref = useCallback((el: HTMLElement | null) => {
    nodeRef.current = el;
    setNode(el);
  }, []);

  useEffect(() => {
    if (!node) return;

    const onScroll = (e: Event) => {
      const el = e.target;

      // Not while hidden, where the offsets read 0.
      if (!(el instanceof Element) || el.clientHeight === 0) return;
      offsets.current.set(el, [el.scrollTop, el.scrollLeft]);
    };

    // Scroll events don't bubble: listen on their way down.
    node.addEventListener('scroll', onScroll, { capture: true, passive: true });

    return () =>
      node.removeEventListener('scroll', onScroll, { capture: true });
  }, [node]);

  useLayoutEffect(() => {
    if (!Object.is(keyRef.current, resetKey)) {
      keyRef.current = resetKey;
      offsets.current.clear();
      if (nodeRef.current) nodeRef.current.scrollTop = 0;

      return;
    }
    if (!shown) return;
    offsets.current.forEach(([top, left], el) => {
      if (!el.isConnected) {
        offsets.current.delete(el);

        return;
      }
      el.scrollTop = top;
      el.scrollLeft = left;
    });
  }, [shown, resetKey]);

  return ref;
}
