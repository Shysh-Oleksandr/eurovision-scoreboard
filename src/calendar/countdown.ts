/**
 * What a calendar event's countdown shows (`.scratch/calendar/spec.md`).
 * Pure: every function takes "now" in ms.
 */

export const MINUTE_MS = 60_000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

export interface CountdownTimes {
  startsAt: string;
  until: string;
  timeKnown: boolean;
}

/** The card's number box: whole days, then hours and minutes, then minutes, then Live. */
export type CardCountdown =
  | { kind: 'days'; days: number }
  | { kind: 'hours'; hours: number; minutes: number }
  | { kind: 'minutes'; minutes: number }
  | { kind: 'live' }
  | { kind: 'today' }
  | { kind: 'ended' };

const ms = (iso: string) => new Date(iso).getTime();

export const isEnded = (event: CountdownTimes, now: number) =>
  ms(event.until) <= now;

/** Started and not over yet. A date-only event is "today", never live. */
export const isLive = (event: CountdownTimes, now: number) =>
  event.timeKnown && ms(event.startsAt) <= now && now < ms(event.until);

export function cardCountdown(
  event: CountdownTimes,
  now: number,
): CardCountdown {
  if (isEnded(event, now)) return { kind: 'ended' };
  const left = ms(event.startsAt) - now;

  if (!event.timeKnown) {
    // Counts calendar days to the day itself: "1 day" the day before.
    return left <= 0
      ? { kind: 'today' }
      : { kind: 'days', days: Math.ceil(left / DAY_MS) };
  }
  if (left <= 0) return { kind: 'live' };
  if (left >= DAY_MS) return { kind: 'days', days: Math.floor(left / DAY_MS) };
  if (left >= HOUR_MS) {
    return {
      kind: 'hours',
      hours: Math.floor(left / HOUR_MS),
      minutes: Math.floor((left % HOUR_MS) / MINUTE_MS),
    };
  }

  // The last minute still says 1, never 0.
  return {
    kind: 'minutes',
    minutes: Math.max(1, Math.floor(left / MINUTE_MS)),
  };
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

/** The event view's digits; zeros once it has started. */
export function countdownParts(
  event: CountdownTimes,
  now: number,
): CountdownParts {
  const left = Math.max(0, Math.floor((ms(event.startsAt) - now) / 1000));

  return {
    days: Math.floor(left / 86400),
    hours: Math.floor(left / 3600) % 24,
    minutes: Math.floor(left / 60) % 60,
    seconds: left % 60,
  };
}

/** When the card's number next changes (minute ticks; the start and end exactly). */
export function nextCardChange(event: CountdownTimes, now: number): number {
  const start = ms(event.startsAt);
  const until = ms(event.until);
  const nextMinute = now - (now % MINUTE_MS) + MINUTE_MS;

  return Math.min(
    nextMinute,
    start > now ? start : Infinity,
    until > now ? until : Infinity,
  );
}
