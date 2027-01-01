import { describe, expect, it } from 'vitest';

import { finalsForWinRate, leadOf, realWinnersOf } from './leaderboardLead';

import type { EditionsIndex } from '@/history/editionsData';
import type { PublicLeaderboardRow } from '@/types/publicLeaderboard';

const row = (code: string, wins: number) =>
  ({ code, wins } as PublicLeaderboardRow);

describe('leadOf', () => {
  it('names the one that won most', () => {
    expect(leadOf([row('SE', 4), row('UA', 9), row('FR', 1)])).toEqual({
      codes: ['UA'],
      wins: 9,
    });
  });

  it('names up to three that are level, and nobody past that', () => {
    const three = [row('SE', 2), row('UA', 2), row('FR', 2)];

    expect(leadOf(three)?.codes).toEqual(['SE', 'UA', 'FR']);
    expect(leadOf([...three, row('IT', 2)])).toBeNull();
  });

  it('says nothing without a win', () => {
    expect(leadOf([])).toBeNull();
    expect(leadOf([row('SE', 0)])).toBeNull();
  });
});

describe('realWinnersOf', () => {
  const index = {
    editions: [
      { series: 'esc', year: 1969, winners: ['1969-ES', '1969-GB'] },
      { series: 'jesc', year: 2020, winners: ['2020-FR'] },
    ],
    entries: [
      { series: 'esc', id: '1969-ES', code: 'ES' },
      { series: 'esc', id: '1969-GB', code: 'GB' },
      { series: 'jesc', id: '2020-FR', code: 'FR' },
    ],
  } as unknown as EditionsIndex;

  it('gives every winner of a shared year', () => {
    expect(realWinnersOf(index, 1969)).toEqual(['ES', 'GB']);
  });

  it('has none for a year without a Eurovision', () => {
    expect(realWinnersOf(index, 2020)).toEqual([]);
    expect(realWinnersOf(index, 2300)).toEqual([]);
  });
});

describe('finalsForWinRate', () => {
  it('grows with the contests', () => {
    expect(finalsForWinRate(0)).toBe(1);
    expect(finalsForWinRate(30)).toBe(3);
    expect(finalsForWinRate(262)).toBe(20);
    expect(finalsForWinRate(146_712)).toBe(1468);
  });
});
