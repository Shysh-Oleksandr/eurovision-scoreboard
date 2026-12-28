import { useEffect, useLayoutEffect, useState } from 'react';

import type { ListEntrance, RowsExit } from '@/lowerPoints/entrances';
import { LIST_LEAD_MS } from '@/lowerPoints/timings';

/*
 * What the screens that take the board's place share: where it is, the
 * entrance of their rows, and staying mounted while they fade out
 * (docs/lower-points-list.md, docs/results-so-far.md,
 * docs/qualifiers-screen.md).
 */

/** A screen fades out over this once it closes. */
export const LEAVE_MS = 200;
/** The board fits as if it had a final's rows; so do the screens. */
const FULL_ROWS = 13;

/** The rows of a screen, for its size and its entrance. */
export const SCREEN_ROWS = '[data-list-row]';

/** How a screen sits in the simulation (`BoardStage`). */
export interface BoardScreenProps {
  isDesktop: boolean;
  compact: boolean;
  /** No column beside the board: centred on the page. */
  wide: boolean;
  boardZoom: number;
  bottomReserve: number;
  /** The board's scaled box: the screen takes its place. */
  boardRef: React.RefObject<HTMLDivElement | null>;
}

/** On screen, whatever `patchRowRects` or a zoom says. */
export const screenRect = (el: Element) =>
  Element.prototype.getBoundingClientRect.call(el);

export interface BoardPlace {
  /** For the screen, from its host's corner. */
  box: { top: number; left: number; width: number; height: number };
  /** The board's own width on screen. */
  boardWidthPx: number;
  widthPx: number;
  /** Next to the column no taller than a final's board. */
  heightPx: number;
  /** Down to the bottom edge, or the sheet or stripe. */
  roomPx: number;
}

/** Where the board is. Null while it has no rows. */
export const readBoardPlace = (
  screen: HTMLElement,
  {
    isDesktop,
    compact,
    wide,
    boardZoom,
    bottomReserve,
    boardRef,
  }: BoardScreenProps,
): BoardPlace | null => {
  const host = screen.parentElement;
  const board = boardRef.current;
  const boardRow = board?.querySelector<HTMLElement>('[data-flip-id]');

  if (!host || !board || !boardRow) return null;

  const hostRect = screenRect(host);
  const boardRect = screenRect(board);
  // A wide board is shifted to look centred (`centreShift`).
  const place = wide ? hostRect : boardRect;
  // A long board may be scrolled: the screen stays in view, clear of the
  // status bar (`scroll-margin` only carries `--safe-top` here, in px).
  const safeTop = parseFloat(getComputedStyle(screen).scrollMarginTop) || 0;
  const top = Math.max(boardRect.top, safeTop + 8);
  const roomPx = window.innerHeight - top - bottomReserve;
  const heightPx =
    isDesktop && !compact
      ? Math.min(
          roomPx,
          Math.max(FULL_ROWS * boardRow.offsetHeight * boardZoom, 1),
        )
      : roomPx;

  return {
    box: {
      top: Math.round(top - hostRect.top),
      left: Math.round(place.left - hostRect.left),
      width: Math.round(place.width),
      height: Math.round(heightPx),
    },
    boardWidthPx: boardRect.width,
    widthPx: place.width,
    heightPx,
    roomPx,
  };
};

/**
 * The entrance, once, on rows that have their size (`fitted`). Until the
 * first one comes in the screen is hidden, once the board has faded. `from`:
 * entrances bring the last row in first, as the highest points are on top; a
 * list without a ranking starts at the top.
 */
export const useScreenEntrance = (
  screenRef: React.RefObject<HTMLElement | null>,
  fitted: boolean,
  entrance: () => ListEntrance,
  speed: number,
  from: 'top' | 'bottom' = 'bottom',
) => {
  useLayoutEffect(() => {
    const screen = screenRef.current;

    if (!fitted || !screen) return undefined;

    const nodes = Array.from(screen.querySelectorAll<HTMLElement>(SCREEN_ROWS));
    let playing: { cancel: () => void } | null = null;

    if (from === 'top') nodes.reverse();

    screen.style.visibility = 'hidden';

    const id = window.setTimeout(() => {
      screen.style.visibility = '';
      playing = entrance().play(nodes, speed);
    }, LIST_LEAD_MS);

    return () => {
      window.clearTimeout(id);
      screen.style.visibility = '';
      playing?.cancel();
    };
    // A theme changed meanwhile doesn't play it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitted]);
};

/**
 * The rows' way out, once (`going`): the entrance backwards, so the last row
 * in goes first. For a screen that closes by itself; a press only fades it.
 */
export const useScreenExit = (
  screenRef: React.RefObject<HTMLElement | null>,
  going: boolean,
  exit: () => RowsExit,
  speed: number,
) => {
  useLayoutEffect(() => {
    const screen = screenRef.current;

    if (!going || !screen) return undefined;

    const { cancel } = exit().play(
      Array.from(screen.querySelectorAll<HTMLElement>(SCREEN_ROWS)),
      speed,
    );

    return cancel;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [going]);
};

/** What's open, and the last one a while longer, for its fade out. */
export const useLeavingScreen = <T>(open: T | null): T | null => {
  const [shown, setShown] = useState(open);

  if (open && open !== shown) setShown(open);

  useEffect(() => {
    if (open || !shown) return undefined;

    const id = window.setTimeout(() => setShown(null), LEAVE_MS);

    return () => window.clearTimeout(id);
  }, [open, shown]);

  return shown;
};
