import { describe, expect, it } from 'vitest';

import {
  cardCountdown,
  countdownParts,
  DAY_MS,
  HOUR_MS,
  isLive,
  MINUTE_MS,
  nextCardChange,
} from './countdown';

const now = Date.UTC(2026, 10, 25, 14, 20, 12);
const at = (offset: number) => new Date(now + offset).toISOString();
const timed = (start: number, until = start + 3 * HOUR_MS) => ({
  startsAt: at(start),
  until: at(until),
  timeKnown: true,
});

describe('cardCountdown', () => {
  it('counts whole days, then hours and minutes, then minutes', () => {
    expect(cardCountdown(timed(101 * DAY_MS + 5 * HOUR_MS), now)).toEqual({
      kind: 'days',
      days: 101,
    });
    expect(
      cardCountdown(timed(3 * HOUR_MS + 39 * MINUTE_MS + 48_000), now),
    ).toEqual({
      kind: 'hours',
      hours: 3,
      minutes: 39,
    });
    expect(cardCountdown(timed(9 * MINUTE_MS + 50_000), now)).toEqual({
      kind: 'minutes',
      minutes: 9,
    });
    expect(cardCountdown(timed(5_000), now)).toEqual({
      kind: 'minutes',
      minutes: 1,
    });
  });

  it('is live from the start until the event leaves the row', () => {
    const show = timed(-HOUR_MS);

    expect(cardCountdown(show, now)).toEqual({ kind: 'live' });
    expect(isLive(show, now)).toBe(true);
    expect(cardCountdown(timed(-4 * HOUR_MS), now)).toEqual({ kind: 'ended' });
  });

  it('counts a date-only event in calendar days, then says today', () => {
    const day = (start: number) => ({
      startsAt: at(start),
      until: at(start + DAY_MS),
      timeKnown: false,
    });

    expect(cardCountdown(day(79 * DAY_MS + 9 * HOUR_MS), now)).toEqual({
      kind: 'days',
      days: 80,
    });
    expect(cardCountdown(day(2 * HOUR_MS), now)).toEqual({
      kind: 'days',
      days: 1,
    });
    expect(cardCountdown(day(-2 * HOUR_MS), now)).toEqual({ kind: 'today' });
    expect(isLive(day(-2 * HOUR_MS), now)).toBe(false);
  });
});

describe('countdownParts', () => {
  it('splits the time left and stops at zero', () => {
    expect(
      countdownParts(
        timed(101 * DAY_MS + 5 * HOUR_MS + 39 * MINUTE_MS + 48_000),
        now,
      ),
    ).toEqual({ days: 101, hours: 5, minutes: 39, seconds: 48 });
    expect(countdownParts(timed(-MINUTE_MS), now)).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    });
  });
});

describe('nextCardChange', () => {
  it('wakes at the next minute, or at the start if that comes first', () => {
    expect(nextCardChange(timed(DAY_MS), now)).toBe(now - 12_000 + MINUTE_MS);
    expect(nextCardChange(timed(20_000), now)).toBe(now + 20_000);
  });
});
