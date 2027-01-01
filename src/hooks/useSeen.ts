import { RefObject, useEffect, useState } from 'react';

/**
 * True once the element has been near the screen: what a long list draws or
 * loads only then. In a scroller of its own, once it's in sight.
 */
export const useSeen = (ref: RefObject<HTMLElement | null>): boolean => {
  const [seen, setSeen] = useState(
    () => typeof IntersectionObserver === 'undefined',
  );

  useEffect(() => {
    if (seen || !ref.current) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
      },
      { rootMargin: '200px' },
    );

    observer.observe(ref.current);

    return () => observer.disconnect();
  }, [seen, ref]);

  return seen;
};
