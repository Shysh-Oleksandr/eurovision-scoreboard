import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { api } from './client';
import { queryKeys } from './queryKeys';

import type {
  CalendarEvent,
  CalendarEventInput,
  CalendarEventListResponse,
  CalendarMonthResponse,
  CalendarRowResponse,
  CalendarShow,
  CalendarSort,
  OfficialInRow,
} from '@/types/calendarEvent';

/** Calendar events API (`/calendar-events`, `.scratch/calendar/spec.md`). */

export interface CalendarEventsQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  sort?: CalendarSort;
  show?: CalendarShow;
  lineup?: boolean;
  country?: string;
  /** Admins only: when the event was created, as ISO instants. */
  createdFrom?: string;
  createdTo?: string;
  /** Yours only. */
  when?: 'upcoming' | 'ended';
  enabled?: boolean;
}

const filtersOf = (params: CalendarEventsQueryParams) => ({
  page: params.page ?? 1,
  limit: params.limit ?? 20,
  search: params.search || undefined,
  sort: params.sort ?? 'soonest',
  show: params.show ?? 'all',
  lineup: params.lineup || undefined,
  country: params.country || undefined,
  createdFrom: params.createdFrom,
  createdTo: params.createdTo,
  when: params.when,
});

const buildQuery = (filters: ReturnType<typeof filtersOf>) => {
  const q = new URLSearchParams();

  q.append('page', String(filters.page));
  q.append('limit', String(filters.limit));
  q.append('sort', filters.sort);
  q.append('show', filters.show);
  if (filters.search) q.append('search', filters.search);
  if (filters.lineup) q.append('lineup', 'true');
  if (filters.country) q.append('country', filters.country);
  if (filters.createdFrom) q.append('createdFrom', filters.createdFrom);
  if (filters.createdTo) q.append('createdTo', filters.createdTo);
  if (filters.when) q.append('when', filters.when);

  return q.toString();
};

const listQuery =
  (path: string) => async (filters: ReturnType<typeof filtersOf>) => {
    const { data } = await api.get(`${path}?${buildQuery(filters)}`);

    return data as CalendarEventListResponse;
  };

const fetchPublic = listQuery('/calendar-events/public');
const fetchMine = listQuery('/calendar-events/me');
const fetchSaved = listQuery('/calendar-events/me/saved');

export function usePublicCalendarEventsQuery(
  params: CalendarEventsQueryParams,
) {
  const filters = filtersOf(params);

  return useQuery<CalendarEventListResponse>({
    queryKey: queryKeys.public.calendarEventsList(filters),
    queryFn: () => fetchPublic(filters),
    enabled: params.enabled ?? true,
    placeholderData: keepPreviousData,
  });
}

export function useMyCalendarEventsQuery(params: CalendarEventsQueryParams) {
  const filters = filtersOf(params);

  return useQuery<CalendarEventListResponse>({
    queryKey: queryKeys.user.calendarEventsMe(filters),
    queryFn: () => fetchMine(filters),
    enabled: params.enabled ?? true,
    placeholderData: keepPreviousData,
  });
}

export function useSavedCalendarEventsQuery(params: CalendarEventsQueryParams) {
  const filters = filtersOf(params);

  return useQuery<CalendarEventListResponse>({
    queryKey: queryKeys.user.calendarEventsSaved(filters),
    queryFn: () => fetchSaved(filters),
    enabled: params.enabled ?? true,
    placeholderData: keepPreviousData,
  });
}

export function useCalendarEventsStateQuery(ids: string[], enabled = true) {
  return useQuery<{ savedIds: string[] }>({
    queryKey: queryKeys.user.calendarEventsState(ids),
    queryFn: async () => {
      const { data } = await api.get(
        `/calendar-events/state?ids=${encodeURIComponent(ids.join(','))}`,
      );

      return data as { savedIds: string[] };
    },
    enabled: enabled && ids.length > 0,
  });
}

export async function fetchCalendarEvent(id: string): Promise<CalendarEvent> {
  const { data } = await api.get(`/calendar-events/${id}`);

  return data as CalendarEvent;
}

export function useCalendarEventQuery(
  id: string | null,
  initial?: CalendarEvent,
) {
  return useQuery<CalendarEvent>({
    queryKey: queryKeys.public.calendarEvent(id ?? ''),
    queryFn: () => fetchCalendarEvent(id as string),
    enabled: !!id,
    initialData: initial && initial._id === id ? initial : undefined,
    // A list's copy is enough to draw the event at once; refresh behind it.
    initialDataUpdatedAt: 0,
  });
}

