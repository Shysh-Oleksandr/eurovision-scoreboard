import { describe, expect, it } from 'vitest';

import { buildBackgroundColorLookup } from './gradientUtils';
import { isLeaderPlace, resolvePlaceColors } from './placeColors';

describe('isLeaderPlace', () => {
  it('is first place with points', () => {
    expect(isLeaderPlace(0, 12)).toBe(true);
    expect(isLeaderPlace(0, 0)).toBe(false);
    expect(isLeaderPlace(1, 99)).toBe(false);
  });
});

describe('resolvePlaceColors', () => {
  it('keeps the state colours on a theme without a leader colour', () => {
    const lookup = buildBackgroundColorLookup(null, '2025');

    expect(resolvePlaceColors('jury', true, lookup)).toEqual(
      resolvePlaceColors('jury', false, lookup),
    );
    expect(resolvePlaceColors('televoteFinished', true, lookup).className).toBe(
      'bg-countryItem-televoteFinishedPlaceContainerBg text-countryItem-televoteFinishedPlaceText',
    );
  });

  it('gives the ESC Asia 2026 leader its pink box', () => {
    const lookup = buildBackgroundColorLookup(null, 'ASIA-2026');

    for (const state of [
      'jury',
      'televoteUnfinished',
      'televoteFinished',
    ] as const) {
      expect(resolvePlaceColors(state, true, lookup)).toEqual({
        className:
          'bg-countryItem-leaderPlaceContainerBg text-countryItem-leaderPlaceText',
        textToken: 'leaderPlaceText',
      });
    }
    expect(resolvePlaceColors('jury', false, lookup).className).toBe(
      'bg-countryItem-juryPlaceContainerBg text-countryItem-juryPlaceText',
    );
  });

  it('leaves the active and unqualified rows alone', () => {
    const lookup = buildBackgroundColorLookup(null, 'ASIA-2026');

    expect(
      resolvePlaceColors('televoteActive', true, lookup).className,
    ).toContain('televoteActivePlaceContainerBg');
    expect(resolvePlaceColors('unqualified', true, lookup).className).toContain(
      'unqualifiedPlaceContainerBg',
    );
  });

  it("uses a custom theme's leader colour, with the state's text when it sets none", () => {
    const lookup = buildBackgroundColorLookup(
      { 'countryItem.leaderPlaceContainerBg': '320 90% 60%' },
      '2025',
    );

    expect(resolvePlaceColors('jury', true, lookup)).toEqual({
      className:
        'bg-countryItem-leaderPlaceContainerBg text-countryItem-juryPlaceText',
      textToken: 'juryPlaceText',
    });
  });
});
