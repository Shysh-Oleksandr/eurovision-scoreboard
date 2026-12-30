import { describe, expect, it } from 'vitest';

import { isInRealOrder, placeInRealOrder } from './order';

const REAL = ['A', 'B', 'C', 'D', 'E'];

describe('placeInRealOrder', () => {
  it('is the real order when the real entries are there', () => {
    expect(placeInRealOrder(REAL, ['E', 'D', 'C', 'B', 'A'])).toEqual(REAL);
  });

  it('gives surprises the places of those they knocked out, as they came', () => {
    expect(
      placeInRealOrder(REAL, ['X', 'Y', 'A', 'C', 'E'], ['Y', 'A', 'X']),
    ).toEqual(['A', 'Y', 'C', 'X', 'E']);
  });

  it('puts whoever has no place left last, and closes gaps', () => {
    expect(placeInRealOrder(REAL, [...REAL, 'X'])).toEqual([...REAL, 'X']);
    expect(placeInRealOrder(REAL, ['E', 'B'])).toEqual(['B', 'E']);
  });

  it('holds with nothing real left', () => {
    expect(placeInRealOrder(REAL, ['X', 'Y'], ['Y', 'X'])).toEqual(['Y', 'X']);
  });
});

describe('isInRealOrder', () => {
  it.each([
    [undefined, true],
    [[], true],
    [['A', 'C', 'E'], true],
    [['A', 'C', 'X'], true],
    [['X', 'A', 'C'], false],
    [['C', 'A'], false],
  ])('%j: %s', (order, expected) => {
    expect(isInRealOrder(order as string[] | undefined, REAL)).toBe(expected);
  });
});
