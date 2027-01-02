/*
 * Where the results' rows go (docs/results-so-far.md §4). Sizes named `…Px`
 * are on screen; the rest are in the rows' own px, which `zoom` scales, so a
 * row keeps its proportions. A phone's two columns for everyone are fitted by
 * measuring instead (`ResultsScreen`).
 */

export interface ResultsFit {
  columns: 1 | 2 | 3;
  /** The first column fills up, then the next. */
  rowsPerColumn: number;
  zoom: number;
  rowWidth: number;
  gap: number;
}

export interface ResultsFitInput {
  count: number;
  /** Everyone: the board's columns at the board's size. */
  isEveryone: boolean;
  boardColumns: 1 | 2 | 3;
  boardWidthPx: number;
  boardZoom: number;
  /** The place, without the title. */
  widthPx: number;
  heightPx: number;
  /** A row's natural height. */
  rowHeight: number;
  phone: boolean;
  /** Beside each row, in its own px: what a contender needs. */
  asideWidth?: number;
  /** Between two columns, in the rows' own px. */
  columnGap?: number;
  /** The theme's rows touch (`areRowsTogether`). */
  together?: boolean;
}

export const RESULTS_COLUMN_GAP = 16;
/** A few rows on desktop: a board row, not stretched to the board's width. */
const ROW_WIDTH = 430;
/** How far a few rows grow over the board's. */
const MAX_GROWTH = 1.55;
/** …and more than five of them. */
const MAX_LONG_GROWTH = 1.45;
const MAX_PHONE_GROWTH = 1.36;
/** With something beside the rows the names need the width more. */
const MAX_PHONE_ASIDE_GROWTH = 1.14;

export const fitResults = ({
  count,
  isEveryone,
  boardColumns,
  boardWidthPx,
  boardZoom,
  widthPx,
  heightPx,
  rowHeight,
  phone,
  asideWidth = 0,
  columnGap = RESULTS_COLUMN_GAP,
  together = false,
}: ResultsFitInput): ResultsFit => {
  const columns = isEveryone ? boardColumns : 1;
  const rowsPerColumn = Math.max(1, Math.ceil(count / columns));
  const gap = together ? 0 : Math.round(rowHeight * (phone ? 0.3 : 0.2));
  const fits =
    heightPx / (rowsPerColumn * rowHeight + (rowsPerColumn - 1) * gap);
  const gaps = (columns - 1) * columnGap;

  if (isEveryone) {
    const zoom = Math.min(boardZoom, fits);

    return {
      columns,
      rowsPerColumn,
      zoom,
      // As wide as the board's: shorter rows stay as they are.
      rowWidth:
        Math.min(boardWidthPx / boardZoom - gaps, widthPx / zoom - gaps) /
        columns,
      gap,
    };
  }

  let growth = asideWidth ? MAX_PHONE_ASIDE_GROWTH : MAX_PHONE_GROWTH;

  if (!phone) growth = count <= 5 ? MAX_GROWTH : MAX_LONG_GROWTH;

  const zoom = Math.min(boardZoom * growth, fits);

  return {
    columns,
    rowsPerColumn,
    zoom,
    // A phone's row is as wide as the screen, whatever its size.
    rowWidth: phone
      ? widthPx / zoom
      : Math.min(ROW_WIDTH + asideWidth, widthPx / zoom),
    gap,
  };
};
