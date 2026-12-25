import type { EditionSeries } from './editionsData';

import { JUNIOR_SUPPORTED_YEARS, SUPPORTED_YEARS } from '@/data/data';

/**
 * Fans vs reality (.scratch/history/spec-v2.md §7): only editions the app
 * has a lineup for, and an entry's numbers only once enough fans' contests
 * had it in the final.
 */
export const FANS_MIN_CONTESTS = 20;

export const hasFansNumbers = (series: EditionSeries, year: number) =>
  series === 'esc'
    ? SUPPORTED_YEARS.includes(year)
    : JUNIOR_SUPPORTED_YEARS.includes(year);
