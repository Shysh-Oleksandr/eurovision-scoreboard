import { COMMON_COUNTRIES } from '@/data/countries/common-countries';

/**
 * The English names Trivia shows for every country that ever sang or voted,
 * as the board spells them (names stay English, like the board's). Taken from
 * the app's country list; `triviaData.test.ts` checks every code has one.
 */
const NAMES: Record<string, string> = Object.fromEntries(
  Object.values(COMMON_COUNTRIES).map(({ code, name }) => [code, name]),
);

export const triviaCountryName = (code: string): string => NAMES[code] ?? code;
