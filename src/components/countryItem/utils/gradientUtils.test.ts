import { describe, expect, it } from 'vitest';

import {
  getSpecialBackgroundStyle,
  isSeeThroughBackground,
} from './gradientUtils';

const isSeeThrough = (background: string) =>
  isSeeThroughBackground({ background });

describe('isSeeThroughBackground', () => {
  it('finds a see-through colour', () => {
    expect(isSeeThrough('rgba(10, 20, 120, 0.45)')).toBe(true);
    expect(isSeeThrough('rgba(10, 20, 120, 0)')).toBe(true);
    expect(isSeeThrough('rgb(10 20 120 / 45%)')).toBe(true);
    expect(isSeeThrough('hsla(200, 50%, 40%, .5)')).toBe(true);
    expect(isSeeThrough('#0a147880')).toBe(true);
    expect(isSeeThrough('#0a18')).toBe(true);
    expect(isSeeThrough('transparent')).toBe(true);
  });

  it('finds one in a gradient', () => {
    expect(
      isSeeThrough(
        'linear-gradient(90deg, #0a1478 0%, rgba(10, 20, 120, 0.2) 100%)',
      ),
    ).toBe(true);
    expect(isSeeThrough('linear-gradient(red, transparent)')).toBe(true);
  });

  it('leaves solid backgrounds alone', () => {
    expect(isSeeThroughBackground(undefined)).toBe(false);
    expect(isSeeThroughBackground({})).toBe(false);
    expect(isSeeThrough('#0a1478')).toBe(false);
    expect(isSeeThrough('#0a1478ff')).toBe(false);
    expect(isSeeThrough('#fff')).toBe(false);
    expect(isSeeThrough('rgb(10, 20, 120)')).toBe(false);
    expect(isSeeThrough('rgba(10, 20, 120, 1)')).toBe(false);
    expect(isSeeThrough('rgb(10 20 120 / 100%)')).toBe(false);
    expect(
      isSeeThrough('linear-gradient(90deg, #0a1478 0%, rgb(1, 2, 3) 100%)'),
    ).toBe(false);
  });

  it('reads what a theme stores', () => {
    const row = (value: string) =>
      isSeeThroughBackground(
        getSpecialBackgroundStyle(
          'relative bg-countryItem-juryBg',
          { 'countryItem.juryBg': value },
          '2026',
        ),
      );

    expect(row('200 50% 40% 0.5')).toBe(true);
    expect(row('200 50% 40%')).toBe(false);
  });
});
