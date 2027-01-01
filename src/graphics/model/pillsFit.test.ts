import { describe, expect, it } from 'vitest';

import { fitPills, fitSongRows, PILL_GAP } from './pillsFit';

const box = { width: 936, height: 700 };
const pills = (widths: number[][], over = {}) =>
  fitPills({
    ...box,
    overhang: 0.18,
    maxColumns: 2,
    maxRow: 124,
    groups: widths.map((w) => ({ widths: w, hasHeading: false })),
    ...over,
  });

describe('fitPills', () => {
  it('puts ten short names in two columns that fit', () => {
    const fit = pills([Array.from({ length: 10 }, () => 4)]);
    const [{ columns, perColumn, row }] = fit.groups;

    expect(columns).toHaveLength(2);
    expect(perColumn).toBe(5);
    expect(
      columns[0] + columns[1] + row * (PILL_GAP.x + 0.18),
    ).toBeLessThanOrEqual(box.width + 0.01);
    expect(row * (5 + 4 * PILL_GAP.y)).toBeLessThanOrEqual(box.height + 0.01);
  });

  it('keeps a few long names in one', () => {
    expect(pills([[9, 9, 8, 7, 8]]).groups[0].columns).toHaveLength(1);
  });

  it('draws the others smaller', () => {
    const fit = pills([], {
      groups: [
        { widths: [4, 4, 4, 4], hasHeading: false },
        { widths: [4, 4, 4], hasHeading: true, isSmall: true },
      ],
    });

    expect(fit.groups[1].row).toBeLessThan(fit.groups[0].row);
  });
});

describe('fitSongRows', () => {
  const rows = (n: number, em = 8) =>
    fitSongRows(
      936,
      762,
      Array.from({ length: n }, () => em),
      { numbers: true, hearts: false },
    );

  it.each([
    [10, 1],
    [14, 1],
    [20, 2],
    [28, 2],
    [40, 3],
    [60, 3],
  ])('puts %i songs in %i columns', (count, columns) => {
    expect(rows(count).columns).toBe(columns);
  });

  it('puts artist and song on one line in low rows', () => {
    expect(rows(10).isStacked).toBe(true);
    expect(rows(28).isStacked).toBe(false);
  });

  it('stacks them all when one is much too long for that', () => {
    expect(rows(28, 24).isStacked).toBe(true);
  });
});
