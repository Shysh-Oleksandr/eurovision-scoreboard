import { describe, expect, it } from 'vitest';

import {
  eventDays,
  eventsByDay,
  firstWeekDay,
  monthRange,
  monthWeeks,
  nextBusyDay,
  openingDay,
  openingMonth,
  shiftMonth,
  shortEventName,
  splitLastNumber,
  weekDays,
} from './month';

import type { CalendarEvent } from '@/types/calendarEvent';

const WARSAW = 'Europe/Warsaw';
const event = (
  id: string,
  startsAt: string,
  extra: Partial<CalendarEvent> = {},
) =>
  ({
    _id: id,
    name: id,
    startsAt,
    until:
      extra.endsAt ??
      new Date(new Date(startsAt).getTime() + 3 * 3600_000).toISOString(),
    timeKnown: true,
    timeZone: WARSAW,
    saves: 0,
    isOfficial: false,
    ...extra,
  } as CalendarEvent);

describe('monthWeeks', () => {
  it('fills February 2027 exactly: it starts on a Monday', () => {
    const weeks = monthWeeks('2027-02', 1);

    expect(weeks).toHaveLength(4);
    expect(weeks.flat()).not.toContain(null);
    expect(weeks[1][5]).toBe('2027-02-13');
  });

  it('pads the first and last week', () => {
    const weeks = monthWeeks('2027-05', 1);

    expect(weeks).toHaveLength(6);
    expect(weeks[0]).toEqual([
      null,
      null,
      null,
      null,
      null,
      '2027-05-01',
      '2027-05-02',
    ]);
    expect(weeks[5][0]).toBe('2027-05-31');
  });

  it('starts weeks on Sunday where the locale does', () => {
    expect(monthWeeks('2027-02', 7)[0]).toEqual([
      null,
      '2027-02-01',
      '2027-02-02',
      '2027-02-03',
      '2027-02-04',
      '2027-02-05',
      '2027-02-06',
    ]);
    expect(weekDays(7)).toEqual([7, 1, 2, 3, 4, 5, 6]);
  });

  it('falls back to Monday, also for a US browser outside America', () => {
    expect(firstWeekDay('not a locale', WARSAW)).toBe(1);
    expect(firstWeekDay('en-US', 'Asia/Tbilisi')).toBe(1);
    expect(firstWeekDay('en-GB', 'Europe/London')).toBe(1);
  });
});

describe('months', () => {
  it('cross the year', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
  });

  it('ask for a day more on each side, in the fan’s zone', () => {
    expect(monthRange('2027-02', WARSAW)).toEqual({
      from: '2027-01-30T23:00:00.000Z',
      to: '2027-03-01T23:00:00.000Z',
    });
  });
});

describe('eventDays', () => {
  it('puts a timed event on the fan’s day and a date-only one on its own', () => {
    const final = event('final', '2027-05-15T19:00:00.000Z');

    expect(eventDays(final, WARSAW)).toEqual(['2027-05-15']);
    expect(eventDays(final, 'Australia/Sydney')).toEqual(['2027-05-16']);
    const vidbir = event('vidbir', '2027-02-11T22:00:00.000Z', {
      timeKnown: false,
      timeZone: 'Europe/Kyiv',
    });

    expect(eventDays(vidbir, WARSAW)).toEqual(['2027-02-12']);
    expect(eventDays(vidbir, 'America/New_York')).toEqual(['2027-02-12']);
  });

  it('keeps a show that ends after midnight on its evening', () => {
    expect(
      eventDays(
        event('final', '2027-05-15T19:00:00.000Z', {
          endsAt: '2027-05-15T23:30:00.000Z',
        }),
        WARSAW,
      ),
    ).toEqual(['2027-05-15']);
  });

  it('puts a longer event on each of its days, its last night included', () => {
    expect(
      eventDays(
        event('sanremo', '2027-02-16T19:45:00.000Z', {
          endsAt: '2027-02-21T00:30:00.000Z',
        }),
        WARSAW,
      ),
    ).toEqual([
      '2027-02-16',
      '2027-02-17',
      '2027-02-18',
      '2027-02-19',
      '2027-02-20',
    ]);
  });
});

describe('eventsByDay', () => {
  it('sorts a day by time, then the ones with no time yet', () => {
    const days = eventsByDay(
      [
        event('no time', '2027-02-12T23:00:00.000Z', { timeKnown: false }),
        event('greece', '2027-02-13T20:00:00.000Z'),
        event('fan', '2027-02-13T19:00:00.000Z', { saves: 90 }),
        event('denmark', '2027-02-13T19:00:00.000Z', { isOfficial: true }),
        event('norway', '2027-02-13T18:45:00.000Z'),
      ],
      WARSAW,
    );

    expect(days.get('2027-02-13')?.map((e) => e._id)).toEqual([
      'norway',
      'denmark',
      'fan',
      'greece',
      'no time',
    ]);
  });
});

describe('what it opens on', () => {
  const now = Date.UTC(2027, 1, 17, 12);
  const past = event('past', '2027-02-13T19:00:00.000Z');
  const soon = event('soon', '2027-02-20T19:00:00.000Z');
  const may = event('may', '2027-05-11T19:00:00.000Z');

  it('this month and the next day with events', () => {
    const days = eventsByDay([past, soon], WARSAW);

    expect(openingMonth(days, may, '2027-02-17', now, WARSAW)).toBe('2027-02');
    expect(openingDay(days, '2027-02', '2027-02-17')).toBe('2027-02-20');
  });

  it('the next month with events when nothing is left in this one', () => {
    const days = eventsByDay([past], WARSAW);

    expect(openingMonth(days, may, '2027-02-17', now, WARSAW)).toBe('2027-05');
    expect(openingMonth(days, null, '2027-02-17', now, WARSAW)).toBe('2027-02');
    expect(openingDay(days, '2027-02', '2027-02-17')).toBe('2027-02-17');
  });

  it('another month’s first day with events, or none', () => {
    expect(
      openingDay(eventsByDay([may], WARSAW), '2027-05', '2027-02-17'),
    ).toBe('2027-05-11');
    expect(openingDay(new Map(), '2027-04', '2027-02-17')).toBeNull();
  });

  it('goes on to the next day with events, past what’s loaded', () => {
    const days = eventsByDay([past, soon], WARSAW);

    expect(nextBusyDay(days, may, '2027-02-13', WARSAW)).toBe('2027-02-20');
    expect(nextBusyDay(days, may, '2027-02-20', WARSAW)).toBe('2027-05-11');
    expect(nextBusyDay(days, null, '2027-02-20', WARSAW)).toBeNull();
  });
});

describe('names', () => {
  it('drop the month’s own year', () => {
    expect(shortEventName('Melodifestivalen 2027: Heat 2', '2027')).toBe(
      'Melodifestivalen: Heat 2',
    );
    expect(shortEventName('UMK 2027', '2027')).toBe('UMK');
    expect(shortEventName('2027 - My contest', '2027')).toBe('My contest');
    expect(shortEventName('UMK 2027', '2028')).toBe('UMK 2027');
    expect(shortEventName('Contest 20270', '2027')).toBe('Contest 20270');
    expect(shortEventName('2027', '2027')).toBe('2027');
  });

  it('keep a last number with its word', () => {
    expect(splitLastNumber('Melodifestivalen: Heat 2')).toEqual([
      'Melodifestivalen: ',
      'Heat 2',
    ]);
    expect(splitLastNumber('Heat 2')).toEqual(['', 'Heat 2']);
    expect(splitLastNumber('Sanremo')).toEqual(['Sanremo', '']);
  });
});
