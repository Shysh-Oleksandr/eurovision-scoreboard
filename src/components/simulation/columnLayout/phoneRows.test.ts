import { afterEach, describe, expect, it, vi } from 'vitest';

import { fitPhoneRows } from './phoneRows';

const box = (width: number, height: number, tag = 'div') => {
  const el = document.createElement(tag);

  Object.defineProperties(el, {
    offsetWidth: { value: width },
    offsetHeight: { value: height },
  });

  return el;
};

/** A phone's board of `rows` rows at their natural height. */
const boardOf = (
  rows: number,
  { margin, flag }: { margin: number; flag: [number, number] },
) => {
  const board = box(374, rows * (28 + margin));
  const row = box(180, 28);

  row.append(box(...flag, 'img'));
  board.append(row);

  return { board, row };
};

const fit = (
  height: number,
  {
    rows = 13,
    together = false,
    flag = [35, 28] as [number, number],
    width = 390,
  } = {},
) => {
  vi.stubGlobal('innerWidth', width);
  const { board, row } = boardOf(rows, { margin: together ? 0 : 3.5, flag });

  return fitPhoneRows(board, row, rows, height, together);
};

afterEach(() => vi.unstubAllGlobals());

describe('fitPhoneRows', () => {
  it('spreads rows with gaps into the height left over', () => {
    expect(fit(620)).toMatchObject({ rowHeight: 32, flagWidth: 40, rowGap: 6 });
  });

  it('never holds rows with gaps back for a small flag', () => {
    const big = fit(620);
    const small = fit(620, { flag: [26, 18] });

    expect(small).toEqual({
      rowHeight: 43.5,
      flagWidth: 32,
      flagHeight: 22,
      rowGap: 0,
    });
    expect(small.rowHeight).toBeGreaterThanOrEqual(big.rowHeight!);
  });

  it('widens a small flag only as far as its row grows', () => {
    // A 360px phone's height, with little to spare.
    expect(fit(450, { flag: [26, 18] })).toMatchObject({
      rowHeight: 30.5,
      flagWidth: 28,
      flagHeight: 19,
    });
  });

  it('sizes a flag as high as its row by its shape, with no height of its own', () => {
    const square = fit(620, { flag: [30, 30] });

    expect(square).toMatchObject({ rowHeight: 36, flagWidth: 36 });
    expect(square.flagHeight).toBeUndefined();
    expect(fit(620).flagHeight).toBeUndefined();
  });

  it('leaves rows with gaps alone without height to spare', () => {
    expect(fit(620, { rows: 26 })).toEqual({});
  });

  it('never spreads rows that touch', () => {
    const rows = fit(620, { together: true });

    expect(rows).toMatchObject({ rowHeight: 32, flagWidth: 40 });
    expect(rows.rowGap).toBeUndefined();
  });

  it('gives a row that touches its old gap when there is no height to spare', () => {
    // 28 + 3.5: the list is as long as it is with gaps.
    expect(fit(620, { together: true, rows: 26 }).rowHeight).toBe(31.5);
    expect(fit(300, { together: true }).rowHeight).toBe(31.5);
    expect(fit(620, { together: true, rows: 26, width: 800 }).rowHeight).toBe(
      35,
    );
  });

  it('keeps the shape of a small flag in a row that touches', () => {
    const rows = fit(520, { together: true, flag: [26, 18] });

    expect(rows.rowHeight).toBe(40);
    expect(rows.flagWidth).toBe(32);
    expect(rows.flagHeight).toBe(22);
  });
});
