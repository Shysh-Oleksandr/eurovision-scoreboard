/*
 * Where the list's rows go (docs/lower-points-list.md §4): one column of rows
 * as big as the board's place allows, two only when one doesn't fit at the
 * board's own row size. Sizes named `…Px` are on screen; the rest are in the
 * list's own px, which `zoom` scales, so a row keeps its proportions.
 */

export interface ListFit {
  columns: 1 | 2;
  /** Rows in a column: the list fills the first one, then the second. */
  rowsPerColumn: number;
  zoom: number;
  rowWidth: number;
  gap: number;
}

export interface ListFitInput {
  count: number;
  widthPx: number;
  heightPx: number;
  /** A row's natural height. */
  rowHeight: number;
  /** The board's zoom beside it: its rows' size on screen. */
  boardZoom: number;
  phone: boolean;
  /** Between two columns, in the list's own px. */
  columnGap?: number;
  /** The theme's rows touch (`areRowsTogether`). */
  together?: boolean;
}

export const LIST_COLUMN_GAP = 22;
/** A row on desktop: a board row without its place badge, a little wider. */
const ROW_WIDTH = 400;
/** Two columns: names still read at this width. */
const MIN_ROW_WIDTH = 320;
/** Rows grow no more than this over the board's (few rows, a tall screen). */
const MAX_GROWTH = 1.45;
const MAX_PHONE_GROWTH = 1.36;

export const fitLowerPointsList = ({
  count,
  widthPx,
  heightPx,
  rowHeight,
  boardZoom,
  phone,
  columnGap = phone ? 6 : LIST_COLUMN_GAP,
  together = false,
}: ListFitInput): ListFit => {
  const largest = boardZoom * (phone ? MAX_PHONE_GROWTH : MAX_GROWTH);
  // Nine rows and fewer have room to breathe; longer lists sit closer, like
  // the board's rows.
  const spacing = count > 9 ? 0.15 : phone ? 0.32 : 0.2;
  const gap = together ? 0 : Math.round(rowHeight * spacing);
  const zoomFor = (rows: number) =>
    heightPx / (rows * rowHeight + (rows - 1) * gap);
  // A phone's row is as wide as the screen, whatever its size.
  const single = Math.min(zoomFor(count), largest);

  if (single >= boardZoom) {
    return {
      columns: 1,
      rowsPerColumn: count,
      zoom: single,
      rowWidth: phone
        ? widthPx / single
        : Math.min(ROW_WIDTH, widthPx / single),
      gap,
    };
  }

  const rowsPerColumn = Math.ceil(count / 2);
  const zoom = Math.min(
    zoomFor(rowsPerColumn),
    phone ? boardZoom : largest,
    phone
      ? Infinity
      : Math.max(boardZoom, widthPx / (2 * MIN_ROW_WIDTH + columnGap)),
  );

  return {
    columns: 2,
    rowsPerColumn,
    zoom,
    rowWidth: Math.min(
      phone ? Infinity : ROW_WIDTH,
      (widthPx / zoom - columnGap) / 2,
    ),
    gap,
  };
};
