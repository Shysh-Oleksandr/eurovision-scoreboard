'use client';
import React, {
  type RefObject,
  useEffect,
  useLayoutEffect,
  useState,
} from 'react';

import BrandMark, {
  type BrandMarkEntrance,
  getBrandMarkWidth,
} from './BrandMark';
import { fitMark, type MarkFit } from './fit';
import { noteOpeningSeen, playsOpening, useBrandMarkStore } from './store';

import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';

/** On the scoreboard it steps back a little once it stands still. */
export const BOARD_REST_OPACITY = 0.8;
/** The setup slides away first. */
const OPENING_DELAY_MS = 350;

/** The title's own width, whatever room the row gives it. */
const measureTitle = (title: HTMLElement) => {
  const { flex, width, whiteSpace } = title.style;

  Object.assign(title.style, {
    flex: 'none',
    width: 'max-content',
    whiteSpace: 'nowrap',
  });

  const natural = title.offsetWidth;

  Object.assign(title.style, { flex, width, whiteSpace });

  return natural;
};

/** One mark per opening: it decides how it comes in as it mounts. */
const HeaderMark = ({
  text,
  height,
  fadesIn,
}: {
  text: 'address' | 'none';
  height: number;
  fadesIn: boolean;
}) => {
  const [entrance] = useState<BrandMarkEntrance>(() => {
    if (playsOpening(useScoreboardStore.getState())) return 'play';

    return fadesIn ? 'fade' : 'none';
  });
  // While the winner popup draws it, this one is out of sight.
  const isAway = useBrandMarkStore((state) => state.popup !== null);

  useEffect(noteOpeningSeen, []);

  return (
    <div
      data-brand-mark={text}
      className="pointer-events-none flex-none"
      style={{ visibility: isAway ? 'hidden' : undefined }}
    >
      <BrandMark
        text={text}
        height={height}
        entrance={entrance}
        delayMs={OPENING_DELAY_MS}
        restOpacity={BOARD_REST_OPACITY}
        className="dp-brand-mark-shadow"
      />
    </div>
  );
};

interface HeaderBrandMarkOptions {
  /** The row the title and the mark share; `[data-sim-title]` is inside. */
  rowRef: RefObject<HTMLElement | null>;
  buttonsRef?: RefObject<HTMLElement | null>;
  /** This view has a place for it. */
  enabled: boolean;
  height: number;
  centered?: boolean;
  /** From the board's right edge to the row's. */
  inset?: number;
  gap: number;
  buttonsGap: number;
  /** It fades in when it has nothing to play (a phone's minimal view). */
  fadesIn?: boolean;
}

/**
 * The brand mark for the simulation's header (docs/brand-mark.md §4): what
 * of it fits beside the title, measured, and the element to put there.
 */
export const useHeaderBrandMark = ({
  rowRef,
  buttonsRef,
  enabled,
  height,
  centered = false,
  inset = 0,
  gap,
  buttonsGap,
  fadesIn = false,
}: HeaderBrandMarkOptions) => {
  const isOn =
    useGeneralStore((state) => state.settings.showBrandMark) && enabled;
  const opening = useBrandMarkStore((state) => state.opening);
  const [fit, setFit] = useState<MarkFit | null>(null);

  useLayoutEffect(() => {
    const row = rowRef.current;
    const title = row?.querySelector<HTMLElement>('[data-sim-title]');

    if (!isOn || !row || !title) {
      setFit(null);

      return undefined;
    }

    const buttons = buttonsRef?.current;
    const measure = () => {
      const next = fitMark({
        row: row.offsetWidth,
        title: measureTitle(title),
        buttons: buttons?.offsetWidth ?? 0,
        centered,
        inset,
        widths: {
          full: getBrandMarkWidth('address', height),
          heart: getBrandMarkWidth('none', height),
        },
        gap,
        buttonsGap,
      });

      setFit((last) =>
        last?.text === next.text && last.inset === next.inset ? last : next,
      );
    };

    measure();

    const onResize = new ResizeObserver(measure);
    // The next stage's name, another contest, its logo.
    const onChange = new MutationObserver(measure);

    onResize.observe(row);
    if (buttons) onResize.observe(buttons);
    onChange.observe(title, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    // The theme's font changes the title's width.
    document.fonts?.addEventListener('loadingdone', measure);

    return () => {
      onResize.disconnect();
      onChange.disconnect();
      document.fonts?.removeEventListener('loadingdone', measure);
    };
  }, [rowRef, buttonsRef, isOn, height, centered, inset, gap, buttonsGap]);

  const text = isOn ? fit?.text ?? null : null;

  return {
    mark: text && (
      <HeaderMark key={opening} text={text} height={height} fadesIn={fadesIn} />
    ),
    inset: fit?.inset ?? 0,
  };
};
