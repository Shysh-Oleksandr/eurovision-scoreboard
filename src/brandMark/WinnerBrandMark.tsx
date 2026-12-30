'use client';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import BrandMark from './BrandMark';
import { useBrandMarkStore } from './store';
import { BOARD_REST_OPACITY } from './useHeaderBrandMark';

import {
  useIsCompactLayout,
  useIsDesktopLayout,
  useSimLayout,
} from '@/components/simulation/columnLayout/useSimLayout';
import { useGeneralStore } from '@/state/generalStore';

/** Phones: over the header's title, level with the close button. */
const CORNER_HEIGHT = 34;
/** Phones: it comes in once the flag is up. */
const CORNER_DELAY_MS = 1300;
/** Kept clear of the popup's close button. */
const CLOSE_GAP = 16;

interface Lifted {
  text: 'address' | 'none';
  left: number;
  top: number;
  height: number;
  /** How far it steps left, clear of the close button. */
  shift: number;
}

/** The header's mark, where it is on the screen now. */
const findHeaderMark = (): Lifted | null => {
  const mark = document.querySelector<HTMLElement>('[data-brand-mark]');

  if (!mark) return null;

  const at = mark.getBoundingClientRect();

  if (!at.width) return null;

  const close = document
    .querySelector('.dp-winner-close')
    ?.getBoundingClientRect();

  return {
    text: mark.dataset.brandMark === 'none' ? 'none' : 'address',
    left: at.left,
    top: at.top,
    height: at.height,
    shift: close ? Math.max(0, at.right + CLOSE_GAP - close.left) : 0,
  };
};

/**
 * The brand mark while the winner popup is up (docs/brand-mark.md §5), under
 * the confetti. Desktop: the header's, lifted over the dimmed board. Phones:
 * painted and written again, in the title's place. A phone on its side has
 * the flag up there, so its header's mark stays dimmed with the rest.
 */
const WinnerBrandMark = ({ isClosing }: { isClosing: boolean }) => {
  const isOn = useGeneralStore((state) => state.settings.showBrandMark);
  const isColumn = useSimLayout() === 'column';
  const isCompact = useIsCompactLayout();
  const isDesktop = useIsDesktopLayout();
  const isShown = isOn && isColumn && !isCompact;
  const [lifted, setLifted] = useState<Lifted | null>(null);

  useLayoutEffect(() => {
    if (!isShown || !isDesktop) {
      setLifted(null);

      return undefined;
    }

    let request = 0;
    const read = () => setLifted(findHeaderMark());
    // The header settles into the new size first.
    const onResize = () => {
      cancelAnimationFrame(request);
      request = requestAnimationFrame(read);
    };

    read();
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(request);
      window.removeEventListener('resize', onResize);
    };
  }, [isShown, isDesktop]);

  const isCorner = isShown && !isDesktop;
  const popup = isCorner ? 'corner' : lifted && 'lifted';

  // The header gives it up in the same frame, and has it back at the end: on
  // phones the title returns as the popup fades.
  useLayoutEffect(() => {
    useBrandMarkStore.setState({
      popup: isClosing && popup === 'corner' ? null : popup,
    });
  }, [popup, isClosing]);
  useEffect(() => () => useBrandMarkStore.setState({ popup: null }), []);

  if (!popup) return null;

  return createPortal(
    popup === 'corner' ? (
      <div className="dp-winner-mark" data-closing={isClosing || undefined}>
        <BrandMark
          text="address"
          height={CORNER_HEIGHT}
          entrance="play"
          delayMs={CORNER_DELAY_MS}
        />
      </div>
    ) : (
      lifted && (
        <div
          className="dp-winner-mark is-lifted"
          data-closing={isClosing || undefined}
          style={
            {
              left: lifted.left,
              top: lifted.top,
              '--mark-shift': `${-lifted.shift}px`,
              '--mark-rest': BOARD_REST_OPACITY,
            } as React.CSSProperties
          }
        >
          <BrandMark
            text={lifted.text}
            height={lifted.height}
            className="dp-brand-mark-shadow"
          />
        </div>
      )
    ),
    document.body,
  );
};

export default WinnerBrandMark;
