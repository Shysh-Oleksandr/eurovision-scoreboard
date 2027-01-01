/**
 * The layout of a scoreboard's plain rows (`look: 'plain'`): the first ones
 * large, the rest small beside them in a wide box or under them in a tall one.
 * Pure; sizes in px.
 */

/** So few rows are all large. */
const ALL_LARGE = 12;
/** More small rows than this take another column. */
const LONG_REST = 20;
/** A large row is this many of its heights wide at least, a small one this. */
const LARGE_WIDTH = 8.2;
const SMALL_WIDTH = 9;
const SMALL_WIDTH_UNDER = 7.6;
const MAX_LARGE = 92;
/** In a wide box this many large rows stand in two columns. */
const TWO_COLUMNS_FROM = 9;
const TWO_COLUMNS_WIDTH = 9.6;
/** A small row beside the large ones it stands under. */
const SMALLER = 0.84;
const MAX_SMALL_UNDER = 46;

export interface PlainFit {
  direction: 'row' | 'column';
  /** Between the large and the small ones. */
  gap: number;
  lead: {
    count: number;
    row: number;
    /** Of one column. */
    width: number;
    columns: number;
    perColumn: number;
  };
  /** Null when everyone's large. */
  rest: {
    row: number;
    columns: number;
    perColumn: number;
    columnGap: number;
  } | null;
}

export function fitPlain(
  width: number,
  height: number,
  count: number,
  lead: number,
): PlainFit {
  const large = count <= ALL_LARGE ? count : Math.min(lead, count);
  const rest = count - large;
  const isWide = width > height * 1.3;

  if (isWide && !rest && count >= TWO_COLUMNS_FROM) {
    const gap = width * 0.055;
    const columnWidth = (width - gap) / 2;
    const perColumn = Math.ceil(count / 2);

    return {
      direction: 'row',
      gap,
      lead: {
        count,
        row: Math.min(height / perColumn, columnWidth / TWO_COLUMNS_WIDTH),
        width: columnWidth,
        columns: 2,
        perColumn,
      },
      rest: null,
    };
  }
  if (isWide) {
    const gap = width * 0.055;
    const columns = rest > LONG_REST ? 2 : 1;
    const leadWidth = rest
      ? (width - gap) * (columns === 2 ? 0.44 : 0.53)
      : width * 0.6;
    const row = Math.min(height / Math.max(1, large), leadWidth / LARGE_WIDTH);
    const columnGap = gap * 0.6;
    const perColumn = Math.ceil(rest / columns);
    const columnWidth =
      (width - gap - leadWidth - (columns - 1) * columnGap) / columns;

    return {
      direction: 'row',
      gap,
      lead: {
        count: large,
        row,
        width: leadWidth,
        columns: 1,
        perColumn: large,
      },
      rest: rest
        ? {
            row: Math.min(
              (row * large) / perColumn,
              columnWidth / SMALL_WIDTH,
              row * 0.72,
            ),
            columns,
            perColumn,
            columnGap,
          }
        : null,
    };
  }
  const columns = rest > LONG_REST ? 3 : 2;
  const perColumn = Math.ceil(rest / columns);
  const columnGap = width * (columns === 3 ? 0.035 : 0.06);
  const gap = rest ? height * 0.035 : 0;
  const small = Math.min(
    (width - columnGap * (columns - 1)) / columns / SMALL_WIDTH_UNDER,
    MAX_SMALL_UNDER,
    // Very long lists: no more than half of the height.
    (height * 0.5) / Math.max(1, perColumn),
    ((height - gap) * SMALLER) / (large + SMALLER * perColumn),
  );

  return {
    direction: 'column',
    gap,
    lead: {
      count: large,
      row: Math.min(
        (height - gap - (rest ? perColumn * small : 0)) / Math.max(1, large),
        width / LARGE_WIDTH,
        MAX_LARGE,
      ),
      width,
      columns: 1,
      perColumn: large,
    },
    rest: rest ? { row: small, columns, perColumn, columnGap } : null,
  };
}
