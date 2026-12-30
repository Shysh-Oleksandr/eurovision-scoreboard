import { describe, expect, it } from 'vitest';

import {
  drawNewSongOdds,
  ODDS_HISTORY,
  pickFavourites,
  SeriesOddsHistory,
} from './newSongs';

const ESC = ODDS_HISTORY.esc;

const HISTORY: SeriesOddsHistory = {
  SE: [
    [2004, 90, 80],
    [2005, 70, 75],
    [2006, 95, 60],
  ],
  SM: [
    [2004, 5, 5],
    [2005, 8, 3],
    [2006, 2, 9],
  ],
  // One edition only: draws from everyone's.
  AD: [[2005, 40, 40]],
};

describe('drawNewSongOdds', () => {
  it('gives each country one of its own past editions, nudged a little', () => {
    const odds = drawNewSongOdds(['SE', 'SM'], HISTORY, 'seed', 2027);

    expect(odds.SE.juryOdds).toBeGreaterThanOrEqual(70 - 6);
    expect(odds.SE.juryOdds).toBeLessThanOrEqual(95 + 6);
    expect(odds.SM.juryOdds).toBeLessThanOrEqual(8 + 6);
    expect(odds.SM.televoteOdds).toBeGreaterThanOrEqual(1);
  });

  it('is the same for the same seed and changes with another', () => {
    const codes = Object.keys(ESC);
    const a = drawNewSongOdds(codes, ESC, 'one', 2027);

    expect(drawNewSongOdds(codes, ESC, 'one', 2027)).toEqual(a);
    expect(drawNewSongOdds(codes, ESC, 'two', 2027)).not.toEqual(a);
  });

  it("doesn't change a country when others join or leave", () => {
    const alone = drawNewSongOdds(['SE'], HISTORY, 'seed', 2027);
    const together = drawNewSongOdds(['SE', 'SM', 'AD'], HISTORY, 'seed', 2027);

    expect(together.SE).toEqual(alone.SE);
  });

  it('draws from everyone for countries without enough history', () => {
    const odds = drawNewSongOdds(['AD', 'custom-1'], HISTORY, 'seed', 2027);
    const everyone = Object.values(HISTORY).flat();
    const lowest = Math.min(...everyone.map(([, jury]) => jury)) - 6;
    const highest = Math.max(...everyone.map(([, jury]) => jury)) + 6;

    [odds.AD, odds['custom-1']].forEach(({ juryOdds }) => {
      expect(juryOdds).toBeGreaterThanOrEqual(Math.max(1, lowest));
      expect(juryOdds).toBeLessThanOrEqual(Math.min(99, highest));
    });
  });

  it('keeps every value between 1 and 99 in half steps', () => {
    const odds = drawNewSongOdds(Object.keys(ESC), ESC, 'bounds', 2027);

    Object.values(odds).forEach(({ juryOdds, televoteOdds }) => {
      [juryOdds!, televoteOdds!].forEach((value) => {
        expect(value).toBeGreaterThanOrEqual(1);
        expect(value).toBeLessThanOrEqual(99);
        expect(Number.isInteger(value * 2)).toBe(true);
      });
    });
  });

  it('changes the favourite from year to year', () => {
    // 2026's line-up, which has Bulgaria on 99 and 99.
    const codes = ['BG', 'IL', 'AU', 'FI', 'IT', 'SE', 'UA', 'NO', 'FR', 'MT'];
    const winners = new Set(
      Array.from(
        { length: 20 },
        (_, i) =>
          pickFavourites(
            drawNewSongOdds(codes, ESC, `year-${i}`, 2027),
            codes,
            1,
          )[0],
      ),
    );

    expect(winners.size).toBeGreaterThan(3);
  });
});

describe('the editions a draw looks at', () => {
  // Ireland: strong in the 1990s, weak around them.
  const editions = (from: number, to: number, odds: number) =>
    Array.from(
      { length: to - from + 1 },
      (_, i) => [from + i, odds, odds] as const,
    );
  const history: SeriesOddsHistory = {
    IE: [
      ...editions(1965, 1985, 20),
      ...editions(1986, 2005, 90),
      ...editions(2006, 2026, 10),
    ],
  };
  const drawn = (year: number | null, from = history) =>
    Array.from(
      { length: 40 },
      (_, i) => drawNewSongOdds(['IE'], from, `seed-${i}`, year).IE.juryOdds!,
    );

  it('are the 20 closest to the contest’s year', () => {
    expect(Math.max(...drawn(2027))).toBeLessThanOrEqual(16);
    expect(Math.min(...drawn(1995))).toBeGreaterThanOrEqual(84);
    expect(Math.max(...drawn(1974))).toBeLessThanOrEqual(26);
  });

  it('are the newest far in the future, or without a year', () => {
    expect(drawn(2060)).toEqual(drawn(2027));
    expect(drawn(null)).toEqual(drawn(2027));
  });

  it('keep Ireland’s 1990s out of 2027 in the real data', () => {
    const recent = ESC.IE.filter(([year]) => year >= 2006);
    const best = Math.max(...recent.map(([, jury]) => jury));

    expect(ESC.IE.length - recent.length).toBeGreaterThan(30);
    expect(Math.max(...drawn(2027, ESC))).toBeLessThanOrEqual(best + 6);
  });
});

describe('pickFavourites', () => {
  it('orders by combined odds', () => {
    expect(
      pickFavourites(
        {
          A: { juryOdds: 50, televoteOdds: 50 },
          B: { juryOdds: 90, televoteOdds: 40 },
          C: { juryOdds: 10, televoteOdds: 10 },
          D: { juryOdds: 60, televoteOdds: 70 },
        },
        ['A', 'B', 'C', 'D'],
        2,
      ),
    ).toEqual(['B', 'D']);
  });
});
