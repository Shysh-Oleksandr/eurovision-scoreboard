import { describe, expect, it } from 'vitest';

import { measureLogo, needsLogoBacking } from './logoBacking';
import { LOGO_BACKING } from './logoBacking.generated';

/** `count` pixels of one colour (RGBA). */
const pixels = (count: number, [r, g, b, a]: number[]) =>
  Array.from({ length: count }, () => [r, g, b, a]).flat();

const logo = (...parts: number[][]) => new Uint8Array(parts.flat());

const CLEAR = [0, 0, 0, 0];
const NAVY = [20, 30, 90, 255];
const YELLOW = [250, 210, 40, 255];
const WHITE = [255, 255, 255, 255];

describe('the logo backing rule', () => {
  it('backs dark ink on transparency', () => {
    expect(
      needsLogoBacking(measureLogo(logo(pixels(30, NAVY), pixels(70, CLEAR)))),
    ).toBe(true);
  });

  it('backs a faint, thin drawing whatever its colour', () => {
    expect(
      needsLogoBacking(
        measureLogo(logo(pixels(10, YELLOW), pixels(90, CLEAR))),
      ),
    ).toBe(true);
  });

  it('leaves bright artwork on transparency alone', () => {
    expect(
      needsLogoBacking(
        measureLogo(
          logo(pixels(40, YELLOW), pixels(10, NAVY), pixels(50, CLEAR)),
        ),
      ),
    ).toBe(false);
  });

  it('leaves a logo with its own background alone, dark or not', () => {
    expect(
      needsLogoBacking(measureLogo(logo(pixels(60, NAVY), pixels(40, WHITE)))),
    ).toBe(false);
  });
});

describe('the measured list', () => {
  // Spot checks against the dataset's logos (`yarn history:logos`): dark
  // ink on transparency (1957, 2017), faint lines (1993, 1997), and logos
  // that read well without (2024's full-bleed square, 1969's gold sun).
  it('backs the ones that vanish on dark themes, and only those', () => {
    for (const year of [1957, 1993, 1997, 2017]) {
      expect(LOGO_BACKING.esc, String(year)).toContain(year);
    }
    for (const year of [1969, 2003, 2024]) {
      expect(LOGO_BACKING.esc, String(year)).not.toContain(year);
    }
    expect(LOGO_BACKING.jesc).toEqual([]);
  });
});
