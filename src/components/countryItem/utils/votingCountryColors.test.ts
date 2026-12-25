import { describe, expect, it } from 'vitest';

import { buildBackgroundColorLookup } from './gradientUtils';
import { resolveVotingCountryColors } from './votingCountryColors';

describe('resolveVotingCountryColors', () => {
  it('keeps the dimmed jury row on a theme without voting colours', () => {
    expect(
      resolveVotingCountryColors(buildBackgroundColorLookup(null, '2025')),
    ).toEqual({
      rowBg: 'bg-countryItem-juryBg',
      rowText: 'text-countryItem-juryCountryText',
      pointsBg: 'bg-countryItem-juryPointsBg text-countryItem-juryPointsBg',
      pointsText: 'text-countryItem-juryPointsText',
      dim: true,
    });
  });

  it('uses every colour a custom theme sets and drops the dimming', () => {
    const lookup = buildBackgroundColorLookup(
      {
        'countryItem.juryVotingBg': 'linear-gradient(90deg, #fff, #ff0)',
        'countryItem.juryVotingText': '230 60% 20%',
        'countryItem.juryVotingPointsBg': '320 90% 60%',
        'countryItem.juryVotingPointsText': '0 0% 100%',
      },
      '2025',
    );

    expect(resolveVotingCountryColors(lookup)).toEqual({
      rowBg: 'bg-countryItem-juryVotingBg',
      rowText: 'text-countryItem-juryVotingText',
      pointsBg:
        'bg-countryItem-juryVotingPointsBg text-countryItem-juryVotingPointsBg',
      pointsText: 'text-countryItem-juryVotingPointsText',
      dim: false,
    });
  });

  it('falls back field by field, dimming while the background is the jury one', () => {
    const colors = resolveVotingCountryColors(
      buildBackgroundColorLookup(
        { 'countryItem.juryVotingText': '230 60% 20%' },
        '2025',
      ),
    );

    expect(colors.rowBg).toBe('bg-countryItem-juryBg');
    expect(colors.rowText).toBe('text-countryItem-juryVotingText');
    expect(colors.dim).toBe(true);
  });
});
