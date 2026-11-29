import { isEnded, isLive } from './countdown';

import type {
  CalendarEvent,
  CalendarRowResponse,
  OfficialInRow,
} from '@/types/calendarEvent';

/** The setup row's own settings (synced with the account). */
export interface CalendarRowPrefs {
  /** `null`: never changed, so the admin's "pinned for everyone" events lead. */
  pinned: string[] | null;
  hidden: string[];
  official: OfficialInRow;
}

export type RowSource = 'pinned' | 'saved' | 'official';

export interface CalendarRowItem {
  event: CalendarEvent;
  source: RowSource;
  live: boolean;
}

/** How many official events "Next 5" adds. */
export const OFFICIAL_NEXT_COUNT = 5;

const byStart = (a: CalendarEvent, b: CalendarEvent) =>
  new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime() ||
  a._id.localeCompare(b._id);

/** The pinned ids in effect: the fan's own, or the admin's defaults until they change them. */
export const effectivePinned = (
  prefs: Pick<CalendarRowPrefs, 'pinned'>,
  defaultPinned: CalendarEvent[],
): string[] => prefs.pinned ?? defaultPinned.map((e) => e._id);

/**
 * The row's events in order: live ones first, then pinned, then saved, then
 * the official events the fan hasn't saved or hidden (the next five, all, or
 * none). Ended events drop out. `localSaves` are a signed-out fan's saves
 * (resolved through `data.resolved`); signed in, the server's saves count.
 */
export function buildCalendarRow(
  data: CalendarRowResponse | undefined,
  prefs: CalendarRowPrefs,
  localSaves: string[] | null,
  now: number,
): CalendarRowItem[] {
  if (!data) return [];

  const byId = new Map<string, CalendarEvent>();

  for (const list of [
    data.official,
    data.defaultPinned,
    data.resolved,
    data.saved,
  ]) {
    for (const event of list) byId.set(event._id, event);
  }

  const upcoming = (e: CalendarEvent | undefined): e is CalendarEvent =>
    !!e && !isEnded(e, now);

  const savedEvents = (
    localSaves
      ? localSaves.map((id) => byId.get(id))
      : data.saved.map((e) => byId.get(e._id))
  ).filter(upcoming);
  const savedIds = new Set(savedEvents.map((e) => e._id));

  const pinnedIds = effectivePinned(prefs, data.defaultPinned);
  const pinned = pinnedIds.map((id) => byId.get(id)).filter(upcoming);
  const pinnedSet = new Set(pinned.map((e) => e._id));

  const hidden = new Set(prefs.hidden);
  const officialPool = data.official
    .filter(upcoming)
    .filter(
      (e) =>
        !savedIds.has(e._id) && !pinnedSet.has(e._id) && !hidden.has(e._id),
    )
    .sort(byStart);
  const official =
    prefs.official === 'none'
      ? []
      : prefs.official === 'next'
      ? officialPool.slice(0, OFFICIAL_NEXT_COUNT)
      : officialPool;

  const items: CalendarRowItem[] = [
    ...pinned.map((event) => ({ event, source: 'pinned' as const })),
    ...savedEvents
      .filter((e) => !pinnedSet.has(e._id))
      .map((event) => ({ event, source: 'saved' as const })),
    ...official.map((event) => ({ event, source: 'official' as const })),
  ].map((item) => ({ ...item, live: isLive(item.event, now) }));

  const rank = { pinned: 0, saved: 1, official: 2 } as const;

  return items.sort(
    (a, b) =>
      Number(b.live) - Number(a.live) ||
      rank[a.source] - rank[b.source] ||
      byStart(a.event, b.event),
  );
}
