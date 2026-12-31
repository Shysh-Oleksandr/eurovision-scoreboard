import { useEffect } from 'react';

/**
 * Sets `--keyboard-h` on `element`: how much of the window the on-screen
 * keyboard covers. Browsers draw it over the page instead of making the page
 * shorter, so a sheet at the bottom has to move up by itself.
 */
export function useKeyboardHeight(
  element: HTMLElement | null,
  active: boolean,
) {
  useEffect(() => {
    const viewport = window.visualViewport;

    if (!active || !element || !viewport) return undefined;

    const update = () => {
      // A pinch zoom shrinks the viewport too.
      const covered =
        viewport.scale > 1.01
          ? 0
          : window.innerHeight - viewport.height - viewport.offsetTop;

      element.style.setProperty(
        '--keyboard-h',
        `${covered > 80 ? Math.round(covered) : 0}px`,
      );
    };

    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);

    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      element.style.removeProperty('--keyboard-h');
    };
  }, [active, element]);
}
