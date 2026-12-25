/**
 * When "Your year" is offered (`.scratch/your-year/spec.md` §2): from
 * 1 December to 31 January, for the year that is ending or has just ended.
 * The server has the final word (it refuses a year before 1 December).
 */

/** The recap year on offer at `now` (UTC), or null outside the window. */
export function recapYearForDate(now: Date): number | null {
  const month = now.getUTCMonth();
  const year = now.getUTCFullYear();

  if (month === 11) return year;
  if (month === 0) return year - 1;

  return null;
}

/** The first year that has a recap. */
export const FIRST_RECAP_YEAR = 2026;

/**
 * Development builds only: `?yourYear=preview` shows the hub card outside
 * the window (for the current year once it's open, else the last one).
 */
export function isRecapPreview(search: string): boolean {
  if (process.env.NODE_ENV === 'production') return false;

  return new URLSearchParams(search).get('yourYear') === 'preview';
}

/** The year the hub card offers, with the dev preview applied. */
export function offeredRecapYear(now: Date, search = ''): number | null {
  const year = recapYearForDate(now);

  if (year !== null) return year >= FIRST_RECAP_YEAR ? year : null;
  if (!isRecapPreview(search)) return null;

  return Math.max(FIRST_RECAP_YEAR, now.getUTCFullYear() - 1);
}

/**
 * The years your Profile offers: the one on offer in the window, the last
 * year that ended (still built on demand when it was never opened), and
 * every year built before. Newest first.
 */
export function profileRecapYears(now: Date, built: number[]): number[] {
  const years = new Set(built);
  const offered = recapYearForDate(now);
  const lastEnded = now.getUTCFullYear() - 1;

  if (offered !== null) years.add(offered);
  years.add(lastEnded);

  return [...years]
    .filter((year) => year >= FIRST_RECAP_YEAR)
    .sort((a, b) => b - a);
}
