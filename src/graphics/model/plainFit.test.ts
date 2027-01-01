import { describe, expect, it } from 'vitest';

import { fitPlain } from './plainFit';

const TALL = [936, 905] as const;
const WIDE = [1728, 640] as const;

describe('fitPlain', () => {
  it.each([2, 8, 12])('draws all of %i large', (n) => {
    [TALL, WIDE].forEach(([w, h]) => {
      const fit = fitPlain(w, h, n, 10);

      expect(fit.rest).toBeNull();
      expect(fit.lead.count).toBe(n);
      expect(fit.lead.columns * fit.lead.perColumn).toBeGreaterThanOrEqual(n);
      expect(fit.lead.row * fit.lead.perColumn).toBeLessThanOrEqual(h + 0.01);
    });
  });

  it.each([13, 25, 26, 30, 31, 40, 60])('fits %i in both shapes', (n) => {
    [TALL, WIDE].forEach(([w, h]) => {
      const { lead, rest, gap, direction } = fitPlain(w, h, n, 10);
      const small = rest!.row * rest!.perColumn;

      expect(lead.count).toBe(10);
      expect(rest!.columns * rest!.perColumn).toBeGreaterThanOrEqual(n - 10);
      expect(
        direction === 'row'
          ? Math.max(lead.row * 10, small)
          : lead.row * 10 + gap + small,
      ).toBeLessThanOrEqual(h + 0.01);
      expect(rest!.row).toBeLessThan(lead.row);
    });
  });

  it('takes another column from 31 on', () => {
    expect(fitPlain(...WIDE, 30, 10).rest?.columns).toBe(1);
    expect(fitPlain(...WIDE, 31, 10).rest?.columns).toBe(2);
    expect(fitPlain(...TALL, 30, 10).rest?.columns).toBe(2);
    expect(fitPlain(...TALL, 31, 10).rest?.columns).toBe(3);
  });
});
