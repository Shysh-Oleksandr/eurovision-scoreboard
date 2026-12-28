import { describe, expect, it, vi } from 'vitest';

import { getScaleTop } from './useRevealColumns';

vi.mock('@/state/scoreboardStore', () => ({ useScoreboardStore: vi.fn() }));
vi.mock('@/state/countriesStore', () => ({ useCountriesStore: vi.fn() }));

describe('getScaleTop', () => {
  it('stays put while points come in, so a bar only ever climbs', () => {
    const tops = [0, 26, 73, 101, 142].map((leader) =>
      getScaleTop(12, 17, leader),
    );

    expect(new Set(tops).size).toBe(1);
  });

  it('goes up with a winner that passes it', () => {
    expect(getScaleTop(12, 37, 340)).toBe(340);
  });

  it('knows nothing but the size of the jury', () => {
    expect(getScaleTop(12, 10, 0)).toBeCloseTo(84);
    expect(getScaleTop(0, 0, 0)).toBe(0);
  });
});
