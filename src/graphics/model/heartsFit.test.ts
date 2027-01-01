import { describe, expect, it } from 'vitest';

import { fitHearts, fitName, fitNamedHearts } from './heartsFit';

const PORTRAIT = { width: 968, height: 956, title: 36 };
const WIDE = { width: 1752, height: 670, title: 40 };

describe('fitHearts', () => {
  it.each([1, 5, 8, 16, 25, 36, 60, 120])('fits %i in both shapes', (main) => {
    [PORTRAIT, WIDE].forEach((box) =>
      [[], [4], [4, 12]].forEach((others) => {
        const fit = fitHearts({ ...box, main, others });
        const rows = Math.ceil(main / fit.columns);

        expect(fit.columns * fit.pitch).toBeLessThanOrEqual(box.width + 0.01);
        expect(rows * (fit.row + fit.rowGap) + fit.small).toBeLessThanOrEqual(
          box.height,
        );
      }),
    );
  });

  it('makes hearts no smaller when there are fewer', () => {
    const sizes = [60, 36, 25, 16, 8].map(
      (main) => fitHearts({ ...PORTRAIT, main, others: [] }).heart,
    );

    expect([...sizes].sort((a, b) => a - b)).toEqual(sizes);
  });

  it('keeps the others smaller, on one line', () => {
    const fit = fitHearts({ ...PORTRAIT, main: 16, others: [4, 24] });

    expect(fit.small).toBeLessThan(fit.cell);
    expect(fit.small * 28.5).toBeLessThanOrEqual(PORTRAIT.width + 0.01);
  });
});

it('puts small groups with names beside each other', () => {
  const fit = fitNamedHearts(960, 950, [
    { count: 34, titleEm: 0 },
    { count: 1, titleEm: 5 },
    { count: 1, titleEm: 2.5 },
    { count: 4, titleEm: 8 },
  ]);

  expect(fit.lines.flat()).toHaveLength(3);
  expect(fit.lines.length).toBeLessThan(3);
});

it('makes a name smaller until its longest word fits', () => {
  // "Herzegovina" at 7 em in a 100 px cell.
  expect(fitName([3.5, 0.7, 7], 100, 20)).toBeCloseTo(100 / 7, 1);
  expect(fitName([2], 100, 20)).toBe(20);
});
