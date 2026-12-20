/**
 * Trivia's regions: one per country that ever sang at Eurovision. The daily
 * puzzle's second clue names one ("The Nordics"), and a guess's Country mark
 * shows when it's from the answer's region (docs/trivia.md).
 *
 * Fans' own blocs more than strict geography. Every code in the trivia file
 * has one; triviaData.test.ts fails on a code without.
 */

export const TRIVIA_REGIONS = [
  'nordics',
  'baltics',
  'britishIsles',
  'westernEurope',
  'germanSpeaking',
  'southernEurope',
  'easternMediterranean',
  'balkans',
  'easternEurope',
  'caucasus',
  'beyondEurope',
] as const;

export type TriviaRegion = (typeof TRIVIA_REGIONS)[number];

const MEMBERS: Record<TriviaRegion, readonly string[]> = {
  nordics: ['DK', 'FI', 'IS', 'NO', 'SE'],
  baltics: ['EE', 'LT', 'LV'],
  britishIsles: ['GB', 'IE'],
  westernEurope: ['BE', 'FR', 'LU', 'MC', 'NL'],
  germanSpeaking: ['AT', 'CH', 'DE'],
  southernEurope: ['AD', 'ES', 'IT', 'MT', 'PT', 'SM'],
  easternMediterranean: ['CY', 'GR', 'IL', 'TR'],
  // Yugoslavia (YU) and Serbia and Montenegro (CS) included.
  balkans: ['AL', 'BA', 'BG', 'CS', 'HR', 'ME', 'MK', 'RO', 'RS', 'SI', 'YU'],
  easternEurope: ['BY', 'CZ', 'HU', 'MD', 'PL', 'RU', 'SK', 'UA'],
  caucasus: ['AM', 'AZ', 'GE'],
  beyondEurope: ['AU', 'MA'],
};

export const REGION_BY_CODE: Readonly<Record<string, TriviaRegion>> =
  Object.fromEntries(
    TRIVIA_REGIONS.flatMap((region) =>
      MEMBERS[region].map((code) => [code, region]),
    ),
  );

/** The country's region, or undefined for a code that never sang. */
export const regionOf = (code: string): TriviaRegion | undefined =>
  REGION_BY_CODE[code];

/** The countries of a region. */
export const regionMembers = (region: TriviaRegion): readonly string[] =>
  MEMBERS[region];
