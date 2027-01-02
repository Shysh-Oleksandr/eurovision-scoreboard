/*
 * Where the qualifiers' rows go (docs/qualifiers-screen.md §4). Sizes named
 * `…Px` are on screen; the rest are in the rows' own px, which `zoom` scales.
 */

export interface QualifiersFit {
  columns: 1 | 2 | 3;
  zoom: number;
  rowWidth: number;
  gap: number;
}

export interface QualifiersFitInput {
  /** How many rows each destination has. */
  groups: number[];
  boardColumns: 1 | 2 | 3;
  boardZoom: number;
  /** The place, without the title and the headings. */
  widthPx: number;
  heightPx: number;
  /** A row's natural height. */
  rowHeight: number;
  /** The width at which the longest name isn't cut. */
  wantedWidth: number;
  phone: boolean;
  /** Between two columns, in the rows' own px. */
  columnGap?: number;
  /** The theme's rows touch (`areRowsTogether`). */
  together?: boolean;
}

export const QUALIFIERS_COLUMN_GAP = { desktop: 16, phone: 6 };
/** Without points there's nothing to line up: a row is as wide as it needs. */
const MIN_ROW_WIDTH = 310;
const MAX_ROW_WIDTH = 430;
/** How far the rows grow over the board's. */
const MAX_GROWTH = { desktop: 1.45, phone: 1.36 };
/** About the board's size still counts as it. */
const BOARD_SIZE = 0.98;

export const fitQualifiers = ({
  groups,
  boardColumns,
  boardZoom,
  widthPx,
  heightPx,
  rowHeight,
  wantedWidth,
  phone,
  columnGap = QUALIFIERS_COLUMN_GAP[phone ? 'phone' : 'desktop'],
  together = false,
}: QualifiersFitInput): QualifiersFit => {
  const device = phone ? 'phone' : 'desktop';
  const gap = together ? 0 : Math.round(rowHeight * (phone ? 0.3 : 0.22));
  /** The zoom at which every row is in view. */
  const fits = (columns: number) => {
    const rows = groups.reduce(
      (sum, count) => sum + Math.ceil(count / columns),
      0,
    );

    return heightPx / (rows * rowHeight + (rows - groups.length) * gap);
  };

  // One column for as long as its rows are no smaller than the board's.
  let columns: QualifiersFit['columns'] = 1;
  let zoom = Math.min(boardZoom * MAX_GROWTH[device], fits(1));

  if (zoom < boardZoom * BOARD_SIZE) {
    const more = phone || boardColumns < 3 ? 2 : 3;
    const moreZoom = Math.min(boardZoom, fits(more));

    if (moreZoom > zoom) {
      columns = more;
      zoom = moreZoom;
    }
  }

  const room = (widthPx / zoom - (columns - 1) * columnGap) / columns;

  if (phone) return { columns, zoom, rowWidth: room, gap };

  return {
    columns,
    zoom,
    rowWidth: Math.min(
      Math.max(MIN_ROW_WIDTH, Math.min(wantedWidth, MAX_ROW_WIDTH)),
      room,
    ),
    gap,
  };
};
