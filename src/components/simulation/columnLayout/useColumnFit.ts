'use client';
import React, { useLayoutEffect, useState } from 'react';

import type { BoardBox } from './BoardStage';

/** Breathing room under the board (and the column) on desktop. */
export const DESKTOP_BOTTOM_GAP = 40;
/** The voter window never gets shorter than half its width (`WINDOW_CLASS`). */
const MIN_WINDOW_RATIO = 0.5;
/** `CHOICE_SLOT_HEIGHT`: the button above Present, and its empty place. */
const SLOT_HEIGHT = 60;

interface VotingNeed {
  /** Everything but the slot. */
  base: number;
  /** "Just pick the 10 qualifiers" is there, or only its place. */
  slot: 'button' | 'held' | null;
  slotHeight: number;
}

const NO_NEED: VotingNeed = { base: 0, slot: null, slotHeight: 0 };

/**
 * The least height the voting column can take without its controls
 * overflowing: the window at its 2:1 minimum, the caption, the fixed parts
 * (`COLUMN_PART`) and the spacer's minimum. In the column's own px (offset
 * sizes ignore its zoom). The same in every mode, so measuring never loops.
 * The slot above Present counts apart: its empty place is only as tall as
 * the screen allows.
 */
const measureVotingNeed = (column: HTMLElement): VotingNeed => {
  const aside = column.querySelector('aside');
  const win = aside?.querySelector<HTMLElement>('.dp-sim-window');
  const frame = win?.closest<HTMLElement>('aside > *');

  if (!aside || !win || !frame) return NO_NEED;

  const slotEl = aside.querySelector<HTMLElement>('[data-col-slot]');

  const parts = Array.from(
    aside.querySelectorAll<HTMLElement>(':scope > [data-col-part]'),
  ).reduce((sum, part) => sum + part.offsetHeight, 0);
  const spacer = Array.from(aside.children).find(
    (child) => child !== frame && !child.hasAttribute('data-col-part'),
  ) as HTMLElement | undefined;
  const spacerMin = spacer ? parseFloat(getComputedStyle(spacer).minHeight) : 0;
  const borders = aside.offsetHeight - aside.clientHeight;
  // The caption and progress line under the window. Summed one by one: a
  // frame squeezed below its content reports less than they take.
  const underWindow = Array.from(frame.children).reduce(
    (sum, child) =>
      child === win || child.hasAttribute('data-col-overlay')
        ? sum
        : sum + (child as HTMLElement).offsetHeight,
    0,
  );

  const slot = (slotEl?.dataset.colSlot ?? null) as VotingNeed['slot'];

  return {
    base: Math.ceil(
      underWindow +
        win.offsetWidth * MIN_WINDOW_RATIO +
        parts -
        (slotEl?.offsetHeight ?? 0) +
        (spacerMin || 0) +
        borders,
    ),
    slot,
    slotHeight: slot === 'button' ? slotEl?.offsetHeight ?? 0 : 0,
  };
};

/**
 * The slot above Present against the space the screen has. With the button
 * in it the window gives up to the button's height (`--sim-give`); once it's
 * gone its place stays, as far as there is room (`--sim-hold`).
 */
export const fitSlot = (
  { base, slot, slotHeight }: VotingNeed,
  available: number,
): { need: number; vars: Record<string, string> } => {
  if (slot === 'button') {
    const full = base + slotHeight;
    const give = Math.max(0, Math.min(slotHeight, full - available));

    return { need: full - give, vars: { '--sim-give': `${give}px` } };
  }
  if (slot === 'held') {
    const hold = Math.max(0, Math.min(SLOT_HEIGHT, available - base));

    return { need: base + hold, vars: { '--sim-hold': `${hold}px` } };
  }

  return { need: base, vars: {} };
};

interface ColumnFit {
  style?: React.CSSProperties;
  /** The column stays put while a long board scrolls (so do the actions). */
  sticky: boolean;
}

interface ColumnFitOptions {
  columnRef: React.RefObject<HTMLDivElement | null>;
  boardBox: BoardBox | null;
  chromeZoom: number;
  enabled: boolean;
  /** Results: keep the natural height (nothing in them stretches). */
  natural: boolean;
  /**
   * Compact (a phone on its side): the column always takes the screen's
   * height under the header, down to this gap above the bottom edge, and
   * its content scrolls inside when it needs more.
   */
  fill?: number;
}

/**
 * Desktop: sizes the spokesperson column against the board.
 *
 * - The board fits the screen: the column is as tall as the board (or as tall
 *   as its controls need, if the board is short).
 * - The board is taller than the screen (many participants): the column takes
 *   the screen's height under the header and stays put (sticky) while the
 *   board scrolls, unless its controls don't fit that height, in which case
 *   it scrolls along at the height they need.
 *
 * Results keep their natural height and stick the same way when they fit.
 */
export const useColumnFit = ({
  columnRef,
  boardBox,
  chromeZoom,
  enabled,
  natural,
  fill,
}: ColumnFitOptions): ColumnFit => {
  const [measured, setMeasured] = useState(NO_NEED);

  useLayoutEffect(() => {
    const column = columnRef.current;

    if (!enabled || !column || fill !== undefined) return undefined;

    const measure = () => {
      const next = natural
        ? { ...NO_NEED, base: column.offsetHeight }
        : measureVotingNeed(column);

      setMeasured((prev) =>
        Math.abs(prev.base - next.base) < 1 &&
        prev.slot === next.slot &&
        Math.abs(prev.slotHeight - next.slotHeight) < 1
          ? prev
          : next,
      );
    };

    measure();

    // Parts come and go (the televote field, Pause), so watch the subtree
    // for both size and structure changes.
    const resizeObserver = new ResizeObserver(measure);
    const observeAll = () => {
      resizeObserver.disconnect();
      resizeObserver.observe(column);
      column
        .querySelectorAll('aside, aside > *')
        .forEach((el) => resizeObserver.observe(el));
    };
    const mutationObserver = new MutationObserver(() => {
      observeAll();
      measure();
    });

    observeAll();
    mutationObserver.observe(column, { childList: true, subtree: true });

    return () => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, [columnRef, enabled, natural, fill]);

  if (!enabled || !boardBox) return { sticky: false };

  if (fill !== undefined) {
    return {
      style: {
        height: Math.max(
          0,
          (boardBox.viewportHeight - boardBox.top - fill) / chromeZoom,
        ),
      },
      sticky: false,
    };
  }

  // Board sizes are on-screen px; the column's are its own (zoomed) px.
  const toColumn = (px: number) => px / chromeZoom;
  const availableScreen =
    boardBox.viewportHeight - boardBox.top - DESKTOP_BOTTOM_GAP;
  const boardFits = boardBox.height <= availableScreen + 1;
  const available = toColumn(availableScreen);
  const sticky: React.CSSProperties = {
    position: 'sticky',
    top: toColumn(boardBox.top),
  };

  const { need, vars } = fitSlot(measured, available);
  const isSticky = !boardFits && need <= available;

  if (natural) {
    return { style: isSticky ? sticky : undefined, sticky: isSticky };
  }

  if (boardFits) {
    return {
      style: { ...vars, height: Math.max(toColumn(boardBox.height), need) },
      sticky: false,
    };
  }

  return isSticky
    ? { style: { ...vars, ...sticky, height: available }, sticky: true }
    : { style: { ...vars, height: need }, sticky: false };
};
