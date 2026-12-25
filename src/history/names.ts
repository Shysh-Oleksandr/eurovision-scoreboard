import { COMMON_COUNTRIES } from '@/data/countries/common-countries';
import { HISTORICAL_NAMES } from '@/data/countries/entryOverrides';

/**
 * Country names in History: the board's English names, like every country
 * name in the app, and the name a country competed under in that year
 * (F.Y.R. Macedonia until 2018, Czech Republic and Turkey until 2022),
 * whatever the user's Historical names setting says: that setting is about
 * their own contests (.scratch/history/spec.md §9). Yugoslavia and Serbia &
 * Montenegro have codes of their own.
 */
const NAMES: Record<string, string> = Object.fromEntries(
  Object.values(COMMON_COUNTRIES).map(({ code, name }) => [code, name]),
);

/** Today's name. */
export const countryNameNow = (code: string): string => NAMES[code] ?? code;

/** The name it competed under in `year`. */
export const countryNameIn = (code: string, year: number): string => {
  const names = HISTORICAL_NAMES[code];
  const match = names
    ? [...names].sort((a, b) => a.until - b.until).find((n) => year <= n.until)
    : undefined;

  return match?.name ?? countryNameNow(code);
};

/** Every name a country is known by, today's first (for search). */
export const countryNamesOf = (code: string): string[] => [
  countryNameNow(code),
  ...(HISTORICAL_NAMES[code] ?? []).map((n) => n.name),
];
