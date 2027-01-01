/**
 * The layout of a scoreboard's pills (`look: 'pills'`): rows as wide as the
 * longest name of their column, in columns filled top to bottom. Pure; every
 * width and gap is in row heights.
 */

export interface PillGroup {
  /** Each row's width. */
  widths: number[];
  /** It has a heading over it. */
  hasHeading: boolean;
  /** The others: smaller, and one more column. */
  isSmall?: boolean;
}

export interface PillsInput {
  width: number;
  height: number;
  groups: PillGroup[];
  /** How far a heart reaches left of its row. */
  overhang: number;
  maxColumns: number;
  maxRow: number;
}

export interface PillsFit {
  /** A row's height, px. */
  row: number;
  /** By group: its rows' height, and each column's width and rows. */
  groups: { row: number; perColumn: number; columns: number[] }[];
}

export const PILL_GAP = { x: 0.75, y: 0.3, heading: 0.35, group: 0.55 };
/** A heading's size and its line. */
export const PILL_HEADING = 0.56;
/** The others' rows beside who goes through. */
export const SMALL_PILL = 0.62;

const columnsOf = (widths: number[], count: number) => {
  const perColumn = Math.ceil(widths.length / count) || 1;

  return {
    perColumn,
    columns: Array.from(
      { length: Math.ceil(widths.length / perColumn) },
      (_, k) => Math.max(...widths.slice(k * perColumn, (k + 1) * perColumn)),
    ),
  };
};

export function fitPills(input: PillsInput): PillsFit {
  const { width, height, groups, overhang, maxColumns, maxRow } = input;
  const at = (count: number): PillsFit => {
    const laid = groups.map((g) => ({
      ...g,
      scale: g.isSmall ? SMALL_PILL : 1,
      ...columnsOf(g.widths, g.isSmall ? count + 1 : count),
    }));
    // Groups under each other share their columns' edges.
    const large = laid.filter((g) => !g.isSmall);

    large.forEach((g) => {
      g.columns = g.columns.map((_, k) =>
        Math.max(...large.map((other) => other.columns[k] ?? 0)),
      );
    });
    const across = Math.max(
      ...laid.map(
        (g) =>
          (g.columns.reduce((a, b) => a + b, 0) +
            (g.columns.length - 1) * PILL_GAP.x +
            overhang) *
          g.scale,
      ),
    );
    const down =
      laid.reduce(
        (sum, g) =>
          sum +
          (g.perColumn + (g.perColumn - 1) * PILL_GAP.y) * g.scale +
          (g.hasHeading ? PILL_HEADING * 1.2 + PILL_GAP.heading : 0),
        0,
      ) +
      (laid.length - 1) * PILL_GAP.group;
    const row = Math.min(width / across, height / down, maxRow);

    return {
      row,
      groups: laid.map(({ scale, perColumn, columns }) => ({
        row: row * scale,
        perColumn,
        columns: columns.map((w) => w * row * scale),
      })),
    };
  };
  let best = at(1);

  for (let count = 2; count <= maxColumns; count += 1) {
    const next = at(count);

    // A little larger isn't worth another column.
    if (next.row > best.row * 1.02) best = next;
  }

  return best;
}

/** Songs: one column as long as it's read from top to bottom at a glance. */
const SONGS_PER_COLUMN = 14;
/** A row's least width, by how many columns there are. */
const SONG_ROW_WIDTH = [7, 6.6, 5.6];

export const SONG_GAP = { x: 0.5, y: 0.2 };
/** From this height the song stands under the artist, px. */
const STACKED_FROM = 50;
/** Lower rows stack too when a line would be much smaller than the others. */
const STACKED_MIN = 32;
const LEAST_LINE = 0.85;

/** A row's text on one line, and what the number and the margins take. */
export const SONG_LINE_FONT = 0.46;
const SONG_ROW_REST = { number: 1.12, heart: 1.2, padding: 0.68 };
const MAX_SONG_ROW = 124;

export interface SongRowsFit {
  row: number;
  columns: number;
  perColumn: number;
  isStacked: boolean;
}

/**
 * `lines`: each row's artist and song on one line, in em. All rows are laid
 * out alike, so one long song doesn't get a size of its own.
 */
export function fitSongRows(
  width: number,
  height: number,
  lines: readonly number[],
  has: { numbers: boolean; hearts: boolean },
): SongRowsFit {
  const count = lines.length;
  const columns = Math.min(3, Math.max(1, Math.ceil(count / SONGS_PER_COLUMN)));
  const perColumn = Math.ceil(count / columns) || 1;
  const row = Math.min(
    height / (perColumn + (perColumn - 1) * SONG_GAP.y),
    width /
      (columns * SONG_ROW_WIDTH[columns - 1] + (columns - 1) * SONG_GAP.x),
    MAX_SONG_ROW,
  );

  const room =
    (width - (columns - 1) * SONG_GAP.x * row) / columns -
    row *
      (SONG_ROW_REST.padding +
        (has.numbers ? SONG_ROW_REST.number : 0) +
        (has.hearts ? SONG_ROW_REST.heart : 0));
  const longest = Math.max(0, ...lines) * SONG_LINE_FONT * row;

  return {
    row,
    columns,
    perColumn,
    isStacked:
      row >= STACKED_FROM ||
      (row >= STACKED_MIN && longest * LEAST_LINE > room),
  };
}
