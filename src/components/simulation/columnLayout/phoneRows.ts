/*
 * A phone's board rows grown into the height left over (`usePhoneColumnFit`,
 * and everyone's results so far in `ResultsScreen`).
 */

import { PHONE_ROW_MARGIN } from '@/theme/rowsTogether';

/** Phones: rows grow into spare height up to a comfortable tap target. */
const MAX_PHONE_ROW_HEIGHT = 44;
/** Rows never spread further apart than this. */
const MAX_PHONE_ROW_GAP = 6;
/** The board's own row heights there: h-8, md:h-9 (`CountryItem`). */
const naturalRowHeight = () => (window.innerWidth >= 768 ? 31.5 : 28);

/**
 * The least a row that touches the next one takes: its own height and the gap
 * it used to have under it, so a list is as long, and a row as easy to tap, as
 * with gaps.
 */
export const leastTogetherHeight = () => naturalRowHeight() + PHONE_ROW_MARGIN;

/** How much wider a flag may get in a taller row (the rest is cropped). */
const MAX_FLAG_GROWTH = 6;

export interface PhoneRows {
  /** Row height when there is spare height to give them, else undefined. */
  rowHeight?: number;
  /** Flag width that keeps the flag's shape at that row height. */
  flagWidth?: number;
  /** A small flag's height in a row that touches the next; else the row's. */
  flagHeight?: number;
  /** Spacing between rows for the height the rows don't take. */
  rowGap?: number;
}

/**
 * Gives the spare height to the rows: bigger tap targets, no dead space.
 * `board` is the grid of rows at their natural height. Margins are read off
 * the same row at the same moment, so a row still easing back from a
 * previous height can't skew it. Rows that touch (`together`) never spread
 * apart: what they can't take stays under the board.
 */
export const fitPhoneRows = (
  board: HTMLElement,
  firstRow: HTMLElement | null,
  rowCount: number,
  height: number,
  together = false,
): PhoneRows => {
  if (rowCount <= 0 || !firstRow?.parentElement) return {};

  const gap = parseFloat(getComputedStyle(board).rowGap) || 0;
  // Per-row space beyond the row itself (margins, a taller neighbour in the
  // same grid row), from the board's natural height.
  const overhead =
    (board.offsetHeight - (rowCount - 1) * gap) / rowCount -
    firstRow.offsetHeight;
  const fitted =
    Math.floor((height - (rowCount - 1) * gap) / rowCount) - overhead;
  const least = together ? leastTogetherHeight() : 0;

  if (!together && fitted < naturalRowHeight() + 2) return {};

  let rowHeight = Math.max(least, Math.min(MAX_PHONE_ROW_HEIGHT, fitted));
  let flagWidth: number | undefined;
  let flagHeight: number | undefined;
  let rowGap: number | undefined;

  // Flags keep the shape the theme gives them: they may widen a little with
  // the row (the names need that width more), so the row stops growing where
  // the flag would turn into a cropped slice.
  const flag = firstRow.querySelector<HTMLImageElement>(
    'img:not(.rounded-full)',
  );

  if (flag?.offsetHeight && flag.offsetWidth) {
    const ratio = flag.offsetWidth / flag.offsetHeight;
    const widest = flag.offsetWidth + MAX_FLAG_GROWTH;

    if (together && flag.offsetHeight < firstRow.offsetHeight - 2) {
      // A small flag has room around it, so it holds no row back. It grows
      // with the row, and keeps its shape.
      flagWidth = Math.min(
        widest,
        Math.round((flag.offsetWidth * rowHeight) / firstRow.offsetHeight),
      );
      flagHeight = Math.round(flagWidth / ratio);
    } else {
      rowHeight = Math.max(
        least,
        Math.min(rowHeight, Math.floor(widest / ratio)),
      );
      flagWidth = Math.min(widest, Math.round(rowHeight * ratio));
    }
  }

  // Height the rows can't take becomes even spacing between them, so the
  // board still reaches the sheet instead of leaving a gap.
  if (rowCount > 1 && !together) {
    const pitch = rowHeight + overhead;

    rowGap = Math.min(
      MAX_PHONE_ROW_GAP,
      Math.max(gap, Math.floor((height - rowCount * pitch) / (rowCount - 1))),
    );
  }

  return { rowHeight, flagWidth, flagHeight, rowGap };
};
