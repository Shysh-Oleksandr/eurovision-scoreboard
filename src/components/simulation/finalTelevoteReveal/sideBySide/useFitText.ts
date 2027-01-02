import { RefObject, useLayoutEffect } from 'react';

const MIN_PX = 10;
const STEP_PX = 0.5;

/**
 * Sets the text as large as the styles say, then smaller until its words and
 * lines fit the box. `ref` is the box; its one child holds the text.
 */
export const useFitText = (
  ref: RefObject<HTMLElement | null>,
  text: string,
) => {
  useLayoutEffect(() => {
    const box = ref.current;
    const line = box?.firstElementChild as HTMLElement | null | undefined;

    if (!box || !line) return undefined;

    const fit = () => {
      if (box.clientWidth === 0) return;

      const style = getComputedStyle(box);
      const width =
        box.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight);

      line.style.fontSize = '';

      let px = parseFloat(getComputedStyle(line).fontSize);

      while (
        px > MIN_PX &&
        (line.scrollWidth > width + 0.5 || line.offsetHeight > box.clientHeight)
      ) {
        px -= STEP_PX;
        line.style.fontSize = `${px}px`;
      }
    };

    fit();

    const observer = new ResizeObserver(fit);

    observer.observe(box);
    // The theme's font may arrive after the first look.
    document.fonts?.addEventListener('loadingdone', fit);

    return () => {
      observer.disconnect();
      document.fonts?.removeEventListener('loadingdone', fit);
    };
  }, [ref, text]);
};
