import type { ThemeCreator } from '@/types/customTheme';

/** Real shows (national finals, song reveals) can be official; fictional ones (fan contests) can't. */
export type CalendarEventKind = 'real' | 'fictional';

export type LostOfficialReason = 'date' | 'lineup' | 'private' | 'fictional';

/** The public contest an event links as its lineup. */
export interface CalendarEventLineup {
  contestId: string;
}

/**
 * A dated moment fans count down to (`.scratch/calendar/spec.md`). Times are
 * UTC instants; `timeZone` is the event's own zone, used to show "19:00 in
 * Kyiv" and to read a date-only event's day.
 */
export interface CalendarEvent {
  _id: string;
  userId: string;
  name: string;
  kind: CalendarEventKind;
  /** A country flag (`UA`, `GB-ENG`), drawn as its heart. */
  flagCode?: string;
  /** An uploaded image instead of a country flag. */
  imageUrl?: string;
  countryCode?: string;
  startsAt: string;
  /** false: only the date is known; `startsAt` is that day's midnight in `timeZone`. */
  timeKnown: boolean;
  timeZone: string;
  endsAt?: string;
  /** When the event leaves rows and lists (its end, else start + 3 h, else the day's end). */
  until: string;
  lineup?: CalendarEventLineup;
  isPublic: boolean;
  isOfficial: boolean;
  officialAt?: string;
  pinByDefault: boolean;
  lostOfficialAt?: string;
  lostOfficialReason?: LostOfficialReason;
  saves: number;
  createdAt: string;
  updatedAt: string;
  creator?: ThemeCreator;
}

export interface CalendarEventListResponse {
  events: CalendarEvent[];
  total: number;
  page: number;
  totalPages: number;
}

/** GET /calendar-events/row */
export interface CalendarRowResponse {
  saved: CalendarEvent[];
  resolved: CalendarEvent[];
  official: CalendarEvent[];
  defaultPinned: CalendarEvent[];
}

/** GET /calendar-events/month */
export interface CalendarMonthResponse {
  /** Official and saved events in the range, ended ones too. */
  events: CalendarEvent[];
  savedIds: string[];
  /** The first one after the range. */
  next: CalendarEvent | null;
}

/** How many official events the row shows beside the viewer's own. */
export type OfficialInRow = 'next' | 'all' | 'none';

export type CalendarSort = 'soonest' | 'saves' | 'newest';

export type CalendarShow =
  | 'all'
  | 'official'
  | 'real'
  | 'fictional'
  /** Admins only: real shows without the Official label. */
  | 'notOfficial'
  /** Admins only. */
  | 'lostOfficial';

export interface CalendarEventInput {
  name: string;
  kind: CalendarEventKind;
  flagCode?: string | null;
  imageUrl?: string | null;
  countryCode?: string | null;
  startsAt: string;
  timeKnown: boolean;
  timeZone: string;
  endsAt?: string | null;
  lineup?: CalendarEventLineup | null;
  isPublic: boolean;
}
