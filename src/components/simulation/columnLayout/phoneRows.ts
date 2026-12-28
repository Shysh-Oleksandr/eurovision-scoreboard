/*
 * A phone's board rows grown into the height left over (`usePhoneColumnFit`,
 * and everyone's results so far in `ResultsScreen`).
 */

/** Phones: rows grow into spare height up to a comfortable tap target. */
const MAX_PHONE_ROW_HEIGHT = 44;
/** Rows never spread further apart than this. */
const MAX_PHONE_ROW_GAP = 6;
/** How much wider a flag may get in a taller row (the rest is cropped). */
const MAX_FLAG_GROWTH = 6;

export interface PhoneRows {
  /** Row height when there is spare height to give them, else undefined. */
  rowHeight?: number;
  /** Flag width that keeps the flag's shape at that row height. */
  flagWidth?: number;
  /** Spacing between rows for the height the rows don't take. */
  rowGap?: number;
}

/**
 * Gives the spare height to the rows: bigger tap targets, no dead space.
 * `board` is the grid of rows at their natural height. Margins are read off
 * the same row at the same moment, so a row still easing back from a
 * previous height can't skew it.
 */
export const fitPhoneRows = (
  board: HTMLElement,
  firstRow: HTMLElement | null,
  rowCount: number,
  height: number,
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
  // The board's own phone row heights: h-8, md:h-9 (CountryItem).
  const natural = window.innerWidth >= 768 ? 31.5 : 28;

  if (fitted < natural + 2) return {};

  let rowHeight = Math.min(MAX_PHONE_ROW_HEIGHT, fitted);
  let flagWidth: number | undefined;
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

    rowHeight = Math.min(rowHeight, Math.floor(widest / ratio));
    flagWidth = Math.min(widest, Math.round(rowHeight * ratio));
  }

  // Height the rows can't take becomes even spacing between them, so the
  // board still reaches the sheet instead of leaving a gap.
  if (rowCount > 1) {
    const pitch = rowHeight + overhead;

    rowGap = Math.min(
      MAX_PHONE_ROW_GAP,
      Math.max(gap, Math.floor((height - rowCount * pitch) / (rowCount - 1))),
    );
  }

  return { rowHeight, flagWidth, rowGap };
};
