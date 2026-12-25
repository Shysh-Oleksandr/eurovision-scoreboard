/**
 * Calendar event times. Events are stored as UTC instants plus their own
 * IANA zone; fans see times in their own zone, while a date-only event's day
 * is read in the event's zone (its `startsAt` is that day's midnight there).
 */

export interface EventTimes {
  startsAt: string;
  timeKnown: boolean;
  timeZone: string;
}

/** Older names of zones some engines know only by those (Chrome < 103). */
const ZONE_ALIASES: Record<string, string> = {
  'Europe/Kyiv': 'Europe/Kiev',
  'America/Ciudad_Juarez': 'America/Ojinaga',
  'Pacific/Kanton': 'Pacific/Enderbury',
  'Asia/Qostanay': 'Asia/Almaty',
};

const usableZones = new Map<string, string>();

const isKnownZone = (timeZone: string): boolean => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });

    return true;
  } catch {
    return false;
  }
};

/**
 * A zone this engine's Intl accepts, for `timeZone`. An unknown one throws a
 * RangeError, which took the whole page down: `Etc/Unknown` (PlayStation,
 * HeadlessChrome), `GMT+04:00` (TV browsers), `Europe/Kyiv` on Chrome < 103.
 * Tries the zone, its older name, an `Etc/GMT` zone for a whole-hour offset,
 * then UTC.
 */
export const safeTimeZone = (timeZone: string | null | undefined): string => {
  if (!timeZone) return 'UTC';

  const known = usableZones.get(timeZone);

  if (known) return known;

  const offset = /^(?:GMT|UTC)([+-])(\d{1,2})(?::?00)?$/i.exec(timeZone);
  const candidates = [
    timeZone,
    ZONE_ALIASES[timeZone],
    // Etc/GMT zones count the other way: GMT+04:00 is Etc/GMT-4.
    offset && `Etc/GMT${offset[1] === '+' ? '-' : '+'}${Number(offset[2])}`,
  ];
  const usable =
    candidates.find((zone): zone is string => !!zone && isKnownZone(zone)) ??
    'UTC';

  usableZones.set(timeZone, usable);

  return usable;
};

/** The device's zone, or UTC when the platform won't say (or names none Intl knows). */
export const viewerTimeZone = (): string => {
  try {
    return safeTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return 'UTC';
  }
};

/** "Europe/Kyiv" → "Kyiv", "America/New_York" → "New York". */
export const zoneCity = (timeZone: string): string =>
  (timeZone.split('/').pop() ?? timeZone).replace(/_/g, ' ');

const partsFormatters = new Map<string, Intl.DateTimeFormat>();

const zonedParts = (utcMs: number, timeZone: string) => {
  let format = partsFormatters.get(timeZone);

  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone: safeTimeZone(timeZone),
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    partsFormatters.set(timeZone, format);
  }
  const out: Record<string, number> = {};

  for (const part of format.formatToParts(new Date(utcMs))) {
    if (part.type !== 'literal') out[part.type] = Number(part.value);
  }

  return {
    year: out.year,
    month: out.month,
    day: out.day,
    hour: out.hour === 24 ? 0 : out.hour,
    minute: out.minute,
    second: out.second,
  };
};

/** How far the zone is ahead of UTC at that instant, in ms. */
export const zoneOffsetMs = (utcMs: number, timeZone: string): number => {
  const p = zonedParts(utcMs, timeZone);
  const asUtc = Date.UTC(
    p.year,
    p.month - 1,
    p.day,
    p.hour,
    p.minute,
    p.second,
  );

  return asUtc - Math.floor(utcMs / 1000) * 1000;
};

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * The UTC instant of a wall-clock date and time in a zone ("2027-02-20",
 * "20:00", "Europe/Kyiv" → 18:00Z). No time means that day's midnight.
 */
export const zonedToUtc = (
  date: string,
  time: string | null,
  timeZone: string,
): Date => {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = (time ?? '00:00').split(':').map(Number);
  const wall = Date.UTC(y, m - 1, d, hh, mm);
  // Two passes settle the offset across a DST change.
  let utc = wall - zoneOffsetMs(wall, timeZone);

  utc = wall - zoneOffsetMs(utc, timeZone);

  return new Date(utc);
};

/** The wall-clock date and time of an instant in a zone. */
export const utcToZoned = (
  iso: string,
  timeZone: string,
): { date: string; time: string } => {
  const p = zonedParts(new Date(iso).getTime(), timeZone);

  return {
    date: `${p.year}-${pad(p.month)}-${pad(p.day)}`,
    time: `${pad(p.hour)}:${pad(p.minute)}`,
  };
};

/** The zone a date-only event's day is read in; a timed event shows in the viewer's. */
const displayZone = (event: EventTimes, viewerZone: string) =>
  safeTimeZone(event.timeKnown ? viewerZone : event.timeZone);

/** "today" / "tomorrow" when the event's day is one of those for the viewer. */
export const dayRelation = (
  event: EventTimes,
  now: number,
  viewerZone = viewerTimeZone(),
): 'today' | 'tomorrow' | null => {
  const zone = displayZone(event, viewerZone);
  const day = utcToZoned(event.startsAt, zone).date;

  if (day === utcToZoned(new Date(now).toISOString(), zone).date)
    return 'today';
  if (day === utcToZoned(new Date(now + 86_400_000).toISOString(), zone).date) {
    return 'tomorrow';
  }

  return null;
};

/** "Sat 6 Mar" (short) or "Saturday 6 March 2027" (long), in the locale's order. */
export const formatEventDay = (
  event: EventTimes,
  locale: string,
  style: 'short' | 'long' = 'short',
  viewerZone = viewerTimeZone(),
): string =>
  new Intl.DateTimeFormat(
    locale,
    style === 'short'
      ? {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          timeZone: displayZone(event, viewerZone),
        }
      : {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          timeZone: displayZone(event, viewerZone),
        },
  ).format(new Date(event.startsAt));

/** "20:00" in the viewer's zone (or another one). */
export const formatEventTime = (
  iso: string,
  locale: string,
  timeZone = viewerTimeZone(),
): string =>
  new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: safeTimeZone(timeZone),
  }).format(new Date(iso));

/**
 * The event's own time when its zone shows a different clock than the
 * viewer's: "19:00" for a Kyiv show seen from Warsaw. Null when they agree.
 */
export const ownZoneTime = (
  event: EventTimes,
  locale: string,
  viewerZone = viewerTimeZone(),
): string | null => {
  if (!event.timeKnown) return null;
  const own = formatEventTime(event.startsAt, locale, event.timeZone);

  return own === formatEventTime(event.startsAt, locale, viewerZone)
    ? null
    : own;
};

/** Zones for the form's select, the device's first. */
export const allTimeZones = (): string[] => {
  const intl = Intl as typeof Intl & {
    supportedValuesOf?: (key: string) => string[];
  };
  const zones = intl.supportedValuesOf?.('timeZone') ?? [];
  const viewer = viewerTimeZone();

  return [viewer, ...zones.filter((z) => z !== viewer)];
};