export interface CalendarRowParams {
  official: OfficialInRow;
  /** Events known by id: signed-out saves and pins. */
  ids: string[];
  /** The signed-in viewer (part of the key, so a sign-in refetches). */
  viewerId: string | null;
  enabled?: boolean;
}

export function useCalendarRowQuery({
  official,
  ids,
  viewerId,
  enabled = true,
}: CalendarRowParams) {
  const sortedIds = [...new Set(ids)].sort();

  return useQuery<CalendarRowResponse>({
    queryKey: queryKeys.public.calendarRow({
      official,
      ids: sortedIds,
      viewerId,
    }),
    queryFn: async () => {
      const q = new URLSearchParams({ official });

      if (sortedIds.length) q.append('ids', sortedIds.join(','));
      const { data } = await api.get(`/calendar-events/row?${q.toString()}`);

      return data as CalendarRowResponse;
    },
    enabled,
    placeholderData: keepPreviousData,
    // The row is on the launch screen: check for new official events on
    // each open, but don't refetch while the setup sits there.
    refetchOnMount: 'always',
  });
}

export interface CalendarMonthParams {
  /** The range as ISO instants (`monthRange`). */
  from: string;
  to: string;
  /** A signed-out fan's saves. */
  ids: string[];
  /** The signed-in viewer (part of the key, so a sign-in refetches). */
  viewerId: string | null;
}

/** The server resolves this many ids at once. */
const MAX_IDS = 60;

const calendarMonthOptions = ({
  from,
  to,
  ids,
  viewerId,
}: CalendarMonthParams) => {
  const sortedIds = [...new Set(ids)].slice(-MAX_IDS).sort();

  return {
    queryKey: queryKeys.public.calendarMonth({
      from,
      to,
      ids: sortedIds,
      viewerId,
    }),
    queryFn: async () => {
      const q = new URLSearchParams({ from, to });

      if (sortedIds.length) q.append('ids', sortedIds.join(','));
      const { data } = await api.get(`/calendar-events/month?${q.toString()}`);

      return data as CalendarMonthResponse;
    },
  };
};

/** The Month tab: one month of official and saved events, ended ones too. */
export function useCalendarMonthQuery(params: CalendarMonthParams) {
  return useQuery<CalendarMonthResponse>({
    ...calendarMonthOptions(params),
    // A signed-out save changes the key: keep the month on screen, but never
    // another month's events.
    placeholderData: (previous, query) =>
      (query?.queryKey[3] as { from?: string } | undefined)?.from ===
      params.from
        ? previous
        : undefined,
    refetchOnMount: 'always',
  });
}

/** Loads the months next to the one on screen, so ‹ › show them at once. */
export function usePrefetchCalendarMonth() {
  const qc = useQueryClient();

  return (params: CalendarMonthParams) =>
    void qc.prefetchQuery({
      ...calendarMonthOptions(params),
      staleTime: 5 * 60_000,
    });
}

export interface CalendarMatchesParams {
  name: string;
  startsAt: string | null;
  countryCode?: string;
  exclude?: string;
  enabled?: boolean;
}

/** "Already in Community" while a new event is typed. */
export function useCalendarMatchesQuery({
  name,
  startsAt,
  countryCode,
  exclude,
  enabled = true,
}: CalendarMatchesParams) {
  const trimmed = name.trim();

  return useQuery<CalendarEvent[]>({
    queryKey: queryKeys.public.calendarMatches({
      name: trimmed.toLocaleLowerCase(),
      startsAt,
      countryCode: countryCode ?? null,
      exclude: exclude ?? null,
    }),
    queryFn: async () => {
      const q = new URLSearchParams({ name: trimmed });

      if (startsAt) q.append('startsAt', startsAt);
      if (countryCode) q.append('countryCode', countryCode);
      if (exclude) q.append('exclude', exclude);
      const { data } = await api.get(
        `/calendar-events/matches?${q.toString()}`,
      );

      return data as CalendarEvent[];
    },
    enabled: enabled && trimmed.length >= 3,
    placeholderData: keepPreviousData,
  });
}

