/**
 * Days for the daily puzzle. A day is the player's local calendar day as
 * `YYYY-MM-DD`; puzzle numbers count days from the schedule's start (#1).
 * Day arithmetic runs on the keys in UTC, so a daylight saving change never
 * makes a day 23 or 25 hours long.
 */

/** A local calendar day, `YYYY-MM-DD`. */
export type DayKey = string;

const DAY_MS = 86_400_000;

const pad = (value: number) => String(value).padStart(2, '0');

const toUtc = (day: DayKey) => {
  const [year, month, date] = day.split('-').map(Number);

  return Date.UTC(year, month - 1, date);
};

const fromUtc = (ms: number): DayKey => {
  const date = new Date(ms);

  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(
    date.getUTCDate(),
  )}`;
};

/** The local day a moment falls on. */
export const dayKeyOf = (moment: Date): DayKey =>
  `${moment.getFullYear()}-${pad(moment.getMonth() + 1)}-${pad(
    moment.getDate(),
  )}`;

export const addDays = (day: DayKey, days: number): DayKey =>
  fromUtc(toUtc(day) + days * DAY_MS);

/** Whole days from one day to another (negative when `to` is earlier). */
export const daysBetween = (from: DayKey, to: DayKey) =>
  Math.round((toUtc(to) - toUtc(from)) / DAY_MS);

/** The day's puzzle number: 1 on the start day, 0 or less before it. */
export const puzzleNumberOf = (day: DayKey, start: DayKey) =>
  daysBetween(start, day) + 1;

/** The day a puzzle number falls on. */
export const dayOfPuzzle = (puzzle: number, start: DayKey): DayKey =>
  addDays(start, puzzle - 1);

/** 0 for Monday … 6 for Sunday. */
export const weekdayOf = (day: DayKey) =>
  (new Date(toUtc(day)).getUTCDay() + 6) % 7;

/** Milliseconds from a moment to the next local midnight (the next puzzle). */
export const msUntilNextDay = (moment: Date) =>
  new Date(
    moment.getFullYear(),
    moment.getMonth(),
    moment.getDate() + 1,
  ).getTime() - moment.getTime();
