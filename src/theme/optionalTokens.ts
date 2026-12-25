import type { ThemeColors } from './types';

type CountryItemColors = ThemeColors['countryItem'];

/**
 * `countryItem` colours a theme may leave out, each with the token standing
 * in for it. The board only uses an optional class where the theme or its
 * overrides set the colour (placeColors.ts, votingCountryColors.ts); this
 * map gives the editor its starting swatch and Tailwind a value, so the
 * `bg-countryItem-…` utilities exist even when no built-in theme sets them.
 */
export const OPTIONAL_COUNTRY_ITEM_TOKENS: Partial<
  Record<keyof CountryItemColors, keyof CountryItemColors>
> = {
  // The leader's place looks like the rest; finished is the final results.
  leaderPlaceContainerBg: 'televoteFinishedPlaceContainerBg',
  leaderPlaceText: 'televoteFinishedPlaceText',
  // The voting country falls back to the jury row (dimmed, on the board).
  juryVotingBg: 'juryBg',
  juryVotingText: 'juryCountryText',
  juryVotingPointsBg: 'juryPointsBg',
  juryVotingPointsText: 'juryPointsText',
};

/** The theme's colours with every optional token filled from its stand-in. */
export function withOptionalTokens(colors: ThemeColors): ThemeColors {
  const countryItem = { ...colors.countryItem };

  for (const [key, fallback] of Object.entries(OPTIONAL_COUNTRY_ITEM_TOKENS)) {
    const k = key as keyof CountryItemColors;

    if (!countryItem[k] && fallback) {
      countryItem[k] = countryItem[fallback] as string;
    }
  }

  return { ...colors, countryItem };
}
