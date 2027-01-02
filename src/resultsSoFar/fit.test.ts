import { describe, expect, it } from 'vitest';

import { fitResults, ResultsFitInput } from './fit';
import { resultsTimings } from './timings';

import {
  ListEntrance,
  DRAWN_MAX_ROWS,
  pickEntrance,
} from '@/lowerPoints/entrances';

/** The board at 1440 × 900, as in the mock. */
const desktop: ResultsFitInput = {
  count: 5,
  isEveryone: false,
  boardColumns: 2,
  boardWidthPx: 960,
  boardZoom: 1.08,
  widthPx: 960,
  heightPx: 560,
  rowHeight: 36,
  phone: false,
};
const heightOf = (fit: ReturnType<typeof fitResults>, rowHeight: number) =>
  fit.zoom *
  (fit.rowsPerColumn * rowHeight + (fit.rowsPerColumn - 1) * fit.gap);

describe('the size of the rows', () => {
  it('grows a few rows over the board’s, the same for 3 and 5', () => {
    const five = fitResults(desktop);

    expect(five.columns).toBe(1);
    expect(five.zoom).toBeCloseTo(1.08 * 1.55);
    expect(fitResults({ ...desktop, count: 3 }).zoom).toBe(five.zoom);
  });

  it('has no gaps where the theme’s rows touch', () => {
    const together = { ...desktop, together: true, columnGap: 10 };

    expect(fitResults(together)).toMatchObject({ gap: 0, columns: 1 });

    const everyone = { count: 26, isEveryone: true };
    const fit = fitResults({ ...together, ...everyone });

    expect(fit.gap).toBe(0);
    expect(fit.zoom).toBeGreaterThanOrEqual(
      fitResults({ ...desktop, ...everyone }).zoom,
    );
    expect((fit.rowWidth * 2 + 10) * fit.zoom).toBeLessThanOrEqual(960.01);
  });

  it('leaves room for something beside the rows', () => {
    const plain = fitResults({ ...desktop, count: 4 });
    const beside = fitResults({ ...desktop, count: 4, asideWidth: 78 });

    expect(beside.zoom).toBe(plain.zoom);
    expect(beside.rowWidth).toBeGreaterThan(plain.rowWidth);
    expect(beside.rowWidth * beside.zoom).toBeLessThanOrEqual(960.01);

    const phone = { ...desktop, count: 4, phone: true, boardZoom: 1 };

    expect(fitResults({ ...phone, asideWidth: 78 }).zoom).toBeLessThan(
      fitResults(phone).zoom,
    );
  });

  it('fits ten in the place', () => {
    const ten = fitResults({ ...desktop, count: 10 });

    expect(ten.zoom).toBeGreaterThan(1.08);
    expect(heightOf(ten, 36)).toBeLessThanOrEqual(560.01);
  });

  it('keeps everyone at the board’s size, in its columns', () => {
    const all = fitResults({
      ...desktop,
      count: 25,
      isEveryone: true,
      heightPx: 740,
    });

    expect(all).toMatchObject({ columns: 2, rowsPerColumn: 13, zoom: 1.08 });
    expect((all.rowWidth * 2 + 16) * all.zoom).toBeCloseTo(960);
  });

  it('shrinks everyone only when the screen is too short', () => {
    const all = fitResults({
      ...desktop,
      count: 25,
      isEveryone: true,
      heightPx: 300,
    });

    expect(heightOf(all, 36)).toBeCloseTo(300);
    expect((all.rowWidth * 2 + 16) * all.zoom).toBeLessThanOrEqual(960);
  });

  it('makes a phone’s rows as wide as the screen', () => {
    const fit = fitResults({
      ...desktop,
      boardColumns: 1,
      boardWidthPx: 374,
      boardZoom: 1,
      widthPx: 374,
      phone: true,
    });

    expect(fit.rowWidth * fit.zoom).toBeCloseTo(374);
  });
});

describe('how long they stay', () => {
  it('3 s and 0.1 s a row by hand', () => {
    expect(resultsTimings('during', 5, null).holdMs).toBe(3500);
    expect(resultsTimings('stop', 25, null).holdMs).toBe(5500);
  });

  it('follows a presentation’s speed, down to a floor', () => {
    expect(resultsTimings('during', 5, 2500)).toEqual({
      speed: 1,
      holdMs: 3500,
    });
    expect(resultsTimings('during', 5, 7000).holdMs).toBe(8000);
    expect(resultsTimings('during', 3, 500).holdMs).toBe(1500);
    expect(resultsTimings('stop', 8, 500).holdMs).toBe(2000);
  });
});

describe('the entrance', () => {
  it('leaves a theme’s drawn one out with more rows than it can take', () => {
    const drawn: ListEntrance = {
      maxRows: DRAWN_MAX_ROWS,
      durationMs: () => 1,
      play: () => ({ cancel: () => {} }),
    };

    expect(pickEntrance(drawn, 10)).toBe(drawn);
    expect(pickEntrance(drawn, 11)).not.toBe(drawn);
    expect(pickEntrance(undefined, 5).durationMs(25, 1)).toBeCloseTo(2500);
  });
});
