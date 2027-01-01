import { describe, expect, it } from 'vitest';

import { galleryRowHeight, justifyRows, TileSize } from './justifyRows';

const LANDSCAPE = 1200 / 630;
const PORTRAIT = 1080 / 1350;
const SQUARE = 1;
const GAP = 12;

/** Splits the tiles back into rows the way `flex-wrap` does. */
const toRows = (sizes: TileSize[], width: number) => {
  const rows: TileSize[][] = [];
  let x = Infinity;

  sizes.forEach((size) => {
    if (x + size.width > width + 0.01) {
      rows.push([]);
      x = 0;
    }
    rows[rows.length - 1].push(size);
    x += size.width + GAP;
  });

  return rows;
};

const layout = (ratios: number[], width: number) =>
  toRows(
    justifyRows(ratios, {
      width,
      gap: GAP,
      rowHeight: galleryRowHeight(width),
    }),
    width,
  );

describe('justifyRows', () => {
  it('keeps every shape', () => {
    const ratios = [PORTRAIT, LANDSCAPE, SQUARE, 9 / 16, 3];

    justifyRows(ratios, { width: 996, gap: GAP, rowHeight: 200 }).forEach(
      ({ width, height }, i) => {
        expect(width / height).toBeCloseTo(ratios[i], 1);
      },
    );
  });

  it.each([296, 366, 640, 996])('fills rows of one height at %ipx', (width) => {
    const ratios = Array.from(
      { length: 24 },
      (_, i) => [LANDSCAPE, PORTRAIT, LANDSCAPE, SQUARE, 16 / 9][(i * 7) % 5],
    );
    const rows = layout(ratios, width);

    expect(rows.flat()).toHaveLength(ratios.length);
    rows.slice(0, -1).forEach((row) => {
      const used =
        row.reduce((sum, t) => sum + t.width, 0) + GAP * (row.length - 1);

      expect(new Set(row.map((t) => t.height)).size).toBe(1);
      expect(used).toBeLessThanOrEqual(width);
      expect(used).toBeGreaterThan(width - 2);
    });
  });

  it('pairs portraits on a phone and gives a landscape the width', () => {
    expect(
      layout([PORTRAIT, PORTRAIT, LANDSCAPE, PORTRAIT, PORTRAIT], 366).map(
        (row) => row.length,
      ),
    ).toEqual([2, 1, 2]);
  });

  it('does not blow up a short last row', () => {
    const [only] = justifyRows([PORTRAIT], {
      width: 996,
      gap: GAP,
      rowHeight: 200,
    });

    expect(only).toEqual({ width: 160, height: 200 });
  });

  it('has nothing to lay out before it is measured', () => {
    expect(justifyRows([1, 2], { width: 0, gap: GAP, rowHeight: 200 })).toEqual(
      [],
    );
  });
});
