import { describe, expect, it } from 'vitest';

import { pickTrack } from './scaleColours';

import {
  buildBackgroundColorLookup,
  extractSolidColorFromColorValue,
} from '@/components/countryItem/utils/gradientUtils';
import { getThemeInterfaceTokens } from '@/theme/oklch';
import { YEARS_WITH_THEME } from '@/theme/themes';

const surfaces = { hue: 86, lightness: 38, chroma: 0.067 };

const trackOf = (themeYear: string) => {
  const lookup = buildBackgroundColorLookup(null, themeYear) ?? {};
  const solid = (key: string) =>
    extractSolidColorFromColorValue(lookup[`countryItem.${key}`]);

  return pickTrack({
    bar: solid('juryBg'),
    points: solid('juryPointsBg'),
    outline: solid('televoteOutline'),
    surfaces: getThemeInterfaceTokens(themeYear),
  }).track;
};

describe('pickTrack', () => {
  it("pairs the row's colour with the points box's when they stand apart", () => {
    expect(
      pickTrack({
        bar: '#ffffff',
        points: 'hsl(245, 50%, 21%)',
        surfaces,
      }).track,
    ).toBe('hsl(245, 50%, 21%)');
  });

  it('leaves the points box out when white names would not read on it', () => {
    expect(
      pickTrack({ bar: '#ffffff', points: 'hsl(59, 98%, 59%)', surfaces })
        .track,
    ).toBe('var(--p-950)');
  });

  it('never gives a bar a track of its own colour', () => {
    const navy = 'hsl(235, 97%, 12%)';

    expect(pickTrack({ bar: navy, points: navy, surfaces }).track).toBe(
      'var(--p-750)',
    );
    expect(
      pickTrack({ bar: '#808080', points: '#808080', surfaces }).track,
    ).toBe('var(--p-950)');
  });

  it('drops an outline that would not show on the track', () => {
    const colours = { bar: '#ffffff', points: 'hsl(245, 50%, 21%)', surfaces };

    expect(
      pickTrack({ ...colours, outline: 'hsl(245, 50%, 24%)' }).outline,
    ).toBeNull();
    expect(pickTrack({ ...colours, outline: '#ffffff' }).outline).toBe(
      '#ffffff',
    );
  });

  it('asks for an edge where new points come close to the track', () => {
    const colours = { bar: '#ffffff', points: 'hsl(245, 50%, 21%)', surfaces };
    const picked = pickTrack({
      ...colours,
      lastPoints: 'hsl(236, 42%, 37%)',
      douze: 'hsl(40, 81%, 54%)',
    });

    expect(picked.lastPointsNeedEdge).toBe(true);
    expect(picked.douzeNeedsEdge).toBe(false);
  });

  it('finds a track for every built-in theme, without colours to read too', () => {
    YEARS_WITH_THEME.forEach((year) => expect(trackOf(year)).toBeTruthy());
    expect(pickTrack({ surfaces }).track).toBe('var(--p-950)');
  });
});
