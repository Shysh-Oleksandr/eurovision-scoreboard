import { describe, expect, it, vi } from 'vitest';

import { largestFitting, linesIn } from './textFit';

describe('largestFitting', () => {
  it('keeps the maker’s size when it fits, with one look', () => {
    const fitsAt = vi.fn(() => true);

    expect(largestFitting(64, fitsAt)).toEqual({ size: 64, fits: true });
    expect(fitsAt).toHaveBeenCalledTimes(1);
  });

  it('finds the largest size that fits, to half a pixel', () => {
    [33, 47.5, 60, 63.9].forEach((limit) => {
      const { size, fits } = largestFitting(64, (s) => s <= limit);

      expect(fits).toBe(true);
      expect(size).toBeLessThanOrEqual(limit);
      expect(limit - size).toBeLessThan(0.5);
    });
  });

  it('stops at half and says it doesn’t fit', () => {
    expect(largestFitting(64, () => false)).toEqual({ size: 32, fits: false });
    expect(largestFitting(64, (s) => s <= 32)).toEqual({
      size: 32,
      fits: true,
    });
  });
});

describe('linesIn', () => {
  it('counts whole lines, with a little slack', () => {
    expect(linesIn(130, 60)).toBe(2);
    expect(linesIn(55, 60)).toBe(1);
    expect(linesIn(112, 60)).toBe(2);
    expect(linesIn(100, 60)).toBe(1);
    expect(linesIn(10, 60)).toBe(1);
    expect(linesIn(undefined, 60)).toBe(1);
  });
});
