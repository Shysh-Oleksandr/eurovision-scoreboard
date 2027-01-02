import { RefObject, useEffect, useLayoutEffect, useRef } from 'react';

import { liftRow, raiseFlag, RowStart, WinnerParts } from './choreography';
import { FlagCloth } from './flagCloth';
import { fitWinner, winnerTextWidth } from './layout';
import { SETTLED_MS } from './motion';

import { getFlagPath, handleFlagError } from '@/helpers/getFlagPath';
import { useIsLowPerfDevice } from '@/hooks/useIsLowPerfDevice';
import { Country } from '@/models';
import type { WinnerPopupStyle } from '@/state/generalStore';

/** The popup doesn't wait longer than this for the flag's image. */
const FLAG_WAIT_MS = 800;
/** A long name may shrink its row to this share of the full size. */
const MIN_ROW_SHARE = 0.68;

export interface WinnerSceneRefs {
  stage: RefObject<HTMLDivElement | null>;
  swing: RefObject<HTMLDivElement | null>;
  pole: RefObject<HTMLDivElement | null>;
  flagBox: RefObject<HTMLDivElement | null>;
  flag: RefObject<HTMLDivElement | null>;
  canvas: RefObject<HTMLCanvasElement | null>;
  row: RefObject<HTMLDivElement | null>;
  text: RefObject<HTMLDivElement | null>;
}

interface Options {
  country: Country;
  popupStyle: WinnerPopupStyle;
  reducedMotion: boolean;
  /** The row leaves its place on the board (not in the settings' preview). */
  fromBoard: boolean;
  isClosing: boolean;
}

const px = (value: number) => `${value}px`;

/** The winner's row on the board, when it's there to be seen. */
const findBoardRow = (code: string) =>
  Array.from(
    document.querySelectorAll<HTMLElement>(
      `[data-flip-id="${CSS.escape(code)}"]`,
    ),
  ).find((el) => {
    // The simulation patches its rows' own `getBoundingClientRect`.
    const rect = Element.prototype.getBoundingClientRect.call(el);

    return rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
  });

/**
 * Lays the popup out by measuring its words, then plays it
 * (docs/winner-popup.md). Everything is set on the elements themselves: the
 * cloth is drawn every frame, so React stays out of it.
 */
