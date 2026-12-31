/**
 * Pictures of different shapes in rows: every picture whole, one height per
 * row, each row as wide as the list, the order kept. Rows are broken where
 * their heights stay closest to `rowHeight` over the whole list, not one row
 * at a time, so a wide picture doesn't leave the one before it alone.
 */
export interface JustifyOptions {
  width: number;
  gap: number;
  /** The height rows aim for. */
  rowHeight: number;
  /** A row with a narrower picture is a last resort: names need the room. */
  minWidth?: number;
}

export interface TileSize {
  width: number;
  height: number;
}

/** The last row fills the width too, unless that makes it this much taller. */
const LAST_ROW_STRETCH = 1.25;
const NARROW_PENALTY = 1;

export function justifyRows(
  ratios: readonly number[],
  { width, gap, rowHeight, minWidth = 96 }: JustifyOptions,
): TileSize[] {
  const n = ratios.length;

  if (n === 0 || width <= 0) return [];

  const heightOf = (from: number, to: number) => {
    let sum = 0;

    for (let i = from; i < to; i += 1) sum += ratios[i];
    const full = (width - gap * (to - from - 1)) / sum;

    return to === n && full > rowHeight * LAST_ROW_STRETCH ? rowHeight : full;
  };
  // best[j]: the least deviation of any rows holding the first j pictures.
  const best = [0, ...Array<number>(n).fill(Infinity)];
  const rowStart = Array<number>(n + 1).fill(0);

  for (let to = 1; to <= n; to += 1) {
    for (let from = to - 1; from >= 0; from -= 1) {
      const height = heightOf(from, to);

      // Longer rows only get lower (one picture is always allowed).
      if (from < to - 1 && height < rowHeight * 0.4) break;
      const narrowest = Math.min(...ratios.slice(from, to)) * height;
      const cost =
        best[from] +
        ((height - rowHeight) / rowHeight) ** 2 +
        (narrowest < minWidth ? NARROW_PENALTY : 0);

      if (cost < best[to]) {
        best[to] = cost;
        rowStart[to] = from;
      }
    }
  }

  const sizes: TileSize[] = [];

  for (let to = n; to > 0; to = rowStart[to]) {
    const height = heightOf(rowStart[to], to);

    for (let i = rowStart[to]; i < to; i += 1) {
      // Rounded down: a row a fraction too wide would wrap.
      sizes[i] = {
        width: Math.floor(ratios[i] * height * 10) / 10,
        height: Math.round(height * 10) / 10,
      };
    }
  }

  return sizes;
}

/** Lower rows on a phone, so two pictures share a row there. */
export const galleryRowHeight = (width: number) =>
  Math.round(Math.min(210, 150 + width * 0.055));
