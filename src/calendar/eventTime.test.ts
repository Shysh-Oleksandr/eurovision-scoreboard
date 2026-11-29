import { describe, expect, it } from 'vitest';

import {
  dayRelation,
  formatEventDay,
  ownZoneTime,
  utcToZoned,
  zoneCity,
  zonedToUtc,
} from './eventTime';

describe('zoned times', () => {
  it('turns a wall-clock time in a zone into UTC and back', () => {
    expect(zonedToUtc('2027-02-20', '20:00', 'Europe/Kyiv').toISOString()).toBe(
      '2027-02-20T18:00:00.000Z',
    );
    // Summer time in Kyiv is UTC+3.
    expect(zonedToUtc('2027-05-15', '22:00', 'Europe/Kyiv').toISOString()).toBe(
      '2027-05-15T19:00:00.000Z',
    );
    expect(zonedToUtc('2027-02-13', null, 'Europe/Rome').toISOString()).toBe(
      '2027-02-12T23:00:00.000Z',
    );
    expect(utcToZoned('2027-02-20T18:00:00.000Z', 'Europe/Kyiv')).toEqual({
      date: '2027-02-20',
      time: '20:00',
    });
  });

  it('names the city of a zone', () => {
    expect(zoneCity('America/New_York')).toBe('New York');
    expect(zoneCity('UTC')).toBe('UTC');
  });
});

describe('showing an event', () => {
  const kyivShow = {
    startsAt: '2027-02-20T18:00:00.000Z',
    timeKnown: true,
    timeZone: 'Europe/Kyiv',
  };

  it('adds the event’s own clock only when it differs', () => {
    expect(ownZoneTime(kyivShow, 'en-GB', 'Europe/Warsaw')).toBe('20:00');
    expect(ownZoneTime(kyivShow, 'en-GB', 'Europe/Kyiv')).toBeNull();
  });

  it('reads a date-only event’s day in its own zone', () => {
    const sanremo = {
      startsAt: '2027-02-12T23:00:00.000Z',
      timeKnown: false,
      timeZone: 'Europe/Rome',
    };

    // In London the instant is still the 12th; the event's day is the 13th.
    expect(formatEventDay(sanremo, 'en-GB', 'short', 'Europe/London')).toBe(
      'Sat 13 Feb',
    );
  });

  it('says today and tomorrow', () => {
    const now = Date.UTC(2027, 1, 20, 10);

    expect(dayRelation(kyivShow, now, 'Europe/Kyiv')).toBe('today');
    expect(dayRelation(kyivShow, now - 86_400_000, 'Europe/Kyiv')).toBe(
      'tomorrow',
    );
    expect(
      dayRelation(kyivShow, now - 3 * 86_400_000, 'Europe/Kyiv'),
    ).toBeNull();
  });
});
