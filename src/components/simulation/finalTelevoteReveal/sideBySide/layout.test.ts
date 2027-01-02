import { describe, expect, it } from 'vitest';

import { fitSideBySide, sidePanelHeight } from './layout';

const fit = (
  width: number,
  height: number,
  options: Partial<Parameters<typeof fitSideBySide>[2]> = {},
) =>
  fitSideBySide(width, height, {
    hasTeaser: true,
    align: 'upper',
    ...options,
  });

describe('fitSideBySide', () => {
  it.each([
    [766, 600],
    [1059, 600],
    [374, 574],
    [304, 320],
    [824, 250],
    [560, 200],
  ])('keeps both sides inside %i × %i', (width, height) => {
    const layout = fit(width, height);

    expect(layout.side * 2 + layout.gap).toBeLessThanOrEqual(width);
    expect(layout.top).toBeGreaterThanOrEqual(0);
    expect(layout.top + layout.content).toBeLessThanOrEqual(height + 0.5);
  });

  it('puts the total under the flag on phones and never crops the flag', () => {
    expect(fit(374, 574)).toMatchObject({ arrangement: 'narrow' });
    expect(fit(374, 574).total).toBeGreaterThan(0);
    expect(fit(766, 600)).toMatchObject({ arrangement: 'wide', total: 0 });
    // A phone on its side is wide, however small it gets.
    expect(fit(560, 200).arrangement).toBe('wide');

    [fit(374, 574), fit(766, 600), fit(824, 250)].forEach((layout) =>
      expect(layout.side / layout.flag).toBeCloseTo(1.5),
    );
  });

  it('is only as tall as it needs in the classic layout', () => {
    const layout = fit(374, 640, { align: 'hug' });

    expect(layout.height).toBe(layout.content);
    expect(layout.top).toBe(0);
  });
});

it('leaves the controls their room', () => {
  expect(sidePanelHeight('phone', 760, 170)).toBe(582);
  expect(sidePanelHeight('desktop', 1200, 28)).toBe(600);
});
