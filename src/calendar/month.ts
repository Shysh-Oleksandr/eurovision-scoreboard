import { DAY_MS, HOUR_MS, isEnded } from './countdown';
import { safeTimeZone, utcToZoned, zonedToUtc } from './eventTime';

import type { CalendarEvent } from '@/types/calendarEvent';

/**
 * The Month tab's days (docs/calendar.md). Pure: months are "2027-02", days
 * "2027-02-13", both as the fan reads them on a wall calendar.
 */

export type WeekDay = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** ISO: Monday is 1, Saturday 6. */
export const SATURDAY: WeekDay = 6;

/** A show that ends after midnight still belongs to the evening it started. */
const NIGHT_MS = 6 * HOUR_MS;

const noon = (day: string) => new Date(`${day}T12:00:00Z`);
const dayKey = (date: Date) => date.toISOString().slice(0, 10);

export const monthOf = (day: string) => day.slice(0, 7);

export const shiftDay = (day: string, by: number) =>
  dayKey(new Date(noon(day).getTime() + by * DAY_MS));

export const shiftMonth = (month: string, by: number) => {
  const [y, m] = month.split('-').map(Number);

  return monthOf(dayKey(new Date(Date.UTC(y, m - 1 + by, 15))));
};

/** Today on the fan's calendar. */
export const todayIn = (now: number, zone: string) =>
  utcToZoned(new Date(now).toISOString(), zone).date;

/** For `Intl`: the day at noon UTC, to format with `timeZone: 'UTC'`. */
export const dayDate = noon;

/**
 * The first day of the week where the device is: its language's, Monday when
 * the browser won't say. The app's own languages have no region ("en" would
 * be American), and `en-US` is many browsers' default outside America too:
 * there it means nothing.
 */
export function firstWeekDay(deviceLang: string, zone: string): WeekDay {
  if (
    deviceLang === 'en-US' &&
    !/^(America|US)\/|^Pacific\/Honolulu$/.test(zone)
  ) {
    return 1;
  }
  try {
    const locale = new Intl.Locale(deviceLang) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    const day = (locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay;

    return day && day >= 1 && day <= 7 ? (day as WeekDay) : 1;
  } catch {
    return 1;
  }
}

/** The seven week days in the order of the columns. */
export const weekDays = (first: WeekDay): WeekDay[] =>
  Array.from({ length: 7 }, (_, i) => (((first - 1 + i) % 7) + 1) as WeekDay);

/** The month's weeks, seven cells each; null outside the month. */
export function monthWeeks(month: string, first: WeekDay): (string | null)[][] {
  const [y, m] = month.split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 1, 1)).getUTCDay() || 7;
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = [
    ...Array<null>((start - first + 7) % 7).fill(null),
    ...Array.from(
      { length },
      (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`,
    ),
  ];

  while (cells.length % 7) cells.push(null);

  return Array.from({ length: cells.length / 7 }, (_, i) =>
    cells.slice(i * 7, i * 7 + 7),
  );
}

/**
 * What to ask the server for: the month in the fan's zone, with a day on
 * each side for date-only events of other zones.
 */
export const monthRange = (month: string, zone: string) => ({
  from: zonedToUtc(shiftDay(`${month}-01`, -1), null, zone).toISOString(),
  to: zonedToUtc(
    shiftDay(`${shiftMonth(month, 1)}-01`, 1),
    null,
    zone,
  ).toISOString(),
});

type EventDays = Pick<
  CalendarEvent,
  'startsAt' | 'endsAt' | 'timeKnown' | 'timeZone'
>;

/** The day an event starts on: the fan's for a timed one, else its own zone's. */
export const eventDay = (event: EventDays, zone: string) =>
  utcToZoned(
    event.startsAt,
    safeTimeZone(event.timeKnown ? zone : event.timeZone),
  ).date;

/** Every day an event is on: one, unless it lasts a day or longer. */
export function eventDays(event: EventDays, zone: string): string[] {
  const first = eventDay(event, zone);
  const end = event.endsAt ? new Date(event.endsAt).getTime() : 0;

  if (end - new Date(event.startsAt).getTime() < DAY_MS) return [first];
  const last = eventDay(
    { ...event, startsAt: new Date(end - NIGHT_MS).toISOString() },
    zone,
  );
  const days = [first];

  while (days[days.length - 1] < last) {
    days.push(shiftDay(days[days.length - 1], 1));
  }

  return days;
}

/**
 * Events by day. In a day: the timed ones by their start, then those with no
 * time yet; official first among equals.
 */
export function eventsByDay(
  events: CalendarEvent[],
  zone: string,
): Map<string, CalendarEvent[]> {
  const days = new Map<string, CalendarEvent[]>();
  const sorted = [...events].sort(
    (a, b) =>
      Number(b.timeKnown) - Number(a.timeKnown) ||
      (a.timeKnown
        ? new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
        : 0) ||
      Number(b.isOfficial) - Number(a.isOfficial) ||
      b.saves - a.saves ||
      a._id.localeCompare(b._id),
  );

  for (const event of sorted) {
    for (const day of eventDays(event, zone)) {
      const list = days.get(day);

      if (list) list.push(event);
      else days.set(day, [event]);
    }
  }

  return days;
}

/** The days of a month that have events, in order. */
export const busyDays = (days: Map<string, unknown>, month: string) =>
  [...days.keys()].filter((day) => monthOf(day) === month).sort();

/**
 * The next day with events after `day`: in what's loaded, else the first
 * event after it.
 */
export function nextBusyDay(
  days: Map<string, unknown>,
  next: CalendarEvent | null | undefined,
  day: string,
  zone: string,
): string | null {
  const [loaded] = [...days.keys()].filter((d) => d > day).sort();

  return loaded ?? (next ? eventDay(next, zone) : null);
}

/**
 * The month the tab opens on: this one, or the next with an event when
 * nothing is left in it.
 */
export function openingMonth(
  days: Map<string, CalendarEvent[]>,
  next: CalendarEvent | null | undefined,
  today: string,
  now: number,
  zone: string,
): string {
  const month = monthOf(today);
  const left = busyDays(days, month).some(
    (day) => day >= today && days.get(day)!.some((e) => !isEnded(e, now)),
  );

  if (left) return month;
  const upcoming = nextBusyDay(days, next, `${month}-31`, zone);

  return upcoming ? monthOf(upcoming) : month;
}

/**
 * The day shown under the hearts: today or the next one with events, and in
 * another month its first. Null when that month has none.
 */
export function openingDay(
  days: Map<string, unknown>,
  month: string,
  today: string,
): string | null {
  const busy = busyDays(days, month);

  if (month !== monthOf(today)) return busy[0] ?? null;

  return busy.find((day) => day >= today) ?? today;
}

/** The event's name without the month's own year: "Melodifestivalen: Heat 2". */
export function shortEventName(name: string, year: string): string {
  const short = name
    .replace(new RegExp(`(^|\\s)${year}(?=$|[\\s:,.)–-])`, 'g'), '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s:,–-]+|[\s:,–-]+$/g, '');

  return short || name;
}

/**
 * The name in two parts, so "Heat 2" and "Semi-final 1" never leave their
 * number alone on a line (no U+00A0: the 2026 theme draws it 25em wide).
 */
export function splitLastNumber(name: string): [string, string] {
  const match = /^(.*\s)?(\S+ \d{1,2})$/.exec(name);

  return match ? [match[1] ?? '', match[2]] : [name, ''];
}
