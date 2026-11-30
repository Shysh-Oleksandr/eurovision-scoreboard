import { describe, expect, it } from 'vitest';

import { orderByRealRunningOrder } from './realRunningOrder';

describe('the real running order', () => {
  it('puts the stage in the real show’s order', () => {
    expect(
      orderByRealRunningOrder(
        ['AL', 'BE', 'CY', 'DK'],
        ['DK', 'BE', 'AL', 'CY'],
      ),
    ).toEqual({ codes: ['DK', 'BE', 'AL', 'CY'], notInShow: 0 });
  });

  it('keeps countries that weren’t in the show last, in their own order', () => {
    expect(
      orderByRealRunningOrder(
        ['ZZ', 'AL', 'YY', 'BE', 'CY'],
        ['CY', 'XX', 'AL', 'BE'],
      ),
    ).toEqual({ codes: ['CY', 'AL', 'BE', 'ZZ', 'YY'], notInShow: 2 });
  });
});
