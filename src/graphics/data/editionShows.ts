import shows from './editionShows.generated.json';

import type { ContestType } from '@/data/contestTypes';

/**
 * Editions that haven't happened yet, by hand until `yarn import:editions`
 * has them. Only what the organisers have confirmed.
 */
const TO_COME: Record<string, string[]> = {
  // https://www.eurovision.com/eurovision-song-contest/burgas-2027/, 2027-01-01
  'esc-2027': ['Burgas', '2027-05-11', '2027-05-13', '2027-05-15'],
};

export interface EditionShows {
  city: string;
  /** `YYYY-MM-DD`, in show order. */
  dates: string[];
}

/** Where an edition is held and when its shows are; null while unknown. */
export const getEditionShows = (edition: {
  type: ContestType;
  year: number;
}): EditionShows | null => {
  const key = `${edition.type}-${edition.year}`;
  const found = (shows as Record<string, string[]>)[key] ?? TO_COME[key];

  if (!found) return null;
  const [city, ...dates] = found;

  return { city, dates };
};
