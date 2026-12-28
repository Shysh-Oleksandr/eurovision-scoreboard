import { describe, expect, it } from 'vitest';

import { DESKTOP_LIMITS, PHONE_LIMITS, planScale } from './scaleFit';

describe('planScale', () => {
  it('keeps a final in one row on a desktop board', () => {
    const fit = planScale(955, 741, 26, 311, DESKTOP_LIMITS);

    expect(fit.rows).toBe(1);
    expect(fit.perRow).toBe(26);
    expect(fit.barWidth).toBeGreaterThan(30);
  });

  it('keeps a semi-final in one row on a phone and splits a final in two', () => {
    expect(planScale(374, 616, 15, 143, PHONE_LIMITS).rows).toBe(1);

    const final = planScale(374, 616, 26, 311, PHONE_LIMITS);

    expect(final.rows).toBe(2);
    expect(final.perRow).toBe(13);
  });

  it('never runs past the width it was given', () => {
    [1, 2, 5, 10, 17, 26, 37, 52].forEach((count) => {
      [
        [955, 741],
        [374, 616],
        [500, 280],
        [320, 420],
      ].forEach(([width, height]) => {
        const fit = planScale(width, height, count, 311, PHONE_LIMITS);

        expect(
          fit.barWidth * fit.perRow + fit.gap * (fit.perRow - 1),
        ).toBeLessThanOrEqual(width + 0.01);
        expect(fit.rows * fit.perRow).toBeGreaterThanOrEqual(count);
      });
    });
  });

  it('leaves the jury flags out of bars too short for them', () => {
    expect(planScale(366, 300, 26, 311, PHONE_LIMITS).maxVoters).toBe(0);
    expect(
      planScale(374, 616, 26, 311, PHONE_LIMITS).maxVoters,
    ).toBeGreaterThanOrEqual(2);
  });

  it('caps the bars of a small field instead of stretching them', () => {
    const fit = planScale(955, 741, 5, 60, DESKTOP_LIMITS);

    expect(fit.barWidth).toBe(DESKTOP_LIMITS.maxWidth);
  });

  it('sizes the totals so three digits fit a narrow bar', () => {
    const fit = planScale(374, 616, 15, 143, PHONE_LIMITS);

    expect(fit.totalFont * 3 * 0.64).toBeLessThanOrEqual(fit.barWidth);
  });
});
