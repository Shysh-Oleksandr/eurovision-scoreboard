import { clamp } from './motion';

import type { WinnerPopupStyle } from '@/state/generalStore';

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface WinnerLayout {
  /** The words sit beside the flag (a phone on its side), not under it. */
  side: boolean;
  flag: Box;
  text: { left: number; top: number; width: number; maxHeight: number };
  /** The winner's board row (`row` style): its place and drawn height. */
  row: { left: number; top: number; width: number; height: number };
}

export const POLE_WIDTH = 8;
/** Clear of the close button. */
const TOP_ROOM = 72;
const EDGE = 16;
/** Below this the flag no longer reads as one. */
const MIN_FLAG = 132;
const FLAG_RATIO = 3 / 2;

/** Too short to stack the flag and the words. */
const isSide = (width: number, height: number) =>
  height < 520 && width > height * 1.2;

const flagHeight = (width: number) => Math.round(width / FLAG_RATIO);

/** How wide the words are, before their height is known. */
export const winnerTextWidth = (
  style: WinnerPopupStyle,
  width: number,
  height: number,
) => {
  if (isSide(width, height)) return Math.round(clamp(width * 0.4, 220, 420));
  if (style === 'row') return Math.min(width - EDGE * 2, 460);

  return Math.min(width - 62, 580);
};

/**
 * Where everything rests, from the free screen (insets taken off) and the
 * words' height. The flag gives way first: long names and extra buttons
 * always fit.
 */
export const fitWinner = (
  style: WinnerPopupStyle,
  width: number,
  height: number,
  textHeight: number,
): WinnerLayout => {
  const phone = width < 600;
  const side = isSide(width, height);
  const textWidth = winnerTextWidth(style, width, height);
  const hasRow = style === 'row';

  if (side) {
    // The close button's corner stays free on the right.
    const free = width - EDGE - TOP_ROOM - textWidth - 28;
    const rowWidth = hasRow ? Math.min(free, 480) : 0;
    const rowHeight = hasRow ? clamp(rowWidth * 0.1, 36, 48) : 0;
    const overlap = rowHeight * 0.6;
    const flagWidth = Math.round(
      Math.max(
        MIN_FLAG,
        Math.min(
          hasRow ? rowWidth * 0.8 : free - POLE_WIDTH,
          (height - 40 - rowHeight + overlap) * FLAG_RATIO,
        ),
      ),
    );
    const blockWidth = hasRow ? rowWidth : flagWidth + POLE_WIDTH;
    const left = EDGE + Math.max(0, Math.round((free - blockWidth) / 2));
    const blockHeight = flagHeight(flagWidth) + rowHeight - overlap;
    const top = Math.max(14, Math.round((height - blockHeight) / 2));

    return {
      side,
      flag: {
        left: hasRow
          ? Math.round(left + (rowWidth - flagWidth) / 2)
          : left + POLE_WIDTH,
        top,
        width: flagWidth,
        height: flagHeight(flagWidth),
      },
      row: {
        left,
        top: Math.round(top + flagHeight(flagWidth) - overlap),
        width: rowWidth,
        height: rowHeight,
      },
      text: {
        left: left + blockWidth + 28,
        top: Math.max(12, Math.round((height - textHeight) / 2)),
        width: textWidth,
        maxHeight: height - 24,
      },
    };
  }

  const rowWidth = hasRow ? Math.min(680, width - EDGE * 2) : 0;
  const rowHeight = hasRow ? clamp(rowWidth * 0.097, 44, 66) : 0;
  const overlap = rowHeight * 0.6;
  const gap = phone ? 22 : 30;
  const topRoom = phone ? TOP_ROOM : 48;
  const room = height - topRoom - EDGE - gap - textHeight - rowHeight + overlap;
  const widest = hasRow
    ? rowWidth * (phone ? 0.86 : 0.74)
    : Math.min(600, width - 60);
  const flagWidth = Math.round(
    Math.max(MIN_FLAG, Math.min(widest, room * FLAG_RATIO)),
  );
  const flagH = flagHeight(flagWidth);
  const blockHeight = flagH - overlap + rowHeight + gap + textHeight;
  const top = Math.max(topRoom, Math.round((height - blockHeight) / 2));
  const textTop = Math.round(top + flagH - overlap + rowHeight + gap);

  if (hasRow) {
    return {
      side,
      flag: {
        left: Math.round((width - flagWidth) / 2),
        top,
        width: flagWidth,
        height: flagH,
      },
      row: {
        left: Math.round((width - rowWidth) / 2),
        top: Math.round(top + flagH - overlap),
        width: rowWidth,
        height: rowHeight,
      },
      text: {
        left: Math.round((width - textWidth) / 2),
        top: textTop,
        width: textWidth,
        maxHeight: height - textTop - 8,
      },
    };
  }

  // The pole is the left edge everything hangs from.
  const block = POLE_WIDTH + Math.max(flagWidth, 460);
  const left = phone ? 20 : Math.max(20, Math.round((width - block) / 2));

  return {
    side,
    flag: { left: left + POLE_WIDTH, top, width: flagWidth, height: flagH },
    row: { left, top, width: 0, height: 0 },
    text: {
      left: left + (phone ? 26 : 38),
      top: textTop,
      width: textWidth,
      maxHeight: height - textTop - 8,
    },
  };
};
