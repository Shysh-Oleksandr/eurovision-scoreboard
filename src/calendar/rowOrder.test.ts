import { describe, expect, it } from 'vitest';

import { HOUR_MS } from './countdown';
import { buildCalendarRow } from './rowOrder';

import type { CalendarEvent } from '@/types/calendarEvent';

const now = Date.UTC(2026, 10, 25, 14, 20);
const event = (
  id: string,
  startInHours: number,
  extra: Partial<CalendarEvent> = {},
) =>
  ({
    _id: id,
    name: id,
    startsAt: new Date(now + startInHours * HOUR_MS).toISOString(),
    until: new Date(now + (startInHours + 3) * HOUR_MS).toISOString(),
    timeKnown: true,
    ...extra,
  } as CalendarEvent);

const esc = event('esc', 4000, { isOfficial: true, pinByDefault: true });
const fik = event('fik', 600, { isOfficial: true });
const benidorm = event('benidorm', 1600, { isOfficial: true });
const melfest = event('melfest', 2400, { isOfficial: true });
const vidbir = event('vidbir', 3);
const fan = event('fan', 100);
const live = event('live', -1, { isOfficial: true });
const ended = event('ended', -5);

const data = {
  saved: [vidbir, fan, ended],
  resolved: [],
  official: [live, fik, benidorm, melfest, esc],
  defaultPinned: [esc],
};
const prefs = { pinned: null, hidden: [], official: 'next' as const };
const ids = (items: ReturnType<typeof buildCalendarRow>) =>
  items.map((i) => `${i.event._id}:${i.source}`);

describe('buildCalendarRow', () => {
  it('puts live first, then pinned, saved and official, soonest first', () => {
    expect(ids(buildCalendarRow(data, prefs, null, now))).toEqual([
      'live:official',
      'esc:pinned',
      'vidbir:saved',
      'fan:saved',
      'fik:official',
      'benidorm:official',
      'melfest:official',
    ]);
  });

  it("uses the fan's own pins once they changed them, and hides what they hid", () => {
    expect(
      ids(
        buildCalendarRow(
          data,
          { pinned: ['fan'], hidden: ['benidorm', 'live'], official: 'next' },
          null,
          now,
        ),
      ),
    ).toEqual([
      'fan:pinned',
      'vidbir:saved',
      'fik:official',
      'melfest:official',
      'esc:official',
    ]);
  });

  it('limits the official layer to five, or none', () => {
    const many = {
      ...data,
      saved: [],
      defaultPinned: [],
      official: Array.from({ length: 8 }, (_, i) =>
        event(`o${i}`, 10 + i, { isOfficial: true }),
      ),
    };

    expect(buildCalendarRow(many, prefs, null, now)).toHaveLength(5);
    expect(
      buildCalendarRow(many, { ...prefs, official: 'all' }, null, now),
    ).toHaveLength(8);
    expect(
      buildCalendarRow(many, { ...prefs, official: 'none' }, null, now),
    ).toHaveLength(0);
  });

  it('reads a signed-out fan’s saves from the resolved events', () => {
    const signedOut = { ...data, saved: [], resolved: [fan] };

    expect(
      ids(
        buildCalendarRow(
          signedOut,
          { ...prefs, official: 'none' },
          ['fan', 'gone'],
          now,
        ),
      ),
    ).toEqual(['esc:pinned', 'fan:saved']);
  });
});