export const useWinnerScene = (
  refs: WinnerSceneRefs,
  { country, popupStyle, reducedMotion, fromBoard, isClosing }: Options,
) => {
  const isLowPerf = useIsLowPerfDevice();
  const isLowPerfRef = useRef(isLowPerf);
  const releaseBoardRowRef = useRef<(() => void) | null>(null);
  const countryRef = useRef(country);
  const flagSrc = getFlagPath(country, 'big-rectangle');

  isLowPerfRef.current = isLowPerf;
  countryRef.current = country;

  // The board has its row back as the popup fades out.
  useEffect(() => {
    if (isClosing) releaseBoardRowRef.current?.();
  }, [isClosing]);

  useLayoutEffect(() => {
    const stage = refs.stage.current;
    const text = refs.text.current;
    const canvas = refs.canvas.current;
    const flagBox = refs.flagBox.current;

    if (!stage || !text || !canvas || !flagBox) return undefined;

    const parts: WinnerParts = {
      swing: refs.swing.current,
      flag: refs.flag.current,
      row: refs.row.current,
      text,
    };
    const { code } = countryRef.current;
    const rowButton = parts.row?.querySelector<HTMLElement>(
      '[data-douze-anchor="row"]',
    );
    let image: HTMLImageElement | null = null;
    let cloth: FlagCloth | null = null;
    let clothSize = '';
    let measured = '';
    let render: (t: number) => void = () => {};
    let rowStart: RowStart | null = null;
    let startedAt: number | null = null;
    let elapsed = 0;
    let frame = 0;

    const arrange = () => {
      const width = stage.clientWidth;
      const height = stage.clientHeight;

      if (!width || !height) return;

      text.style.width = px(winnerTextWidth(popupStyle, width, height));
      text.style.maxHeight = '';

      const textHeight = text.offsetHeight;
      const key = `${width}x${height}/${textHeight}/${!!image}`;

      if (key === measured) {
        text.style.maxHeight = text.dataset.maxHeight ?? '';

        return;
      }
      measured = key;

      const layout = fitWinner(popupStyle, width, height, textHeight);
      const { flag } = layout;

      stage.dataset.side = String(layout.side);
      Object.assign(text.style, {
        left: px(layout.text.left),
        top: px(layout.text.top),
        maxHeight: px(layout.text.maxHeight),
      });
      text.dataset.maxHeight = px(layout.text.maxHeight);
      Object.assign(flagBox.style, {
        left: px(flag.left),
        top: px(flag.top),
        width: px(flag.width),
        height: px(flag.height),
      });

      if (refs.pole.current && parts.swing) {
        const below = height - flag.top;

        Object.assign(refs.pole.current.style, {
          left: px(flag.left - refs.pole.current.offsetWidth),
          top: px(flag.top - 16),
          height: px(below + 400),
        });
        // Swung from a pair of hands below the screen.
        parts.swing.style.transformOrigin = `${px(flag.left - 4)} ${px(
          height + 260,
        )}`;
      }

      if (image && clothSize !== `${flag.width}`) {
        clothSize = `${flag.width}`;
        cloth?.release();
        cloth = new FlagCloth(canvas, image, flag.width, flag.height, {
          onPole: popupStyle === 'flag',
          pixelRatio: isLowPerfRef.current
            ? 1
            : Math.min(2, window.devicePixelRatio || 1),
          strip: 2,
        });
      }

      if (popupStyle === 'flag' || !parts.row || !rowButton) {
        render = raiseFlag(parts, layout, cloth);
      } else {
        const natural = rowButton.offsetHeight || 32;
        const full = layout.row.height / natural;
        const name = parts.row.querySelector<HTMLElement>('[data-entry-name]');
        let scale = full;

        parts.row.style.width = px(layout.row.width / scale);
        while (
          name &&
          name.scrollWidth > name.clientWidth &&
          scale > full * MIN_ROW_SHARE
        ) {
          scale *= 0.95;
          parts.row.style.width = px(layout.row.width / scale);
        }

        const drawn = natural * scale;

        layout.row.top += (layout.row.height - drawn) / 2;

        if (!rowStart) {
          const boardRow = fromBoard ? findBoardRow(code) : undefined;
          const button = boardRow?.querySelector('[data-douze-anchor="row"]');

          if (boardRow && button) {
            const at = Element.prototype.getBoundingClientRect.call(boardRow);
            const host = stage.getBoundingClientRect();

            rowStart = {
              left: at.left - host.left,
              top: at.top - host.top,
              scale: button.getBoundingClientRect().height / drawn,
            };
            const { opacity } = boardRow.style;

            releaseBoardRowRef.current = () => {
              boardRow.style.opacity = opacity;
              releaseBoardRowRef.current = null;
            };
            // Its place on the board stays empty meanwhile. Not
            // `visibility`: the points box, with a transition on everything,
            // would stay half a second longer.
            boardRow.style.opacity = '0';
          } else {
            rowStart = {
              left: layout.row.left + layout.row.width * 0.15,
              top: height + 40,
              scale: 0.7,
            };
          }
        }
        render = liftRow(parts, layout, cloth, rowStart, scale);
      }
      render(elapsed);
    };

    const tick = (now: number) => {
      startedAt ??= now;
      elapsed = now - startedAt;
      render(elapsed);
      // A weak device plays the entrance, then lets the flag rest.
      if (elapsed > SETTLED_MS && isLowPerfRef.current) return;
      frame = requestAnimationFrame(tick);
    };
    const begin = () => {
      if (startedAt !== null || frame) return;
      if (reducedMotion) {
        elapsed = SETTLED_MS;
        render(elapsed);

        return;
      }
      frame = requestAnimationFrame(tick);
    };

    const loader = new Image();

    loader.onload = () => {
      image = loader;
      arrange();
      begin();
    };
    loader.onerror = () => handleFlagError(loader, countryRef.current);
    loader.src = flagSrc;

    arrange();

    const wait = window.setTimeout(begin, FLAG_WAIT_MS);
    // The words change height with the font, or the app reminder's line.
    const observer = new ResizeObserver(arrange);

    observer.observe(stage);
    observer.observe(text);

    return () => {
      observer.disconnect();
      window.clearTimeout(wait);
      cancelAnimationFrame(frame);
      loader.onload = null;
      loader.onerror = null;
      releaseBoardRowRef.current?.();
      cloth?.release();
    };
    // `refs` holds stable refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [popupStyle, reducedMotion, fromBoard, flagSrc]);
};
