import { ITEM_SIZES, ItemSize } from './design';

import { togetherColumnGap } from '@/theme/rowsTogether';

/**
 * Auto-fit for scoreboard elements (`fit: 'auto'`): pick the row size and
 * column count that show every row in the space the element has, like the
 * share modals' auto settings but for any canvas size. Pure, so the editor
 * inspector and the renderer agree on the result.
 *
 * Sizes mirror `ShareCountryItem` (row height + bottom margin) and the
 * scoreboard grid's column gaps, in rem; the app's root font size is 14px.
 */

export const ROOT_PX = 14;

interface SizeMetrics {
  /** Row height alone: the pitch of rows that touch. */
  height: number;
  /** Row height + bottom margin. */
  pitch: number;
  /** What a line with the artist and song adds under a row (`showSongs`). */
  songPitch: number;
  /** Column gap (`gap-x-*`). */
  gap: number;
  /** Narrowest column that still fits a long name and the points. */
  minWidth: number;
  /** Widest column before rows look stretched; wider areas centre the grid. */
  maxWidth: number;
}

const rem = (n: number) => n * ROOT_PX;

/**
 * The artist and song line under a row (`ShareCountryItem` `caption`): its
 * font size in px, one line at `SONG_LINE_HEIGHT`, after `SONG_GAP` px.
 */
export const SONG_FONT_PX: Record<ItemSize, number> = {
  sm: 10,
  md: 11,
  lg: 12.5,
  xl: 14,
  '2xl': 16,
};
export const SONG_LINE_HEIGHT = 1.25;
export const SONG_GAP = 2;

const songPitch = (size: ItemSize) =>
  Math.ceil(SONG_FONT_PX[size] * SONG_LINE_HEIGHT) + SONG_GAP;

export const SIZE_METRICS: Record<ItemSize, SizeMetrics> = {
  sm: {
    height: rem(1.75),
    pitch: rem(2),
    songPitch: songPitch('sm'),
    gap: rem(0.5),
    minWidth: rem(12),
    maxWidth: rem(20),
  },
  md: {
    height: rem(2),
    pitch: rem(2.25),
    songPitch: songPitch('md'),
    gap: rem(0.75),
    minWidth: rem(13.5),
    maxWidth: rem(22),
  },
  lg: {
    height: rem(2.5),
    pitch: rem(2.5) + 6,
    songPitch: songPitch('lg'),
    gap: rem(1.25),
    minWidth: rem(16),
    maxWidth: rem(26),
  },
  xl: {
    height: rem(3),
    pitch: rem(3) + 6,
    songPitch: songPitch('xl'),
    gap: rem(1.25),
    minWidth: rem(19),
    maxWidth: rem(30),
  },
  '2xl': {
    height: rem(3.5),
    pitch: rem(4),
    songPitch: songPitch('2xl'),
    gap: rem(1.25),
    minWidth: rem(22),
    maxWidth: rem(34),
  },
};

/** The grid's own vertical margin (`my-4`), top + bottom. */
export const GRID_MARGIN_Y = rem(1) * 2;

export const MAX_COLUMNS = 8;

export interface ScoreboardFit {
  columns: number;
  itemSize: ItemSize;
  /** Grid width when the rows would otherwise be stretched; else undefined. */
  width?: number;
}

/** Rows that touch (`areRowsTogether`), and whether they have place numbers. */
export interface TogetherRows {
  hasPlaces: boolean;
}

/** From one row to the next, and from one column to the next. */
const spacingOf = (size: ItemSize, together: TogetherRows | null) => {
  const { height, pitch, gap } = SIZE_METRICS[size];

  return together
    ? { pitch: height, gap: togetherColumnGap(together.hasPlaces) }
    : { pitch, gap };
};

/** Rendered height of a grid (rows only, no margins / padding). */
export const gridHeight = (
  count: number,
  columns: number,
  size: ItemSize,
  songs = false,
  together: TogetherRows | null = null,
) =>
  Math.ceil(count / columns) *
  (spacingOf(size, together).pitch +
    (songs ? SIZE_METRICS[size].songPitch : 0));

const columnWidth = (
  width: number,
  columns: number,
  size: ItemSize,
  together: TogetherRows | null,
) => (width - spacingOf(size, together).gap * (columns - 1)) / columns;

/**
 * Largest row size first, then the fewest columns whose rows fit `height`
 * and whose columns are at least `minWidth` wide. When nothing fits, the
 * smallest size with as many columns as the width allows (rows overflow).
 * `height` is the space for the rows themselves; `songs`: the rows carry
 * their artist and song line; `together`: they touch.
 */
export function fitScoreboard(
  count: number,
  width: number,
  height: number,
  songs = false,
  together: TogetherRows | null = null,
): ScoreboardFit {
  const sizes = [...ITEM_SIZES].reverse();
  const n = Math.max(1, count);
  // Fractional row pitches vs. integer box sizes: allow a pixel of slack.
  const tolerance = 1;
  const widthFor = (columns: number, size: ItemSize) => {
    const { maxWidth } = SIZE_METRICS[size];
    const { gap } = spacingOf(size, together);
    const capped = columns * maxWidth + gap * (columns - 1);

    return capped < width ? capped : undefined;
  };

  for (const size of sizes) {
    for (let columns = 1; columns <= MAX_COLUMNS; columns += 1) {
      if (
        columnWidth(width, columns, size, together) <
        SIZE_METRICS[size].minWidth
      ) {
        break;
      }
      if (gridHeight(n, columns, size, songs, together) <= height + tolerance) {
        return { columns, itemSize: size, width: widthFor(columns, size) };
      }
    }
  }

  let columns = 1;

  while (
    columns < MAX_COLUMNS &&
    columnWidth(width, columns + 1, 'sm', together) >= SIZE_METRICS.sm.minWidth
  ) {
    columns += 1;
  }

  return { columns, itemSize: 'sm', width: widthFor(columns, 'sm') };
}

/**
 * Space for the rows of a scoreboard whose element box (or flow slot) is
 * `boxHeight` tall: minus the grid margins and the element's own padding.
 */
export const rowsHeightIn = (boxHeight: number, paddingY: number) =>
  boxHeight - GRID_MARGIN_Y - paddingY * 2;