/**
 * Every calendar list and the row. Inactive copies are dropped first: the
 * app doesn't refetch on mount, so an invalidated list that mounts later
 * would show its stale copy.
 */
export function useInvalidateCalendar() {
  const qc = useQueryClient();

  return () => {
    for (const queryKey of [
      queryKeys.public.calendarEvents(),
      queryKeys.user.calendarEvents(),
      ['user', 'calendar-events-state'],
    ]) {
      qc.removeQueries({ queryKey, type: 'inactive' });
      qc.invalidateQueries({ queryKey });
    }
  };
}

const patchEverywhere = (
  qc: ReturnType<typeof useQueryClient>,
  event: Partial<CalendarEvent> & { _id: string },
) => {
  const patch = (e: CalendarEvent) =>
    e._id === event._id ? { ...e, ...event } : e;

  for (const queryKey of [
    queryKeys.public.calendarEvents(),
    queryKeys.user.calendarEvents(),
  ]) {
    qc.getQueriesData<unknown>({ queryKey }).forEach(([key, data]) => {
      if (!data || typeof data !== 'object') return;
      if ('events' in data) {
        const list = data as CalendarEventListResponse;

        qc.setQueryData(key, { ...list, events: list.events.map(patch) });
      } else if ('official' in data) {
        const row = data as CalendarRowResponse;

        qc.setQueryData(key, {
          saved: row.saved.map(patch),
          resolved: row.resolved.map(patch),
          official: row.official.map(patch),
          defaultPinned: row.defaultPinned.map(patch),
        });
      } else if ('_id' in data && (data as CalendarEvent)._id === event._id) {
        qc.setQueryData(key, { ...(data as CalendarEvent), ...event });
      }
    });
  }
};

export async function createCalendarEvent(
  input: CalendarEventInput,
): Promise<CalendarEvent> {
  const { data } = await api.post('/calendar-events', input);

  return data as CalendarEvent;
}

export async function updateCalendarEvent(
  id: string,
  input: Partial<CalendarEventInput>,
): Promise<CalendarEvent> {
  const { data } = await api.patch(`/calendar-events/${id}`, input);

  return data as CalendarEvent;
}

export function useSaveCalendarEventMutation() {
  const qc = useQueryClient();
  const invalidate = useInvalidateCalendar();

  return useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id?: string;
      input: Partial<CalendarEventInput>;
    }) =>
      id
        ? updateCalendarEvent(id, input)
        : createCalendarEvent(input as CalendarEventInput),
    networkMode: 'always',
    onSuccess: (event) => {
      qc.setQueryData(queryKeys.public.calendarEvent(event._id), event);
      invalidate();
    },
  });
}

export function useDeleteCalendarEventMutation() {
  const qc = useQueryClient();
  const invalidate = useInvalidateCalendar();

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/calendar-events/${id}`);

      return id;
    },
    networkMode: 'always',
    onSuccess: (id) => {
      qc.removeQueries({ queryKey: queryKeys.public.calendarEvent(id) });
      invalidate();
    },
  });
}

/** Save or unsave for a signed-in fan; the counter comes back from the server. */
export function useToggleSaveCalendarEventMutation() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.post(`/calendar-events/${id}/save`);

      return data as { saved: boolean; saves: number };
    },
    networkMode: 'always',
    onSuccess: (res, id) => {
      patchEverywhere(qc, { _id: id, saves: res.saves });
      for (const queryKey of [
        ['user', 'calendar-events', 'saved'],
        ['user', 'calendar-events-state'],
        ['public', 'calendar-events', 'row'],
        ['public', 'calendar-events', 'month'],
      ]) {
        qc.removeQueries({ queryKey, type: 'inactive' });
        qc.invalidateQueries({ queryKey });
      }
    },
  });
}

/** Admin: the Official label and "pinned for everyone". */
export function useSetOfficialMutation() {
  const qc = useQueryClient();
  const invalidate = useInvalidateCalendar();

  return useMutation({
    mutationFn: async ({
      id,
      isOfficial,
      pinByDefault,
    }: {
      id: string;
      isOfficial: boolean;
      pinByDefault?: boolean;
    }) => {
      const { data } = await api.post(`/calendar-events/${id}/official`, {
        isOfficial,
        pinByDefault,
      });

      return data as CalendarEvent;
    },
    networkMode: 'always',
    onSuccess: (event) => {
      patchEverywhere(qc, event);
      invalidate();
    },
  });
}
