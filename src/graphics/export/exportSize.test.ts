import { describe, expect, it } from 'vitest';

import { cappedExportScale } from './exportSize';

const CAP = 8_000_000;

describe('cappedExportScale', () => {
  it('keeps the scale when the image fits', () => {
    expect(cappedExportScale(1200, 630, 2, CAP)).toBe(2);
    expect(cappedExportScale(1080, 1350, 2, CAP)).toBe(2);
  });

  it('lowers the scale of an export that would pass the cap', () => {
    // The reports' iPhone deaths: 6708 × 4074 and 4221 × 3690.
    for (const [w, h, s] of [
      [2236, 1358, 3],
      [1407, 1230, 3],
      [1730, 1384, 2],
    ]) {
      const scale = cappedExportScale(w, h, s, CAP);

      expect(scale).toBeLessThan(s);
      expect(w * scale * h * scale).toBeLessThanOrEqual(CAP);
      // As close to the cap as a hundredth allows.
      expect(w * (scale + 0.01) * h * (scale + 0.01)).toBeGreaterThan(CAP);
    }
  });

  it('never goes below the design size unless asked', () => {
    expect(cappedExportScale(4000, 4000, 2, CAP)).toBe(1);
    expect(cappedExportScale(4000, 4000, 0.5, CAP)).toBe(0.5);
  });

  it('does nothing without a cap (desktop)', () => {
    expect(cappedExportScale(2236, 1358, 3, null)).toBe(3);
  });
});
