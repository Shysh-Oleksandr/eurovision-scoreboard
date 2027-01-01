import { type RefObject, useCallback, useEffect, useState } from 'react';

/** A heading counts as reached this far under the pane's top. */
const REACHED = 90;

const sectionsOf = (pane: HTMLElement) =>
  Array.from(pane.querySelectorAll<HTMLElement>('[data-section]'));

/**
 * Which part of the open group is in view, for the navigation, and the way to
 * go to one. `group` is what the pane shows: another one starts over.
 */
export function useSectionInView(
  paneRef: RefObject<HTMLElement | null>,
  group: string | null,
) {
  const [section, setSection] = useState<string | null>(null);

  useEffect(() => {
    const pane = paneRef.current;

    if (!pane || !group) return undefined;

    const sync = () => {
      const all = sectionsOf(pane);

      // Hidden with its tab: nothing to measure.
      if (pane.clientHeight === 0 || all.length === 0) return;

      const top = pane.getBoundingClientRect().top + REACHED;
      const atEnd =
        pane.scrollTop > 0 &&
        pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 2;
      const reached = all.filter((el) => el.getBoundingClientRect().top < top);
      const current = atEnd
        ? all[all.length - 1]
        : reached[reached.length - 1] ?? all[0];

      setSection(current?.dataset.section ?? null);
    };

    sync();
    pane.addEventListener('scroll', sync, { passive: true });

    return () => pane.removeEventListener('scroll', sync);
  }, [paneRef, group]);

  const goTo = useCallback(
    (id: string) => {
      const pane = paneRef.current;
      const target =
        pane && sectionsOf(pane).find((el) => el.dataset.section === id);

      if (!pane || !target) return;
      pane.scrollTo({
        top:
          pane.scrollTop +
          target.getBoundingClientRect().top -
          pane.getBoundingClientRect().top,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'auto'
          : 'smooth',
      });
    },
    [paneRef],
  );

  return { section, goTo };
}
